"use client";
// One hook per API answer the result pages share. The cache key is the CV request
// itself, so editing a skill or a quiz answer fetches fresh results.

import { api, type JobFilters } from "./api";
import { useStore } from "./store";
import { useApi } from "./useApi";

function useCvKey() {
  const { cv } = useStore();
  return { cv, key: cv ? JSON.stringify(cv) : null };
}

export const useMap = () => useApi("map", api.map);
export const useQuiz = () => useApi("quiz", api.quiz);

export function useProfile() {
  const { cv, key } = useCvKey();
  return useApi(key && "profile:" + key, () => api.profile(cv!));
}

// Default list: roles up to one level above the CV's own (the API's -1).
export const DEFAULT_FILTERS: JobFilters = { max_seniority: -1 };

export function useMatches(filters: JobFilters = DEFAULT_FILTERS, limit = 30) {
  const { cv, key } = useCvKey();
  return useApi(key && `matches:${limit}:${JSON.stringify(filters)}:${key}`, () => api.matches(cv!, filters, limit));
}

export function usePlan(topN = 8) {
  const { cv, key } = useCvKey();
  return useApi(key && `plan:${topN}:${key}`, () => api.plan(cv!, topN));
}

export function useMoves(n = 6) {
  const { cv, key } = useCvKey();
  return useApi(key && `moves:${n}:${key}`, () => api.moves(cv!, n));
}
