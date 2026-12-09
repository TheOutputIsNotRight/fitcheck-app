"use client";
// Plate 07: live job posts ranked by the fit model, with filters.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ErrorLine, FitFigure, Loading, NeedsCV, SkillTag, Switch } from "@/components/ui";
import type { JobFilters } from "@/lib/api";
import { ago, band, BAND_LABEL, type Band, pts } from "@/lib/format";
import { useMatches, usePlan } from "@/lib/results";
import { useStore } from "@/lib/store";

const PAGE = 20;

export default function MatchesPage() {
  return <Suspense><Matches /></Suspense>;
}

function Matches() {
  const params = useSearchParams();
  const { ready, session } = useStore();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [applied, setApplied] = useState(params.get("q") ?? "");
  const [myLevel, setMyLevel] = useState(true);
  const [family, setFamily] = useState("");
  const [location, setLocation] = useState("");
  const [appliedLocation, setAppliedLocation] = useState("");
  const [remote, setRemote] = useState(false);
  const [bands, setBands] = useState<Band[]>([]);
  const [sort, setSort] = useState<"fit" | "new">("fit");
  const [shown, setShown] = useState(PAGE);

  const filters: JobFilters = {
    query: applied, family, location: appliedLocation, remote: remote ? true : null, max_seniority: myLevel ? -1 : null,
  };
  const matches = useMatches(filters, 200);
  const plan = usePlan();

  const results = useMemo(() => {
    let r = matches.data?.results ?? [];
    if (bands.length) r = r.filter((m) => bands.includes(band(m.probability)));
    if (sort === "new") r = [...r].sort((a, b) => b.posted_at.localeCompare(a.posted_at));
    return r;
  }, [matches.data, bands, sort]);

  if (ready && !session.parsed) return <NeedsCV page="PLATE 07 — MATCHES" />;

  const reset = () => {
    setQuery(""); setApplied(""); setMyLevel(true); setFamily(""); setLocation(""); setAppliedLocation(""); setRemote(false); setBands([]);
  };
  const top = plan.data?.skills[0];

  return (
    <div className="page">
      <div className="wrap spread" style={{ alignItems: "flex-end", flexWrap: "wrap" }}>
        <div>
          <p className="kicker">PLATE 07 — MATCHES</p>
          <h1 className="h1">{matches.data ? `${matches.data.count} live jobs, ranked for you.` : "Live jobs, ranked for you."}</h1>
          <p className="lede">
            From <a href="https://www.arbeitnow.com/" target="_blank" rel="noreferrer">Arbeitnow</a>
            {matches.data?.jobs_updated_at && <> · updated {ago(matches.data.jobs_updated_at)}</>}
            {" "}· scored by the fit model (logistic regression on SVM and GMM features)
          </p>
        </div>
        <label className="mono small row" style={{ gap: 8 }}>
          SORT:
          <select className="input mono small" style={{ width: "auto", padding: "4px 0" }} value={sort} onChange={(e) => setSort(e.target.value as "fit" | "new")}>
            <option value="fit">BEST FIT</option>
            <option value="new">NEWEST</option>
          </select>
        </label>
      </div>

      <div className="wrap grid-filters" style={{ borderTop: "1px solid var(--rule)", marginTop: 36 }}>
        {/* ----------------------------------------------------------- filters */}
        <aside className="filters" style={{ paddingRight: 32 }}>
          <Section title="Search">
            <form onSubmit={(e) => { e.preventDefault(); setApplied(query.trim()); setShown(PAGE); }}>
              <input className="input" placeholder="Title, company or skill" value={query} onChange={(e) => setQuery(e.target.value)}
                onBlur={() => setApplied(query.trim())} aria-label="Search jobs" />
            </form>
          </Section>
          <Section title="Level">
            <Switch checked={myLevel} onChange={setMyLevel} label="Hide roles above my level" />
          </Section>
          <Section title="Job family (SVM)">
            <div className="stack" style={{ fontSize: 14 }}>
              <label className="check"><input type="radio" name="family" checked={family === ""} onChange={() => setFamily("")} /> All families</label>
              {(matches.data?.facets.families ?? []).map((f) => (
                <label key={f.name} className="check" style={{ justifyContent: "space-between" }}>
                  <span className="row" style={{ gap: 10 }}>
                    <input type="radio" name="family" checked={family === f.name} onChange={() => setFamily(f.name)} /> {f.name}
                  </span>
                  <span className="mono tiny muted">{f.count}</span>
                </label>
              ))}
            </div>
          </Section>
          <Section title="Location">
            <form onSubmit={(e) => { e.preventDefault(); setAppliedLocation(location.trim()); }}>
              <input className="input" placeholder="City or country" value={location} onChange={(e) => setLocation(e.target.value)}
                onBlur={() => setAppliedLocation(location.trim())} aria-label="Location" />
            </form>
            <div style={{ marginTop: 14 }}><Switch checked={remote} onChange={setRemote} label="Remote only" /></div>
          </Section>
          <Section title="Fit">
            <div className="tags">
              {(["strong", "possible", "stretch"] as Band[]).map((b) => (
                <button key={b} className={`tag mono band-${b}`} aria-pressed={bands.includes(b)}
                  onClick={() => setBands(bands.includes(b) ? bands.filter((x) => x !== b) : [...bands, b])}>
                  {BAND_LABEL[b]}
                </button>
              ))}
            </div>
          </Section>
          <button className="link small" style={{ marginTop: 20 }} onClick={reset}>Reset filters</button>
        </aside>

        {/* ----------------------------------------------------------- list */}
        <section style={{ borderLeft: "1px solid var(--rule)", paddingLeft: 36, paddingTop: 28 }}>
          {top && (
            <div className="note" style={{ marginBottom: 20 }}>
              <strong>{top.skill}</strong> is asked for by {top.jobs_asking} of your top {plan.data!.jobs_considered} matches.
              Adding it raises your average fit there by {pts(top.avg_gain).replace("+", "")}. <Link className="link" href="/plan">See the plan →</Link>
            </div>
          )}
          {matches.error ? <ErrorLine message={matches.error} retry={matches.retry} /> : !matches.data ? <Loading lines={6} label="Scoring live jobs" /> : (
            <>
              {results.length === 0 && <p className="serif" style={{ fontSize: 24, color: "var(--ink-3)" }}>No jobs match these filters.</p>}
              {results.slice(0, shown).map((m) => (
                <article key={m.job_id} className="match-row" style={{ borderTop: "1px solid var(--rule)", padding: "22px 0" }}>
                  <FitFigure p={m.probability} />
                  <div style={{ minWidth: 0 }}>
                    <h2 className="serif" style={{ fontSize: 27, margin: 0 }}>
                      <Link href={`/matches/${encodeURIComponent(m.job_id)}`} style={{ textDecoration: "none" }}>{m.title}</Link>
                    </h2>
                    <div className="row" style={{ gap: 10, margin: "6px 0 12px", flexWrap: "wrap" }}>
                      <span className="muted">{m.company} · {m.location}{m.remote ? " · Remote" : ""}</span>
                      <span className="tag mono">{m.family}</span>
                      <span className="mono tiny faint">POSTED {ago(m.posted_at).toUpperCase()}</span>
                    </div>
                    <div className="tags">
                      {m.matched_skills.slice(0, 4).map((s) => <SkillTag key={s} name={s} state="have" />)}
                      {m.missing_skills.slice(0, 3).map((s) => <SkillTag key={s} name={s} state="missing" />)}
                      {m.matched_skills.length + m.missing_skills.length > 7 && (
                        <span className="small muted" style={{ alignSelf: "center" }}>+{m.matched_skills.length + m.missing_skills.length - 7} more</span>
                      )}
                    </div>
                  </div>
                  <div className="small hide-mobile" style={{ whiteSpace: "nowrap" }}>
                    <Link className="link" href={`/matches/${encodeURIComponent(m.job_id)}`}>Why {Math.round(m.probability * 100)}%?</Link>
                    {" · "}
                    <a className="link" href={m.url} target="_blank" rel="noreferrer">Post ↗</a>
                  </div>
                </article>
              ))}
              <div className="spread" style={{ borderTop: "1px solid var(--rule)", paddingTop: 20 }}>
                <span className="small muted">
                  Showing {Math.min(shown, results.length)} of {results.length}
                  {matches.data.count > 200 ? ` (the 200 best of ${matches.data.count})` : ""}
                </span>
                {shown < results.length && <button className="link" onClick={() => setShown(shown + PAGE)}>Next {PAGE} matches →</button>}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ padding: "24px 0", borderBottom: "1px solid var(--rule)" }}>
      <p className="label" style={{ margin: "0 0 12px" }}>{title}</p>
      {children}
    </div>
  );
}
