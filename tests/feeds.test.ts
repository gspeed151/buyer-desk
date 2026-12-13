import { describe, it, expect, beforeAll } from "vitest";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { eq } from "drizzle-orm";
import { resetDb } from "../packages/db/src/reset";
import { openDb } from "../packages/db/src/client";
import * as s from "../packages/db/src/schema";
import { INTERRUPTED_MESSAGE, catalogVehicles, closeInterruptedRuns, isDue, runDueFeeds, runFeed, readSettings, upsertRecalls } from "../packages/db/src/feeds";
import { parseRss, parseRssDate, tagModels, decodeEntities } from "../packages/feeds/src/rss";
import { parseFredCsv, cpiChange } from "../packages/feeds/src/fred";
import { fetchRecalls, parseComplaints, parseNhtsaBody, parseRecalls, nhtsaDateToIso } from "../packages/feeds/src/nhtsa";
import { scheduleHours, defaultFeeds } from "../packages/core/src/settings";

const fx = (name: string) => fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8");
const usaRss = fx("nissan-usa-rss.xml");
const globalRss = fx("nissan-global-rss.xml");
const fredCsv = fx("fred-CUSR0000SETA02.csv");
const recallsJson = fx("nhtsa-recalls-2005-frontier.json");

describe("Nissan newsroom RSS (shape from data/probes 2026-12-13)", () => {
  it("reads every item from the USA feed with clean titles, https links and ISO dates", () => {
    const items = parseRss(usaRss, "nissan-usa-news");
    expect(items).toHaveLength(36);
    expect(items[0].title).toBe("Nissan invests $1.4 billion in U.S. manufacturing to power next-generation SUVs, trucks and hybrids");
    expect(items[0].url).toBe("https://usa.nissannews.com/en-US/releases/nissan-invests-one-point-four-billion-in-us-manufacturing-to-power-next-generation-suvs-trucks-and-hybrids");
    expect(items[0].publishedAt).toBe("2026-12-11T09:00:00.000Z");
    expect(items[0].tags).toContain("rogue hybrid");
    for (const i of items) {
      expect(i.title).not.toMatch(/^\s|\s$|\n/);
      expect(i.url.startsWith("https://")).toBe(true);
      expect(i.publishedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    }
    expect(new Set(items.map((i) => i.url)).size).toBe(36);
  });

  it("reads the global feed too", () => {
    const items = parseRss(globalRss, "nissan-global-news");
    expect(items.length).toBeGreaterThan(10);
    expect(items[0].publishedAt).toBe("2026-12-11T09:00:30.000Z");
  });

  it("handles the loose date format and entities", () => {
    expect(parseRssDate("  Fri, 11 Dec 2026 09:00:00 Z ")).toBe("2026-12-11T09:00:00.000Z");
    expect(parseRssDate("Fri, 11 Dec 2026 09:00:00 +0000")).toBe("2026-12-11T09:00:00.000Z");
    expect(parseRssDate("not a date")).toBeNull();
    expect(parseRssDate(null)).toBeNull();
    expect(decodeEntities("Nissan&#39;s &amp; INFINITI&#x27;s &quot;Rogue&quot;")).toBe(`Nissan's & INFINITI's "Rogue"`);
  });

  it("tags headlines with catalog model names on word boundaries", () => {
    const models = ["Rogue", "Rogue Sport", "Kicks", "Leaf", "Z"];
    const item = { source: "x", title: "The 2027 Rogue arrives; Kicks gets new colors", url: "https://a", publishedAt: null, tags: ["rogue hybrid"] };
    expect(tagModels(item, models).tags).toEqual(["rogue hybrid", "model:Rogue", "model:Kicks"]);
    const noZ = { ...item, title: "Zero emissions pizza", tags: [] };
    expect(tagModels(noZ, models).tags).toEqual([]);
  });
});

describe("FRED used car price index CSV", () => {
  it("parses every monthly row and skips nothing on the real file", () => {
    const pts = parseFredCsv(fredCsv);
    expect(pts.length).toBe(fredCsv.trim().split("\n").length - 1);
    expect(pts[0]).toEqual({ seriesId: "CUSR0000SETA02", period: "1953-01", value: 28.7 });
    expect(pts[pts.length - 1]).toEqual({ seriesId: "CUSR0000SETA02", period: "2026-11", value: 177.127 });
    expect(new Set(pts.map((p) => p.period)).size).toBe(pts.length);
  });

  it("skips missing values written as a dot and rejects the wrong file", () => {
    expect(parseFredCsv("observation_date,X\n2020-01-01,.\n2020-02-01,5\n", "X")).toEqual([{ seriesId: "X", period: "2020-02", value: 5 }]);
    expect(() => parseFredCsv("<html>blocked</html>")).toThrow(/observation_date/);
    expect(() => parseFredCsv(fredCsv, "CUSR0000SETA01")).toThrow(/no CUSR0000SETA01 column/);
  });

  it("computes month over month and year over year change as decimals", () => {
    const c = cpiChange(parseFredCsv(fredCsv))!;
    expect(c.latest.period).toBe("2026-11");
    expect(c.mom).toBeCloseTo(177.127 / 179.946 - 1, 6);
    expect(c.yoy).not.toBeNull();
    expect(cpiChange([])).toBeNull();
  });
});

describe("NHTSA complaints and recall dates", () => {
  it("groups complaints by component from the live shape (2019 Altima, checked 2026-12-13)", () => {
    const row = { manufacturer: "Nissan North America, Inc.", crash: false, fire: false, numberOfInjuries: 0, numberOfDeaths: 0, dateOfIncident: "12/01/2026", dateComplaintFiled: "12/08/2026", vin: "1N4BL4BV9KC", products: [{ type: "Vehicle", productYear: "2019", productMake: "NISSAN", productModel: "ALTIMA" }] };
    const body = {
      count: 4, message: "Results returned successfully",
      results: [
        { ...row, odiNumber: 11783410, components: "UNKNOWN OR OTHER", summary: "x" },
        { ...row, odiNumber: 11783411, components: "ELECTRICAL SYSTEM,ENGINE,FUEL/PROPULSION SYSTEM", summary: "y" },
        { ...row, odiNumber: 11783412, components: "ENGINE AND ENGINE COOLING,FUEL SYSTEM, GASOLINE", summary: "z" },
        { ...row, odiNumber: 11783413, components: "", summary: "w" },
      ],
    };
    expect(parseComplaints(body)).toEqual({ total: 4, byComponent: [
      { component: "ELECTRICAL SYSTEM", count: 1 }, { component: "ENGINE", count: 1 }, { component: "ENGINE AND ENGINE COOLING", count: 1 },
      { component: "FUEL SYSTEM, GASOLINE", count: 1 }, { component: "FUEL/PROPULSION SYSTEM", count: 1 }, { component: "UNKNOWN", count: 1 }, { component: "UNKNOWN OR OTHER", count: 1 },
    ] });
  });

  it("treats the probe's empty 400 body as no rows, not an error", () => {
    expect(parseComplaints({ count: 0, message: "Results returned successfully", results: [] })).toEqual({ total: 0, byComponent: [] });
    expect(parseComplaints(null)).toEqual({ total: 0, byComponent: [] });
  });

  it("treats NHTSA's HTTP 400 plus an empty results list as no rows, and anything else as a failure", async () => {
    const empty = '{"Count":0,"Message":"Results returned successfully","results":[]}';
    expect(parseNhtsaBody(400, empty, "recalls")).toEqual({ Count: 0, Message: "Results returned successfully", results: [] });
    expect(parseNhtsaBody(200, recallsJson, "recalls")).toMatchObject({ Count: 6 });
    expect(() => parseNhtsaBody(400, '{"message":"bad request"}', "recalls")).toThrow(/NHTSA recalls HTTP 400/);
    expect(() => parseNhtsaBody(500, empty, "complaints")).toThrow(/HTTP 500/);
    expect(() => parseNhtsaBody(200, "<html>maintenance</html>", "recalls")).toThrow(/non-JSON body/);
    const f: typeof fetch = async () => new Response(empty, { status: 400, headers: { "content-type": "application/json" } });
    expect(parseRecalls(await fetchRecalls("Nissan", "370Z", 2012, { fetch: f }))).toEqual([]);
  });

  it("reads NHTSA day/month/year dates", () => {
    expect(nhtsaDateToIso("20/05/2010")).toBe("2010-05-20");
    expect(nhtsaDateToIso("3/7/2007")).toBe("2007-07-03");
    expect(nhtsaDateToIso("2010-05-20")).toBeNull();
    expect(nhtsaDateToIso(null)).toBeNull();
    expect(parseRecalls(JSON.parse(recallsJson))).toHaveLength(6);
  });
});

describe("Feed settings", () => {
  it("reads schedules in hours and falls back to daily", () => {
    expect(scheduleHours("every 3h")).toBe(3);
    expect(scheduleHours("168h")).toBe(168);
    expect(scheduleHours("whenever")).toBe(24);
    expect(Object.keys(defaultFeeds())).toEqual(["nissan-usa-news", "nissan-global-news", "nhtsa-recalls", "nhtsa-complaints", "fred-cpi"]);
  });

  it("isDue respects the schedule and waits 30 minutes after a failure", () => {
    const now = new Date("2026-12-13T12:00:00Z");
    const base = { id: "x", tenantId: "brian", createdAt: "", updatedAt: "", feedId: "fred-cpi", itemCount: 0, consecutiveFailures: 0, lastError: null, lastAttemptAt: null, lastSuccessAt: null };
    expect(isDue(undefined, 24, now)).toBe(true);
    expect(isDue({ ...base, lastSuccessAt: "2026-12-13T00:00:00Z" }, 24, now)).toBe(false);
    expect(isDue({ ...base, lastSuccessAt: "2026-12-12T11:00:00Z" }, 24, now)).toBe(true);
    expect(isDue({ ...base, lastAttemptAt: "2026-12-13T11:50:00Z", consecutiveFailures: 1 }, 24, now)).toBe(false);
    expect(isDue({ ...base, lastAttemptAt: "2026-12-13T11:00:00Z", consecutiveFailures: 1 }, 24, now)).toBe(true);
  });
});

/* ---------- runner against a real SQLite file with a fake network ---------- */

const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "bd-feeds-")), "test.db");
beforeAll(() => { resetDb(file); });

const calls: string[] = [];
const fakeFetch: typeof fetch = async (input) => {
  const url = String(input);
  calls.push(url);
  const ok = (body: string, type = "application/json") => new Response(body, { status: 200, headers: { "content-type": type } });
  if (url.startsWith("https://usa.nissannews.com/en-US/rss")) return ok(usaRss, "application/xml");
  if (url.startsWith("https://global.nissannews.com/en/rss")) return ok(globalRss, "application/xml");
  if (url.startsWith("https://fred.stlouisfed.org/graph/fredgraph.csv")) return ok(fredCsv, "application/csv");
  if (url.startsWith("https://api.nhtsa.gov/recalls/recallsByVehicle")) {
    const u = new URL(url);
    if (u.searchParams.get("model") === "Frontier" && u.searchParams.get("modelYear") === "2026") return ok(recallsJson);
    // Live NHTSA (2026-12-13, 2012 370Z): no recalls comes back as HTTP 400 with a normal body
    return new Response(JSON.stringify({ Count: 0, Message: "Results returned successfully", results: [] }), { status: 400, headers: { "content-type": "application/json" } });
  }
  if (url.startsWith("https://api.nhtsa.gov/complaints/complaintsByVehicle")) {
    const u = new URL(url);
    if (u.searchParams.get("model") === "Rogue") return ok(JSON.stringify({ count: 2, results: [{ odiNumber: 1, components: "POWER TRAIN" }, { odiNumber: 2, components: "POWER TRAIN,ELECTRICAL SYSTEM" }] }));
    // NHTSA's "no rows" answer is HTTP 400 with a normal body (2026-12-13 probe)
    return new Response(JSON.stringify({ count: 0, message: "Results returned successfully", results: [] }), { status: 400, headers: { "content-type": "application/json" } });
  }
  return new Response("not found", { status: 404 });
};
const deps = { fetch: fakeFetch, rawDir: null, minGapMs: 0, retryDelayMs: 0, yearsBack: 1, log: () => undefined };

describe("Feed runner", () => {
  it("lists catalog vehicles inside the window and splits slash names", () => {
    const { db, sqlite } = openDb(file);
    const all = catalogVehicles(db, new Date("2021-06-01T00:00:00Z"), 15);
    sqlite.close();
    expect(all.some((v) => v.model === "NV200" && v.year === 2020)).toBe(true);
    expect(all.some((v) => v.model === "NV" && v.year === 2020)).toBe(true);
    expect(all.some((v) => v.model.includes("/"))).toBe(false);
    expect(all.every((v) => v.year >= 2006 && v.year <= 2022)).toBe(true);
    expect(all.some((v) => v.model === "Frontier" && v.year === 2022)).toBe(true);
  });

  it("pulls Nissan USA news into news_items and records success", async () => {
    const { db, sqlite } = openDb(file);
    const r1 = await runFeed(db, "nissan-usa-news", deps);
    expect(r1.status).toBe("ok");
    expect(r1.inserted).toBe(36);
    const r2 = await runFeed(db, "nissan-usa-news", deps);
    expect(r2).toMatchObject({ status: "ok", inserted: 0, updated: 36 });
    const rows = db.select().from(s.newsItems).all();
    expect(rows).toHaveLength(36);
    expect(rows.find((n) => n.title.startsWith("Nissan invests"))?.tags).toContain("model:Rogue");
    const st = db.select().from(s.feedStatus).where(eq(s.feedStatus.feedId, "nissan-usa-news")).get()!;
    expect(st.consecutiveFailures).toBe(0);
    expect(st.lastSuccessAt).toBeTruthy();
    expect(st.itemCount).toBe(36);
    const job = db.select().from(s.jobRuns).all().filter((j) => j.job === "feed:nissan-usa-news");
    expect(job.map((j) => j.status)).toEqual(["ok", "ok"]);
    sqlite.close();
  });

  it("pulls the FRED series into cpi_points as real (not practice) rows", async () => {
    const { db, sqlite } = openDb(file);
    const r = await runFeed(db, "fred-cpi", deps);
    expect(r.status).toBe("ok");
    expect(r.inserted).toBeGreaterThan(800);
    const real = db.select().from(s.cpiPoints).where(eq(s.cpiPoints.isPractice, false)).all();
    expect(real.length).toBe(r.inserted);
    expect(real.find((p) => p.period === "2026-11")?.value).toBe(177.127);
    const again = await runFeed(db, "fred-cpi", deps);
    expect(again).toMatchObject({ status: "ok", inserted: 0, updated: 0 });
    sqlite.close();
  });

  it("asks NHTSA for recalls and complaints one vehicle at a time and keeps first-seen dates", async () => {
    const { db, sqlite } = openDb(file);
    calls.length = 0;
    const r = await runFeed(db, "nhtsa-recalls", deps);
    expect(r.status).toBe("ok");
    expect(r.failedRequests).toBe(0);
    expect(r.requests).toBe(calls.filter((c) => c.includes("recallsByVehicle")).length);
    expect(r.inserted).toBe(6);
    const first = db.select().from(s.recalls).where(eq(s.recalls.campaignNumber, "10E019000")).get()!;
    expect(first.modelYear).toBe(2026);
    expect(first.verified).toBe(true);
    const again = await runFeed(db, "nhtsa-recalls", deps);
    expect(again).toMatchObject({ inserted: 0, updated: 6 });
    expect(db.select().from(s.recalls).where(eq(s.recalls.campaignNumber, "10E019000")).get()!.createdAt).toBe(first.createdAt);

    const c = await runFeed(db, "nhtsa-complaints", deps);
    expect(c.status).toBe("ok");
    expect(c.failedRequests).toBe(0);
    const parts = db.select().from(s.complaintsSummary).all();
    expect(parts.filter((p) => p.model === "Rogue" && p.component === "POWER TRAIN").every((p) => p.count === 2)).toBe(true);
    expect(parts.some((p) => p.model === "Frontier")).toBe(false);
    sqlite.close();
  });

  it("records a failure without throwing, then backs off", async () => {
    const { db, sqlite } = openDb(file);
    const broken: typeof fetch = async () => { throw new Error("getaddrinfo ENOTFOUND"); };
    const r = await runFeed(db, "nissan-usa-news", { ...deps, fetch: broken });
    expect(r.status).toBe("failed");
    expect(r.reason).toMatch(/ENOTFOUND/);
    const st = db.select().from(s.feedStatus).where(eq(s.feedStatus.feedId, "nissan-usa-news")).get()!;
    expect(st.consecutiveFailures).toBe(1);
    expect(st.lastError).toMatch(/ENOTFOUND/);
    expect(st.lastSuccessAt).toBeTruthy();
    const due = await runDueFeeds(db, deps);
    expect(due.find((d) => d.feedId === "nissan-usa-news")?.status).toBe("skipped");
    expect(due.find((d) => d.feedId === "nissan-global-news")).toMatchObject({ status: "skipped", reason: "turned off in Settings" });
    const ok = await runFeed(db, "nissan-usa-news", deps);
    expect(ok.status).toBe("ok");
    expect(db.select().from(s.feedStatus).where(eq(s.feedStatus.feedId, "nissan-usa-news")).get()!.consecutiveFailures).toBe(0);
    sqlite.close();
  });

  it("gives up a vehicle sweep after five straight failures instead of grinding through every model", async () => {
    const { db, sqlite } = openDb(file);
    let n = 0;
    const offline: typeof fetch = async () => { n++; throw new Error("fetch failed"); };
    const r = await runFeed(db, "nhtsa-recalls", { ...deps, fetch: offline });
    expect(r.status).toBe("failed");
    expect(r.reason).toMatch(/first 5 requests failed/i);
    expect(r.failedRequests).toBe(5);
    expect(n).toBe(15); // five vehicles, three tries each
    expect(db.select().from(s.feedStatus).where(eq(s.feedStatus.feedId, "nhtsa-recalls")).get()!.lastSuccessAt).toBeTruthy();
    sqlite.close();
  });

  it("honours the off switch unless forced, and merges feed defaults into saved settings", async () => {
    const { db, sqlite } = openDb(file);
    expect(readSettings(db).feeds["nissan-global-news"].enabled).toBe(false);
    expect((await runFeed(db, "nissan-global-news", deps)).status).toBe("skipped");
    const forced = await runFeed(db, "nissan-global-news", deps, { force: true });
    expect(forced.status).toBe("ok");
    expect(forced.inserted).toBeGreaterThan(10);
    sqlite.close();
  });

  it("marks runs left 'running' by a stopped app as interrupted", () => {
    const { db, sqlite } = openDb(file);
    const started = "2026-12-13T05:00:00.000Z";
    const row = db.insert(s.jobRuns).values({ job: "feed:nhtsa-recalls", startedAt: started, status: "running" }).returning({ id: s.jobRuns.id }).get();
    expect(closeInterruptedRuns(db, new Date("2026-12-13T05:10:00.000Z"))).toBe(1);
    const after = db.select().from(s.jobRuns).where(eq(s.jobRuns.id, row.id)).get()!;
    expect(after.status).toBe("failed");
    expect(after.error).toBe(INTERRUPTED_MESSAGE);
    expect(after.durationMs).toBe(600000);
    expect(closeInterruptedRuns(db)).toBe(0);
    sqlite.close();
  });

  it("upsertRecalls is what the printout uses too", () => {
    const { db, sqlite } = openDb(file);
    const rows = parseRecalls(JSON.parse(recallsJson));
    const r = upsertRecalls(db, { make: "Nissan", model: "Frontier", year: 2005 }, rows, "2026-12-13T00:00:00.000Z");
    expect(r).toEqual({ inserted: 6, updated: 0 });
    expect(upsertRecalls(db, { make: "Nissan", model: "Frontier", year: 2005 }, rows, "2026-12-13T01:00:00.000Z")).toEqual({ inserted: 0, updated: 6 });
    sqlite.close();
  });
});
