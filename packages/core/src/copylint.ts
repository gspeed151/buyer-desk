export const EM_DASH = "—";

export interface LintHit { rule: string; match: string }

/** Script and UI copy lint (BUILD_SHEET 5.7). Phase 0 ships the em dash rule; pressure and pay words come from settings. */
export function lintCopy(text: string, opts: { pressureWords?: string[]; payWords?: string[] } = {}): LintHit[] {
  const hits: LintHit[] = [];
  if (text.includes(EM_DASH)) hits.push({ rule: "no_em_dash", match: EM_DASH });
  const lower = text.toLowerCase();
  for (const w of opts.pressureWords ?? []) if (lower.includes(w.toLowerCase())) hits.push({ rule: "pressure_word", match: w });
  for (const w of opts.payWords ?? []) if (new RegExp(`\\b${w}\\b`, "i").test(text)) hits.push({ rule: "pay_word", match: w });
  return hits;
}
