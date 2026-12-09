"use client";
// Plate 08: one job, explained. Why the fit model gave this score, and what-if.
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Diverging, FitScale } from "@/components/charts";
import { ErrorLine, Loading, NeedsCV, Switch } from "@/components/ui";
import { api, type Contribution, type Explanation } from "@/lib/api";
import { ago, EDUCATION, SENIORITY } from "@/lib/format";
import { useStore } from "@/lib/store";
import { useApi } from "@/lib/useApi";

export default function JobPageRoute() {
  return <Suspense><JobPage /></Suspense>;
}

function JobPage() {
  const { id } = useParams<{ id: string }>();
  const jobId = decodeURIComponent(id);
  const { ready, session, cv, update } = useStore();
  const key = cv ? JSON.stringify(cv) : null;
  const job = useApi(`job:${jobId}`, () => api.job(jobId));
  const exp = useApi(key && `explain:${jobId}:${key}`, () => api.explain(cv!, jobId));

  // what-if inputs
  const [add, setAdd] = useState<string[]>([]);
  const [extraYears, setExtraYears] = useState(0);
  const [edu, setEdu] = useState<number | null>(null);
  const changed = add.length > 0 || extraYears > 0 || edu !== null;
  const whatIf = useApi(key && changed ? `whatif:${jobId}:${add.join("|")}:${extraYears}:${edu}:${key}` : null,
    () => api.whatIf(cv!, jobId, add, extraYears, edu));

  if (ready && !session.parsed) return <NeedsCV page="PLATE 08 — ONE JOB, EXPLAINED" />;

  const j = job.data;
  const e = exp.data;
  const missing = e?.missing_skills ?? [];
  const learningAdded = add.length > 0 && add.every((s) => session.learning.includes(s));

  return (
    <div className="wrap grid-job">
      {/* --------------------------------------------------------------- the job */}
      <section style={{ padding: "48px 48px 64px 0" }}>
        <p className="kicker"><Link className="link-quiet" href="/matches">← MATCHES</Link> · PLATE 08 — ONE JOB, EXPLAINED</p>
        {job.error ? <ErrorLine message={job.error} retry={job.retry} /> : !j ? <Loading /> : (
          <>
            <h1 className="h1" style={{ fontSize: "clamp(38px, 4.4vw, 64px)" }}>{j.title}</h1>
            <p className="lede" style={{ fontSize: 17 }}>
              {j.company} · {j.location}{j.remote ? " · Remote" : ""} · Posted {ago(j.posted_at)}
            </p>
            <p style={{ margin: "14px 0 0" }}><a className="link" href={j.url} target="_blank" rel="noreferrer">View the original post on {j.source} ↗</a></p>

            <div className="mono small" style={{ borderTop: "1px solid var(--rule)", marginTop: 28, padding: "20px 0", lineHeight: 2 }}>
              <div><span className="muted">JOB FAMILY (SVM):</span> {j.family.toUpperCase()}</div>
              <div><span className="muted">LEVEL:</span> {SENIORITY[j.seniority]?.toUpperCase()}</div>
              <div><span className="muted">ASKS FOR:</span> {j.exp_years ? `${j.exp_years}+ YEARS` : "NO YEARS STATED"} · {j.edu_level ? EDUCATION[j.edu_level].toUpperCase() : "NO DEGREE STATED"}</div>
            </div>

            {e && (
              <>
                <h2 className="serif" style={{ fontSize: 32, borderTop: "1px solid var(--rule)", paddingTop: 28, margin: 0 }}>
                  You have {e.matched_skills.length} of the {e.matched_skills.length + e.missing_skills.length} skills this post asks for.
                </h2>
                <ul style={{ listStyle: "none", padding: 0, margin: "18px 0 0" }}>
                  {[...e.matched_skills.map((s) => [s, true] as const), ...e.missing_skills.map((s) => [s, false] as const)].map(([s, has]) => (
                    <li key={s} className="row" style={{ gap: 0, padding: "11px 0", borderBottom: "1px solid var(--rule)" }}>
                      <span className={has ? "c-have" : "c-missing"} style={{ width: 28 }} aria-hidden>{has ? "✓" : "✗"}</span>
                      <span>{s}</span>
                      <span className="leader" />
                      <span className={`mono small ${has ? "c-have" : "c-missing"}`}>{has ? "IN YOUR CV" : "MISSING"}</span>
                    </li>
                  ))}
                </ul>
                <p className="small muted" style={{ marginTop: 10 }}>Soft skills are left out when the post also names hard skills.</p>
              </>
            )}

            <details style={{ borderTop: "1px solid var(--rule)", marginTop: 24, paddingTop: 18 }}>
              <summary className="mono small" style={{ cursor: "pointer" }}>+ FULL JOB DESCRIPTION</summary>
              <div className="small" style={{ whiteSpace: "pre-line", marginTop: 16, color: "var(--ink-2)" }}>{j.description}</div>
            </details>
          </>
        )}
      </section>

      {/* --------------------------------------------------------------- the fit */}
      <aside style={{ padding: "48px 0 64px 48px", borderLeft: "1px solid var(--rule)" }}>
        <div style={{ position: "sticky", top: 96 }}>
          {exp.error ? <ErrorLine message={exp.error} retry={exp.retry} /> : !e ? <Loading lines={6} label="Explaining the score" /> : (
            <>
              <FitScale p={e.probability} after={whatIf.data?.after ?? null} />
              <p className="small muted" style={{ marginTop: 0 }}>
                The chance that a recruiter-style label would call this pair a Good Fit. 1 in 4 training pairs is one, so 25% is average.
              </p>

              <div style={{ borderTop: "1px solid var(--rule)", marginTop: 24, paddingTop: 24 }}>
                <p className="label">Why this score</p>
                <Diverging rows={e.contributions.map((c) => ({ label: c.label, note: note(c, e), value: c.contribution }))} />
                <p className="tiny muted" style={{ marginTop: 12 }}>
                  Bars show each input&apos;s push on the model&apos;s log-odds compared with an average CV–job pair:
                  green (+) raises the score, plum (−) lowers it.
                </p>
              </div>

              <div style={{ borderTop: "1px solid var(--rule)", marginTop: 24, paddingTop: 24 }}>
                <p className="label">What if — simulation</p>
                {missing.length === 0 && <p className="small muted">You already have every skill this post names.</p>}
                {missing.slice(0, 6).map((s) => (
                  <div key={s} className="row" style={{ padding: "8px 0", gap: 0 }}>
                    <span>{s}</span><span className="leader" />
                    <Switch hideLabel label={`If I had ${s}`} checked={add.includes(s)} onChange={(v) => setAdd(v ? [...add, s] : add.filter((x) => x !== s))} />
                  </div>
                ))}
                <div className="row" style={{ padding: "12px 0", gap: 0, flexWrap: "wrap" }}>
                  <span>Extra experience</span><span className="leader" />
                  <div className="row mono" style={{ gap: 4 }}>
                    {[0, 1, 2, 3].map((y) => (
                      <button key={y} className="tag mono" aria-pressed={extraYears === y} onClick={() => setExtraYears(y)}>+{y} yr</button>
                    ))}
                  </div>
                </div>
                <div className="row" style={{ padding: "8px 0", gap: 0 }}>
                  <span>If I had</span><span className="leader" />
                  <select className="input" style={{ width: 180, fontSize: 15 }} value={edu ?? ""} onChange={(ev) => setEdu(ev.target.value === "" ? null : Number(ev.target.value))}>
                    <option value="">my current education</option>
                    {[3, 4, 5].map((l) => <option key={l} value={l}>{EDUCATION[l]}</option>)}
                  </select>
                </div>
                <div style={{ marginTop: 18 }} aria-live="polite">
                  {whatIf.error ? <ErrorLine message={whatIf.error} retry={whatIf.retry} /> : (
                    <p className="num" style={{ fontSize: 40, margin: 0 }}>
                      {Math.round(e.probability * 100)}% → {whatIf.data && changed ? Math.round(whatIf.data.after * 100) : Math.round(e.probability * 100)}%
                      {whatIf.data && changed && (
                        <span className={`mono small ${whatIf.data.change >= 0 ? "c-have" : "c-missing"}`} style={{ marginLeft: 14 }}>
                          {whatIf.data.change >= 0 ? "+" : "−"}{Math.abs(whatIf.data.change * 100).toFixed(1)} pts
                        </span>
                      )}
                    </p>
                  )}
                  <p className="small muted" style={{ margin: "6px 0 0" }}>
                    Estimated by the fit model. Small changes are normal: the model is cautious, and extra years can lower
                    the score for junior posts (it learned that overqualified pairs are rarely labelled Good Fit).
                  </p>
                </div>
              </div>

              <div className="row" style={{ marginTop: 28, gap: 20, flexWrap: "wrap" }}>
                <button className="btn" disabled={add.length === 0 || learningAdded}
                  onClick={() => update({ learning: [...new Set([...session.learning, ...add])] })}>
                  {learningAdded ? "Added to your plan ✓" : "Add these skills to my plan →"}
                </button>
                {learningAdded && <Link className="link" href="/plan">Open the plan</Link>}
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

/** Plain-language value next to each bar. */
function note(c: Contribution, e: Explanation): string {
  const v = c.value;
  const n = (x: number, unit: string) => `${x % 1 ? x.toFixed(1) : x} ${unit}${x === 1 ? "" : "s"}`;
  switch (c.feature) {
    case "text_similarity": return `similarity ${v.toFixed(2)}`;
    case "experience_shortfall": return v > 0 ? `${n(v, "year")} short` : "none";
    case "experience_surplus": return v > 0 ? `${n(v, "year")} over` : "none";
    case "education_surplus": return v > 0 ? `${n(v, "level")} over` : "none";
    case "seniority_gap": return v > 0 ? `post is ${n(v, "level")} above yours` : v < 0 ? `post is ${n(-v, "level")} below yours` : "same level";
    case "same_job_family": return v >= 1 ? `yes, ${e.job_family}` : `no: you ${e.cv_family}, post ${e.job_family}`;
    case "career_family_overlap": return `${Math.round(v * 100)}% shared`;
    default: return "";
  }
}
