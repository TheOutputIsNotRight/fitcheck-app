// Labels and number formats shared by every page.

export const EDUCATION = ["Not stated", "High school", "Associate / certificate", "Bachelor's", "Master's", "Doctorate"];
export const SENIORITY = ["Intern", "Junior", "Mid", "Senior", "Lead"];

// Fit bands. 1 in 4 training pairs is a Good Fit, so 25% is average and the
// model's decision threshold sits at about 20%.
export type Band = "strong" | "possible" | "stretch";
export const STRONG = 0.4;
export const POSSIBLE = 0.2;

export function band(p: number): Band {
  return p >= STRONG ? "strong" : p >= POSSIBLE ? "possible" : "stretch";
}
export const BAND_LABEL: Record<Band, string> = { strong: "Strong", possible: "Possible", stretch: "Stretch" };

export const pct = (p: number, digits = 0) => `${(p * 100).toFixed(digits)}%`;
export const pts = (d: number) => `${d >= 0 ? "+" : "−"}${Math.abs(d * 100).toFixed(1)} pts`;
export const years = (y: number) => (y === 0 ? "0 yrs" : `${y % 1 === 0 ? y : y.toFixed(1)} yr${y === 1 ? "" : "s"}`);

export function ago(iso: string | null | undefined): string {
  if (!iso) return "";
  const mins = Math.max(0, (Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${Math.round(mins)} min ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
  const d = Math.round(mins / 60 / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

export const JOB_ZONE = ["", "little preparation", "some preparation", "medium preparation",
  "considerable preparation", "extensive preparation"];

export const two = (n: number) => String(n).padStart(2, "0");
