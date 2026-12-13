/**
 * Pre-appraisal sheet logic (ADDENDUM_VIN_PRINTOUT.md). Pure and offline.
 * The customer name is never an input here: it lives only in the print view's state.
 */

export type Severity = "RED" | "AMBER" | "INFO";
export type FactStatus = "verified" | "partial" | "unverified";

export interface CatalogIssue {
  code: string;
  make: string;
  models: string[];
  yearFrom: number;
  yearTo: number;
  powertrain: string;
  component: string;
  issue: string;
  symptoms: string;
  howToCheck: string;
  costText: string;
  severity: Severity;
  refType: string | null;
  refId: string | null;
  status: FactStatus;
  notes: string | null;
  sourceKeys: string[];
}

export interface DecodedPowertrain {
  displacementL?: number | null;
  transmission?: "manual" | "automatic" | "cvt" | null;
}

export interface SheetIssue extends CatalogIssue {
  mayNotApply: string | null;
}

const SEV_ORDER: Record<Severity, number> = { RED: 0, AMBER: 1, INFO: 2 };
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export const sameModel = (a: string, b: string) => norm(a) === norm(b);

/** Catalog rows that are recall campaigns (they print in the issue table with their campaign id). */
export const isRecall = (i: Pick<CatalogIssue, "refType">) => /^recall/i.test(i.refType ?? "");

/**
 * Greys out an issue when the decoded powertrain is known and clearly different.
 * Only two clear cases: transmission type and engine size. Anything unsure stays applicable.
 */
export function powertrainMismatch(powertrain: string, pt: DecodedPowertrain): string | null {
  const p = powertrain.toLowerCase();
  if (pt.transmission) {
    const wantsAuto = /automatic only|automatic transmission|\b\dat\b/.test(p) && !/manual|\b\d?mt\b|cvt/.test(p);
    const wantsCvt = /\bcvt\b/.test(p) && !/manual|\bmt\b|automatic/.test(p);
    if (wantsAuto && pt.transmission === "manual") return "decoded transmission is manual";
    if (wantsCvt && pt.transmission === "manual") return "decoded transmission is manual, not CVT";
  }
  if (pt.displacementL) {
    const sizes = [...p.matchAll(/(\d\.\d)\s*l\b/g)].map((m) => Number(m[1]));
    if (sizes.length && !sizes.some((x) => Math.abs(x - pt.displacementL!) < 0.06)) return `decoded engine is ${pt.displacementL.toFixed(1)}L`;
  }
  return null;
}

export function matchIssues(issues: CatalogIssue[], q: { make: string; model: string; year: number }, pt: DecodedPowertrain = {}): SheetIssue[] {
  return issues
    .filter((i) => sameModel(i.make, q.make) && i.models.some((m) => sameModel(m, q.model)) && i.yearFrom <= q.year && q.year <= i.yearTo)
    .map((i) => ({ ...i, mayNotApply: powertrainMismatch(i.powertrain, pt) }))
    .sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity] || a.code.localeCompare(b.code, "en", { numeric: true }));
}

/** Model year from VIN position 10. Position 7 a letter means 2010 or later (cars and light trucks). */
const YEAR_CODES = "ABCDEFGHJKLMNPRSTVWXY123456789";
export function yearFromVin(vin: string): number | null {
  const v = vin.trim().toUpperCase();
  if (v.length < 10) return null;
  const i = YEAR_CODES.indexOf(v[9]);
  if (i < 0) return null;
  const base = 1980 + i;
  return /[A-Z]/.test(v[6] ?? "") ? base + 30 : base;
}

/** Partial VINs for vPIC use `*` for unknown characters. */
export function checkPartialVin(raw: string): { ok: true; vin: string } | { ok: false; reason: string } {
  const vin = raw.trim().toUpperCase().replace(/_/g, "*");
  if (vin.length !== 17) return { ok: false, reason: `VIN has ${vin.length} characters, needs 17 (use * for unknown ones).` };
  if (/[IOQ]/.test(vin)) return { ok: false, reason: "VINs never use the letters I, O or Q. Check for a 1 or 0." };
  if (!/^[A-HJ-NPR-Z0-9*]{17}$/.test(vin)) return { ok: false, reason: "VIN has a character that is not a letter, number or *." };
  return { ok: true, vin };
}
