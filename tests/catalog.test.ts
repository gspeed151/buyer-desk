import { describe, it, expect, beforeAll } from "vitest";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import Papa from "papaparse";
import { sql } from "drizzle-orm";
import { resetDb } from "../packages/db/src/reset";
import { openDb } from "../packages/db/src/client";
import { DATA_DIR } from "../packages/db/seed/catalog";
import * as s from "../packages/db/src/schema";

const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "bd-")), "test.db");
let report: ReturnType<typeof resetDb>;
beforeAll(() => { report = resetDb(file); });

const csv = (name: string) => Papa.parse<Record<string, string>>(fs.readFileSync(path.join(DATA_DIR, name), "utf8"), { header: true, skipEmptyLines: true }).data;
const count = (rows: Record<string, string>[], key: string) => rows.reduce<Record<string, number>>((a, r) => ((a[r[key]] = (a[r[key]] ?? 0) + 1), a), {});

describe("Nissan catalog load", () => {
  it("loads every row with nothing rejected", () => {
    expect(report.generations.loaded).toBe(45);
    expect(report.issues.loaded).toBe(28);
    expect(report.generations.rejected).toEqual([]);
    expect(report.issues.rejected).toEqual([]);
  });

  it("keeps every status exactly as written in the CSVs (nothing upgraded)", () => {
    const { db, sqlite } = openDb(file);
    const issues = db.select().from(s.knownIssues).all();
    const gens = db.select().from(s.vehicleGenerations).all();
    sqlite.close();
    const byCode = Object.fromEntries(csv("nissan_issues.csv").map((r) => [r.id, r]));
    for (const i of issues) {
      expect(i.status).toBe(byCode[i.code].status);
      expect(i.severity).toBe(byCode[i.code].severity);
      expect(i.costText).toBe(byCode[i.code].cost_range);
      expect(i.verified).toBe(i.status === "verified");
      expect(i.costLowCents).toBeNull();
    }
    expect(count(issues as never, "status")).toEqual(count(csv("nissan_issues.csv"), "status"));
    expect(count(gens as never, "status")).toEqual({ unverified: 44, partial: 1 });
  });

  it("only unverified issues may lack a source (NIS-021 and NIS-022 have none in the CSV)", () => {
    const { db, sqlite } = openDb(file);
    const rows = db.all<{ code: string; status: string }>(sql`select code, status from known_issues where id not in (select issue_id from known_issue_sources) order by code`);
    sqlite.close();
    expect(rows.map((r) => r.code)).toEqual(["NIS-021", "NIS-022"]);
    for (const r of rows) expect(r.status).toBe("unverified");
  });

  it("writes a change log row per file", () => {
    const { db, sqlite } = openDb(file);
    const v = db.select().from(s.catalogVersions).all();
    sqlite.close();
    expect(v.map((x) => x.sourceFile).sort()).toEqual(["nissan_generations.csv", "nissan_issues.csv"]);
  });
});
