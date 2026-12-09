// Charts drawn by hand in SVG/CSS, in the atlas style: thin ink marks, hairline
// axes, direct labels, colour only where it carries meaning.

import { band, BAND_LABEL, pct } from "@/lib/format";

const SHADES = ["var(--shade-1)", "var(--shade-2)", "var(--shade-3)", "var(--shade-4)"];

/** The user's career blend: one row per family, big serif %, thin ink bar. */
export function BlendRows({ families, max = 3 }: { families: { name: string; prob: number }[]; max?: number }) {
  const top = families.slice(0, max);
  const other = Math.max(0, 1 - top.reduce((s, f) => s + f.prob, 0));
  return (
    <div>
      {top.map((f, i) => (
        <div key={f.name} style={{ padding: "14px 0 18px", borderBottom: "1px solid var(--rule)" }}>
          <div className="num" style={{ fontSize: 46, lineHeight: 1 }}>{(f.prob * 100).toFixed(1)}%</div>
          <div style={{ margin: "6px 0 10px" }}><span className="mono faint">{i + 1}</span>&nbsp; {f.name}</div>
          <div className="bar" style={{ height: 6 }}><span style={{ width: `${f.prob * 100}%`, background: SHADES[i] }} /></div>
        </div>
      ))}
      {other >= 0.005 && <p className="small muted" style={{ marginTop: 12 }}>Other families {pct(other)}</p>}
    </div>
  );
}

/** One stacked bar for the blend, labels underneath (quiz inset). */
export function BlendBar({ families }: { families: { name: string; prob: number }[] }) {
  const top = families.slice(0, 3);
  return (
    <div>
      <div style={{ display: "flex", height: 14, gap: 2 }} aria-hidden>
        {top.map((f, i) => (
          <div key={f.name} style={{ width: `${f.prob * 100}%`, background: SHADES[i], transition: "width 300ms ease-out" }} />
        ))}
      </div>
      <div className="row mono tiny" style={{ justifyContent: "space-between", marginTop: 8, letterSpacing: "0.04em", flexWrap: "wrap" }}>
        {top.map((f) => (
          <span key={f.name}>{f.name.split(/[,&]/)[0].trim().toUpperCase()} · {pct(f.prob)}</span>
        ))}
      </div>
    </div>
  );
}

/** Dumbbell rows on a 1–5 scale: vermilion = you, ink = the occupation. */
/** compact: label on its own line above the scale (narrow side panels). */
export function Dumbbell({ rows, compact = false }: { rows: { name: string; kind?: string; you: number; them: number }[]; compact?: boolean }) {
  const x = (v: number) => ((Math.min(5, Math.max(1, v)) - 1) / 4) * 100;
  return (
    <div role="table" aria-label="Your rating against the occupation's, 1 to 5">
      <div className="row mono tiny faint" style={{ marginLeft: compact ? 0 : "45%", justifyContent: "space-between" }} aria-hidden>
        {[1, 2, 3, 4, 5].map((n) => <span key={n}>{n}</span>)}
      </div>
      {rows.map((r, i) => (
        <div key={r.name} role="row" className="row" style={{ padding: "9px 0", borderBottom: "1px solid var(--rule)", gap: compact ? 6 : 0, flexWrap: compact ? "wrap" : "nowrap" }}>
          <div role="cell" style={{ width: compact ? "100%" : "45%", paddingRight: 12, fontSize: compact ? 14 : 15 }}>
            <span className="mono faint tiny">{String(i + 1).padStart(2, "0")}.</span> {r.name}
            {r.kind && <span className="mono tiny faint"> {r.kind === "skill" ? "SKILL" : "KNOWLEDGE"}</span>}
          </div>
          <div role="cell" style={{ flex: 1, minWidth: compact ? "100%" : 0, position: "relative", height: 14 }}
            aria-label={`you ${r.you.toFixed(1)}, occupation ${r.them.toFixed(1)}`}>
            <div style={{ position: "absolute", left: 0, right: 0, top: 7, height: 1, background: "var(--rule)" }} />
            <div style={{
              position: "absolute", top: 6.5, height: 0, borderTop: "1.5px dashed var(--ink-2)",
              left: `${Math.min(x(r.you), x(r.them))}%`, width: `${Math.abs(x(r.them) - x(r.you))}%`,
            }} />
            <Dot left={x(r.you)} color="var(--you)" />
            <Dot left={x(r.them)} color="var(--ink)" />
          </div>
        </div>
      ))}
      <div className="row tiny muted" style={{ gap: 18, marginTop: 10 }}>
        <span><Dot inline color="var(--you)" /> You</span>
        <span><Dot inline color="var(--ink)" /> The occupation</span>
        <span className="faint">Importance, 1–5</span>
      </div>
    </div>
  );
}

function Dot({ left, color, inline }: { left?: number; color: string; inline?: boolean }) {
  const style: React.CSSProperties = inline
    ? { display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: color, verticalAlign: "-1px" }
    : { position: "absolute", left: `calc(${left}% - 6px)`, top: 1, width: 12, height: 12, borderRadius: "50%", background: color, border: "2px solid var(--paper)" };
  return <span style={style} aria-hidden />;
}

/** Diverging bars around a centre line: green right (+) helps, plum left (−) hurts. */
export function Diverging({ rows, unit = "" }: { rows: { label: string; value: number; note?: string }[]; unit?: string }) {
  const max = Math.max(0.05, ...rows.map((r) => Math.abs(r.value)));
  return (
    <div>
      {rows.map((r) => {
        const w = (Math.abs(r.value) / max) * 50;
        const pos = r.value >= 0;
        const tiny = Math.abs(r.value) < 0.005;
        return (
          <div key={r.label} className="row" style={{ padding: "8px 0", gap: 0, alignItems: "center" }}>
            <div style={{ width: "46%", fontSize: 15, paddingRight: 10 }}>
              {r.label}{r.note && <span className="muted small"> · {r.note}</span>}
            </div>
            <div style={{ flex: 1, position: "relative", height: 22 }} aria-hidden>
              <div style={{ position: "absolute", left: "50%", top: -8, bottom: -8, width: 1, background: "var(--ink)" }} />
              {!tiny && (
                <div style={{
                  position: "absolute", top: 3, height: 16, background: pos ? "var(--have)" : "var(--missing)",
                  left: pos ? "50%" : `${50 - w}%`, width: `${w}%`,
                }} />
              )}
            </div>
            <div className={`mono small ${tiny ? "faint" : pos ? "c-have" : "c-missing"}`} style={{ width: 64, textAlign: "right" }}>
              {tiny ? "0" : `${pos ? "+" : "−"}${Math.abs(r.value).toFixed(2)}${unit}`}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Horizontal fit scale, 0–60%, with ticks; marks the average pair and the what-if value. */
export function FitScale({ p, average = 0.25, after }: { p: number; average?: number; after?: number | null }) {
  const x = (v: number) => (Math.min(0.6, Math.max(0, v)) / 0.6) * 100;
  const b = band(p);
  const color = b === "strong" ? "var(--have)" : b === "possible" ? "var(--partial)" : "var(--ink-3)";
  const changed = after != null && Math.abs(after - p) >= 0.0005;
  return (
    <div style={{ padding: "8px 0 0" }}>
      <div style={{ position: "relative", height: 150 }}>
        {/* score */}
        <div style={{ position: "absolute", left: `${x(p)}%`, transform: "translateX(-50%)", top: 0, textAlign: "center" }}>
          <div className="num" style={{ fontSize: 64, lineHeight: 1 }}>{pct(p)}</div>
          <div className={`mono band-${b}`} style={{ fontSize: 13, letterSpacing: "0.08em", marginTop: 6 }}>{BAND_LABEL[b].toUpperCase()}</div>
        </div>
        {/* ruler */}
        <div style={{ position: "absolute", left: 0, right: 0, top: 118, height: 1, background: "var(--ink)" }} />
        {Array.from({ length: 61 }, (_, i) => (
          <div key={i} style={{
            position: "absolute", left: `${(i / 60) * 100}%`, top: i % 10 === 0 ? 104 : i % 5 === 0 ? 108 : 112,
            height: i % 10 === 0 ? 14 : i % 5 === 0 ? 10 : 6, width: 1, background: "var(--ink)",
          }} />
        ))}
        <div style={{ position: "absolute", left: `${x(p)}%`, top: 92, height: 26, width: 2, background: color }} />
        <div style={{ position: "absolute", left: `${x(average)}%`, top: 98, height: 36, width: 2, background: "var(--ink)" }} />
        {changed && (
          <>
            <div style={{ position: "absolute", left: `${x(after!)}%`, top: 92, height: 26, width: 2, background: "var(--you)", transition: "left 300ms ease-out" }} />
            <div className="mono small c-you" style={{ position: "absolute", left: `${x(after!)}%`, top: 70, transform: "translateX(-50%)", whiteSpace: "nowrap" }}>
              {after! >= p ? "+" : "−"}{Math.abs((after! - p) * 100).toFixed(1)} pts
            </div>
          </>
        )}
      </div>
      <div style={{ position: "relative", height: 44 }} className="mono tiny muted">
        {[0, 10, 20, 30, 40, 50, 60].map((v) => (
          <span key={v} style={{ position: "absolute", left: `${(v / 60) * 100}%`, transform: "translateX(-50%)" }}>{v}%</span>
        ))}
        <span style={{ position: "absolute", left: `${x(average)}%`, top: 20, transform: "translateX(-50%)", whiteSpace: "nowrap", color: "var(--ink)" }}>
          Average pair {pct(average)}
        </span>
      </div>
    </div>
  );
}

/** Simple line chart (one or two series on one axis) for the methods page. */
export function LineChart({
  series, xLabel, yLabel, marker, height = 220, yFormat = (v: number) => String(v),
}: {
  series: { name: string; color: string; points: [number, number][]; dashed?: boolean }[];
  xLabel: string; yLabel: string; marker?: { x: number; label: string }; height?: number; yFormat?: (v: number) => string;
}) {
  const W = 520, H = height, L = 64, R = 16, T = 14, B = 40;
  const all = series.flatMap((s) => s.points);
  const [x0, x1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))];
  let [y0, y1] = [Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
  const padY = (y1 - y0) * 0.08 || 1;
  y0 -= padY; y1 += padY;
  const sx = (x: number) => L + ((x - x0) / (x1 - x0)) * (W - L - R);
  const sy = (y: number) => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
  const yTicks = Array.from({ length: 4 }, (_, i) => y0 + padY + ((y1 - y0 - 2 * padY) * i) / 3);
  const xTicks = Array.from({ length: 5 }, (_, i) => Math.round(x0 + ((x1 - x0) * i) / 4));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }} role="img" aria-label={`${yLabel} by ${xLabel}`}>
      {yTicks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={sy(v)} y2={sy(v)} stroke="var(--rule)" />
          <text x={L - 8} y={sy(v) + 4} textAnchor="end" fontSize={11} fill="var(--ink-2)" style={{ fontFamily: "var(--mono)" }}>{yFormat(v)}</text>
        </g>
      ))}
      <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="var(--ink)" />
      {xTicks.map((v) => (
        <text key={v} x={sx(v)} y={H - B + 16} textAnchor="middle" fontSize={11} fill="var(--ink-2)" style={{ fontFamily: "var(--mono)" }}>{v}</text>
      ))}
      <text x={(L + W - R) / 2} y={H - 4} textAnchor="middle" fontSize={11} fill="var(--ink-2)" style={{ fontFamily: "var(--mono)" }}>{xLabel}</text>
      {marker && (
        <g>
          <line x1={sx(marker.x)} x2={sx(marker.x)} y1={T} y2={H - B} stroke="var(--ink)" strokeDasharray="3 3" />
          <text x={sx(marker.x) + 6} y={T + 12} fontSize={12} fill="var(--ink)" style={{ fontFamily: "var(--mono)" }}>{marker.label}</text>
        </g>
      )}
      {series.map((s) => (
        <g key={s.name}>
          <polyline fill="none" stroke={s.color} strokeWidth={2} strokeDasharray={s.dashed ? "6 4" : undefined}
            points={s.points.map(([x, y]) => `${sx(x)},${sy(y)}`).join(" ")} />
          {series.length > 1 && (() => {
            const [lx, ly] = s.points[s.points.length - 1];
            return <text x={sx(lx) - 4} y={sy(ly) - 8} textAnchor="end" fontSize={12} fill="var(--ink)" style={{ fontFamily: "var(--sans)" }}>{s.name}</text>;
          })()}
        </g>
      ))}
    </svg>
  );
}

/** Horizontal bars with direct value labels (one series). */
export function BarRows({ rows, max = 1, format = (v: number) => v.toFixed(2), highlight }: {
  rows: { label: string; value: number }[]; max?: number; format?: (v: number) => string; highlight?: (label: string) => boolean;
}) {
  return (
    <div>
      {rows.map((r) => (
        <div key={r.label} className="row" style={{ gap: 12, padding: "3px 0", fontSize: 13 }}>
          <span style={{ width: "44%", textAlign: "right" }} className={highlight?.(r.label) ? "" : "muted"}>{r.label}</span>
          <div style={{ flex: 1, height: 10, position: "relative" }}>
            <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(r.value / max) * 100}%`, background: "var(--ink)", opacity: highlight?.(r.label) ? 1 : 0.55 }} />
          </div>
          <span className="mono" style={{ width: 40 }}>{format(r.value)}</span>
        </div>
      ))}
    </div>
  );
}
