"use client";
// Plate 05: one screen that summarises the map, the matches, the plan and the moves.
import Link from "next/link";
import AtlasMap from "@/components/AtlasMap";
import { BlendRows } from "@/components/charts";
import { ErrorLine, Loading, MiniRuler, NeedsCV } from "@/components/ui";
import { BAND_LABEL, band, pct, pts, years } from "@/lib/format";
import { useMap, useMatches, useMoves, usePlan, useProfile } from "@/lib/results";
import { useStore } from "@/lib/store";

export default function Results() {
  const { ready, session, skills } = useStore();
  const profile = useProfile();
  const map = useMap();
  const matches = useMatches();
  const plan = usePlan();
  const moves = useMoves();

  if (ready && !session.parsed) return <NeedsCV page="PLATE 05 — YOUR RESULTS" />;
  const p = profile.data;
  const answered = Object.keys(session.quiz).length;

  return (
    <div className="wrap page">
      <div className="spread" style={{ alignItems: "flex-end", flexWrap: "wrap" }}>
        <div>
          <p className="kicker">PLATE 05 — YOUR RESULTS</p>
          <h1 className="h1" style={{ fontSize: "clamp(36px, 4.4vw, 60px)" }}>
            {p ? <>You stand closest to {p.families[0]?.name}.</> : "Your results."}
          </h1>
          <p className="lede">
            Based on {skills.length} skills{session.parsed ? `, ${years(session.parsed.exp_years)} of experience` : ""}
            {answered ? ` and ${answered} quiz answers` : ""} · nothing stored
          </p>
        </div>
        <div className="row small no-print" style={{ gap: 20 }}>
          <Link className="link" href="/start">Edit skills</Link>
          <Link className="link" href="/quiz">Retake quiz</Link>
        </div>
      </div>

      {profile.error && <div style={{ marginTop: 24 }}><ErrorLine message={profile.error} retry={profile.retry} /></div>}

      {/* ---------------------------------------------------------- row 1 */}
      <div className="grid-8-4" style={{ borderTop: "1px solid var(--rule)", marginTop: 36 }}>
        <section style={{ padding: "28px 36px 28px 0" }}>
          <p className="label">Fig. 5 — Your place among 910 occupations</p>
          <div style={{ marginTop: 14 }}>
            {map.data && p ? (
              <AtlasMap data={map.data} height={560} you={p.xy} labels="top"
                topFamilies={p.families.slice(0, 3).map((f) => f.id)}
                labelled={p.nearest_occupations.slice(0, 3).map((o) => o.code)}
                focus={[p.xy, ...p.nearest_occupations.slice(0, 6).map((o) => [o.x, o.y] as [number, number])]}
                ariaLabel="Your position on the career map with your three nearest occupations labelled" />
            ) : <div className="plate skeleton" style={{ aspectRatio: "1000/560" }} />}
          </div>
          <p className="small" style={{ marginTop: 12 }}><Link className="link" href="/map">Open the full map →</Link></p>
        </section>
        <section style={{ padding: "28px 0 28px 36px", borderLeft: "1px solid var(--rule)" }}>
          <p className="label">Your career blend</p>
          {p ? <BlendRows families={p.families} /> : <Loading />}
          {p && (
            <p className="small muted" style={{ marginTop: 16 }}>
              Closest occupations: {p.nearest_occupations.slice(0, 3).map((o) => o.title).join(", ")}.
            </p>
          )}
        </section>
      </div>

      {/* ---------------------------------------------------------- row 2 */}
      <div className="grid-8-4" style={{ borderTop: "1px solid var(--rule)" }}>
        <section style={{ padding: "28px 36px 28px 0" }}>
          <p className="label">Table 5.1 — Live job matches by fit</p>
          {matches.error ? <ErrorLine message={matches.error} retry={matches.retry} /> : !matches.data ? <Loading lines={5} /> : (
            <>
              <table className="table" style={{ marginTop: 8 }}>
                <tbody>
                  {matches.data.results.slice(0, 5).map((m) => {
                    const b = band(m.probability);
                    return (
                      <tr key={m.job_id}>
                        <td style={{ width: "38%" }}>
                          <Link href={`/matches/${encodeURIComponent(m.job_id)}`} className="serif" style={{ fontSize: 22, textDecoration: "none" }}>{m.title}</Link>
                        </td>
                        <td className="muted small hide-mobile">{m.company} · {m.remote ? "Remote" : m.location}</td>
                        <td className="mono tiny muted hide-mobile" style={{ paddingRight: 20 }}>{m.family.toUpperCase()}</td>
                        <td style={{ width: 170 }}>
                          <div className="row" style={{ gap: 12 }}>
                            <span className="num" style={{ fontSize: 24 }}>{pct(m.probability)}</span>
                            <div style={{ flex: 1 }}>
                              <div className={`mono band-${b}`} style={{ fontSize: 11, textAlign: "right" }}>{BAND_LABEL[b].toUpperCase()}</div>
                              <MiniRuler p={m.probability} />
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="small" style={{ marginTop: 14 }}><Link className="link" href="/matches">All {matches.data.count} matches →</Link></p>
            </>
          )}
        </section>
        <section style={{ padding: "28px 0 28px 36px", borderLeft: "1px solid var(--rule)" }}>
          <p className="label">Skills that help most</p>
          {plan.error ? <ErrorLine message={plan.error} retry={plan.retry} /> : !plan.data ? <Loading /> : (
            <>
              {plan.data.skills.slice(0, 3).map((s, i) => (
                <div key={s.skill} style={{ padding: "16px 0", borderBottom: "1px solid var(--rule)" }}>
                  <div className="spread">
                    <span><span className="mono faint">0{i + 1}</span>&nbsp; <span className="serif" style={{ fontSize: 26 }}>{s.skill}</span></span>
                    <span className="serif c-have" style={{ fontSize: 22 }}>{pts(s.avg_gain)}</span>
                  </div>
                  <p className="mono tiny muted" style={{ margin: "6px 0 0 30px" }}>ASKED BY {s.jobs_asking} OF YOUR TOP {plan.data!.jobs_considered} JOBS</p>
                </div>
              ))}
              {plan.data.skills.length === 0 && <p className="muted">No missing skills in your top matches.</p>}
              <p className="small" style={{ marginTop: 14 }}><Link className="link" href="/plan">Open the plan →</Link></p>
            </>
          )}
        </section>
      </div>

      {/* ---------------------------------------------------------- row 3 */}
      <div style={{ borderTop: "1px solid var(--rule)", paddingTop: 28 }}>
        <div className="spread"><p className="label">Career moves — occupations one step away</p><Link className="link small" href="/moves">Compare →</Link></div>
        {moves.error ? <ErrorLine message={moves.error} retry={moves.retry} /> : !moves.data ? <Loading lines={2} /> : (
          <div className="grid-3" style={{ marginTop: 12 }}>
            {moves.data.moves.slice(0, 3).map((m) => (
              <Link key={m.code} href={`/moves?code=${m.code}`} style={{ textDecoration: "none", padding: "8px 24px 8px 0" }}>
                <div className="serif" style={{ fontSize: 26 }}>{m.title}</div>
                <div className="mono tiny muted" style={{ marginTop: 6 }}>
                  {m.similarity.toFixed(0)}% SIMILAR{m.job_zone ? ` · JOB ZONE ${m.job_zone}` : ""} · {m.skills_to_learn.length} TOOLS TO LEARN
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
