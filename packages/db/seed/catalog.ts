/**
 * Loads the make catalog CSVs into the database.
 * Rules: statuses load exactly as written (never upgraded), cost text is verbatim,
 * cents columns stay empty, any em dash or unknown status rejects the row.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Papa from "papaparse";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { EM_DASH } from "@bd/core";
import type { DB } from "../src/client";
import * as s from "../src/schema";

const here = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.join(here, "data");

const list = (v: string) => v.split(";").map((x) => x.trim()).filter(Boolean);
const noEmDash = (v: string) => !v.includes(EM_DASH);
const str = z.string().refine(noEmDash, "contains an em dash");
const year = z.coerce.number().int().min(1980).max(2100);

export const generationRow = z.object({
  make: str.min(1), model: str.min(1), body: str.min(1), generation: str.min(1),
  year_from: year, year_to: year,
  engines: str, transmissions: str, trims: str,
  status: z.enum(s.STATUS),
});

export const issueRow = z.object({
  id: z.string().regex(/^[A-Z]{3}-\d{3}[a-z]?$/), // suffixes like NIS-011a mark split rows
  make: str.min(1), models: str.min(1), year_from: year, year_to: year,
  powertrain: str, component: str, issue: str, symptoms: str, how_to_check: str, cost_range: str,
  severity: z.enum(s.SEVERITY), ref_type: str, ref_id: str, sources: str,
  status: z.enum(s.STATUS), notes: str,
});

function readCsv(file: string): Record<string, string>[] {
  const text = fs.readFileSync(file, "utf8");
  const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true });
  if (parsed.errors.length) throw new Error(`${path.basename(file)}: ${parsed.errors.map((e) => e.message).join("; ")}`);
  return parsed.data;
}

export interface CatalogReport {
  make: string;
  generations: { loaded: number; rejected: { row: number; error: string }[] };
  issues: { loaded: number; rejected: { row: number; error: string }[] };
  sources: number;
}

export function loadCatalog(db: DB, make = "nissan", builtOn = "2026-12-06", version = "v1"): CatalogReport {
  const genFile = path.join(DATA_DIR, `${make}_generations.csv`);
  const issueFile = path.join(DATA_DIR, `${make}_issues.csv`);
  const report: CatalogReport = { make, generations: { loaded: 0, rejected: [] }, issues: { loaded: 0, rejected: [] }, sources: 0 };
  const now = new Date().toISOString();

  db.transaction((tx) => {
    const genRows = readCsv(genFile);
    const issueRows = readCsv(issueFile);
    const makeName = genRows[0]?.make ?? make;

    // Replace this make's catalog wholesale so reloads are repeatable.
    tx.delete(s.vehicleGenerations).where(eq(s.vehicleGenerations.make, makeName)).run();
    tx.delete(s.knownIssues).where(eq(s.knownIssues.make, makeName)).run();
    tx.delete(s.catalogMakes).where(eq(s.catalogMakes.make, makeName)).run();
    tx.insert(s.catalogMakes).values({ make: makeName, code: makeName.slice(0, 3).toUpperCase(), catalogVersion: version, builtOn }).run();

    genRows.forEach((raw, i) => {
      const r = generationRow.safeParse(raw);
      if (!r.success) return report.generations.rejected.push({ row: i + 2, error: r.error.issues.map((x) => `${x.path}: ${x.message}`).join(", ") });
      const g = r.data;
      tx.insert(s.vehicleGenerations).values({
        make: g.make, model: g.model, body: g.body, generation: g.generation,
        yearFrom: g.year_from, yearTo: g.year_to,
        engines: list(g.engines), transmissions: list(g.transmissions), trims: list(g.trims),
        status: g.status,
      }).run();
      report.generations.loaded++;
    });

    issueRows.forEach((raw, i) => {
      const r = issueRow.safeParse(raw);
      if (!r.success) return report.issues.rejected.push({ row: i + 2, error: r.error.issues.map((x) => `${x.path}: ${x.message}`).join(", ") });
      const it = r.data;
      const [inserted] = tx.insert(s.knownIssues).values({
        code: it.id, make: it.make, models: list(it.models), yearFrom: it.year_from, yearTo: it.year_to,
        powertrain: it.powertrain, component: it.component, issue: it.issue, symptoms: it.symptoms,
        howToCheck: it.how_to_check, costText: it.cost_range, costLowCents: null, costHighCents: null,
        severity: it.severity, refType: it.ref_type || null, refId: it.ref_id || null,
        status: it.status, verified: it.status === "verified", notes: it.notes || null,
      }).returning({ id: s.knownIssues.id }).all();
      for (const url of list(it.sources)) {
        let src = tx.select().from(s.catalogSources).where(eq(s.catalogSources.url, url)).get();
        if (!src) src = tx.insert(s.catalogSources).values({ url, title: null, retrievedAt: null }).returning().get();
        tx.insert(s.knownIssueSources).values({ issueId: inserted.id, sourceId: src.id }).onConflictDoNothing().run();
      }
      report.issues.loaded++;
    });

    report.sources = tx.select().from(s.catalogSources).all().length;
    tx.insert(s.catalogVersions).values([
      { make: makeName, version, loadedAt: now, sourceFile: path.basename(genFile), rowCount: report.generations.loaded, report: { rejected: report.generations.rejected } },
      { make: makeName, version, loadedAt: now, sourceFile: path.basename(issueFile), rowCount: report.issues.loaded, report: { rejected: report.issues.rejected } },
    ]).run();
  });
  return report;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { openDb } = await import("../src/client");
  const { db, sqlite } = openDb();
  const rep = loadCatalog(db);
  sqlite.close();
  console.log(JSON.stringify(rep, null, 2));
}
