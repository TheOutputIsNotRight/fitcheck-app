"use client";
// Small data-fetching hook with an in-memory cache: pages that need the same
// answer (e.g. the matches for this CV) share one request.

import { useCallback, useEffect, useState } from "react";

const cache = new Map<string, Promise<unknown>>();

export function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) {
    const p = load();
    p.catch(() => cache.delete(key));   // failed requests can be retried
    cache.set(key, p);
  }
  return cache.get(key) as Promise<T>;
}

export function clearCache() {
  cache.clear();
}

type State<T> = { data: T | null; error: string | null; loading: boolean };

/** Runs `load` when `key` changes (skips while key is null). */
export function useApi<T>(key: string | null, load: () => Promise<T>) {
  const [state, setState] = useState<State<T>>({ data: null, error: null, loading: key !== null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (key === null) return;
    let live = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- show loading for the new key
    setState((s) => ({ data: s.data, error: null, loading: true }));
    cached(key, load).then(
      (data) => live && setState({ data, error: null, loading: false }),
      (e: Error) => live && setState({ data: null, error: e.message, loading: false }),
    );
    return () => {
      live = false;
    };
    // load is recreated every render; the key identifies the request
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  const retry = useCallback(() => {
    if (key) cache.delete(key);
    setAttempt((a) => a + 1);
  }, [key]);

  return { ...state, retry };
}
