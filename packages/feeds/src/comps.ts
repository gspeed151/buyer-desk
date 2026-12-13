/**
 * Market comps sources.
 *
 * Retail: MarketCheck is a licensed listings feed (dealer listings from many sites,
 * including the big marketplaces) with an official API. It turns on when
 * MARKETCHECK_API_KEY is set in apps/web/.env.local. Free plan: 500 calls a month.
 * The response shape below comes from docs.marketcheck.com (retrieved 2026-12-13) and
 * has NOT been probed live yet: the parser is defensive and `pnpm probe` checks it once a key exists.
 *
 * Wholesale: slots only. Each one shows what it needs before it can connect.
 * We never scrape marketplaces or log in to dealer tools (AGENTS.md).
 */

export interface CompQuery {
  year: number;
  make: string;
  model: string;
  trim?: string | null;
  zip: string;
  radiusMiles: number;
  yearsEitherSide?: number;
  rows?: number;
}

export interface CompListing {
  source: string;
  id: string;
  vin: string | null;
  year: number | null;
  make: string | null;
  model: string | null;
  trim: string | null;
  heading: string | null;
  priceCents: number | null;
  miles: number | null;
  daysOnMarket: number | null;
  dealer: string | null;
  city: string | null;
  state: string | null;
  distMiles: number | null;
  url: string | null;
}

export interface CompResult {
  source: string;
  numFound: number;
  listings: CompListing[];
  url: string;
}

export function marketCheckUrl(q: CompQuery, base: string): URL {
  const u = new URL(base);
  const span = q.yearsEitherSide ?? 0;
  const years = Array.from({ length: span * 2 + 1 }, (_, i) => q.year - span + i).join(",");
  u.searchParams.set("year", years);
  u.searchParams.set("make", q.make.toLowerCase());
  u.searchParams.set("model", q.model.toLowerCase());
  u.searchParams.set("zip", q.zip);
  u.searchParams.set("radius", String(q.radiusMiles));
  u.searchParams.set("car_type", "used");
  u.searchParams.set("rows", String(Math.min(50, q.rows ?? 50)));
  u.searchParams.set("sort_by", "dist");
  u.searchParams.set("sort_order", "asc");
  return u;
}

/** The URL with the key taken out, safe to show on screen or keep in logs. */
export const redactKey = (u: URL | string): string => {
  const x = new URL(String(u));
  if (x.searchParams.has("api_key")) x.searchParams.set("api_key", "HIDDEN");
  return x.toString();
};

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

export function parseMarketCheck(body: unknown, url = ""): CompResult {
  const b = obj(body);
  const rows = Array.isArray(b.listings) ? b.listings : [];
  const listings: CompListing[] = rows.map((r, i) => {
    const x = obj(r);
    const build = obj(x.build);
    const dealer = obj(x.dealer);
    const price = num(x.price);
    return {
      source: "MarketCheck",
      id: str(x.id) ?? str(x.vin) ?? `row-${i}`,
      vin: str(x.vin),
      year: num(build.year),
      make: str(build.make),
      model: str(build.model),
      trim: str(build.trim),
      heading: str(x.heading),
      priceCents: price != null && price > 0 ? Math.round(price * 100) : null,
      miles: num(x.miles),
      daysOnMarket: num(x.dom) ?? num(x.dom_active),
      dealer: str(dealer.name) ?? str(x.seller_name),
      city: str(dealer.city),
      state: str(dealer.state),
      distMiles: num(x.dist),
      url: str(x.vdp_url),
    };
  });
  return { source: "MarketCheck", numFound: num(b.num_found) ?? listings.length, listings, url };
}

export async function fetchMarketCheck(q: CompQuery, opts: { apiKey: string; base: string; fetch?: typeof fetch; timeoutMs?: number }): Promise<CompResult> {
  const u = marketCheckUrl(q, opts.base);
  u.searchParams.set("api_key", opts.apiKey);
  const res = await (opts.fetch ?? fetch)(u, { signal: AbortSignal.timeout(opts.timeoutMs ?? 15_000), headers: { accept: "application/json" } });
  const safe = redactKey(u);
  if (res.status === 401 || res.status === 403) throw new Error(`MarketCheck said the key is not allowed (HTTP ${res.status}). Check MARKETCHECK_API_KEY.`);
  if (res.status === 429) throw new Error("MarketCheck says too many calls (HTTP 429). The free plan is 500 calls a month.");
  if (!res.ok) throw new Error(`MarketCheck answered HTTP ${res.status}.`);
  return parseMarketCheck(await res.json(), safe);
}

/** A wholesale or book-value source that can plug in later. */
export interface WholesaleSlot {
  key: string;
  name: string;
  gives: string;
  needs: string;
  /** Env var names that must be set before an adapter can run. */
  env: string[];
  docsUrl: string | null;
  /** True once code exists that can call it. None do yet. */
  built: boolean;
}

export const WHOLESALE_SLOTS: WholesaleSlot[] = [
  { key: "manheim-mmr", name: "Manheim MMR", gives: "Wholesale value by VIN, adjusted for miles, region and grade, plus recent auction sales.", needs: "A Manheim dealer account, then an API key from Manheim's developer site (access request). Usually comes through the store.", env: ["MANHEIM_CLIENT_ID", "MANHEIM_CLIENT_SECRET"], docsUrl: "https://developer.manheim.com/apis/marketplace/valuations.html", built: false },
  { key: "store-pricing-tool", name: "Store appraisal and pricing tool", gives: "Your store's own appraisal numbers, market days supply and cost to market.", needs: "Store approval and an API agreement from the tool's maker. Until then, type the numbers into the case.", env: ["STORE_PRICING_API_KEY"], docsUrl: null, built: false },
  { key: "black-book", name: "Black Book", gives: "Daily wholesale and retail book values by VIN.", needs: "A paid Black Book data license.", env: ["BLACKBOOK_API_KEY"], docsUrl: "https://www.blackbook.com", built: false },
  { key: "jd-power", name: "J.D. Power values", gives: "Trade-in and wholesale book values.", needs: "A paid J.D. Power ValuesAPI license.", env: ["JDPOWER_API_KEY"], docsUrl: "https://www.jdpower.com/business/vehicle-valuation", built: false },
  { key: "acv", name: "ACV Auctions", gives: "Recent wholesale sale prices from online dealer auctions.", needs: "An ACV dealer account and API access from ACV.", env: ["ACV_API_KEY"], docsUrl: "https://www.acvauctions.com", built: false },
];

export type SlotState = "not_connected" | "key_found_not_built" | "connected";

export function slotState(slot: WholesaleSlot, env: Record<string, string | undefined>): SlotState {
  const hasKeys = slot.env.every((k) => !!env[k]);
  if (!hasKeys) return "not_connected";
  return slot.built ? "connected" : "key_found_not_built";
}
