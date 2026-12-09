"use client";
// Plate 06: the full career atlas. 910 occupations, 21 GMM families, and you.
// Works without a CV too (then there is no pin).
import Link from "next/link";
import { useMemo, useState } from "react";
import AtlasMap from "@/components/AtlasMap";
import { Dumbbell } from "@/components/charts";
import { ErrorLine, Loading, Switch } from "@/components/ui";
import { api, type MapOccupation } from "@/lib/api";
import { JOB_ZONE, pct, two } from "@/lib/format";
import { useMap, useProfile } from "@/lib/results";
import { useStore } from "@/lib/store";
import { useApi } from "@/lib/useApi";

export default function MapPage() {
  const map = useMap();
  const profile = useProfile();
  const { cv } = useStore();
  const [highlight, setHighlight] = useState<number | null>(null);
  const [kmeans, setKmeans] = useState(false);
  const [selected, setSelected] = useState<MapOccupation | null>(null);
  const [query, setQuery] = useState("");
  const [flyTo, setFlyTo] = useState<string | null>(null);

  const p = profile.data;
  const prob = useMemo(() => new Map(p?.families.map((f) => [f.id, f.prob]) ?? []), [p]);
  const families = useMemo(
    () => [...(map.data?.families ?? [])].sort((a, b) => (prob.get(b.id) ?? 0) - (prob.get(a.id) ?? 0) || b.size - a.size),
    [map.data, prob],
  );
  const hits = query.length < 2 ? [] :
    (map.data?.occupations ?? []).filter((o) => o.title.toLowerCase().includes(query.toLowerCase())).slice(0, 8);

  function pick(o: MapOccupation) {
    setSelected(o);
    setFlyTo(o.code);
    setQuery("");
  }

  return (
    <div className="grid-map">
      {/* ------------------------------------------------------------ legend */}
      <aside style={{ padding: "40px 28px 40px var(--gutter)", borderRight: "1px solid var(--rule)" }}>
        <p className="kicker">PLATE 06 — INDEX</p>
        <h2 className="h2" style={{ fontSize: 30 }}>Career families</h2>
        <p className="mono tiny muted" style={{ margin: "6px 0 18px" }}>21 FAMILIES · 910 OCCUPATIONS{p ? " · SORTED BY YOUR BLEND" : ""}</p>
        {!map.data ? <Loading lines={8} /> : (
          <ol style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {families.map((f, i) => {
              const mine = prob.get(f.id) ?? 0;
              const on = highlight === f.id;
              return (
                <li key={f.id}>
                  <button
                    onClick={() => setHighlight(on ? null : f.id)} aria-pressed={on}
                    style={{
                      width: "100%", display: "grid", gridTemplateColumns: "28px 1fr auto", gap: 8, alignItems: "baseline",
                      padding: "9px 0", border: 0, borderBottom: "1px solid var(--rule)", background: on ? "var(--paper-2)" : "none",
                      textAlign: "left", cursor: "pointer", fontWeight: on ? 600 : 400,
                    }}
                  >
                    <span className="mono tiny faint">{two(i + 1)}</span>
                    <span style={{ fontSize: 14.5 }}>{f.name}</span>
                    <span className="mono tiny muted">({f.size})</span>
                    {p && (
                      <span style={{ gridColumn: "2 / 4", display: "flex", alignItems: "center", gap: 8 }}>
                        <span className="bar" style={{ flex: 1, height: 3 }}><span style={{ width: `${mine * 100}%` }} /></span>
                        <span className="mono tiny" style={{ width: 34, textAlign: "right" }}>{mine >= 0.005 ? pct(mine) : "—"}</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
        )}
        <div style={{ marginTop: 24 }}>
          <Switch checked={kmeans} onChange={setKmeans} label="Compare with K-means" />
          <p className="small muted" style={{ marginTop: 10 }}>
            {kmeans
              ? "Outlines now show the K-means baseline (same K = 21): every occupation gets exactly one cluster, with no probabilities and no names."
              : "K-means gives every occupation one label; the GMM gives probabilities. Hollow dots are occupations the GMM is less than 80% sure about."}
          </p>
        </div>
      </aside>

      {/* ------------------------------------------------------------ the plate */}
      <section style={{ padding: "40px 32px" }}>
        <p className="kicker">THE SKILL TOPOGRAPHY</p>
        <h1 className="h1" style={{ fontSize: "clamp(36px, 4vw, 56px)", marginBottom: 20 }}>An atlas of 910 careers</h1>
        <div style={{ position: "relative", marginBottom: 14, maxWidth: 420 }}>
          <input className="input" placeholder="Find an occupation…" value={query} onChange={(e) => setQuery(e.target.value)}
            aria-label="Find an occupation" onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) pick(hits[0]); }} />
          {hits.length > 0 && (
            <ul style={{ position: "absolute", zIndex: 5, left: 0, right: 0, background: "var(--paper)", border: "1px solid var(--ink)", listStyle: "none", margin: 0, padding: 0 }}>
              {hits.map((o) => (
                <li key={o.code}><button onClick={() => pick(o)} style={{ width: "100%", textAlign: "left", background: "none", border: 0, padding: "9px 14px", cursor: "pointer" }}>{o.title}</button></li>
              ))}
            </ul>
          )}
        </div>
        {map.error ? <ErrorLine message={map.error} retry={map.retry} /> : map.data ? (
          <AtlasMap
            data={map.data} height={820} interactive you={p?.xy ?? null}
            topFamilies={kmeans ? [] : p?.families.slice(0, 3).map((f) => f.id) ?? []}
            highlight={kmeans ? null : highlight} mode={kmeans ? "kmeans" : "gmm"}
            labels={kmeans ? "none" : "all"} selected={selected?.code ?? null}
            onSelect={setSelected} flyTo={flyTo}
            ariaLabel="Interactive map of 910 occupations grouped into 21 career families"
          />
        ) : <div className="plate skeleton" style={{ aspectRatio: "1000/820" }} />}
        <p className="caption">
          Fig. 1 — Each dot is an occupation; nearby dots need similar skills (t-SNE layout of 68 O*NET skill and
          knowledge ratings). Families and contours from a Gaussian mixture model. Scroll to zoom, drag to pan, click a dot.
        </p>
      </section>

      {/* ------------------------------------------------------------ specimen note */}
      <aside style={{ padding: "40px var(--gutter) 40px 28px", borderLeft: "1px solid var(--rule)" }}>
        <p className="kicker">SPECIMEN NOTE</p>
        {selected && map.data ? (
          <Specimen o={selected} family={map.data.families.find((f) => f.id === selected.family_id)?.name ?? ""} hasCv={!!cv} />
        ) : (
          <p className="serif" style={{ fontSize: 22, color: "var(--ink-3)" }}>Click a dot, or search, to read about an occupation.</p>
        )}
      </aside>
    </div>
  );
}

function Specimen({ o, family, hasCv }: { o: MapOccupation; family: string; hasCv: boolean }) {
  const { cv } = useStore();
  const move = useApi(hasCv ? `move:${o.code}:${JSON.stringify(cv)}` : null, () => api.moves(cv!, 1, o.code));
  const m = move.data?.moves[0];
  return (
    <div className="plate" style={{ padding: 22, border: "1px solid var(--rule-2)" }}>
      <h2 className="h3" style={{ fontSize: 28 }}>{o.title}</h2>
      <p className="mono tiny muted" style={{ margin: "8px 0 16px" }}>O*NET {o.code}</p>
      <p className="serif italic" style={{ margin: 0, fontSize: 17 }}>{family}</p>
      <p className="mono tiny" style={{ margin: "10px 0 4px" }}>FAMILY MEMBERSHIP {pct(o.prob)}</p>
      {o.job_zone && <p className="mono tiny" style={{ margin: 0 }}>JOB ZONE {o.job_zone} · {JOB_ZONE[o.job_zone].toUpperCase()}</p>}

      {hasCv && (
        <div style={{ borderTop: "1px solid var(--rule)", marginTop: 18, paddingTop: 16 }}>
          <p className="label">Where you differ</p>
          {move.error ? <ErrorLine message={move.error} retry={move.retry} /> : !m ? <Loading lines={3} /> : (
            <>
              <p className="small muted" style={{ marginTop: 0 }}>{m.similarity.toFixed(0)}% similar to your profile. The ratings it needs most beyond yours:</p>
              <Dumbbell compact rows={m.rating_gaps.map((g) => ({ name: g.name, you: g.required - g.gap, them: g.required }))} />
            </>
          )}
        </div>
      )}

      <div className="stack small" style={{ borderTop: "1px solid var(--rule)", marginTop: 18, paddingTop: 16 }}>
        <div><Link className="link" href={`/matches?q=${encodeURIComponent(o.title.split(/[,(]/)[0].replace(/s$/, ""))}`}>Find matching jobs →</Link></div>
        {hasCv && <div><Link className="link" href={`/moves?code=${o.code}`}>Compare in Career moves →</Link></div>}
      </div>
    </div>
  );
}
