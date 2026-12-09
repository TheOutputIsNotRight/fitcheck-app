"use client";
// Plate 02: upload a CV, see the skills we found, and correct them (D26).
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ErrorLine, SkillTag, StepLine } from "@/components/ui";
import { api, type ParsedCV, type Skill } from "@/lib/api";
import { EDUCATION, SENIORITY, years } from "@/lib/format";
import { useStore } from "@/lib/store";
import { clearCache, useApi } from "@/lib/useApi";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV"];

export default function StartPage() {
  return (
    <Suspense>
      <Start />
    </Suspense>
  );
}

function Start() {
  const router = useRouter();
  const params = useSearchParams();
  const { ready, session, update, reset, skills } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const sampleLoaded = useRef(false);

  async function read(load: () => Promise<ParsedCV>, fileName: string) {
    setBusy(true);
    setError(null);
    try {
      const parsed = await load();
      reset();
      clearCache();
      update({ parsed, fileName });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const readFile = (f: File) => read(() => api.parseFile(f), f.name);
  const readText = (t: string, name = "Pasted text") => read(() => api.parseText(t), name);

  // "Try a sample CV" links here with ?sample=1
  useEffect(() => {
    if (!ready || sampleLoaded.current || params.get("sample") !== "1") return;
    sampleLoaded.current = true;
    fetch("/sample-cv.txt").then((r) => r.text()).then((t) => readText(t, "sample-cv-alex-rivera.txt"));
    router.replace("/start");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, params]);

  const parsed = session.parsed;

  return (
    <div className="page">
      <div className="wrap">
        <p className="kicker">PLATE 02 — YOUR SKILLS</p>
        <h1 className="h1">What your CV says.</h1>
        <StepLine step={1} />
      </div>

      <div className="wrap" style={{ marginTop: 40 }}>
        <div className="grid-2-3" style={{ borderTop: "1px solid var(--rule)" }}>
          {/* ---------------------------------------------------- the source */}
          <section style={{ padding: "32px 40px 32px 0" }}>
            <p className="label">The source</p>
            {busy ? (
              <div style={{ padding: "48px 0" }} aria-busy="true">
                <p className="mono">READING YOUR CV…</p>
                <div className="skeleton" style={{ height: 4, marginTop: 16 }} />
              </div>
            ) : parsed && !pasting ? (
              <div className="row" style={{ padding: "18px 0 22px", borderBottom: "1px solid var(--rule)", gap: 14 }}>
                <span aria-hidden style={{ fontSize: 20 }}>▤</span>
                <span className="mono" style={{ wordBreak: "break-all" }}>{session.fileName}</span>
                <span className="c-have small">✓ Read</span>
                <button className="link small" style={{ marginLeft: "auto" }} onClick={() => fileRef.current?.click()}>Replace</button>
              </div>
            ) : (
              <div
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDrag(false);
                  const f = e.dataTransfer.files[0];
                  if (f) readFile(f);
                }}
                style={{
                  border: `1.5px dashed ${drag ? "var(--ink)" : "var(--ink-3)"}`, background: "var(--paper-2)",
                  padding: "56px 24px", textAlign: "center", margin: "18px 0",
                }}
              >
                <p className="serif" style={{ fontSize: 30, margin: 0 }}>Drop your CV here</p>
                <p className="mono small muted" style={{ margin: "10px 0 20px" }}>PDF, DOCX OR TXT · UP TO 5 MB</p>
                <button className="link" onClick={() => fileRef.current?.click()}>browse files</button>
              </div>
            )}
            <input
              ref={fileRef} type="file" accept=".pdf,.docx,.txt,application/pdf,text/plain"
              className="sr-only" tabIndex={-1}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) readFile(f); e.target.value = ""; }}
            />

            {error && <div style={{ margin: "16px 0" }}><ErrorLine message={error} /></div>}

            {!busy && (
              pasting ? (
                <div style={{ marginTop: 16 }}>
                  <label className="label" htmlFor="paste">Paste the text of your CV</label>
                  <textarea id="paste" className="input" style={{ marginTop: 10 }} value={pasted} onChange={(e) => setPasted(e.target.value)} />
                  <div className="row" style={{ gap: 20, marginTop: 12 }}>
                    <button className="btn btn-small" disabled={pasted.trim().length < 20} onClick={() => { setPasting(false); readText(pasted); }}>Read this text</button>
                    <button className="link small" onClick={() => setPasting(false)}>Cancel</button>
                  </div>
                </div>
              ) : (
                <p className="small" style={{ margin: "8px 0 0" }}>
                  <button className="link" onClick={() => setPasting(true)}>or paste the text</button>
                  {!parsed && <> · <Link className="link" href="/start?sample=1" onClick={() => { sampleLoaded.current = false; }}>try a sample CV</Link></>}
                </p>
              )
            )}

            <div style={{ marginTop: 36, paddingTop: 24, borderTop: "1px solid var(--rule)" }}>
              <p className="label">What we read</p>
              {["Skills", "Years of experience", "Education level", "Seniority"].map((t) => (
                <p key={t} className="mono" style={{ margin: "12px 0" }}><span className={parsed ? "c-have" : "faint"}>✓</span>&nbsp; {t.toUpperCase()}</p>
              ))}
              <p className="small muted" style={{ marginTop: 16 }}>
                We don&apos;t use your name, photo, age or gender. Your CV is read in memory for each request and never stored.
              </p>
            </div>
          </section>

          {/* ---------------------------------------------------- the skills */}
          <section style={{ padding: "32px 0 32px 40px", borderLeft: "1px solid var(--rule)" }}>
            {parsed ? <SkillIndex /> : (
              <div className="muted" style={{ paddingTop: 8 }}>
                <p className="label">Skills we found</p>
                <p className="serif" style={{ fontSize: 26, color: "var(--ink-3)", marginTop: 20 }}>Your skills will be listed here, like the index of a book.</p>
              </div>
            )}
          </section>
        </div>

        {parsed && (
          <div className="figure-strip">
            <div><span className="label">Experience</span><span className="num">{years(parsed.exp_years)}</span></div>
            <div><span className="label">Education</span><span className="num">{EDUCATION[parsed.edu_level]}</span></div>
            <div><span className="label">Level</span><span className="num">{SENIORITY[parsed.seniority]}</span></div>
          </div>
        )}
        {parsed && <p className="small muted" style={{ marginTop: 10 }}>Read from your CV&apos;s dates and degrees.</p>}

        <div className="spread" style={{ borderTop: "1px solid var(--rule)", marginTop: 32, paddingTop: 24, alignItems: "center" }}>
          <Link href="/" className="link-quiet">← Back</Link>
          <div className="row" style={{ gap: 28 }}>
            {parsed && (
              <button className="link" onClick={() => { update({ quizDone: true }); router.push("/analyzing"); }}>Skip the quiz</button>
            )}
            <button className="btn" disabled={!parsed || skills.length === 0} onClick={() => router.push("/quiz")}>
              Continue to the quiz →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SkillIndex() {
  const { session, update, skills } = useStore();
  const vocab = useApi("skills", api.skills);
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const by = new Map<string, Skill[]>();
    for (const s of skills) {
      const c = s.category || "Other";
      if (!by.has(c)) by.set(c, []);
      by.get(c)!.push(s);
    }
    return [...by.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [skills]);

  const addedNames = new Set(session.added.map((s) => s.name));
  const have = new Set(skills.map((s) => s.name));
  const suggestions = query.length < 1 ? [] :
    (vocab.data ?? []).filter((s) => !have.has(s.name) && s.name.toLowerCase().includes(query.toLowerCase())).slice(0, 8);

  function add(s: Skill) {
    update({ added: [...session.added, s], removed: session.removed.filter((r) => r !== s.name) });
    setQuery("");
  }
  function remove(name: string) {
    if (addedNames.has(name)) update({ added: session.added.filter((s) => s.name !== name) });
    else update({ removed: [...session.removed, name] });
  }

  return (
    <div>
      <p className="label">Section 02 — the index</p>
      <h2 className="h2" style={{ fontSize: 40, margin: "6px 0 18px" }}>Skills we found — {skills.length}</h2>
      <div style={{ position: "relative" }}>
        <input
          className="input" placeholder="Add a skill…" value={query} aria-label="Add a skill"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && suggestions[0]) add(suggestions[0]); }}
        />
        {suggestions.length > 0 && (
          <ul role="listbox" style={{ position: "absolute", zIndex: 5, left: 0, right: 0, background: "var(--paper)", border: "1px solid var(--ink)", listStyle: "none", margin: 0, padding: 0 }}>
            {suggestions.map((s) => (
              <li key={s.name}>
                <button onClick={() => add(s)} style={{ width: "100%", textAlign: "left", background: "none", border: 0, padding: "10px 14px", cursor: "pointer" }}>
                  {s.name} <span className="mono tiny faint">{s.category.toUpperCase()}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {skills.length < 5 && (
        <div className="note partial small" style={{ marginTop: 18 }}>
          We found only {skills.length} skill{skills.length === 1 ? "" : "s"}. Add the tools you use so the matches are accurate.
        </div>
      )}

      {groups.map(([cat, list], i) => (
        <div key={cat} style={{ marginTop: 22 }}>
          <p className="label" style={{ margin: "0 0 10px" }}>{ROMAN[i] ?? i + 1}. {cat}</p>
          <div className="tags">
            {list.map((s) => (
              <SkillTag key={s.name} name={s.name} state={addedNames.has(s.name) ? "added" : "have"}
                onRemove={() => remove(s.name)} note={s.evidence ? `found as "${s.evidence}"` : undefined} />
            ))}
          </div>
        </div>
      ))}

      {session.removed.length > 0 && (
        <p className="small muted" style={{ marginTop: 24 }}>
          Removed: {session.removed.join(", ")} ·{" "}
          <button className="link" onClick={() => update({ removed: [] })}>undo</button>
        </p>
      )}
    </div>
  );
}
