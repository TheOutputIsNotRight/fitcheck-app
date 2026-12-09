// Typed calls to the FitCheck API (fitcheck-app/api). Every request carries the CV
// itself, because the server stores nothing between requests.

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "https://130-110-122-123.sslip.io").replace(/\/$/, "");

// ------------------------------------------------------------------ types
export type Skill = { name: string; category: string; soft?: boolean; evidence?: string | null };

export type CVInput = {
  text: string;
  added_skills: string[];
  removed_skills: string[];
  quiz: Record<string, number>;
};

export type ParsedCV = {
  text: string;
  skills: Skill[];
  exp_years: number;
  edu_level: number;
  seniority: number;
  words: number;
};

export type QuizItem = { id: string; name: string; kind: "skill" | "knowledge"; question: string };
export type Quiz = { scale: string[]; items: QuizItem[] };

export type MapFamily = { id: number; name: string; size: number; x: number; y: number };
export type MapOccupation = {
  code: string; title: string; family_id: number; kmeans_id: number;
  prob: number; x: number; y: number; job_zone: number | null;
};
export type CareerMapData = { families: MapFamily[]; occupations: MapOccupation[] };

export type Profile = {
  skills: Skill[];
  exp_years: number;
  edu_level: number;
  seniority: number;
  families: { id: number; name: string; prob: number }[];
  xy: [number, number];
  nearest_occupations: { code: string; title: string; similarity: number; family: string; x: number; y: number }[];
  quiz_prefill: Record<string, number>;
  top_ratings: { name: string; kind: string; level: number }[];
};

export type Match = {
  job_id: string; title: string; company: string; location: string; remote: boolean; url: string;
  posted_at: string; family: string; source: string; probability: number; label: string;
  skill_coverage: number; matched_skills: string[]; missing_skills: string[];
};
export type Matches = {
  count: number; results: Match[]; jobs_updated_at: string; threshold?: number;
  facets: { families: { name: string; count: number }[] };
};

export type JobFilters = {
  query?: string; family?: string; remote?: boolean | null; location?: string; max_seniority?: number | null;
};

export type Job = {
  job_id: string; title: string; company: string; location: string; remote: boolean; url: string;
  posted_at: string; family: string; source: string; description: string; skills: string[];
  exp_years: number; edu_level: number; seniority: number; tags: string[]; job_types: string[];
};

export type Contribution = { feature: string; label: string; value: number; contribution: number };
export type Explanation = {
  probability: number; intercept: number; contributions: Contribution[]; skill_coverage: number;
  matched_skills: string[]; missing_skills: string[]; job_family: string; cv_family: string; threshold: number;
};
export type WhatIf = { before: number; after: number; change: number };

export type PlanSkill = { skill: string; jobs_asking: number; avg_gain: number; category: string; asked_by: string[] };
export type Plan = { jobs_considered: number; skills: PlanSkill[] };

export type Move = {
  code: string; title: string; family: string; similarity: number; job_zone: number | null;
  rating_gaps: { name: string; kind: string; gap: number; required: number }[];
  skills_you_have: string[]; skills_to_learn: string[];
};

// ------------------------------------------------------------------ calls
export class ApiError extends Error {}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_URL + path, init);
  } catch {
    throw new ApiError("We couldn't reach the server. Check your connection and try again.");
  }
  if (!res.ok) {
    let detail = `The server answered ${res.status}.`;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") detail = body.detail;
    } catch {}
    throw new ApiError(detail);
  }
  return res.json() as Promise<T>;
}

const post = <T,>(path: string, body: unknown) =>
  call<T>(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const api = {
  health: () => call<{ status: string; jobs: number; jobs_updated_at: string | null; refreshing: boolean }>("/api/health"),
  skills: () => call<Skill[]>("/api/skills"),
  quiz: () => call<Quiz>("/api/quiz"),
  map: () => call<CareerMapData>("/api/map"),
  job: (id: string) => call<Job>("/api/jobs/" + encodeURIComponent(id)),

  parseFile: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return call<ParsedCV>("/api/cv/parse", { method: "POST", body: form });
  },
  parseText: (text: string) => {
    const form = new FormData();
    form.append("text", text);
    return call<ParsedCV>("/api/cv/parse", { method: "POST", body: form });
  },

  profile: (cv: CVInput) => post<Profile>("/api/profile", cv),
  matches: (cv: CVInput, filters: JobFilters = {}, limit = 30) => post<Matches>("/api/matches", { cv, filters, limit }),
  explain: (cv: CVInput, job_id: string) => post<Explanation>("/api/explain", { cv, job_id }),
  whatIf: (cv: CVInput, job_id: string, add_skills: string[], add_years: number, edu_level: number | null) =>
    post<WhatIf>("/api/what-if", { cv, job_id, add_skills, add_years, edu_level }),
  plan: (cv: CVInput, top_n = 8, job_ids: string[] = []) => post<Plan>("/api/learning-plan", { cv, top_n, job_ids }),
  moves: (cv: CVInput, n = 6, code?: string) => post<{ moves: Move[] }>("/api/career-moves", { cv, n, code }),
};
