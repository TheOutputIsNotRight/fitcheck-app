"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { clearCache } from "@/lib/useApi";

const RESULT_PAGES = [
  ["/results", "Overview", "RESULTS"],
  ["/map", "Map", "MAP"],
  ["/matches", "Matches", "MATCHES"],
  ["/plan", "Plan", "PLAN"],
  ["/moves", "Moves", "MOVES"],
] as const;

export default function TopBar() {
  const path = usePathname();
  const router = useRouter();
  const { session, reset } = useStore();
  // The bar hydrates after the session has been read from sessionStorage, so the
  // session-dependent links wait until it has mounted (else the HTML wouldn't match).
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time mount flag
  useEffect(() => setMounted(true), []);
  const analysed = mounted && session.quizDone;
  const current = (href: string) => (path === href || path.startsWith(href + "/") ? "page" : undefined);

  function newAnalysis() {
    reset();
    clearCache();
    router.push("/start");
  }

  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <Link href="/" className="wordmark">FitCheck</Link>
          {analysed && (
            <nav className="nav" aria-label="Results">
              {RESULT_PAGES.map(([href, label]) => (
                <Link key={href} href={href} aria-current={current(href)}>{label}</Link>
              ))}
            </nav>
          )}
          <div className="navright">
            <Link href="/how-it-works" aria-current={current("/how-it-works")}>How it works</Link>
            {analysed ? (
              <>
                <span className="tag-session">SESSION ONLY</span>
                <button onClick={newAnalysis}>New analysis</button>
              </>
            ) : (
              mounted && path !== "/start" && <Link href="/start">Upload CV</Link>
            )}
          </div>
        </div>
      </header>
      {analysed && (
        <nav className="mobile-tabs" aria-label="Results (mobile)">
          {RESULT_PAGES.slice(1).map(([href, , short]) => (
            <Link key={href} href={href} aria-current={current(href)}>{short}</Link>
          ))}
        </nav>
      )}
    </>
  );
}
