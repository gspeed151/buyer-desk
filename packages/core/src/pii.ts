/**
 * Column names that would hold customer data. AGENTS.md: never store them.
 * Used by the schema scan test and (Phase 3) the upload mapper.
 */
export const PII_PATTERNS: RegExp[] = [
  /(^|_)(first|last|full|customer|seller|buyer|owner|contact)_?name($|_)/i,
  /(^|_)name$/i,
  /phone|cell|mobile/i,
  /e_?mail/i,
  /address|street/i,
  /(^|_)city($|_)/i,
  /(^|_)zip($|_)|postal/i,
  /(^|_)dl($|_)|driver_?licen/i,
  /ssn|social_?security/i,
  /payoff|bank|routing|account_?n/i,
  /birth|dob/i,
];

/**
 * Columns that match a pattern but are not about a person. Each one is reviewed here, in code,
 * so adding a new exception is a visible decision.
 */
export const PII_ALLOWLIST: Record<string, string> = {
  "connections.name": "name of an outside data source",
  "brand_configs.name": "name of a brand config",
  "mapping_templates.name": "name of a saved column mapping",
  "pay_scenarios.name": "name of a pay scenario",
  "run_lists.name": "name of an auction run list",
  "uploads.file_name": "name of an uploaded file",
  "dealers.name": "dealership business name",
  "dealers.city": "dealership business city",
  "comps.location_zip": "ZIP of a public listing, not a person",
};

export function isPiiColumn(table: string, column: string): boolean {
  if (PII_ALLOWLIST[`${table}.${column}`]) return false;
  return PII_PATTERNS.some((p) => p.test(column));
}
