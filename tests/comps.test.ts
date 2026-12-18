/**
 * Market comps screen: math, search links, MarketCheck parsing, wholesale slots and the hub.
 * MarketCheck is stubbed. The fixture follows docs.marketcheck.com (not yet a live probe:
 * run `pnpm probe:marketcheck` on the Mac once a key exists).
 */
import { describe, it, expect, beforeAll } from "vitest";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { resetDb } from "../packages/db/src/reset";
import { openDb, type DB } from "../packages/db/src/client";
import { buildHub, clearCompsCache, saveComp, scrubContact } from "../packages/db/src/comps";
import { defaultSettings, fillTemplate, median, summarizeComps, slug } from "../packages/core/src";
import { marketCheckUrl, parseMarketCheck, redactKey, slotState, WHOLESALE_SLOTS } from "../packages/feeds/src/comps";
import * as s from "../packages/db/src/schema";

const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/marketcheck-active-docs-shape.json"), "utf8"));

describe("comps math", () => {
  it("median handles odd, even and empty", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(3); // (2+3)/2 rounded
    expect(median([])).toBeNull();
  });

  it("summarizes asking prices and leaves out placeholders", () => {
    const sum = summarizeComps([
      { priceCents: 1_800_000, miles: 40_000, daysOnMarket: 10 },
      { priceCents: 2_000_000, miles: 55_000, daysOnMarket: 30 },
      { priceCents: 2_200_000, miles: 90_000, daysOnMarket: 50 },
      { priceCents: 100, miles: 41_000 }, // "$1" listing
      { priceCents: null, miles: 42_000 },
    ], { subjectMiles: 50_000 });
    expect(sum.count).toBe(5);
    expect(sum.priced).toBe(3);
    expect(sum.lowCents).toBe(1_800_000);
    expect(sum.highCents).toBe(2_200_000);
    expect(sum.medianCents).toBe(2_000_000);
    expect(sum.medianDays).toBe(30);
    expect(sum.nearMiles).toEqual({ count: 2, medianCents: 1_900_000, band: 15_000 });
    expect(sum.reason).toMatch(/3 of 5 listings/);
    expect(sum.reason).not.toMatch(/—/);
  });

  it("says so when there are no listings", () => {
    expect(summarizeComps([]).reason).toBe("No listings found.");
  });
});

describe("search links", () => {
  const v = { year: 2019, make: "Nissan", model: "Rogue Sport", zip: "98033", radiusMiles: 100, yearsEitherSide: 1, vin: null };
  it("fills every default template with no leftovers", () => {
    for (const l of defaultSettings().comps.searchLinks) {
      const url = fillTemplate(l.url, v);
      expect(url, l.key).not.toMatch(/\{\w+\}/);
      expect(() => new URL(url), l.key).not.toThrow();
    }
  });
  it("uses slugs, years either side and km for Facebook", () => {
    expect(slug("Rogue Sport")).toBe("rogue-sport");
    const links = Object.fromEntries(defaultSettings().comps.searchLinks.map((l) => [l.key, fillTemplate(l.url, v)]));
    expect(links["cars-com"]).toContain("models[]=nissan-rogue-sport");
    expect(links["cars-com"]).toContain("year_min=2018&year_max=2020");
    expect(links["facebook"]).toContain("radius=161");
    expect(links["craigslist"]).toContain("postal=98033");
  });
  it("leaves an unknown placeholder visible", () => {
    expect(fillTemplate("x?{nope}", v)).toBe("x?{nope}");
  });
  it("defaults to Kirkland, 100 miles", () => {
    expect(defaultSettings().comps.zip).toBe("98033");
    expect(defaultSettings().comps.radiusMiles).toBe(100);
  });
});

describe("MarketCheck adapter", () => {
  it("builds the search", () => {
    const u = marketCheckUrl({ year: 2019, make: "Nissan", model: "Altima", zip: "98033", radiusMiles: 100, yearsEitherSide: 1, rows: 80 }, "https://api.marketcheck.com/v2/search/car/active");
    expect(u.searchParams.get("year")).toBe("2018,2019,2020");
    expect(u.searchParams.get("make")).toBe("nissan");
    expect(u.searchParams.get("radius")).toBe("100");
    expect(u.searchParams.get("car_type")).toBe("used");
    expect(u.searchParams.get("rows")).toBe("50");
  });
  it("hides the key", () => {
    expect(redactKey("https://x.test/a?api_key=secret123&zip=1")).not.toContain("secret123");
  });
  it("parses the documented shape into cents", () => {
    const r = parseMarketCheck(fixture);
    expect(r.numFound).toBe(37);
    expect(r.listings).toHaveLength(3);
    expect(r.listings[0]).toMatchObject({ year: 2019, make: "Nissan", model: "Altima", trim: "2.5 SV", priceCents: 1_899_500, miles: 48_210, daysOnMarket: 12, dealer: "Example Motors", city: "Bellevue", distMiles: 4.2 });
    expect(r.listings[2].priceCents).toBeNull(); // price 0 means no price
  });
  it("survives junk", () => {
    expect(parseMarketCheck(null).listings).toEqual([]);
    expect(parseMarketCheck({ listings: [{}] }).listings[0].priceCents).toBeNull();
  });
});

describe("wholesale slots", () => {
  it("are not connected without keys, and never claim connected when no adapter exists", () => {
    for (const w of WHOLESALE_SLOTS) {
      expect(slotState(w, {})).toBe("not_connected");
      expect(slotState(w, Object.fromEntries(w.env.map((k) => [k, "x"])))).toBe("key_found_not_built");
    }
  });
  it("keep the store tool vendor name out of the UI", () => {
    const text = JSON.stringify(WHOLESALE_SLOTS);
    expect(text).not.toMatch(/vauto|\bcox\b/i);
  });
});

describe("market comps hub", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bd-comps-"));
  const file = path.join(dir, "test.db");
  let db: DB;
  beforeAll(() => {
    resetDb(file);
    ({ db } = openDb(file));
  });
  const settings = defaultSettings();
  const noNet = (async () => { throw new Error("offline"); }) as unknown as typeof fetch;

  it("shows Not connected without a key and still builds links and slots", async () => {
    clearCompsCache();
    const hub = await buildHub(db, { year: 2019, model: "Altima", miles: 50_000 }, settings, { env: {}, fetch: noNet });
    expect(hub.retail.state).toBe("not_connected");
    expect(hub.links.length).toBe(settings.comps.searchLinks.length);
    expect(hub.wholesale.every((w) => w.state === "not_connected")).toBe(true);
  });

  it("asks MarketCheck once, then uses the saved copy", async () => {
    clearCompsCache();
    const calls: string[] = [];
    const f = (async (u: string | URL) => { calls.push(String(u)); return new Response(JSON.stringify(fixture), { status: 200 }); }) as typeof fetch;
    const deps = { env: { MARKETCHECK_API_KEY: "k" }, fetch: f };
    const a = await buildHub(db, { year: 2019, model: "Altima", miles: 50_000 }, settings, deps);
    expect(a.retail.state).toBe("connected");
    expect(a.retail.from).toBe("live");
    expect(a.retail.summary?.priced).toBe(2);
    expect(a.retail.listings[0].distMiles).toBe(4.2);
    const b = await buildHub(db, { year: 2019, model: "Altima" }, settings, deps);
    expect(b.retail.from).toBe("cache");
    expect(calls.filter((c) => c.includes("marketcheck"))).toHaveLength(1);
    await buildHub(db, { year: 2019, model: "Altima", refresh: true }, settings, deps);
    expect(calls.filter((c) => c.includes("marketcheck"))).toHaveLength(2);
  });

  it("explains a bad key in plain words", async () => {
    clearCompsCache();
    const f = (async (u: string | URL) => (String(u).includes("marketcheck") ? new Response("{}", { status: 401 }) : Promise.reject(new Error("offline")))) as typeof fetch;
    const hub = await buildHub(db, { year: 2018, model: "Rogue" }, settings, { env: { MARKETCHECK_API_KEY: "bad" }, fetch: f });
    expect(hub.retail.state).toBe("error");
    expect(hub.retail.message).toMatch(/MARKETCHECK_API_KEY/);
  });

  it("saves a comp without contact details and shows it for that car", async () => {
    saveComp(db, { sourceType: "Facebook Marketplace", url: "javascript:alert(1)", year: 2019, make: "Nissan", model: "Altima", miles: 61_000, askingCents: 1_750_000, notes: "Call Bob 425-555-0199 or bob@example.com, new tires", dateSeen: "2026-12-13", isPractice: false });
    const row = db.select().from(s.comps).all().find((c) => c.sourceType === "Facebook Marketplace")!;
    expect(row.url).toBeNull();
    expect(row.notes).not.toMatch(/555|example\.com/);
    expect(row.notes).toContain("new tires");
    const hub = await buildHub(db, { year: 2019, model: "Altima" }, settings, { env: {}, fetch: noNet });
    expect(hub.saved.some((c) => c.id === row.id)).toBe(true);
  });

  it("scrubs phone and email formats", () => {
    expect(scrubContact("(425) 555-0199 / 4255550199 / a.b@c.co")).toBe("[removed] / [removed] / [removed]");
  });
});
