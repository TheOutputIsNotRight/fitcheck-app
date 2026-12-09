// Copies the evaluation numbers the "How it works" page draws from the ML repo
// (fitcheck-ml/reports) into src/data/reports.json, so the site's figures are real.
// Run: node scripts/export-reports.mjs   (only needed after retraining)
import { readFileSync, writeFileSync } from "node:fs";

const REPORTS = new URL("../../../fitcheck-ml/reports/", import.meta.url);
const read = (f) => readFileSync(new URL(f, REPORTS), "utf8");
const csv = (f) => {
  const [head, ...rows] = read(f).trim().split(/\r?\n/);
  const cols = head.split(",");
  return rows.map((r) => Object.fromEntries(r.split(",").map((v, i) => [cols[i], isNaN(+v) ? v : +v])));
};

const map = JSON.parse(read("career_map_metrics.json"));
const svm = JSON.parse(read("job_classifier_metrics.json"));
const fit = JSON.parse(read("fit_model_metrics.json"));
const round = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d;

const out = {
  careerMap: {
    k: map.k, covariance: map.covariance, occupations: map.n_occupations, ratings: map.n_features,
    pcaComponents: map.pca_components, pcaVariance: round(map.pca_variance_kept),
    gmmAri: round(map.gmm_ari_vs_official_families), kmeansAri: round(map.kmeans_ari_vs_official_families),
    gmmSilhouette: round(map.gmm_silhouette), kmeansSilhouette: round(map.kmeans_silhouette),
    meanMembership: round(map.mean_max_membership_prob), uncertainShare: round(map.share_occupations_below_80pct_membership),
    // BIC of the chosen covariance type, K = 2..40 (mean and spread over 3 seeds)
    bic: csv("career_map_bic.csv").filter((r) => r.cov === map.covariance)
      .map((r) => ({ k: r.k, bic: Math.round(r.bic_mean), sd: Math.round(r.bic_sd), ari: round(r.ari_official) })),
    kmeans: csv("career_map_kmeans.csv").map((r) => ({ k: r.k, ari: round(r.ari_official), silhouette: round(r.silhouette) })),
  },
  jobClassifier: {
    posts: svm.labelled_posts, titles: svm.distinct_core_titles, C: svm.best_C,
    macroF1: round(svm.grouped_cv_macro_f1), accuracy: round(svm.grouped_cv_accuracy),
    linkedinPosts: svm.linkedin_check_posts, linkedinConsistency: round(svm.linkedin_consistency),
    linkedinBaseline: round(svm.linkedin_baseline_consistency),
    perFamilyF1: Object.entries(svm.per_family_f1).map(([family, f1]) => ({ family, f1 })).sort((a, b) => b.f1 - a.f1),
  },
  fitModel: {
    C: fit.C, threshold: round(fit.threshold), coefficients: fit.coefficients,
    evaluation: Object.entries(fit.evaluation).map(([scheme, e]) => ({
      scheme, n: e.n, rocAuc: round(e.roc_auc), prAuc: round(e.pr_auc), positiveRate: round(e.positive_rate),
      baselineRocAuc: round(e.baseline_skill_coverage_roc_auc),
    })),
    shortcut: {
      jobIdVariance: round(fit.shortcut_check.label_variance_explained_by_job_id),
      jobTextCvGrouped: round(fit.shortcut_check["job_text_only_roc_auc_cv-grouped"]),
      jobTextJobGrouped: round(fit.shortcut_check["job_text_only_roc_auc_job-grouped"]),
    },
    scratchMaxCoefDiff: fit.scratch_vs_sklearn.max_coef_difference,
    threeClass: fit.three_class,
  },
};
writeFileSync(new URL("../src/data/reports.json", import.meta.url), JSON.stringify(out, null, 1));
console.log("wrote src/data/reports.json");
