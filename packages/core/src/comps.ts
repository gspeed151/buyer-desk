/**
 * Pure math for the Market comps screen. Money in integer cents.
 * Every summary keeps a plain-English reason so the screen can say how it got there.
 */
export interface CompPoint {
  priceCents: number | null;
  miles: number | null;
  daysOnMarket?: number | null;
}

export interface CompSummary {
  count: number;
  priced: number;
  lowCents: number | null;
  highCents: number | null;
  medianCents: number | null;
  avgCents: number | null;
  medianMiles: number | null;
  medianDays: number | null;
  /** Listings within `milesBand` of the car being appraised, when its miles are known. */
  nearMiles: { count: number; medianCents: number | null; band: number } | null;
  reason: string;
}

export function median(values: number[]): number | null {
  const v = values.filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : Math.round((v[mid - 1] + v[mid]) / 2);
}

/** Asking prices under $500 are placeholders ("call for price", $1 listings) and are left out. */
export const MIN_REAL_PRICE_CENTS = 50_000;

export function summarizeComps(points: CompPoint[], opts: { subjectMiles?: number | null; milesBand?: number } = {}): CompSummary {
  const band = opts.milesBand ?? 15_000;
  const priced = points.filter((p) => p.priceCents != null && p.priceCents >= MIN_REAL_PRICE_CENTS);
  const prices = priced.map((p) => p.priceCents!);
  const miles = points.map((p) => p.miles).filter((m): m is number => m != null && m > 0);
  const days = points.map((p) => p.daysOnMarket).filter((d): d is number => d != null && d >= 0);
  const avg = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : null;
  let nearMiles: CompSummary["nearMiles"] = null;
  if (opts.subjectMiles != null && opts.subjectMiles > 0) {
    const near = priced.filter((p) => p.miles != null && Math.abs(p.miles - opts.subjectMiles!) <= band);
    nearMiles = { count: near.length, medianCents: median(near.map((p) => p.priceCents!)), band };
  }
  const skipped = points.length - priced.length;
  const reason = !points.length
    ? "No listings found."
    : `${priced.length} of ${points.length} listings have a real asking price${skipped ? ` (${skipped} left out: no price or under $500)` : ""}. Median is the middle asking price, so one odd listing cannot drag it.`
      + (nearMiles ? ` ${nearMiles.count} ${nearMiles.count === 1 ? "is" : "are"} within ${band.toLocaleString("en-US")} miles of this car.` : "");
  return {
    count: points.length, priced: priced.length,
    lowCents: prices.length ? Math.min(...prices) : null,
    highCents: prices.length ? Math.max(...prices) : null,
    medianCents: median(prices), avgCents: avg,
    medianMiles: median(miles), medianDays: median(days), nearMiles, reason,
  };
}

export interface LinkVars {
  year: number;
  make: string;
  model: string;
  zip: string;
  radiusMiles: number;
  yearsEitherSide?: number;
  vin?: string | null;
}

export const slug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Fills a search link template. Unknown {names} are left as they are so a typo shows up on screen. */
export function fillTemplate(template: string, v: LinkVars): string {
  const span = v.yearsEitherSide ?? 0;
  const map: Record<string, string> = {
    year: String(v.year),
    yearFrom: String(v.year - span),
    yearTo: String(v.year + span),
    make: encodeURIComponent(v.make.toLowerCase()),
    model: encodeURIComponent(v.model.toLowerCase()),
    makeSlug: slug(v.make),
    modelSlug: slug(v.model),
    zip: encodeURIComponent(v.zip),
    radius: String(v.radiusMiles),
    radiusKm: String(Math.round(v.radiusMiles * 1.609344)),
    query: encodeURIComponent(`${v.year} ${v.make} ${v.model}`),
    vin: encodeURIComponent(v.vin ?? ""),
  };
  return template.replace(/\{(\w+)\}/g, (all, k: string) => (k in map ? map[k] : all));
}
