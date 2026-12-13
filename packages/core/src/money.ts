/** Money is always integer cents. These helpers are the only place dollars appear. */
export const dollarsToCents = (d: number): number => Math.round(d * 100);

export function formatCents(cents: number | null | undefined, opts: { whole?: boolean } = {}): string {
  if (cents == null) return "";
  const whole = opts.whole ?? true;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(cents / 100);
}

/** Percent stored as a decimal (0.25), shown as "25%". */
export const formatPct = (d: number | null | undefined, digits = 0): string =>
  d == null ? "" : `${(d * 100).toFixed(digits)}%`;
