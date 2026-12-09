"use client";
// Plate 04: the few seconds of scoring, shown as a survey log while the four
// result requests run in parallel. Then on to the overview.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ErrorLine, NeedsCV } from "@/components/ui";
import { api } from "@/lib/api";
import { useMap, useMatches, useMoves, usePlan, useProfile } from "@/lib/results";
import { useStore } from "@/lib/store";

export default function Analyzing() {
  const router = useRouter();
  const { ready, session, skills } = useStore();
  const map = useMap();
  const profile = useProfile();
  const matches = useMatches();
  const plan = usePlan();
  const moves = useMoves();
  const [jobs, setJobs] = useState<number | null>(null);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    api.health().then((h) => setJobs(h.jobs), () => {});
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, []);

  const steps = [
    { text: "READING YOUR CV", done: !!session.parsed },
    { text: `MATCHING ${skills.length} SKILLS`, done: !!session.parsed },
    { text: "PLACING YOU AMONG 910 OCCUPATIONS", done: !!profile.data && !!map.data },
    { text: `SCORING ${jobs ?? "THE"} LIVE JOBS`, done: !!matches.data },
    { text: "FINDING THE SKILLS THAT HELP MOST", done: !!plan.data && !!moves.data },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const current = steps.findIndex((s) => !s.done);
  const error = profile.error || matches.error || plan.error || moves.error || map.error;
  const allDone = doneCount === steps.length;

  useEffect(() => {
    if (!allDone) return;
    const t = setTimeout(() => router.replace("/results"), 600);
    return () => clearTimeout(t);
  }, [allDone, router]);

  if (ready && !session.parsed) return <NeedsCV page="PLATE 04 — SURVEY" />;

  const retry = () => [profile, matches, plan, moves, map].forEach((r) => r.error && r.retry());

  return (
    <div className="wrap page" style={{ maxWidth: 900, textAlign: "center" }}>
      <p className="kicker">PLATE 04 — SURVEY IN PROGRESS</p>
      <h1 className="h1">Drawing your map.</h1>

      <div className="plate" style={{ margin: "40px 0 28px" }}>
        <svg viewBox="0 0 800 420" style={{ display: "block", width: "100%" }} aria-hidden>
          {Array.from({ length: 9 }, (_, k) => (
            <ellipse key={k} className="draw-in" style={{ animationDelay: `${k * 0.25}s` }}
              cx={250 + (k % 3) * 150} cy={150 + Math.floor(k / 3) * 60}
              rx={40 + k * 14} ry={26 + k * 9} fill="none" stroke="var(--ink)" strokeWidth={0.8} opacity={0.7} />
          ))}
          {Array.from({ length: 70 }, (_, k) => {
            const a = k * 2.4, r = 20 + (k * 37) % 150;
            return <circle key={k} className="dot-in" style={{ animationDelay: `${0.5 + (k % 20) * 0.08}s` }}
              cx={400 + Math.cos(a) * r * 1.6} cy={210 + Math.sin(a) * r * 0.9} r={2.2} fill="var(--ink)" />;
          })}
        </svg>
      </div>

      <div style={{ textAlign: "left" }}>
        <div style={{ position: "relative", height: 8, background: "var(--rule)" }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(doneCount / steps.length) * 100}%`, background: "var(--ink)", transition: "width 300ms ease-out" }} />
        </div>
        <p className="mono tiny" style={{ marginTop: 8 }}>{Math.round((doneCount / steps.length) * 100)}% COMPLETE</p>

        <ol className="mono" style={{ listStyle: "none", padding: 0, margin: "24px 0", fontSize: 15 }} aria-live="polite">
          {steps.map((s, k) => (
            <li key={s.text} className="row" style={{ gap: 0, margin: "10px 0", color: s.done || k === current ? "var(--ink)" : "var(--ink-3)", fontWeight: k === current ? 500 : 400 }}>
              <span style={{ width: 44 }} className="faint">0{k + 1}</span>
              <span>{k === 2 && slow && !s.done && !profile.data ? "CONNECTING TO THE SERVER" : s.text}</span>
              <span className="leader" />
              {s.done ? <span className="c-have">DONE ✓</span> : k === current ? <span className="cursor">█</span> : <span>PENDING</span>}
            </li>
          ))}
        </ol>
        {error ? <ErrorLine message={error} retry={retry} /> : (
          <p className="small muted">Tip: on a job&apos;s page, switch missing skills on to see how your score would change.</p>
        )}
      </div>
    </div>
  );
}
