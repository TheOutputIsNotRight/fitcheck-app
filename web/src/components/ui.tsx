"use client";
// Small building blocks used across the pages.
import Link from "next/link";
import { BAND_LABEL, band, pct } from "@/lib/format";

export function PlateHead({ plate, title, kicker, children, right }: {
  plate: string; title: React.ReactNode; kicker?: string; children?: React.ReactNode; right?: React.ReactNode;
}) {
  return (
    <div className="spread" style={{ alignItems: "flex-end", marginBottom: 40, flexWrap: "wrap" }}>
      <div>
        <p className="kicker">PLATE {plate} — {kicker}</p>
        <h1 className="h1">{title}</h1>
        {children && <p className="lede">{children}</p>}
      </div>
      {right && <div style={{ textAlign: "right" }}>{right}</div>}
    </div>
  );
}

export function StepLine({ step }: { step: 1 | 2 | 3 }) {
  const steps = ["UPLOAD", "QUIZ", "RESULTS"];
  return (
    <p className="mono" style={{ fontSize: 15, letterSpacing: "0.04em", margin: "28px 0 0" }} aria-label={`Step ${step} of 3`}>
      {steps.map((s, i) => (
        <span key={s}>
          {i > 0 && <span className="faint"> — </span>}
          <span style={i + 1 === step ? { borderBottom: "2px solid var(--ink)", paddingBottom: 4 } : { color: "var(--ink-3)" }}>
            0{i + 1} {s}
          </span>
        </span>
      ))}
    </p>
  );
}

export function Switch({ checked, onChange, label, hideLabel }: {
  checked: boolean; onChange: (v: boolean) => void; label: string; hideLabel?: boolean;
}) {
  return (
    <label className="switch">
      {!hideLabel && <span>{label}</span>}
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
      <span className="track" aria-hidden />
    </label>
  );
}

/** A skill as a tag: ✓ green when you have it, ✗ plum dashed when missing. */
export function SkillTag({ name, state = "have", onRemove, note }: {
  name: string; state?: "have" | "missing" | "plain" | "added"; onRemove?: () => void; note?: string;
}) {
  const cls = state === "added" ? "have added" : state;
  return (
    <span className={`tag ${cls}`} title={note}>
      {(state === "have" || state === "added") && <span className="mark" aria-label="have">✓</span>}
      {state === "missing" && <span aria-label="missing">✗</span>}
      {name}
      {state === "added" && <span className="mono tiny faint">ADDED</span>}
      {onRemove && <button onClick={onRemove} aria-label={`Remove ${name}`}>×</button>}
    </span>
  );
}

/** Big serif percentage with the band word underneath. */
export function FitFigure({ p, size = 44 }: { p: number; size?: number }) {
  const b = band(p);
  return (
    <div style={{ minWidth: size * 2 }}>
      <div className="num" style={{ fontSize: size, lineHeight: 1 }}>{pct(p)}</div>
      <div className={`mono band-${b}`} style={{ fontSize: 12, letterSpacing: "0.08em", marginTop: 8 }}>
        {BAND_LABEL[b].toUpperCase()}
      </div>
    </div>
  );
}

/** Thin ruler with a tick at the fit value (0–60% scale). */
export function MiniRuler({ p }: { p: number }) {
  const b = band(p);
  const x = Math.min(1, p / 0.6) * 100;
  const color = b === "strong" ? "var(--have)" : b === "possible" ? "var(--partial)" : "var(--ink-3)";
  return (
    <div style={{ position: "relative", height: 10, minWidth: 120 }} aria-hidden>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 1, background: "var(--rule-2)" }} />
      <div style={{ position: "absolute", left: 0, width: `${x}%`, bottom: 0, height: 2, background: color }} />
      <div style={{ position: "absolute", left: `${x}%`, bottom: 0, width: 1.5, height: 10, background: color }} />
    </div>
  );
}

export function Loading({ lines = 3, label = "Loading" }: { lines?: number; label?: string }) {
  return (
    <div aria-busy="true" aria-label={label}>
      <p className="label">{label}…</p>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="skeleton" style={{ height: 18, margin: "14px 0", width: `${90 - i * 12}%` }} />
      ))}
    </div>
  );
}

export function ErrorLine({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="error-line" role="alert">
      <span>{message}</span>
      {retry && <button className="link" onClick={retry}>Retry</button>}
    </div>
  );
}

/** Shown on result pages when there is no analysis in this tab yet. */
export function NeedsCV({ page }: { page: string }) {
  return (
    <div className="wrap page">
      <p className="kicker">{page}</p>
      <h1 className="h1">Upload a CV to see this page.</h1>
      <p className="lede">Your results are worked out from your CV and a 12-question quiz. Nothing is stored.</p>
      <div className="row" style={{ gap: 28, marginTop: 36 }}>
        <Link href="/start" className="btn">Upload your CV →</Link>
        <Link href="/start?sample=1" className="link">or try a sample CV</Link>
      </div>
    </div>
  );
}
