/**
 * Feed runner (BUILD_SHEET 6.4). Pulls each outside source on its schedule while the app is open,
 * writes the rows into SQLite and keeps feed_status and job_runs honest so Admin and Today can
 * show "last updated" and a stale badge. A failing feed never throws out of here.
 *
 * Politeness (AGENTS.md): one request at a time per host, at least minGapMs apart (3 s by default),
 * a plain user agent, three tries with backoff, and the raw answer kept for 7 days under data/raw/.
 */
import fs from "node:fs";
import path from "node:path";
import { and, desc, eq } from "drizzle-orm";
import { defaultFeeds, defaultSettings, scheduleHours, settingsSchema, type Settings } from "@bd/core";
import {
  FRED_USED_CARS, complaintsUrl, fetchText, parseComplaints, parseFredCsv, parseNhtsaBody, parseRecalls, parseRss, recallsUrl, tagModels,
  type NewsItem, type RecallRow,
} from "@bd/feeds";
import { dbPath, openDb, type DB } from "./client";
import * as s from "./schema";

export type FeedId = "nissan-usa-news" | "nissan-global-news" | "nhtsa-recalls" | "nhtsa-complaints" | "fred-cpi";
/** Quick single-request feeds first, so a slow NHTSA sweep never holds up the news or the index. */
export const FEED_IDS: FeedId[] = ["nissan-usa-news", "nissan-global-news", "fred-cpi", "nhtsa-recalls", "nhtsa-complaints"];
export const FEED_LABELS: Record<FeedId, string> = {
  "nissan-usa-news": "Nissan USA news",
  "nissan-global-news": "Nissan global news",
  "nhtsa-recalls": "NHTSA recalls",
  "nhtsa-complaints": "NHTSA complaints",
  "fred-cpi": "FRED used car price index",
};
export const isFeedId = (x: string): x is FeedId => (FEED_IDS as string[]).includes(x);

export interface FeedDeps {
  fetch?: typeof fetch;
  now?: () => Date;
  /** Folder for raw payloads. null skips saving (tests). Default: <db folder>/raw */
  rawDir?: string | null;
  /** Minimum gap between two requests to the same host. */
  minGapMs?: number;
  /** How many model years back to pull for the per-vehicle NHTSA feeds. */
  yearsBack?: number;
  /** Base wait between the three tries of one request (1.5 s, then 3 s). */
  retryDelayMs?: number;
  log?: (line: string) => void;
}

export interface FeedRunResult {
  feedId: FeedId;
  status: "ok" | "failed" | "skipped";
  reason?: string;
  inserted: number;
  updated: number;
  requests: number;
  failedRequests: number;
  durationMs: number;
}

const RAW_KEEP_DAYS = 7;
const RETRY_AFTER_FAILURE_MS = 30 * 60 * 1000;
/** A per-vehicle sweep stops early when this many requests fail before any succeeds (Wi-Fi off, NHTSA down). */
const GIVE_UP_AFTER_FAILURES = 5;

/* ---------- settings ---------- */

export function readSettings(db: DB): Settings {
  const row = db.select().from(s.settings).orderBy(desc(s.settings.createdAt)).get();
  const parsed = row ? settingsSchema.safeParse(row.value) : null;
  const value = parsed?.success ? parsed.data : defaultSettings();
  // Older saved settings have an empty feeds map; defaults fill the gaps and saved edits win.
  return { ...value, feeds: { ...defaultFeeds(), ...value.feeds } };
}

export function feedSetting(settings: Settings, id: FeedId) {
  return settings.feeds[id] ?? defaultFeeds()[id];
}

/* ---------- politeness helpers ---------- */

const lastHit = new Map<string, number>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function polite(url: string, minGapMs: number) {
  const host = new URL(url).host;
  const wait = (lastHit.get(host) ?? 0) + minGapMs - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
}

async function withRetry<T>(fn: () => Promise<T>, delayMs: number, tries = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try { return await fn(); } catch (e) { last = e; if (i < tries - 1) await sleep(delayMs * (i + 1)); }
  }
  throw last;
}

function saveRaw(dir: string | null | undefined, feedId: string, name: string, body: string, now: Date) {
  if (!dir) return;
  try {
    const folder = path.join(dir, feedId);
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, `${now.toISOString().replace(/[:.]/g, "-")}-${name}`), body);
    const cutoff = now.getTime() - RAW_KEEP_DAYS * 86400000;
    for (const f of fs.readdirSync(folder)) {
      const p = path.join(folder, f);
      if (fs.statSync(p).mtimeMs < cutoff) fs.unlinkSync(p);
    }
  } catch { /* raw copies are a convenience, never a reason to fail the feed */ }
}

/* ---------- catalog helpers ---------- */

export interface Vehicle { make: string; model: string; year: number }

/** Every catalog make, model and model year inside the window, split on "/" so "NV / NV200" asks for both names. */
export function catalogVehicles(db: DB, now: Date, yearsBack = 15): Vehicle[] {
  const thisYear = now.getUTCFullYear();
  const lo = thisYear - yearsBack, hi = thisYear + 1;
  const gens = db.select({ make: s.vehicleGenerations.make, model: s.vehicleGenerations.model, yearFrom: s.vehicleGenerations.yearFrom, yearTo: s.vehicleGenerations.yearTo }).from(s.vehicleGenerations).all();
  const seen = new Set<string>();
  const out: Vehicle[] = [];
  for (const g of gens) {
    for (const model of g.model.split("/").map((m) => m.trim()).filter(Boolean)) {
      for (let year = Math.max(g.yearFrom, lo); year <= Math.min(g.yearTo, hi); year++) {
        const key = `${g.make}|${model}|${year}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ make: g.make, model, year });
      }
    }
  }
  return out.sort((a, b) => a.make.localeCompare(b.make) || a.model.localeCompare(b.model) || a.year - b.year);
}

function catalogModelNames(db: DB): string[] {
  const rows = db.select({ model: s.vehicleGenerations.model }).from(s.vehicleGenerations).all();
  return [...new Set(rows.flatMap((r) => r.model.split("/").map((m) => m.trim()).filter(Boolean)))];
}

/* ---------- upserts (shared with the printout) ---------- */

/** Keeps the first-seen date of a campaign: update what changed, insert what is new. */
export function upsertRecalls(db: DB, v: Vehicle, rows: RecallRow[], at: string): { inserted: number; updated: number } {
  let inserted = 0, updated = 0;
  db.transaction((tx) => {
    for (const r of rows) {
      const where = and(eq(s.recalls.make, v.make), eq(s.recalls.model, v.model), eq(s.recalls.modelYear, v.year), eq(s.recalls.campaignNumber, r.campaignNumber));
      const fields = {
        component: r.component, summary: r.summary, consequence: r.consequence, remedy: r.remedy, parkIt: r.parkIt, parkOutside: r.parkOutside,
        reportReceivedDate: r.reportReceivedDate, sourceUrl: recallsUrl(v.make, v.model, v.year), retrievedAt: at, verified: true,
      };
      const hit = tx.select({ id: s.recalls.id }).from(s.recalls).where(where).get();
      if (hit) { tx.update(s.recalls).set(fields).where(eq(s.recalls.id, hit.id)).run(); updated++; }
      else { tx.insert(s.recalls).values({ campaignNumber: r.campaignNumber, make: v.make, model: v.model, modelYear: v.year, ...fields }).run(); inserted++; }
    }
  });
  return { inserted, updated };
}

export function upsertNews(db: DB, items: NewsItem[]): { inserted: number; updated: number } {
  let inserted = 0, updated = 0;
  db.transaction((tx) => {
    for (const it of items) {
      const hit = tx.select({ id: s.newsItems.id }).from(s.newsItems).where(eq(s.newsItems.url, it.url)).get();
      if (hit) { tx.update(s.newsItems).set({ title: it.title, publishedAt: it.publishedAt, tags: it.tags }).where(eq(s.newsItems.id, hit.id)).run(); updated++; }
      else { tx.insert(s.newsItems).values({ source: it.source, title: it.title, url: it.url, publishedAt: it.publishedAt, tags: it.tags }).run(); inserted++; }
    }
  });
  return { inserted, updated };
}

export function upsertCpi(db: DB, points: { seriesId: string; period: string; value: number }[]): { inserted: number; updated: number } {
  let inserted = 0, updated = 0;
  db.transaction((tx) => {
    const existing = new Map(
      tx.select({ id: s.cpiPoints.id, seriesId: s.cpiPoints.seriesId, period: s.cpiPoints.period, value: s.cpiPoints.value }).from(s.cpiPoints).where(eq(s.cpiPoints.isPractice, false)).all()
        .map((r) => [`${r.seriesId}|${r.period}`, r]),
    );
    for (const p of points) {
      const hit = existing.get(`${p.seriesId}|${p.period}`);
      if (!hit) { tx.insert(s.cpiPoints).values({ seriesId: p.seriesId, period: p.period, value: p.value, isPractice: false }).run(); inserted++; }
      else if (hit.value !== p.value) { tx.update(s.cpiPoints).set({ value: p.value }).where(eq(s.cpiPoints.id, hit.id)).run(); updated++; }
    }
  });
  return { inserted, updated };
}

export function replaceComplaints(db: DB, v: Vehicle, byComponent: { component: string; count: number }[], at: string): number {
  db.transaction((tx) => {
    tx.delete(s.complaintsSummary).where(and(eq(s.complaintsSummary.make, v.make), eq(s.complaintsSummary.model, v.model), eq(s.complaintsSummary.modelYear, v.year))).run();
    for (const c of byComponent) {
      tx.insert(s.complaintsSummary).values({ make: v.make, model: v.model, modelYear: v.year, component: c.component, count: c.count, sourceUrl: complaintsUrl(v.make, v.model, v.year), retrievedAt: at, verified: true }).run();
    }
  });
  return byComponent.length;
}

/* ---------- the feeds ---------- */

interface Ctx { db: DB; deps: Required<Pick<FeedDeps, "fetch" | "minGapMs" | "yearsBack" | "log" | "retryDelayMs">> & FeedDeps; now: Date; url: string; counts: { inserted: number; updated: number; requests: number; failedRequests: number } }

async function get(ctx: Ctx, url: string, feedId: string, rawName: string): Promise<string> {
  await polite(url, ctx.deps.minGapMs);
  ctx.counts.requests++;
  const { body } = await withRetry(() => fetchText(url, { fetch: ctx.deps.fetch }), ctx.deps.retryDelayMs);
  saveRaw(ctx.deps.rawDir, feedId, rawName, body, ctx.now);
  return body;
}

async function runNews(ctx: Ctx, feedId: "nissan-usa-news" | "nissan-global-news") {
  const body = await get(ctx, ctx.url, feedId, "rss.xml");
  const models = catalogModelNames(ctx.db);
  const items = parseRss(body, feedId).map((i) => tagModels(i, models));
  if (!items.length) throw new Error("The feed answered but held no items");
  const r = upsertNews(ctx.db, items);
  ctx.counts.inserted += r.inserted; ctx.counts.updated += r.updated;
}

async function runFred(ctx: Ctx) {
  const seriesId = new URL(ctx.url).searchParams.get("id") ?? FRED_USED_CARS;
  const body = await get(ctx, ctx.url, "fred-cpi", `${seriesId}.csv`);
  const points = parseFredCsv(body, seriesId);
  if (!points.length) throw new Error("FRED CSV held no readable rows");
  const r = upsertCpi(ctx.db, points);
  ctx.counts.inserted += r.inserted; ctx.counts.updated += r.updated;
}

/** One request per catalog vehicle. A single bad answer is counted, not fatal; the feed fails only when every call failed. */
async function runPerVehicle(ctx: Ctx, feedId: "nhtsa-recalls" | "nhtsa-complaints") {
  const vehicles = catalogVehicles(ctx.db, ctx.now, ctx.deps.yearsBack);
  if (!vehicles.length) throw new Error("No catalog vehicles to ask about");
  const at = ctx.now.toISOString();
  let okCalls = 0;
  for (const v of vehicles) {
    const url = feedId === "nhtsa-recalls" ? recallsUrl(v.make, v.model, v.year) : complaintsUrl(v.make, v.model, v.year);
    try {
      await polite(url, ctx.deps.minGapMs);
      ctx.counts.requests++;
      const what = feedId === "nhtsa-recalls" ? "recalls" : "complaints";
      const { text, json } = await withRetry(async () => {
        const res = await ctx.deps.fetch(url, { headers: { "user-agent": "BuyerDesk/0.1 (personal research tool; polite feed reader)" }, signal: AbortSignal.timeout(15000) });
        const text = await res.text();
        // "No rows" arrives as HTTP 400 with a normal JSON body; parseNhtsaBody lets that through and throws on real errors.
        return { text, json: parseNhtsaBody(res.status, text, what) };
      }, ctx.deps.retryDelayMs);
      saveRaw(ctx.deps.rawDir, feedId, `${v.model}-${v.year}.json`, text, ctx.now);
      if (feedId === "nhtsa-recalls") {
        const r = upsertRecalls(ctx.db, v, parseRecalls(json), at);
        ctx.counts.inserted += r.inserted; ctx.counts.updated += r.updated;
      } else {
        const parsed = parseComplaints(json);
        ctx.counts.updated += replaceComplaints(ctx.db, v, parsed.byComponent, at);
      }
      okCalls++;
    } catch (e) {
      ctx.counts.failedRequests++;
      ctx.deps.log(`${feedId}: ${v.year} ${v.make} ${v.model} failed: ${String(e)}`);
      if (!okCalls && ctx.counts.failedRequests >= GIVE_UP_AFTER_FAILURES) throw new Error(`The first ${GIVE_UP_AFTER_FAILURES} requests failed (${String(e instanceof Error ? e.message : e)}). Is Wi-Fi on? Will try again later.`);
    }
  }
  if (!okCalls) throw new Error(`All ${vehicles.length} requests failed (last: see server log)`);
}

/* ---------- status bookkeeping ---------- */

function touchStatus(db: DB, feedId: FeedId, patch: Partial<typeof s.feedStatus.$inferInsert>) {
  const hit = db.select({ id: s.feedStatus.id }).from(s.feedStatus).where(eq(s.feedStatus.feedId, feedId)).get();
  if (hit) db.update(s.feedStatus).set(patch).where(eq(s.feedStatus.id, hit.id)).run();
  else db.insert(s.feedStatus).values({ feedId, ...patch }).run();
}

export function isDue(status: typeof s.feedStatus.$inferSelect | undefined, hours: number, now: Date): boolean {
  const t = now.getTime();
  if (status?.lastAttemptAt && status.consecutiveFailures > 0 && t - Date.parse(status.lastAttemptAt) < RETRY_AFTER_FAILURE_MS) return false;
  if (!status?.lastSuccessAt) return true;
  return t - Date.parse(status.lastSuccessAt) >= hours * 3600000;
}

const running = new Set<string>();
export const isRunning = (feedId: string) => running.has(feedId);

export const INTERRUPTED_MESSAGE = "Interrupted: Buyer Desk was stopped before this run finished";

/** A run that was still "running" when the app stopped can never finish; mark it so Admin does not show it running forever. */
export function closeInterruptedRuns(db: DB, now = new Date()): number {
  const stuck = db.select({ id: s.jobRuns.id, startedAt: s.jobRuns.startedAt }).from(s.jobRuns).where(eq(s.jobRuns.status, "running")).all()
    .filter((j) => !running.has(j.id));
  const at = now.toISOString();
  for (const j of stuck) {
    const started = Date.parse(j.startedAt);
    db.update(s.jobRuns).set({ status: "failed", error: INTERRUPTED_MESSAGE, finishedAt: at, durationMs: Number.isFinite(started) ? Math.max(0, now.getTime() - started) : null }).where(eq(s.jobRuns.id, j.id)).run();
  }
  return stuck.length;
}

/** Runs one feed now (ignores the schedule, honours the enabled switch unless force). */
export async function runFeed(db: DB, feedId: FeedId, deps: FeedDeps = {}, opts: { force?: boolean } = {}): Promise<FeedRunResult> {
  const now = (deps.now ?? (() => new Date()))();
  const started = Date.now();
  const settings = readSettings(db);
  const cfg = feedSetting(settings, feedId);
  const counts = { inserted: 0, updated: 0, requests: 0, failedRequests: 0 };
  const done = (status: FeedRunResult["status"], reason?: string): FeedRunResult => ({ feedId, status, reason, ...counts, durationMs: Date.now() - started });
  if (!cfg.enabled && !opts.force) return done("skipped", "turned off in Settings");
  if (running.has(feedId)) return done("skipped", "already running");
  running.add(feedId);
  const job = db.insert(s.jobRuns).values({ job: `feed:${feedId}`, startedAt: now.toISOString(), status: "running" }).returning({ id: s.jobRuns.id }).get();
  touchStatus(db, feedId, { lastAttemptAt: now.toISOString() });
  const ctx: Ctx = {
    db, now, url: cfg.url, counts,
    deps: { fetch: deps.fetch ?? fetch, retryDelayMs: deps.retryDelayMs ?? 1500, minGapMs: deps.minGapMs ?? Math.max(0, settings.general.minSecondsBetweenRequests) * 1000, yearsBack: deps.yearsBack ?? 15, log: deps.log ?? ((l) => console.log(l)), rawDir: deps.rawDir === undefined ? path.join(path.dirname(dbPath()), "raw") : deps.rawDir, now: deps.now },
  };
  try {
    if (feedId === "nissan-usa-news" || feedId === "nissan-global-news") await runNews(ctx, feedId);
    else if (feedId === "fred-cpi") await runFred(ctx);
    else await runPerVehicle(ctx, feedId);
    const finishedAt = new Date().toISOString();
    const partial = counts.failedRequests ? `${counts.failedRequests} of ${counts.requests} requests failed` : null;
    touchStatus(db, feedId, { lastSuccessAt: finishedAt, itemCount: counts.inserted + counts.updated, consecutiveFailures: 0, lastError: partial });
    db.update(s.jobRuns).set({ finishedAt, durationMs: Date.now() - started, status: "ok", error: partial }).where(eq(s.jobRuns.id, job.id)).run();
    return done("ok", partial ?? undefined);
  } catch (e) {
    const error = String(e instanceof Error ? e.message : e).slice(0, 500);
    const prev = db.select().from(s.feedStatus).where(eq(s.feedStatus.feedId, feedId)).get();
    touchStatus(db, feedId, { consecutiveFailures: (prev?.consecutiveFailures ?? 0) + 1, lastError: error });
    db.update(s.jobRuns).set({ finishedAt: new Date().toISOString(), durationMs: Date.now() - started, status: "failed", error }).where(eq(s.jobRuns.id, job.id)).run();
    ctx.deps.log(`${feedId} failed: ${error}`);
    return done("failed", error);
  } finally {
    running.delete(feedId);
  }
}

/** Runs every enabled feed whose schedule says it is time. Returns one result per feed, skips included. */
export async function runDueFeeds(db: DB, deps: FeedDeps = {}): Promise<FeedRunResult[]> {
  const now = (deps.now ?? (() => new Date()))();
  const settings = readSettings(db);
  const out: FeedRunResult[] = [];
  for (const id of FEED_IDS) {
    const cfg = feedSetting(settings, id);
    if (!cfg.enabled) { out.push({ feedId: id, status: "skipped", reason: "turned off in Settings", inserted: 0, updated: 0, requests: 0, failedRequests: 0, durationMs: 0 }); continue; }
    const status = db.select().from(s.feedStatus).where(eq(s.feedStatus.feedId, id)).get();
    if (!isDue(status, scheduleHours(cfg.schedule), now)) { out.push({ feedId: id, status: "skipped", reason: "not due yet", inserted: 0, updated: 0, requests: 0, failedRequests: 0, durationMs: 0 }); continue; }
    out.push(await runFeed(db, id, deps));
  }
  return out;
}

/* ---------- in-app scheduler ---------- */

const g = globalThis as unknown as { __bdFeedTimer?: NodeJS.Timeout };

/**
 * Checks every 10 minutes whether a feed is due and runs it. Started once from the web server
 * (apps/web/instrumentation.ts). BUYERDESK_FEEDS=off keeps it quiet (tests, builds, offline days).
 */
export function startFeedScheduler(opts: { intervalMs?: number; firstDelayMs?: number; log?: (l: string) => void } = {}): boolean {
  if (process.env.BUYERDESK_FEEDS === "off") return false;
  if (g.__bdFeedTimer) return false;
  const log = opts.log ?? ((l) => console.log(`[feeds] ${l}`));
  try {
    const { db, sqlite } = openDb();
    try {
      const n = closeInterruptedRuns(db);
      if (n) log(`marked ${n} unfinished run(s) from last time as interrupted`);
    } finally { sqlite.close(); }
  } catch (e) {
    log(`could not tidy old runs: ${String(e)}`);
  }
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    const { db, sqlite } = openDb();
    try {
      const results = await runDueFeeds(db, { log });
      const ran = results.filter((r) => r.status !== "skipped");
      if (ran.length) log(ran.map((r) => `${r.feedId}: ${r.status}${r.reason ? ` (${r.reason})` : ""}, ${r.inserted} new, ${r.updated} updated, ${r.requests} requests in ${Math.round(r.durationMs / 1000)}s`).join("; "));
    } catch (e) {
      log(`scheduler tick failed: ${String(e)}`);
    } finally {
      sqlite.close();
      busy = false;
    }
  };
  const first = setTimeout(() => { void tick(); }, opts.firstDelayMs ?? 20_000);
  first.unref();
  g.__bdFeedTimer = setInterval(() => { void tick(); }, opts.intervalMs ?? 10 * 60_000);
  g.__bdFeedTimer.unref();
  log("scheduler on: checks every 10 minutes while Buyer Desk is open");
  return true;
}

export function stopFeedScheduler() {
  if (g.__bdFeedTimer) clearInterval(g.__bdFeedTimer);
  g.__bdFeedTimer = undefined;
}
