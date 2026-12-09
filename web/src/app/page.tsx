import Link from "next/link";
import LandingMap from "./LandingMap";

export default function Landing() {
  return (
    <div>
      <section className="wrap hero-grid" style={{ padding: "72px var(--gutter) 64px" }}>
        <div>
          <p className="kicker">PLATE 01 — AN ATLAS OF 910 CAREERS</p>
          <h1 className="h1" style={{ fontSize: "clamp(48px, 6vw, 88px)" }}>Find where you stand among 910 careers.</h1>
          <p className="lede" style={{ fontSize: 20, marginTop: 28 }}>
            Upload your CV. We place you on a map of skill-based career families, rank live job posts by fit,
            and show the skills that would move you closer.
          </p>
          <div className="row" style={{ gap: 28, marginTop: 40, flexWrap: "wrap" }}>
            <Link href="/start" className="btn">Upload your CV →</Link>
            <Link href="/start?sample=1" className="link" style={{ fontSize: 17 }}>or try a sample CV</Link>
          </div>
          <p className="mono small muted" style={{ marginTop: 26 }}>Read in memory. Never stored.</p>
        </div>
        <LandingMap />
      </section>

      <section style={{ borderTop: "1px solid var(--rule)" }}>
        <div className="wrap grid-3" style={{ gap: 48, padding: "40px var(--gutter) 64px" }}>
          {[
            ["The map — Gaussian mixture model", "21 career families found in the skill ratings of 910 occupations."],
            ["The matches — linear SVM and logistic regression", "Live job posts scored by a fit model trained on 8,000 labelled CV–job pairs."],
            ["The gaps — skills that raise your fit", "The missing skills that raise your fit most across your top matches."],
          ].map(([title, text], i) => (
            <div key={title} className="row" style={{ alignItems: "baseline", gap: 18 }}>
              <span className="mono muted">{i + 1}</span>
              <div>
                <h2 className="h3">{title}</h2>
                <p className="muted small" style={{ margin: "8px 0 0" }}>{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <footer style={{ borderTop: "1px solid var(--rule)" }}>
        <div className="wrap spread small muted" style={{ padding: "24px var(--gutter) 40px", flexWrap: "wrap" }}>
          <span>
            Data: <a href="https://www.onetcenter.org/database.html">O*NET 31.0</a> (CC BY 4.0) · LinkedIn job postings 2023–24 ·
            live jobs from <a href="https://www.arbeitnow.com/">Arbeitnow</a>
          </span>
          <span>
            University machine learning project ·{" "}
            <a href="https://github.com/TheOutputIsNotRight/fitcheck-app">GitHub</a>
          </span>
        </div>
      </footer>
    </div>
  );
}
