"use client";
// Plate 03: 12 self-ratings that fine-tune the user's place on the career map (D7).
// The questions are the ratings that best separate the GMM's career families.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AtlasMap from "@/components/AtlasMap";
import { BlendBar } from "@/components/charts";
import { ErrorLine, Loading, NeedsCV, StepLine } from "@/components/ui";
import { two } from "@/lib/format";
import { useMap, useProfile, useQuiz } from "@/lib/results";
import { useStore } from "@/lib/store";

export default function QuizPage() {
  const router = useRouter();
  const { ready, session, update } = useStore();
  const quiz = useQuiz();
  const profile = useProfile();
  const map = useMap();
  const [i, setI] = useState(0);
  // The pin follows the last profile we received, so it doesn't jump back while loading.
  const [shown, setShown] = useState(profile.data);
  if (profile.data && profile.data !== shown) setShown(profile.data);

  const items = quiz.data?.items ?? [];
  const item = items[i];
  const prefill = shown?.quiz_prefill ?? {};
  const fromCv = item ? prefill[item.id] : undefined;
  const value = item ? session.quiz[item.id] ?? fromCv : undefined;

  const answer = (v: number) => item && update({ quiz: { ...session.quiz, [item.id]: v } });

  // Keeping the "from your CV" value stores nothing: the CV's own (unrounded)
  // estimate is then used for that rating, which is more precise than 1-5.
  function next() {
    if (!item) return;
    if (i < items.length - 1) setI(i + 1);
    else finish();
  }
  function finish() {
    update({ quizDone: true });
    router.push("/analyzing");
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      if (e.key >= "1" && e.key <= "5") answer(Number(e.key));
      if (e.key === "Enter") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (ready && !session.parsed) return <NeedsCV page="PLATE 03 — CALIBRATION" />;

  return (
    <div>
      <div className="grid-quiz wrap" style={{ minHeight: "calc(100vh - 72px - 96px)" }}>
        <section style={{ padding: "56px 48px 40px 0" }}>
          <p className="kicker">PLATE 03 — CALIBRATION</p>
          {quiz.error ? <ErrorLine message={quiz.error} retry={quiz.retry} /> : !item ? <Loading label="Loading the questions" /> : (
            <>
              <p className="mono" style={{ fontSize: 22, margin: "8px 0 14px" }}>QUESTION {two(i + 1)} / {items.length}</p>
              <Progress done={i + 1} total={items.length} />
              <StepLine step={2} />
              <div style={{ borderTop: "1px solid var(--rule)", marginTop: 28, paddingTop: 28 }}>
                <p className="label">{item.kind === "skill" ? "Skill" : "Knowledge area"} · {item.name}</p>
                <h1 className="h1" style={{ fontSize: "clamp(36px, 3.8vw, 58px)", maxWidth: "18ch" }}>{item.question}</h1>
                <Scale value={value} fromCv={fromCv} labels={quiz.data!.scale} onPick={answer} />
              </div>
            </>
          )}
        </section>

        <aside style={{ padding: "56px 0 40px 48px", borderLeft: "1px solid var(--rule)" }}>
          <p className="kicker">FIG. 3 — WHERE YOUR ANSWERS PLACE YOU</p>
          {map.data ? (
            <AtlasMap data={map.data} height={820} you={shown?.xy ?? null} labels="top" compass={false}
              topFamilies={shown?.families.slice(0, 3).map((f) => f.id) ?? []}
              ariaLabel="Your position on the career map, updated after each answer" />
          ) : <div className="plate skeleton" style={{ aspectRatio: "1000/820" }} />}
          <div style={{ marginTop: 18 }}>
            {shown && <BlendBar families={shown.families} />}
            {profile.error && <ErrorLine message={profile.error} retry={profile.retry} />}
          </div>
        </aside>
      </div>

      <div style={{ borderTop: "1px solid var(--rule)" }}>
        <div className="wrap spread" style={{ padding: "22px var(--gutter)", alignItems: "center" }}>
          <div className="row" style={{ gap: 32 }}>
            {i > 0 ? <button className="link-quiet mono" style={{ background: "none", border: 0, cursor: "pointer" }} onClick={() => setI(i - 1)}>← Previous</button>
              : <Link href="/start" className="link-quiet mono">← Skills</Link>}
            <button className="mono faint" style={{ background: "none", border: 0, cursor: "pointer" }} onClick={finish}>Skip the rest</button>
          </div>
          <button className="btn" onClick={next} disabled={!item}>{i === items.length - 1 ? "See my results →" : "Next →"}</button>
        </div>
      </div>
    </div>
  );
}

function Progress({ done, total }: { done: number; total: number }) {
  return (
    <div aria-hidden>
      <div style={{ position: "relative", height: 14 }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 6, height: 1, background: "var(--ink)" }} />
        <div style={{ position: "absolute", left: 0, width: `${(done / total) * 100}%`, top: 3, height: 7, background: "var(--ink)", transition: "width 250ms ease-out" }} />
        {Array.from({ length: total + 1 }, (_, k) => (
          <div key={k} style={{ position: "absolute", left: `${(k / total) * 100}%`, top: 0, height: 14, width: 1, background: "var(--ink)" }} />
        ))}
      </div>
    </div>
  );
}

/** The five-point answer scale drawn as a ruler. */
function Scale({ value, fromCv, labels, onPick }: {
  value?: number; fromCv?: number; labels: string[]; onPick: (v: number) => void;
}) {
  const x = (v: number) => ((v - 1) / 4) * 100;
  return (
    <div role="radiogroup" aria-label="Your answer, 1 None to 5 Expert" style={{ marginTop: 44, position: "relative", padding: "0 6px" }}>
      <div style={{ position: "relative", height: 90 }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 54, height: 1.5, background: "var(--ink)" }} />
        {Array.from({ length: 41 }, (_, k) => (
          <div key={k} aria-hidden style={{
            position: "absolute", left: `${(k / 40) * 100}%`, top: k % 10 === 0 ? 38 : k % 5 === 0 ? 44 : 48,
            height: k % 10 === 0 ? 34 : k % 5 === 0 ? 20 : 12, width: k % 10 === 0 ? 2 : 1, background: "var(--ink)",
          }} />
        ))}
        {[1, 2, 3, 4, 5].map((v) => (
          <button
            key={v} role="radio" aria-checked={value === v} aria-label={`${v} ${labels[v - 1]}`}
            onClick={() => onPick(v)}
            style={{
              position: "absolute", left: `${x(v)}%`, transform: "translateX(-50%)", top: 0, width: 64, height: 90,
              background: "none", border: 0, cursor: "pointer", padding: 0,
            }}
          >
            <span className="mono" style={{ fontSize: 22, position: "absolute", top: 0, left: 0, right: 0, textAlign: "center" }}>{v}</span>
          </button>
        ))}
        {fromCv !== undefined && (
          <div aria-hidden style={{ position: "absolute", left: `${x(fromCv)}%`, top: 74, transform: "translateX(-7px)", display: "flex", gap: 6, alignItems: "center", whiteSpace: "nowrap" }}>
            <span style={{ width: 12, height: 12, borderRadius: "50%", border: "2px solid var(--ink)", background: "var(--paper)" }} />
            <span className="mono tiny muted">FROM YOUR CV</span>
          </div>
        )}
        {value !== undefined && (
          <div aria-hidden style={{ position: "absolute", left: `${x(value)}%`, top: 42, transform: "translateX(-50%)", transition: "left 200ms ease-out", pointerEvents: "none" }}>
            <div className="c-you small" style={{ position: "absolute", top: -22, left: "50%", transform: "translateX(-50%)" }}>You</div>
            <div style={{ width: 26, height: 26, borderRadius: "50%", background: "var(--you)" }} />
          </div>
        )}
      </div>
      <div style={{ position: "relative", height: 30, marginTop: 24 }} className="mono">
        {labels.map((l, k) => (
          <span key={l} style={{ position: "absolute", left: `${x(k + 1)}%`, transform: k === 0 ? "none" : k === 4 ? "translateX(-100%)" : "translateX(-50%)" }}>{l}</span>
        ))}
      </div>
    </div>
  );
}
