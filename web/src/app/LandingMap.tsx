"use client";
// The landing hero: the real career map with the sample CV's position on it.
import { useEffect, useState } from "react";
import AtlasMap from "@/components/AtlasMap";
import { api, type Profile } from "@/lib/api";
import { useMap } from "@/lib/results";
import { cached } from "@/lib/useApi";

function shortName(name: string) {
  return name.split(/[,&]/)[0].trim();
}

export default function LandingMap() {
  const map = useMap();
  const [sample, setSample] = useState<Profile | null>(null);

  useEffect(() => {
    cached("sample-profile", async () => {
      const text = await fetch("/sample-cv.txt").then((r) => r.text());
      return api.profile({ text, added_skills: [], removed_skills: [], quiz: {} });
    }).then(setSample, () => {});
  }, []);

  if (!map.data) return <div className="plate skeleton" style={{ aspectRatio: "1000 / 900" }} aria-label="Loading the career map" />;
  const top = sample?.families.slice(0, 2) ?? [];
  return (
    <figure style={{ margin: 0 }}>
      <AtlasMap
        data={map.data}
        height={900}
        you={sample?.xy ?? null}
        topFamilies={top.map((f) => f.id)}
        labels="top"
        youNote={top.length ? top.map((f) => `${Math.round(f.prob * 100)}% ${shortName(f.name)}`).join(" · ") : undefined}
        ariaLabel="Map of 910 occupations in 21 career families, with the sample CV's position"
      />
      <figcaption className="caption">Fig. 1 — The sample CV placed among 910 occupations. Nearby dots need similar skills.</figcaption>
    </figure>
  );
}
