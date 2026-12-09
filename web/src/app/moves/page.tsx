"use client";
// Plate 10: the occupations nearest to the user on the career map, and what a move takes.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import AtlasMap from "@/components/AtlasMap";
import { Dumbbell } from "@/components/charts";
import { ErrorLine, Loading, NeedsCV, SkillTag } from "@/components/ui";
import { api, type Move } from "@/lib/api";
import { JOB_ZONE } from "@/lib/format";
import { useMap, useMoves, useProfile } from "@/lib/results";
import { useStore } from "@/lib/store";
import { useApi } from "@/lib/useApi";

export default function MovesPage() {
  return <Suspense><Moves /></Suspense>;
}

function Moves() {
  const params = useSearchParams();
  const { ready, session, cv } = useStore();
  const moves = useMoves(8);
  const profile = useProfile();
  const map = useMap();
  const code = params.get("code");
  // An occupation chosen elsewhere (map, overview) that may not be among the nearest.
  const extra = useApi(cv && code ? `move:${code}:${JSON.stringify(cv)}` : null, () => api.moves(cv!, 1, code!));
  const [chosen, setChosen] = useState<string | null>(code);

  if (ready && !session.parsed) return <NeedsCV page="PLATE 10 — NEIGHBOURING CAREERS" />;

  const list: Move[] = [...(moves.data?.moves ?? [])];
  const e = extra.data?.moves[0];
  if (e && !list.some((m) => m.code === e.code)) list.unshift(e);
  const m = list.find((x) => x.code === chosen) ?? list[0];
  const target = map.data?.occupations.find((o) => o.code === m?.code);

  return (
    <div className="page">
      <div className="wrap">
        <p className="kicker">PLATE 10 — NEIGHBOURING CAREERS</p>
        <h1 className="h1">Careers one step away.</h1>
        <p className="lede">Occupations whose skill profile is closest to yours, and what each would take.</p>
      </div>

      <div className="wrap grid-moves" style={{ borderTop: "1px solid var(--rule)", marginTop: 36 }}>
        <section style={{ paddingRight: 32, paddingTop: 12 }}>
          {moves.error ? <ErrorLine message={moves.error} retry={moves.retry} /> : !moves.data ? <Loading lines={6} /> : list.map((x) => {
            const on = x.code === m?.code;
            return (
              <button key={x.code} onClick={() => setChosen(x.code)} aria-pressed={on}
                style={{
                  display: "block", width: "100%", textAlign: "left", cursor: "pointer", padding: "18px 20px",
                  border: 0, borderBottom: "1px solid var(--rule)", borderLeft: on ? "4px solid var(--ink)" : "4px solid transparent",
                  background: on ? "var(--paper-2)" : "none",
                }}>
                <div className="serif" style={{ fontSize: 26 }}>{x.title}</div>
                <div className="mono tiny muted" style={{ margin: "6px 0 4px" }}>
                  {x.similarity.toFixed(0)}% SIMILAR{x.job_zone ? ` · JOB ZONE ${x.job_zone}` : ""} · YOU HAVE {x.skills_you_have.length} OF ITS KEY TOOLS
                </div>
                <div className="serif italic muted">{x.family}</div>
              </button>
            );
          })}
        </section>

        <section style={{ borderLeft: "1px solid var(--rule)", padding: "28px 0 0 40px" }}>
          {m && (
            <>
              <h2 className="h2" style={{ fontSize: 44 }}><span className="c-you">You →</span> {m.title}</h2>
              <p className="serif italic muted" style={{ fontSize: 18, margin: "8px 0 6px" }}>{m.family}</p>
              <p className="mono small muted" style={{ margin: 0 }}>
                O*NET {m.code} · {m.similarity.toFixed(0)}% SIMILAR{m.job_zone ? ` · JOB ZONE ${m.job_zone} · ${JOB_ZONE[m.job_zone].toUpperCase()}` : ""}
              </p>

              <div className="grid-moves-inner" style={{ marginTop: 28 }}>
                <figure style={{ margin: 0 }}>
                  {map.data && profile.data && target ? (
                    <AtlasMap data={map.data} height={620} you={profile.data.xy} target={m.code} labels="top" compass={false} frame={false}
                      topFamilies={profile.data.families.slice(0, 3).map((f) => f.id)}
                      focus={[profile.data.xy, [target.x, target.y]]}
                      ariaLabel={`Your position and ${m.title} on the career map`} />
                  ) : <div className="plate skeleton" style={{ aspectRatio: "1000/620" }} />}
                  <figcaption className="caption">Fig. 10.1 — The distance on the map between you and {m.title}.</figcaption>
                </figure>
                <div>
                  <p className="label">Where it needs more than you</p>
                  {m.rating_gaps.length ? (
                    <Dumbbell rows={m.rating_gaps.map((g) => ({ name: g.name, kind: g.kind, you: g.required - g.gap, them: g.required }))} />
                  ) : <p className="small muted">Your ratings already meet or exceed what this occupation needs.</p>}
                </div>
              </div>

              <div style={{ borderTop: "1px solid var(--rule)", marginTop: 28, paddingTop: 22 }}>
                <p className="label">Tools this occupation uses — you have ({m.skills_you_have.length})</p>
                <div className="tags">{m.skills_you_have.length ? m.skills_you_have.map((s) => <SkillTag key={s} name={s} />) : <span className="small muted">None of its listed tools yet.</span>}</div>
                <p className="label" style={{ marginTop: 20 }}>To learn ({m.skills_to_learn.length})</p>
                <div className="tags">{m.skills_to_learn.map((s) => <SkillTag key={s} name={s} state="missing" />)}</div>
                <p className="tiny muted" style={{ marginTop: 10 }}>Tools from O*NET, most in-demand (&quot;hot technologies&quot;) first.</p>
              </div>

              <div style={{ marginTop: 28 }}>
                <Link className="btn" href={`/matches?q=${encodeURIComponent(m.title.split(/[,(]/)[0].trim().replace(/s$/, ""))}`}>Find jobs like this →</Link>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
