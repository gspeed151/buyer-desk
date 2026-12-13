import { describe, it, expect } from "vitest";
import { getTableConfig, SQLiteTable } from "drizzle-orm/sqlite-core";
import * as schema from "../packages/db/src/schema";
import { isPiiColumn } from "../packages/core/src/pii";

const tables = Object.values(schema).filter((t): t is SQLiteTable => t instanceof SQLiteTable);

describe("PII guard (no customer data in the schema)", () => {
  it("scans a real schema", () => {
    expect(tables.length).toBeGreaterThan(50);
  });

  it("has no column that looks like a person's name, phone, email, address, license, payoff or bank field", () => {
    const hits: string[] = [];
    for (const t of tables) {
      const cfg = getTableConfig(t);
      for (const c of cfg.columns) if (isPiiColumn(cfg.name, c.name)) hits.push(`${cfg.name}.${c.name}`);
    }
    expect(hits).toEqual([]);
  });

  it("catches the obvious ones", () => {
    for (const c of ["first_name", "seller_name", "phone", "cell", "email", "street_address", "city", "zip", "dl_number", "ssn", "payoff_amount", "bank_routing"]) {
      expect(isPiiColumn("buys", c), c).toBe(true);
    }
  });

  it("every table carries id, tenant_id, created_at, updated_at", () => {
    for (const t of tables) {
      const cfg = getTableConfig(t);
      if (cfg.name === "known_issue_sources") continue; // pure join table
      const names = cfg.columns.map((c) => c.name);
      for (const req of ["id", "tenant_id", "created_at", "updated_at"]) expect(names, `${cfg.name}`).toContain(req);
    }
  });
});
