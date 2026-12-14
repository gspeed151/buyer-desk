/**
 * Market comps hub: everything about one car in one place (decode, recalls, known issues,
 * retail comps, wholesale slots, saved comps). Not part of the printout.
 * Never takes, stores or logs a customer name.
 */
import { and, desc, eq, gte, lte } from "drizzle-orm";
import { fillTemplate, sameModel, summarizeComps, type CompSummary, type Settings } from "@bd/core";
import { fetchMarketCheck, slotState, WHOLESALE_SLOTS, type CompListing, type CompQuery, type SlotState, type WholesaleSlot } from "@bd/feeds";
import type { DB } from "./client";
import { prepareSheet, type SheetData, type SheetDeps } from "./printout";
import * as s from "./schema";

export interface HubInput {
  vin?: string | null;
  year?: number | null;
  make?: string | null;
  model?: string | null;
  miles?: number | null;
  /** Skip the cache and ask MarketCheck again. */
  refresh?: boolean;
}

export interface RetailComps {
  state: "connected" | "not_connected" | "error" | "need_vehicle";
  message: string | null;
  from: "live" | "cache" | null;
  retrievedAt: string | null;
  numFound: number;
  listings: CompListing[];
  summary: CompSummary | null;
  query: CompQuery | null;
}

export interface HubData {
  sheet: SheetData;
  miles: number | null;
  area: { zip: string; radiusMiles: number; yearsEitherSide: number };
  retail: RetailComps;
  links: { key: string; label: string; url: string; note: string }[];
  wholesale: (WholesaleSlot & { state: SlotState })[];
  saved: (typeof s.comps.$inferSelect)[];
}

export interface HubDeps extends SheetDeps {
  env?: Record<string, string | undefined>;
}

// Small in-memory cache so a page reload does not spend another MarketCheck call
// (the free plan is 500 calls a month). Cleared when the app restarts.
const cache = new Map<string, { at: number; numFound: number; listings: CompListing[] }>();
export const clearCompsCache = () => cache.clear();

async function retailComps(q: CompQuery | null, settings: Settings["comps"], miles: number | null, refresh: boolean, deps: HubDeps, now: Date): Promise<RetailComps> {
  const env = deps.env ?? process.env;
  const key = env.MARKETCHECK_API_KEY;
  const empty = { from: null, retrievedAt: null, numFound: 0, listings: [] as CompListing[], summary: null, query: q };
  if (!q) return { ...empty, state: "need_vehicle", message: "Enter a VIN (or year and model) to pull comps." };
  if (!key) return { ...empty, state: "not_connected", message: "Live comps are off. Add a MarketCheck key to turn them on (free plan: 500 searches a month)." };
  if (deps.offline) return { ...empty, state: "error", message: "Offline: live comps skipped." };
  const ck = JSON.stringify(q);
  const hit = cache.get(ck);
  const fresh = hit && now.getTime() - hit.at < settings.cacheMinutes * 60_000;
  let from: "live" | "cache" = "cache";
  let res = hit;
  if (!fresh || refresh) {
    try {
      const r = await fetchMarketCheck(q, { apiKey: key, base: settings.marketcheckUrl, fetch: deps.fetch });
      res = { at: now.getTime(), numFound: r.numFound, listings: r.listings };
      cache.set(ck, res);
      from = "live";
    } catch (e) {
      const msg = e instanceof Error ? e.message : "MarketCheck did not answer.";
      if (!hit) return { ...empty, state: "error", message: msg };
      return { state: "error", message: `${msg} Showing the copy from earlier.`, from: "cache", retrievedAt: new Date(hit.at).toISOString(), numFound: hit.numFound, listings: hit.listings, summary: summarizeComps(hit.listings, { subjectMiles: miles }), query: q };
    }
  }
  const listings = [...res!.listings].sort((a, b) => (a.distMiles ?? 1e9) - (b.distMiles ?? 1e9));
  return { state: "connected", message: null, from, retrievedAt: new Date(res!.at).toISOString(), numFound: res!.numFound, listings, summary: summarizeComps(listings, { subjectMiles: miles }), query: q };
}

export async function buildHub(db: DB, input: HubInput, settings: Settings, deps: HubDeps = {}): Promise<HubData> {
  const now = deps.now ?? new Date();
  const c = settings.comps;
  const sheet = await prepareSheet(db, { vin: input.vin ?? null, year: input.year ?? null, make: input.make ?? null, model: input.model ?? null }, deps);
  const miles = input.miles != null && input.miles > 0 ? Math.round(input.miles) : null;
  const ready = !!(sheet.year && sheet.model);
  const q: CompQuery | null = ready ? { year: sheet.year!, make: sheet.make, model: sheet.model!, trim: sheet.decode?.trim ?? null, zip: c.zip, radiusMiles: c.radiusMiles, yearsEitherSide: c.yearsEitherSide, rows: c.maxListings } : null;
  const retail = await retailComps(q, c, miles, !!input.refresh, deps, now);
  const links = ready ? c.searchLinks.map((l) => ({ ...l, url: fillTemplate(l.url, { year: sheet.year!, make: sheet.make, model: sheet.model!, zip: c.zip, radiusMiles: c.radiusMiles, yearsEitherSide: c.yearsEitherSide, vin: sheet.vin }) })) : [];
  const env = deps.env ?? process.env;
  const wholesale = WHOLESALE_SLOTS.map((w) => ({ ...w, state: slotState(w, env) }));
  const practice = !settings.general.storeAiApproved;
  const saved = ready
    ? db.select().from(s.comps).where(and(eq(s.comps.isPractice, practice), gte(s.comps.year, sheet.year! - c.yearsEitherSide), lte(s.comps.year, sheet.year! + c.yearsEitherSide))).orderBy(desc(s.comps.dateSeen)).all()
        .filter((r) => sameModel(r.model, sheet.model!) && sameModel(r.make, sheet.make))
    : [];
  return { sheet, miles, area: { zip: c.zip, radiusMiles: c.radiusMiles, yearsEitherSide: c.yearsEitherSide }, retail, links, wholesale, saved };
}

/** Fields a comp may keep. Seller names and phone numbers have no field on purpose. */
export interface SaveCompInput {
  sourceType: string;
  url?: string | null;
  year: number;
  make: string;
  model: string;
  trim?: string | null;
  miles?: number | null;
  askingCents?: number | null;
  locationZip?: string | null;
  notes?: string | null;
  dateSeen: string;
  isPractice: boolean;
}

/** Takes phone numbers and email addresses out of free text before it is saved. */
export function scrubContact(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[removed]")
    .replace(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g, "[removed]");
}

export function saveComp(db: DB, input: SaveCompInput): { id: string } {
  const { sourceType, url, year, make, model, trim, miles, askingCents, locationZip, notes, dateSeen, isPractice } = input;
  const safeUrl = url && /^https?:\/\//i.test(url) ? url.slice(0, 500) : null;
  return db.insert(s.comps).values({
    sourceType: sourceType.slice(0, 40), url: safeUrl, year, make, model, trim: trim || null, miles: miles ?? null,
    askingCents: askingCents ?? null, locationZip: locationZip || null, notes: notes ? scrubContact(notes).slice(0, 300) : null, dateSeen, isPractice,
  }).returning({ id: s.comps.id }).get();
}
