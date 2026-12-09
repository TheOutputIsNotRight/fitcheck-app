// Plate 11: the methods appendix. Every number on this page comes from
// src/data/reports.json, exported from fitcheck-ml/reports by scripts/export-reports.mjs.
import type { Metadata } from "next";
import { BarRows, Diverging, LineChart } from "@/components/charts";
import R from "@/data/reports.json";

export const metadata: Metadata = { title: "How it works — FitCheck" };

const TOC = [
  ["pipeline", "Pipeline"],
  ["models", "Why these models"],
  ["honest", "An honest evaluation"],
  ["results", "Results"],
  ["limits", "Limits and ethics"],
  ["sources", "Sources"],
];
const ROMAN = ["I", "II", "III", "IV", "V", "VI"];
const LABELS: Record<string, string> = {
  text_similarity: "Wording overlap", experience_shortfall: "Years missing", experience_surplus: "Overqualified (years)",
  education_surplus: "Overqualified (education)", seniority_gap: "Seniority asked vs yours",
  same_job_family: "Same job family (SVM)", career_family_overlap: "Career-map overlap (GMM)",
};
const f2 = (x: number) => x.toFixed(2);

export default function HowItWorks() {
  const cm = R.careerMap, svm = R.jobClassifier, fit = R.fitModel;
  const disjoint = fit.evaluation.find((e) => e.scheme === "cv+job disjoint")!;
  const cvGrouped = fit.evaluation.find((e) => e.scheme === "cv-grouped")!;
  const jobGrouped = fit.evaluation.find((e) => e.scheme === "job-grouped")!;

  return (
    <div className="wrap grid-article">
      <nav className="toc" aria-label="Contents">
        <p className="kicker">PLATE 11 — METHODS</p>
        <ol style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {TOC.map(([id, t], i) => (
            <li key={id} style={{ margin: "12px 0" }}>
              <a href={`#${id}`} className="mono small link-quiet" style={{ textDecoration: "none" }}>{ROMAN[i]}.&nbsp; {t.toUpperCase()}</a>
            </li>
          ))}
        </ol>
      </nav>

      <article style={{ maxWidth: 860, padding: "56px 0 96px" }}>
        <h1 className="h1">How FitCheck works.</h1>
        <p className="lede">
          Three machine-learning models, one unsupervised and two supervised, turn a CV into a place on a map of careers,
          a ranked list of live jobs and a short list of skills to learn. This page shows how each was chosen and tested.
        </p>

        {/* ------------------------------------------------------------- I */}
        <Section id="pipeline" n="I" title="Pipeline">
          <Pipeline />
          <p className="caption">
            Fig. 2 — The CV&apos;s skills (from a dictionary of 370) feed all three models. The GMM&apos;s family mix and the
            SVM&apos;s job family also become inputs to the logistic regression that scores each CV–job pair.
          </p>
        </Section>

        {/* ------------------------------------------------------------- II */}
        <Section id="models" n="II" title="Why these models">
          <div className="grid-3 col-divider">
            <ModelCol name="Gaussian mixture model" tag="UNSUPERVISED" q="Which groups of careers need similar skills?"
              why="No labels exist for skill-based groups, so the groups have to be found in the data. A GMM gives each occupation a probability for every family instead of one hard label."
              data={`${cm.occupations} O*NET occupations × ${cm.ratings} skill and knowledge ratings, standardised and reduced to ${cm.pcaComponents} principal components (${Math.round(cm.pcaVariance * 100)}% of the variance).`}
              figure={`K = ${cm.k}`} figureNote={`chosen by BIC. Agrees with O*NET's official families better than K-means: ARI ${f2(cm.gmmAri)} vs ${f2(cm.kmeansAri)}.`} />
            <ModelCol name="Linear SVM" tag="SUPERVISED" q="Which job family is this post?"
              why="Labels exist: post titles that match an O*NET title give a family. A linear SVM on TF-IDF words is fast, strong on sparse text, and its weights can be read."
              data={`${svm.posts.toLocaleString("en")} labelled LinkedIn posts (${svm.titles.toLocaleString("en")} distinct titles), with the title removed from the text.`}
              figure={`F1 ${f2(svm.macroF1)}`} figureNote={`macro-averaged, on job titles never seen in training. ${Math.round(svm.linkedinConsistency * 100)}% consistent with LinkedIn's own tags (baseline ${Math.round(svm.linkedinBaseline * 100)}%).`} />
            <ModelCol name="Logistic regression" tag="SUPERVISED" q="How likely is a Good Fit?"
              why="Labelled CV–job pairs exist. Logistic regression gives a calibrated probability and one readable weight per input, which is what the &quot;why this score&quot; bars show. Also written from scratch in NumPy."
              data={`${cvGrouped.n.toLocaleString("en")} labelled CV–job pairs (1 in 4 a Good Fit), ${Object.keys(fit.coefficients).length} inputs.`}
              figure={`AUC ${f2(disjoint.rocAuc)}`} figureNote={`ROC-AUC on CVs and jobs never seen in training, vs ${f2(disjoint.baselineRocAuc)} for skill overlap alone.`} />
          </div>
        </Section>

        {/* ------------------------------------------------------------- III */}
        <Section id="honest" n="III" title="An honest evaluation">
          <div className="note" style={{ padding: "8px 0 8px 22px" }}>
            <p className="serif" style={{ fontSize: 22, margin: 0 }}>
              A model that reads only the job text — not the CV at all — scores ROC-AUC {f2(fit.shortcut.jobTextCvGrouped)} when the
              same jobs appear in training and testing, but {f2(fit.shortcut.jobTextJobGrouped)} on new jobs.
            </p>
            <p className="muted" style={{ marginBottom: 0 }}>
              The job alone explains {Math.round(fit.shortcut.jobIdVariance * 100)}% of the label variance, so a model can learn which jobs are
              &quot;easy&quot; instead of what makes a CV fit. FitCheck&apos;s model is therefore tested with CVs grouped
              ({f2(cvGrouped.rocAuc)}), jobs grouped ({f2(jobGrouped.rocAuc)}) and both unseen ({f2(disjoint.rocAuc)}). The lower numbers
              are the honest ones.
            </p>
          </div>
        </Section>

        {/* ------------------------------------------------------------- IV */}
        <Section id="results" n="IV" title="Results">
          <div className="grid-2">
            <figure style={{ margin: 0 }}>
              <LineChart xLabel="Number of families K" yLabel="BIC (lower is better)" height={240}
                yFormat={(v) => `${Math.round(v / 1000)}k`} marker={{ x: cm.k, label: `K = ${cm.k}` }}
                series={[{ name: "BIC", color: "var(--ink)", points: cm.bic.map((b) => [b.k, b.bic]) }]} />
              <figcaption className="caption">Fig. 3 — BIC of the GMM ({cm.covariance} covariance) by K, mean of 3 seeds. K = {cm.k} is the smallest K within one seed-spread of the minimum.</figcaption>
            </figure>
            <figure style={{ margin: 0 }}>
              <LineChart xLabel="Number of clusters K" yLabel="Agreement with official families (ARI)" height={240}
                yFormat={(v) => v.toFixed(2)} marker={{ x: cm.k, label: "" }}
                series={[
                  { name: "GMM", color: "var(--ink)", points: cm.bic.map((b) => [b.k, b.ari]) },
                  { name: "K-means", color: "var(--ink-3)", dashed: true, points: cm.kmeans.filter((k) => k.k <= 40).map((k) => [k.k, k.ari]) },
                ]} />
              <figcaption className="caption">Fig. 4 — Adjusted Rand index against O*NET&apos;s official job families. The GMM agrees more at nearly every K.</figcaption>
            </figure>
            <figure style={{ margin: 0 }}>
              <BarRows rows={svm.perFamilyF1.map((r) => ({ label: r.family, value: r.f1 }))} format={f2} highlight={(l) => !/Farming|Construction|Personal Care/.test(l)} />
              <figcaption className="caption">Fig. 5 — SVM F1 per job family on unseen titles. Weakest: farming, construction and personal care, which have few, varied posts.</figcaption>
            </figure>
            <figure style={{ margin: 0 }}>
              <AucDots rows={[
                ...fit.evaluation.map((e) => ({ label: e.scheme === "cv+job disjoint" ? "CVs and jobs unseen" : e.scheme === "cv-grouped" ? "CVs unseen" : "Jobs unseen", model: e.rocAuc, baseline: e.baselineRocAuc })),
              ]} />
              <figcaption className="caption">Fig. 6 — Fit model ROC-AUC (●) against the skill-overlap baseline (○) under three ways of splitting the data. 0.5 is chance.</figcaption>
            </figure>
          </div>
          <figure style={{ margin: "40px 0 0" }}>
            <p className="label">The fit model&apos;s weights (standardised inputs)</p>
            <Diverging rows={Object.entries(fit.coefficients).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: LABELS[k] ?? k, value: v }))} />
            <figcaption className="caption">
              Fig. 7 — Positive weights raise the chance of a Good Fit. Being overqualified lowers it most: in the labelled data,
              senior CVs for junior posts were rarely called a fit. The NumPy version matches scikit-learn to within {fit.scratchMaxCoefDiff.toExponential(0)}.
            </figcaption>
          </figure>
        </Section>

        {/* ------------------------------------------------------------- V */}
        <Section id="limits" n="V" title="Limits and ethics">
          <ul className="ruled">
            <li><strong>Fit labels come from one public dataset.</strong> They reflect how its annotators judged fit, not a hiring decision.</li>
            <li><strong>The models were trained on US data; the live jobs are from Europe.</strong> Titles and requirements can be described differently.</li>
            <li><strong>Scores are cautious.</strong> Only {Math.round(cvGrouped.positiveRate * 100)}% of training pairs are a Good Fit, so 25% is average and scores rarely pass 60%.</li>
            <li><strong>We never use name, gender, age or photos.</strong> Only skills, years of experience, education level and seniority are read.</li>
            <li><strong>Nothing is stored.</strong> Your CV is read in memory for each request; your edits live in this browser tab only.</li>
          </ul>
        </Section>

        {/* ------------------------------------------------------------- VI */}
        <Section id="sources" n="VI" title="Sources">
          <ul className="ruled small">
            <li>National Center for O*NET Development. <em>O*NET 31.0 Database</em>. CC BY 4.0. Occupations, skill, knowledge and technology ratings.</li>
            <li><em>LinkedIn Job Postings (2023–2024)</em>. Kaggle. Training data for the job-family SVM.</li>
            <li><em>Resume–job description fit</em> pairs. Hugging Face. Labelled pairs for the fit model.</li>
            <li>Arbeitnow. <em>Job board API</em>. The live job posts, refreshed daily.</li>
          </ul>
        </Section>
      </article>
    </div>
  );
}

function Section({ id, n, title, children }: { id: string; n: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} style={{ borderTop: "1px solid var(--rule)", marginTop: 48, paddingTop: 32, scrollMarginTop: 90 }}>
      <h2 className="h2" style={{ marginBottom: 24 }}>{n}. {title}</h2>
      {children}
    </section>
  );
}

function ModelCol({ name, tag, q, why, data, figure, figureNote }: {
  name: string; tag: string; q: string; why: string; data: string; figure: string; figureNote: string;
}) {
  return (
    <div style={{ padding: "0 20px" }}>
      <p className="mono tiny muted" style={{ margin: 0 }}>{tag}</p>
      <h3 className="h3" style={{ margin: "6px 0 10px" }}>{name}</h3>
      <p className="serif italic" style={{ margin: "0 0 10px" }}>{q}</p>
      <p className="small muted">{why}</p>
      <p className="small muted">{data}</p>
      <p className="num" style={{ fontSize: 40, margin: "12px 0 4px" }}>{figure}</p>
      <p className="small">{figureNote}</p>
    </div>
  );
}

function AucDots({ rows }: { rows: { label: string; model: number; baseline: number }[] }) {
  const x = (v: number) => ((v - 0.5) / 0.2) * 100;
  return (
    <div>
      {rows.map((r) => (
        <div key={r.label} className="row" style={{ gap: 12, padding: "10px 0", borderBottom: "1px solid var(--rule)" }}>
          <span className="small" style={{ width: 150 }}>{r.label}</span>
          <div style={{ flex: 1, position: "relative", height: 16 }}>
            <div style={{ position: "absolute", left: 0, right: 0, top: 8, height: 1, background: "var(--rule-2)" }} />
            <span title={`baseline ${f2(r.baseline)}`} style={{ position: "absolute", left: `calc(${x(r.baseline)}% - 6px)`, top: 2, width: 12, height: 12, borderRadius: "50%", border: "1.5px solid var(--ink)", background: "var(--paper)" }} />
            <span title={`model ${f2(r.model)}`} style={{ position: "absolute", left: `calc(${x(r.model)}% - 6px)`, top: 2, width: 12, height: 12, borderRadius: "50%", background: "var(--ink)" }} />
          </div>
          <span className="mono small" style={{ width: 90, textAlign: "right" }}>{f2(r.model)} / {f2(r.baseline)}</span>
        </div>
      ))}
      <div className="row mono tiny muted" style={{ justifyContent: "space-between", marginLeft: 162, marginRight: 102, marginTop: 6 }}>
        <span>0.50</span><span>0.55</span><span>0.60</span><span>0.65</span><span>0.70</span>
      </div>
    </div>
  );
}

function Pipeline() {
  const box = (x: number, y: number, w: number, text: string[], tag?: string) => (
    <g>
      <rect x={x} y={y} width={w} height={54} fill="var(--paper)" stroke="var(--ink)" />
      {tag && <text x={x + w - 6} y={y + 12} textAnchor="end" fontSize={9} fill="var(--ink-2)" style={{ fontFamily: "var(--mono)" }}>[{tag}]</text>}
      {text.map((t, i) => (
        <text key={t} x={x + w / 2} y={y + 27 + (i - (text.length - 1) / 2) * 15 + 4} textAnchor="middle" fontSize={12} style={{ fontFamily: "var(--mono)" }}>{t}</text>
      ))}
    </g>
  );
  const arrow = (d: string) => <path d={d} fill="none" stroke="var(--ink)" markerEnd="url(#arr)" />;
  return (
    <svg viewBox="0 0 860 250" style={{ width: "100%", height: "auto" }} role="img"
      aria-label="CV to skill extraction, then GMM, SVM and logistic regression, then explanations">
      <defs>
        <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10" fill="none" stroke="var(--ink)" /></marker>
      </defs>
      {/* document */}
      <path d="M10 98 h44 l14 14 v58 h-58 Z M54 98 v14 h14" fill="var(--paper)" stroke="var(--ink)" />
      {[124, 134, 144, 154].map((y) => <line key={y} x1={20} x2={58} y1={y} y2={y} stroke="var(--ink)" strokeWidth={0.8} />)}
      <text x={39} y={190} textAnchor="middle" fontSize={11} style={{ fontFamily: "var(--mono)" }}>CV</text>
      {arrow("M74 134 H104")}
      {box(106, 107, 150, ["SKILL EXTRACTION", "370-SKILL DICTIONARY"])}
      {arrow("M256 134 H286 V48 H318")}
      {arrow("M256 134 H318")}
      {box(320, 21, 200, ["GAUSSIAN MIXTURE", "21 CAREER FAMILIES"], "UNSUPERVISED")}
      {box(320, 107, 200, ["LINEAR SVM", "JOB FAMILY OF A POST"], "SUPERVISED")}
      {arrow("M256 134 H286 V220 H318")}
      {box(320, 193, 200, ["LOGISTIC REGRESSION", "P(GOOD FIT)"], "SUPERVISED")}
      {arrow("M520 48 H560 V205 H522")}
      {arrow("M520 134 H545 V215 H522")}
      {arrow("M520 225 H600 V134 H640")}
      {arrow("M520 48 H600 V120 H640")}
      {box(642, 107, 210, ["MAP · MATCHES", "WHY · WHAT-IF · PLAN"])}
    </svg>
  );
}
