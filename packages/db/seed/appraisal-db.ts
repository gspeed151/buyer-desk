/**
 * Loads an appraisal-intel JSON file (schema_version 1.0) into the catalog tables.
 * One file per make. A new make is a new JSON file in the same shape: no code change.
 *
 * Rules (AGENTS.md, CATALOGING_PROCESS.md):
 * - statuses load exactly as written, never upgraded
 * - cost text is verbatim; cents columns stay empty
 * - any em dash or unknown status rejects the row
 * - issues upsert by issue code; generations, checklist, walk-away rules and
 *   market snapshots are replaced per make so reloads are repeatable
 * - the JSON is never edited by hand; data.py and build.py regenerate it
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { and, eq, notInArray } from "drizzle-orm";
import { EM_DASH } from "@bd/core";
import type { DB } from "../src/client";
import * as s from "../src/schema";

const here = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.join(here, "data");
export const DEFAULT_FILES = [path.join(DATA_DIR, "nissan_appraisal_db.json")];

const str = z.string().refine((v) => !v.includes(EM_DASH), "contains an em dash");
const year = z.number().int().min(1980).max(2100);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const sourceSchema = z.object({ title: str, url: z.string().url(), retrieved: isoDate.optional() });

export const generationSchema = z.object({
  make: str.min(1), model: str.min(1), body: str.min(1), generation: str.min(1),
  year_from: year, year_to: year,
  engines: z.array(z.object({ code: str, desc: str })),
  transmissions: z.array(str), trims: z.array(str),
  status: z.enum(s.STATUS),
});

export const issueSchema = z.object({
  id: z.string().regex(/^[A-Z]{3}-\d{3}[a-z]?$/),
  models: z.array(str.min(1)).min(1),
  year_from: year, year_to: year,
  powertrain: str, component: str, issue: str, symptoms: str, check: str, cost: str,
  severity: z.enum(s.SEVERITY),
  ref_type: str, ref_id: str,
  sources: z.array(z.string()),
  status: z.enum(s.STATUS),
  notes: str.optional().default(""),
});

const snapshotSchema = z.object({
  year, model: str, source: z.string(), retrieved: isoDate.optional(),
  listings: z.number().int().optional(), sample: z.number().int().optional(),
  low: z.number().optional(), high: z.number().optional(),
  avg_of_sample: z.number().optional(), avg_miles_of_sample: z.number().optional(),
  kind: str,
});

export const appraisalDbSchema = z.object({
  schema_version: z.literal("1.0"),
  make: str.min(1),
  built: isoDate,
  notes: str.optional().default(""),
  sources: z.record(z.string(), sourceSchema),
  generations: z.array(z.unknown()),
  issues: z.array(z.unknown()),
  general_checklist: z.array(z.object({ section: str, items: z.array(str) })),
  walkaway_rules: z.array(str),
  market_snapshots: z.array(z.unknown()).optional().default([]),
});

type Rejected = { row: number; id?: string; error: string }[];
export interface AppraisalImportReport {
  file: string;
  make: string;
  schemaVersion: string;
  built: string;
  generations: { loaded: number; rejected: Rejected };
  issues: { loaded: number; rejected: Rejected };
  checklistItems: number;
  walkawayRules: number;
  marketSnapshots: number;
  sources: number;
}

const fmtErr = (e: z.ZodError) => e.issues.map((x) => `${x.path.join(".") || "(row)"}: ${x.message}`).join(", ");
const dollarsToCents = (v?: number) => (v == null ? null : Math.round(v * 100));
const engineLabel = (e: { code: string; desc: string }) => (e.code ? `${e.desc} (${e.code})` : e.desc);

export function importAppraisalDb(db: DB, file: string): AppraisalImportReport {
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  const top = appraisalDbSchema.safeParse(raw);
  if (!top.success) throw new Error(`${path.basename(file)}: ${fmtErr(top.error)}`);
  const d = top.data;
  const make = d.make;
  const code = make.slice(0, 3).toUpperCase();
  const now = new Date().toISOString();
  const report: AppraisalImportReport = {
    file: path.basename(file), make, schemaVersion: d.schema_version, built: d.built,
    generations: { loaded: 0, rejected: [] }, issues: { loaded: 0, rejected: [] },
    checklistItems: 0, walkawayRules: 0, marketSnapshots: 0, sources: 0,
  };

  db.transaction((tx) => {
    // Make row
    tx.delete(s.catalogMakes).where(eq(s.catalogMakes.make, make)).run();
    tx.insert(s.catalogMakes).values({
      make, code, catalogVersion: `v${d.schema_version}-${d.built}`, builtOn: d.built,
      schemaVersion: d.schema_version, notes: d.notes || null,
    }).run();

    // Sources: upsert by URL, keep the file's key (S1, S2 ...)
    const sourceIdByKey = new Map<string, string>();
    for (const [key, src] of Object.entries(d.sources)) {
      const existing = tx.select().from(s.catalogSources).where(eq(s.catalogSources.url, src.url)).get();
      const row = existing
        ? tx.update(s.catalogSources).set({ key, title: src.title, retrievedAt: src.retrieved ?? existing.retrievedAt }).where(eq(s.catalogSources.id, existing.id)).returning().get()
        : tx.insert(s.catalogSources).values({ key, url: src.url, title: src.title, retrievedAt: src.retrieved ?? null }).returning().get();
      sourceIdByKey.set(key, row.id);
    }

    // Generations: replace for this make
    tx.delete(s.vehicleGenerations).where(eq(s.vehicleGenerations.make, make)).run();
    d.generations.forEach((g0, i) => {
      const r = generationSchema.safeParse(g0);
      if (!r.success) return void report.generations.rejected.push({ row: i, error: fmtErr(r.error) });
      const g = r.data;
      if (g.make !== make) return void report.generations.rejected.push({ row: i, error: `make ${g.make} does not match file make ${make}` });
      tx.insert(s.vehicleGenerations).values({
        make: g.make, model: g.model, body: g.body, generation: g.generation,
        yearFrom: g.year_from, yearTo: g.year_to,
        engines: g.engines.map(engineLabel), transmissions: g.transmissions, trims: g.trims,
        status: g.status,
      }).run();
      report.generations.loaded++;
    });

    // Issues: upsert by code, drop codes for this make that left the file
    const seen: string[] = [];
    d.issues.forEach((i0, i) => {
      const r = issueSchema.safeParse(i0);
      const id = (i0 as { id?: string })?.id;
      if (!r.success) return void report.issues.rejected.push({ row: i, id, error: fmtErr(r.error) });
      const it = r.data;
      if (!it.id.startsWith(code)) return void report.issues.rejected.push({ row: i, id, error: `code ${it.id} does not start with ${code}` });
      const missing = it.sources.filter((k) => !sourceIdByKey.has(k));
      if (missing.length) return void report.issues.rejected.push({ row: i, id, error: `unknown source key ${missing.join(", ")}` });
      const values = {
        code: it.id, make, models: it.models, yearFrom: it.year_from, yearTo: it.year_to,
        powertrain: it.powertrain, component: it.component, issue: it.issue, symptoms: it.symptoms,
        howToCheck: it.check, costText: it.cost, costLowCents: null, costHighCents: null,
        severity: it.severity, refType: it.ref_type || null, refId: it.ref_id || null,
        status: it.status, verified: it.status === "verified", notes: it.notes || null,
      };
      const row = tx.insert(s.knownIssues).values(values)
        .onConflictDoUpdate({ target: s.knownIssues.code, set: { ...values, updatedAt: now } })
        .returning({ id: s.knownIssues.id }).get();
      tx.delete(s.knownIssueSources).where(eq(s.knownIssueSources.issueId, row.id)).run();
      for (const k of it.sources) tx.insert(s.knownIssueSources).values({ issueId: row.id, sourceId: sourceIdByKey.get(k)! }).onConflictDoNothing().run();
      seen.push(it.id);
      report.issues.loaded++;
    });
    if (seen.length) tx.delete(s.knownIssues).where(and(eq(s.knownIssues.make, make), notInArray(s.knownIssues.code, seen))).run();

    // Checklist, walk-away rules, market snapshots: replace for this make
    tx.delete(s.catalogChecklist).where(eq(s.catalogChecklist.make, make)).run();
    let order = 0;
    for (const sec of d.general_checklist) for (const item of sec.items) {
      tx.insert(s.catalogChecklist).values({ make, section: sec.section, item, sortOrder: ++order }).run();
      report.checklistItems++;
    }
    tx.delete(s.catalogWalkaway).where(eq(s.catalogWalkaway.make, make)).run();
    d.walkaway_rules.forEach((rule, i) => { tx.insert(s.catalogWalkaway).values({ make, rule, sortOrder: i + 1 }).run(); report.walkawayRules++; });

    tx.delete(s.catalogMarketSnapshots).where(eq(s.catalogMarketSnapshots.make, make)).run();
    for (const m0 of d.market_snapshots) {
      const r = snapshotSchema.safeParse(m0);
      if (!r.success) continue;
      const m = r.data;
      tx.insert(s.catalogMarketSnapshots).values({
        make, model: m.model, year: m.year, sourceKey: m.source, listings: m.listings ?? null, sample: m.sample ?? null,
        lowCents: dollarsToCents(m.low), highCents: dollarsToCents(m.high), avgCents: dollarsToCents(m.avg_of_sample),
        avgMiles: m.avg_miles_of_sample ?? null, kind: m.kind, retrievedAt: m.retrieved ?? null,
      }).run();
      report.marketSnapshots++;
    }

    report.sources = sourceIdByKey.size;
    tx.insert(s.catalogVersions).values({
      make, version: `v${d.schema_version}-${d.built}`, loadedAt: now, sourceFile: report.file,
      rowCount: report.issues.loaded + report.generations.loaded,
      report: { generationsRejected: report.generations.rejected, issuesRejected: report.issues.rejected },
    }).run();
  });
  return report;
}

/** Loads every default make file (today: Nissan). */
export function loadCatalog(db: DB, files = DEFAULT_FILES): AppraisalImportReport[] {
  return files.map((f) => importAppraisalDb(db, f));
}
