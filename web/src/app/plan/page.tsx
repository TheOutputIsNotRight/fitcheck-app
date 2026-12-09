"use client";
// Plate 09: the route. Missing skills ranked by how much each raises the user's
// average fit across their top 20 matches (re-scored by the fit model).
import Link from "next/link";
import { useMemo, useState } from "react";
import { ErrorLine, Loading, NeedsCV, Switch } from "@/components/ui";
import { api } from "@/lib/api";
import { band, pct, pts, two } from "@/lib/format";
import { useMatches, usePlan } from "@/lib/results";
import { useStore } from "@/lib/store";
import { useApi } from "@/lib/useApi";

export default function PlanPage() {
  const { ready, session, update, cv } = useStore();
  const plan = usePlan();
  // the same job set the API's plan uses: the top 20 of all live jobs, unfiltered
  const matches = useMatches({}, 30);
  const [simulate, setSimulate] = useState<string[]>([]);

  const top3 = plan.data?.skills.slice(0, 3).map((s) => s.skill) ?? [];
  const sim = simulate.length ? simulate : top3;
  // Re-score the same top-20 jobs with the simulated skills added to the CV.
  const ids = matches.data?.results.slice(0, 20).map((m) => m.job_id) ?? [];
  const simCv = cv && sim.length ? { ...cv, added_skills: [...cv.added_skills, ...sim] } : null;
  const after = useApi(simCv && ids.length ? `plan-after:${JSON.stringify(simCv)}` : null,
    () => api.matches(simCv!, {}, 200));

  const figures = useMemo(() => {
    if (!matches.data || !after.data) return null;
    const before = matches.data.results.slice(0, 20);
    const byId = new Map(after.data.results.map((m) => [m.job_id, m.probability]));
    const now = before.map((m) => m.probability);
    const then = before.map((m) => byId.get(m.job_id) ?? m.probability);
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
    const strong = (xs: number[]) => xs.filter((p) => band(p) === "strong").length;
    return { now: avg(now), then: avg(then), strongNow: strong(now), strongThen: strong(then) };
  }, [matches.data, after.data]);

  if (ready && !session.parsed) return <NeedsCV page="PLATE 09 — THE ROUTE" />;

  const toggleLearning = (s: string) =>
    update({ learning: session.learning.includes(s) ? session.learning.filter((x) => x !== s) : [...session.learning, s] });
  const maxGain = Math.max(0.001, ...(plan.data?.skills.map((s) => s.avg_gain) ?? [0]));
  const n = plan.data?.jobs_considered ?? 20;

  return (
    <div className="page">
      <div className="wrap">
        <p className="kicker">PLATE 09 — THE ROUTE</p>
        <h1 className="h1">{plan.data && plan.data.skills.length >= 3 ? "Three skills would move you furthest." : "The skills that would move you furthest."}</h1>
        <p className="lede">Ranked by how much each skill raises your average fit across your top {n} matches, re-scored by the fit model.</p>
      </div>

      <div className="wrap" style={{ marginTop: 36 }}>
        <div className="figure-strip">
          <div><span className="label">Average fit now</span><span className="num">{figures ? pct(figures.now) : "—"}</span></div>
          <div>
            <span className="label">With {simulate.length ? "the simulated" : "the top 3"} skills</span>
            <span className="num">{figures ? pct(figures.then) : "—"}{figures && <span className="mono small c-have" style={{ marginLeft: 12 }}>{pts(figures.then - figures.now)}</span>}</span>
          </div>
          <div><span className="label">Strong matches (≥ 40%)</span><span className="num">{figures ? `${figures.strongNow} → ${figures.strongThen}` : "—"}</span></div>
        </div>
      </div>

      <div className="wrap grid-8-4">
        <section style={{ paddingRight: 36 }}>
          {plan.error ? <ErrorLine message={plan.error} retry={plan.retry} /> : !plan.data ? <div style={{ paddingTop: 28 }}><Loading lines={6} label="Ranking skills" /></div> : (
            plan.data.skills.length === 0 ? <p className="serif" style={{ fontSize: 24, marginTop: 28 }}>Your top matches ask for nothing you don&apos;t already have.</p> :
            plan.data.skills.map((s, i) => (
              <article key={s.skill} className="plan-row" style={{ borderBottom: "1px solid var(--rule)", padding: "28px 0" }}>
                <div className="num" style={{ fontSize: 96, lineHeight: 0.9, color: "var(--rule-2)" }}>{two(i + 1)}</div>
                <div>
                  <h2 className="serif" style={{ fontSize: 34, margin: 0 }}>
                    {s.skill} {session.learning.includes(s.skill) && <span className="mono small c-have" style={{ verticalAlign: "middle" }}>✓ LEARNING</span>}
                  </h2>
                  <p className="mono small muted" style={{ margin: "4px 0 16px" }}>{s.category.toUpperCase()}</p>
                  <Measure label="Fit gain" value={s.avg_gain / maxGain} text={`${pts(s.avg_gain)} average`} color="var(--have)" textClass="c-have" />
                  <Measure label="Demand" value={s.jobs_asking / n} text={`asked by ${s.jobs_asking} of ${n} jobs`} color="var(--ink)" />
                  <div className="row" style={{ marginTop: 16, gap: 16, flexWrap: "wrap" }}>
                    <span className="small muted">Asked by:</span>
                    <div className="tags">{[...new Set(s.asked_by)].slice(0, 3).map((t) => <span key={t} className="tag small" style={{ whiteSpace: "normal" }}>{t}</span>)}</div>
                    <span style={{ marginLeft: "auto" }} className="row no-print">
                      <Switch label="Simulate" checked={simulate.includes(s.skill)}
                        onChange={(v) => setSimulate(v ? [...simulate, s.skill] : simulate.filter((x) => x !== s.skill))} />
                      <button className="link small" onClick={() => toggleLearning(s.skill)}>
                        {session.learning.includes(s.skill) ? "Unmark" : "Mark as learning"}
                      </button>
                    </span>
                  </div>
                </div>
              </article>
            ))
          )}
          {session.learning.filter((s) => !plan.data?.skills.some((p) => p.skill === s)).length > 0 && (
            <p className="small" style={{ marginTop: 20 }}>
              Also on your list: {session.learning.filter((s) => !plan.data?.skills.some((p) => p.skill === s)).join(", ")}
            </p>
          )}
          <p className="no-print" style={{ marginTop: 28 }}><button className="link" onClick={() => window.print()}>Print or save as PDF</button></p>
          <p className="mono tiny faint">FITCHECK ROUTE PLAN · PLATE 09</p>
        </section>

        <aside style={{ borderLeft: "1px solid var(--rule)", padding: "28px 0 28px 36px" }}>
          <p className="label">Notes on the route</p>
          <div className="small muted stack" style={{ borderTop: "1px solid var(--rule)", paddingTop: 16 }}>
            <p><strong className="c-have" style={{ fontWeight: 500 }}>Fit gain</strong> is the average change in your fit score over your top {n} matches when the skill is added to your CV and each job is re-scored.</p>
            <p><strong style={{ fontWeight: 500, color: "var(--ink)" }}>Demand</strong> counts how many of those jobs name the skill.</p>
            <p>Gains are small by design: the fit model weighs wording, job family and experience too, not skills alone.</p>
            <p>The plan updates when you add or remove skills on the <Link className="link" href="/start">upload page</Link>. &quot;Mark as learning&quot; is saved in this browser tab only.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Measure({ label, value, text, color, textClass = "" }: { label: string; value: number; text: string; color: string; textClass?: string }) {
  return (
    <div className="row" style={{ gap: 16, margin: "6px 0" }}>
      <span className="small muted" style={{ width: 90 }}>{label}</span>
      <div style={{ flex: 1, height: 3, background: "var(--rule)", position: "relative" }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${Math.max(2, value * 100)}%`, background: color }} />
      </div>
      <span className={`mono small ${textClass}`} style={{ width: 200, textAlign: "right" }}>{text}</span>
    </div>
  );
}
