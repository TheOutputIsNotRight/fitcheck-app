"use client";
// The career atlas: every O*NET occupation as an ink dot at its t-SNE position,
// each career family (GMM cluster) drawn as contour lines of its dots' density,
// and the user as the vermilion "You" pin. Used full-size on /map and as an inset
// on the landing, quiz, overview and career-moves pages.

import { contourDensity } from "d3-contour";
import { geoPath } from "d3-geo";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CareerMapData, MapOccupation } from "@/lib/api";

const W = 1000;
const PAD = 40;           // inner margin of the plate
const FRAME = 26;         // outer margin holding the A–H / 1–6 references
const LEVELS = [0.06, 0.22, 0.45, 0.7];   // contour heights, as fractions of a family's peak density

type Props = {
  data: CareerMapData;
  height?: number;                     // viewBox height (width is always 1000)
  you?: [number, number] | null;       // user's position in map coordinates
  topFamilies?: number[];              // the user's top families, in order (darker contours, numerals)
  highlight?: number | null;           // a family chosen in the legend
  mode?: "gmm" | "kmeans";
  labels?: "all" | "top" | "none";
  dots?: boolean;
  selected?: string | null;            // occupation code shown with a ring
  target?: string | null;              // occupation joined to "You" by a dashed line
  labelled?: string[];                 // occupation codes labelled with leader lines
  youNote?: string;                    // short note on a dashed leader from the pin
  focus?: [number, number][];          // zoom the initial view onto these points
  interactive?: boolean;               // wheel zoom, drag pan, hover, click
  frame?: boolean;                     // A–H / 1–6 plate references
  compass?: boolean;
  onSelect?: (o: MapOccupation) => void;
  flyTo?: string | null;               // occupation code to centre on
  ariaLabel?: string;
};

type View = { k: number; tx: number; ty: number };

function wrapLabel(name: string, max = 16): string[] {
  const words = name.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > max && line) {
      lines.push(line);
      line = w;
    } else line = (line + " " + w).trim();
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

export default function AtlasMap({
  data, height = 760, you = null, topFamilies = [], highlight = null, mode = "gmm", labels = "all",
  dots = true, selected = null, target = null, labelled = [], youNote, focus, interactive = false,
  frame = true, compass = true, onSelect, flyTo = null, ariaLabel = "Career map",
}: Props) {
  const H = height;
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<MapOccupation | null>(null);

  // ---- data -> screen coordinates (y points up on the map, down in SVG)
  const scale = useMemo(() => {
    const xs = data.occupations.map((o) => o.x);
    const ys = data.occupations.map((o) => o.y);
    const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
    const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
    const inner = { l: FRAME + PAD, r: W - FRAME - PAD, t: FRAME + PAD, b: H - FRAME - PAD };
    const s = Math.min((inner.r - inner.l) / (x1 - x0), (inner.b - inner.t) / (y1 - y0));
    const ox = (inner.l + inner.r) / 2 - ((x0 + x1) / 2) * s;
    const oy = (inner.t + inner.b) / 2 + ((y0 + y1) / 2) * s;
    return (x: number, y: number): [number, number] => [ox + x * s, oy - y * s];
  }, [data, H]);

  const points = useMemo(
    () => data.occupations.map((o) => ({ o, p: scale(o.x, o.y) })),
    [data, scale],
  );

  // ---- contours: one kernel-density estimate per group of dots
  const contours = useMemo(() => {
    const groups = new Map<number, [number, number][]>();
    for (const { o, p } of points) {
      const g = mode === "gmm" ? o.family_id : o.kmeans_id;
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g)!.push(p);
    }
    const path = geoPath();
    const out: { group: number; level: number; d: string }[] = [];
    for (const [group, pts] of groups) {
      if (pts.length < 3) continue;
      const density = contourDensity<[number, number]>()
        .x((d) => d[0]).y((d) => d[1]).size([W, H]).cellSize(4).bandwidth(18);
      // contours(pts) gives a function: threshold -> contour, plus the peak density (.max)
      const contourAt = (density as unknown as {
        contours: (d: [number, number][]) => ((v: number) => GeoJSON.MultiPolygon) & { max: number };
      }).contours(pts);
      // draw each family at the same fractions of its own peak, so small and large families both show
      LEVELS.forEach((f, level) => out.push({ group, level, d: path(contourAt(f * contourAt.max)) ?? "" }));
    }
    return out;
  }, [points, mode, H]);

  const familyCentres = useMemo(
    () => data.families.map((f) => ({ f, p: scale(f.x, f.y) })),
    [data, scale],
  );

  // ---- view: zoom and pan
  const initial = useMemo<View>(() => {
    if (!focus || !focus.length) return { k: 1, tx: 0, ty: 0 };
    const ps = focus.map(([x, y]) => scale(x, y));
    const xs = ps.map((p) => p[0]);
    const ys = ps.map((p) => p[1]);
    const bw = Math.max(160, Math.max(...xs) - Math.min(...xs) + 220);
    const bh = Math.max(160, Math.max(...ys) - Math.min(...ys) + 220);
    const k = Math.min(3, W / bw, H / bh);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    return { k, tx: W / 2 - cx * k, ty: H / 2 - cy * k };
  }, [focus, scale, H]);
  const [view, setView] = useState<View>(initial);
  const [lastInitial, setLastInitial] = useState(initial);
  if (lastInitial !== initial) {              // reset the view when the focus changes
    setLastInitial(initial);
    setView(initial);
  }

  const zoomAt = useCallback((factor: number, px = W / 2, py = H / 2) => {
    setView((v) => {
      const k = Math.min(8, Math.max(1, v.k * factor));
      if (k === 1) return { k: 1, tx: 0, ty: 0 };
      return { k, tx: px - (px - v.tx) * (k / v.k), ty: py - (py - v.ty) * (k / v.k) };
    });
  }, [H]);

  const toSvg = useCallback((clientX: number, clientY: number): [number, number] => {
    const svg = svgRef.current;
    if (!svg) return [0, 0];
    const r = svg.getBoundingClientRect();
    return [((clientX - r.left) / r.width) * W, ((clientY - r.top) / r.height) * H];
  }, [H]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !interactive) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const [px, py] = toSvg(e.clientX, e.clientY);
      zoomAt(e.deltaY < 0 ? 1.2 : 1 / 1.2, px, py);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [interactive, toSvg, zoomAt]);

  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (!interactive) return;
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !svgRef.current) return;
    const r = svgRef.current.getBoundingClientRect();
    const dx = ((e.clientX - d.x) / r.width) * W;
    const dy = ((e.clientY - d.y) / r.height) * H;
    if (Math.abs(dx) + Math.abs(dy) > 2) d.moved = true;
    d.x = e.clientX;
    d.y = e.clientY;
    if (d.moved) setView((v) => (v.k === 1 ? v : { ...v, tx: v.tx + dx, ty: v.ty + dy }));
  };
  const onPointerUp = () => {
    setTimeout(() => (drag.current = null), 0);
  };

  useEffect(() => {
    if (!flyTo) return;
    const hit = points.find((p) => p.o.code === flyTo);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- move the view when a search picks an occupation
    if (hit) setView({ k: 3, tx: W / 2 - hit.p[0] * 3, ty: H / 2 - hit.p[1] * 3 });
  }, [flyTo, points, H]);

  // ---- styling helpers
  const k = view.k;
  const rank = (g: number) => (mode === "gmm" ? topFamilies.indexOf(g) : -1);
  const dim = (g: number) => highlight !== null && g !== highlight;
  const youPt = you ? scale(you[0], you[1]) : null;
  const targetPt = target ? points.find((p) => p.o.code === target) : null;
  const labelledPts = labelled.map((c) => points.find((p) => p.o.code === c)).filter(Boolean) as typeof points;
  const ticks = 8;
  const rows = Math.max(1, Math.round(ticks * (H / W)));

  return (
    <div className="plate" style={{ padding: 5 }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={ariaLabel}
        style={{ display: "block", width: "100%", height: "auto", cursor: interactive ? (k > 1 ? "grab" : "default") : "default", touchAction: interactive ? "none" : "auto" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={() => { drag.current = null; setHover(null); }}
      >
        <defs>
          <clipPath id="atlas-clip"><rect x={FRAME} y={FRAME} width={W - 2 * FRAME} height={H - 2 * FRAME} /></clipPath>
        </defs>

        {/* frame with plate references */}
        {frame && (
          <g className="mono" fontSize={12} fill="var(--ink-2)" aria-hidden>
            <rect x={FRAME} y={FRAME} width={W - 2 * FRAME} height={H - 2 * FRAME} fill="none" stroke="var(--ink)" strokeWidth={1} />
            {Array.from({ length: ticks }, (_, i) => {
              const x = FRAME + ((i + 0.5) * (W - 2 * FRAME)) / ticks;
              const letter = String.fromCharCode(65 + i);
              return (
                <g key={i}>
                  <text x={x} y={FRAME - 9} textAnchor="middle">{letter}</text>
                  <text x={x} y={H - FRAME + 19} textAnchor="middle">{letter}</text>
                  <line x1={FRAME + (i * (W - 2 * FRAME)) / ticks} x2={FRAME + (i * (W - 2 * FRAME)) / ticks} y1={FRAME} y2={FRAME + 7} stroke="var(--ink)" />
                </g>
              );
            })}
            {Array.from({ length: rows }, (_, i) => {
              const y = FRAME + ((i + 0.5) * (H - 2 * FRAME)) / rows;
              return (
                <g key={i}>
                  <text x={FRAME / 2} y={y + 4} textAnchor="middle">{i + 1}</text>
                  <text x={W - FRAME / 2} y={y + 4} textAnchor="middle">{i + 1}</text>
                </g>
              );
            })}
          </g>
        )}

        <g clipPath="url(#atlas-clip)">
          <g transform={`translate(${view.tx} ${view.ty}) scale(${k})`}>
            {/* contour lines */}
            <g fill="none">
              {contours.map((c, i) => {
                const r = rank(c.group);
                const strong = r >= 0 || highlight === c.group;
                const outer = c.level === 0;
                // the user's families get all levels; the rest only the outline (K-means: outline only)
                if ((mode === "kmeans" || !strong) && c.level > 0) return null;
                return (
                  <path
                    key={i}
                    d={c.d}
                    stroke={strong ? "var(--ink)" : "var(--ink-3)"}
                    strokeWidth={(strong ? (outer ? 1.3 : 0.9) : outer ? 0.8 : 0.5) / k}
                    strokeDasharray={strong || mode === "kmeans" ? undefined : `${3 / k} ${2.5 / k}`}
                    opacity={dim(c.group) ? 0.25 : strong ? 0.95 : 0.75}
                  />
                );
              })}
            </g>

            {/* occupations: filled = the GMM is sure of the family (≥ 80%), hollow = unsure */}
            {dots && (
              <g>
                {points.map(({ o, p }) => {
                  const g = mode === "gmm" ? o.family_id : o.kmeans_id;
                  const sure = o.prob >= 0.8;
                  const faded = dim(g);
                  return (
                    <g key={o.code}>
                      <circle
                        cx={p[0]} cy={p[1]} r={2.3 / Math.sqrt(k)}
                        fill={sure ? "var(--ink)" : "var(--paper)"}
                        stroke="var(--ink)" strokeWidth={sure ? 0 : 0.9 / Math.sqrt(k)}
                        opacity={faded ? 0.2 : rank(g) >= 0 || highlight === g ? 0.95 : 0.6}
                      />
                      {interactive && (
                        <circle
                          cx={p[0]} cy={p[1]} r={7 / k} fill="transparent"
                          style={{ cursor: "pointer" }}
                          onPointerEnter={() => setHover(o)}
                          onPointerLeave={() => setHover((h) => (h === o ? null : h))}
                          onClick={() => { if (!drag.current?.moved) onSelect?.(o); }}
                        >
                          <title>{o.title}</title>
                        </circle>
                      )}
                    </g>
                  );
                })}
              </g>
            )}

            {/* family names */}
            {mode === "gmm" && labels !== "none" && (
              <g style={{ fontFamily: "var(--serif)", fontStyle: "italic", pointerEvents: "none" }}>
                {familyCentres.map(({ f, p }) => {
                  const r = rank(f.id);
                  if (labels === "top" && r < 0) return null;
                  const strong = r >= 0 || highlight === f.id;
                  const lines = wrapLabel(f.name);
                  const fs = (strong ? 19 : 15) / Math.sqrt(k);
                  return (
                    <g key={f.id} opacity={dim(f.id) ? 0.3 : 1}>
                      <text
                        x={p[0]} y={p[1] - ((lines.length - 1) * fs * 1.1) / 2}
                        textAnchor="middle" fontSize={fs}
                        fill={strong ? "var(--ink)" : "var(--ink-2)"}
                        stroke="var(--paper)" strokeWidth={4 / k} paintOrder="stroke"
                      >
                        {lines.map((l, i) => <tspan key={i} x={p[0]} dy={i ? fs * 1.1 : 0}>{l}</tspan>)}
                      </text>
                      {r >= 0 && (
                        <text
                          x={p[0]} y={p[1] - ((lines.length + 1) * fs * 1.1) / 2 - 2}
                          textAnchor="middle" fontSize={fs * 0.9} className="mono" style={{ fontStyle: "normal", fontFamily: "var(--mono)" }}
                          fill="var(--ink)" stroke="var(--paper)" strokeWidth={4 / k} paintOrder="stroke"
                        >
                          {r + 1}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            )}

            {/* labelled occupations (nearest to you) */}
            {labelledPts.map(({ o, p }, i) => {
              const lx = p[0] + (i % 2 ? -70 : 70) / k;
              const ly = p[1] - (28 + i * 14) / k;
              return (
                <g key={o.code} style={{ pointerEvents: "none" }}>
                  <line x1={p[0]} y1={p[1]} x2={lx} y2={ly} stroke="var(--ink)" strokeWidth={0.7 / k} />
                  <circle cx={p[0]} cy={p[1]} r={3.5 / k} fill="none" stroke="var(--ink)" strokeWidth={1 / k} />
                  <text x={lx + (i % 2 ? -4 : 4) / k} y={ly + 4 / k} fontSize={13 / k} textAnchor={i % 2 ? "end" : "start"}
                    fill="var(--ink)" stroke="var(--paper)" strokeWidth={3 / k} paintOrder="stroke">{o.title}</text>
                </g>
              );
            })}

            {/* selected occupation ring */}
            {selected && (() => {
              const s = points.find((p) => p.o.code === selected);
              return s ? <circle cx={s.p[0]} cy={s.p[1]} r={8 / k} fill="none" stroke="var(--ink)" strokeWidth={1.5 / k} /> : null;
            })()}

            {/* dashed route from you to a target occupation */}
            {youPt && targetPt && (
              <g>
                <line x1={youPt[0]} y1={youPt[1]} x2={targetPt.p[0]} y2={targetPt.p[1]}
                  stroke="var(--you)" strokeWidth={1.4 / k} strokeDasharray={`${5 / k} ${4 / k}`} />
                <circle cx={targetPt.p[0]} cy={targetPt.p[1]} r={5 / k} fill="var(--ink)" />
              </g>
            )}

            {/* You */}
            {youPt && (
              <g className="pin-drop" style={{ pointerEvents: "none" }}>
                {youNote && (
                  <g>
                    <path d={`M${youPt[0]} ${youPt[1] - 24 / k} l${40 / k} ${-40 / k} h${14 / k}`} fill="none"
                      stroke="var(--you)" strokeWidth={1 / k} strokeDasharray={`${3 / k} ${3 / k}`} />
                    <text x={youPt[0] + 58 / k} y={youPt[1] - 60 / k} fontSize={14 / k} fill="var(--you)"
                      style={{ fontFamily: "var(--mono)" }} stroke="var(--paper)" strokeWidth={3 / k} paintOrder="stroke">{youNote}</text>
                  </g>
                )}
                <g transform={`translate(${youPt[0]} ${youPt[1]}) scale(${1 / k})`}>
                  <path d="M0 0 C-3 -8 -11 -13 -11 -21 A11 11 0 1 1 11 -21 C11 -13 3 -8 0 0 Z" fill="var(--you)" />
                  <circle cx={0} cy={-21} r={4} fill="var(--paper)" />
                  <text x={15} y={-14} fontSize={17} fill="var(--you)" stroke="var(--paper)" strokeWidth={3} paintOrder="stroke"
                    style={{ fontFamily: "var(--sans)" }}>You</text>
                </g>
              </g>
            )}
          </g>
        </g>

        {/* compass rose */}
        {compass && (
          <g transform={`translate(${W - FRAME - 46} ${H - FRAME - 50})`} aria-hidden>
            <circle r={20} fill="none" stroke="var(--ink)" strokeWidth={0.8} />
            <path d="M0 -28 L5 0 L0 28 L-5 0 Z" fill="var(--ink)" />
            <path d="M-28 0 L0 -4 L28 0 L0 4 Z" fill="none" stroke="var(--ink)" strokeWidth={0.8} />
            <text y={-33} textAnchor="middle" fontSize={11} style={{ fontFamily: "var(--mono)" }}>N</text>
          </g>
        )}

        {/* hover label */}
        {interactive && hover && (() => {
          const [x, y] = scale(hover.x, hover.y);
          const sx = x * k + view.tx;
          const sy = y * k + view.ty;
          const fam = data.families.find((f) => f.id === hover.family_id)?.name ?? "";
          const w = Math.max(hover.title.length, fam.length) * 7.4 + 24;
          const left = sx + w + 16 > W - FRAME ? sx - w - 12 : sx + 12;
          return (
            <g transform={`translate(${left} ${Math.max(FRAME + 4, sy - 46)})`} style={{ pointerEvents: "none" }}>
              <rect width={w} height={46} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1} />
              <text x={12} y={19} fontSize={14} fill="var(--ink)">{hover.title}</text>
              <text x={12} y={36} fontSize={12} fill="var(--ink-2)" style={{ fontFamily: "var(--serif)", fontStyle: "italic" }}>{fam}</text>
            </g>
          );
        })()}
      </svg>

      {interactive && (
        <div className="row mono no-print" style={{ position: "absolute", top: 14, right: 18, gap: 4, fontSize: 13 }}>
          <button className="tag mono" onClick={() => zoomAt(1 / 1.4)} aria-label="Zoom out">−</button>
          <span className="faint" style={{ minWidth: 48, textAlign: "center" }}>{Math.round(k * 100)}%</span>
          <button className="tag mono" onClick={() => zoomAt(1.4)} aria-label="Zoom in">+</button>
          <button className="tag mono" onClick={() => setView({ k: 1, tx: 0, ty: 0 })}>Reset</button>
        </div>
      )}
    </div>
  );
}
