import { describe, it, expect, beforeAll } from "vitest";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { sql } from "drizzle-orm";
import { resetDb } from "../packages/db/src/reset";
import { openDb } from "../packages/db/src/client";
import { DEFAULT_FILES, importAppraisalDb } from "../packages/db/seed/appraisal-db";
import * as s from "../packages/db/src/schema";

const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "bd-")), "test.db");
const json = JSON.parse(fs.readFileSync(DEFAULT_FILES[0], "utf8"));
let report: ReturnType<typeof resetDb>;
beforeAll(() => { report = resetDb(file); });

const count = (rows: Record<string, unknown>[], key: string) => rows.reduce<Record<string, number>>((a, r) => ((a[String(r[key])] = (a[String(r[key])] ?? 0) + 1), a), {});

describe("Nissan appraisal db load (nissan_appraisal_db.json)", () => {
  it("loads every row with nothing rejected", () => {
    expect(report.schemaVersion).toBe("1.0");
    expect(report.generations.loaded).toBe(45);
    expect(report.issues.loaded).toBe(28);
    expect(report.generations.rejected).toEqual([]);
    expect(report.issues.rejected).toEqual([]);
    expect(report.checklistItems).toBeGreaterThan(20);
    expect(report.walkawayRules).toBe(8);
    expect(report.marketSnapshots).toBe(1);
    expect(report.sources).toBe(Object.keys(json.sources).length);
  });

  it("keeps every status, severity and cost exactly as written (nothing upgraded)", () => {
    const { db, sqlite } = openDb(file);
    const issues = db.select().from(s.knownIssues).all();
    const gens = db.select().from(s.vehicleGenerations).all();
    sqlite.close();
    const byCode = Object.fromEntries(json.issues.map((r: { id: string }) => [r.id, r]));
    for (const i of issues) {
      expect(i.status).toBe(byCode[i.code].status);
      expect(i.severity).toBe(byCode[i.code].severity);
      expect(i.costText).toBe(byCode[i.code].cost);
      expect(i.howToCheck).toBe(byCode[i.code].check);
      expect(i.verified).toBe(i.status === "verified");
      expect(i.costLowCents).toBeNull();
    }
    expect(count(issues, "status")).toEqual(count(json.issues, "status"));
    expect(count(gens, "status")).toEqual(count(json.generations, "status"));
  });

  it("only unverified issues may lack a source", () => {
    const { db, sqlite } = openDb(file);
    const rows = db.all<{ code: string; status: string }>(sql`select code, status from known_issues where id not in (select issue_id from known_issue_sources) order by code`);
    sqlite.close();
    const expected = json.issues.filter((i: { sources: string[] }) => !i.sources.length).map((i: { id: string }) => i.id).sort();
    expect(rows.map((r) => r.code)).toEqual(expected);
    for (const r of rows) expect(r.status).toBe("unverified");
  });

  it("stores source keys and retrieved dates from the file", () => {
    const { db, sqlite } = openDb(file);
    const src = db.select().from(s.catalogSources).all();
    sqlite.close();
    const s1 = src.find((x) => x.key === "S1");
    expect(s1?.url).toBe(json.sources.S1.url);
    expect(s1?.retrievedAt).toBe(json.sources.S1.retrieved);
  });

  it("reloading is repeatable and keeps issue ids stable", () => {
    const { db, sqlite } = openDb(file);
    const byCode = (rows: { id: string; code: string }[]) => [...rows].sort((a, b) => a.code.localeCompare(b.code));
    const before = byCode(db.select({ id: s.knownIssues.id, code: s.knownIssues.code }).from(s.knownIssues).all());
    const again = importAppraisalDb(db, DEFAULT_FILES[0]);
    const after = byCode(db.select({ id: s.knownIssues.id, code: s.knownIssues.code }).from(s.knownIssues).all());
    const gens = db.select().from(s.vehicleGenerations).all().length;
    const versions = db.select().from(s.catalogVersions).all().length;
    sqlite.close();
    expect(again.issues.loaded).toBe(28);
    expect(after).toEqual(before);
    expect(gens).toBe(45);
    expect(versions).toBe(2);
  });
});
