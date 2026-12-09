"use client";
// The user's session: CV text, skill edits and quiz answers. It lives only in this
// browser tab (sessionStorage) and is sent with each API request; nothing is stored
// on the server (D19, D23). "New analysis" clears it.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { CVInput, ParsedCV, Skill } from "./api";

export type Session = {
  fileName: string | null;
  parsed: ParsedCV | null;        // what the server read from the CV
  added: Skill[];                 // skills the user added by hand
  removed: string[];              // skills the user removed
  quiz: Record<string, number>;   // quiz answers, 1..5 by item id
  quizDone: boolean;
  learning: string[];             // skills marked "learning" on the plan (browser only)
};

const EMPTY: Session = { fileName: null, parsed: null, added: [], removed: [], quiz: {}, quizDone: false, learning: [] };
const KEY = "fitcheck-session";

type Store = {
  ready: boolean;                 // false until sessionStorage has been read
  session: Session;
  update: (patch: Partial<Session>) => void;
  reset: () => void;
  skills: Skill[];                // parsed - removed + added
  cv: CVInput | null;             // the request body every endpoint takes
};

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session>(EMPTY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser-only storage once after mount
      if (saved) setSession({ ...EMPTY, ...JSON.parse(saved) });
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) sessionStorage.setItem(KEY, JSON.stringify(session));
  }, [session, ready]);

  const update = useCallback((patch: Partial<Session>) => setSession((s) => ({ ...s, ...patch })), []);
  const reset = useCallback(() => setSession(EMPTY), []);

  const value = useMemo<Store>(() => {
    const removed = new Set(session.removed);
    const base = (session.parsed?.skills ?? []).filter((s) => !removed.has(s.name));
    const names = new Set(base.map((s) => s.name));
    const skills = [...base, ...session.added.filter((s) => !names.has(s.name) && !removed.has(s.name))];
    const cv = session.parsed
      ? {
          text: session.parsed.text,
          added_skills: session.added.map((s) => s.name),
          removed_skills: session.removed,
          quiz: session.quiz,
        }
      : null;
    return { ready, session, update, reset, skills, cv };
  }, [ready, session, update, reset]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside <StoreProvider>");
  return s;
}
