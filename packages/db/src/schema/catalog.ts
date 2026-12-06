import { integer, sqliteTable, text, primaryKey } from "drizzle-orm/sqlite-core";
import { base, cents, json } from "./_base";

export const STATUS = ["verified", "partial", "unverified"] as const;
export const SEVERITY = ["RED", "AMBER", "INFO"] as const;

/** One row per make, with the catalog version (CATALOGING_PROCESS.md). */
export const catalogMakes = sqliteTable("catalog_makes", {
  ...base(),
  make: text("make").notNull().unique(),
  code: text("code").notNull(), // NIS
  catalogVersion: text("catalog_version").notNull(),
  builtOn: text("built_on"), // plain date
});

export const vehicleGenerations = sqliteTable("vehicle_generations", {
  ...base(),
  make: text("make").notNull(),
  model: text("model").notNull(),
  body: text("body").notNull(),
  generation: text("generation").notNull(),
  yearFrom: integer("year_from").notNull(),
  yearTo: integer("year_to").notNull(),
  engines: json<string[]>("engines").notNull(),
  transmissions: json<string[]>("transmissions").notNull(),
  trims: json<string[]>("trims").notNull(),
  status: text("status", { enum: STATUS }).notNull(),
  sourceUrl: text("source_url"),
  lastCheckedAt: text("last_checked_at"),
});

export const knownIssues = sqliteTable("known_issues", {
  ...base(),
  code: text("code").notNull().unique(), // NIS-001, never reused
  make: text("make").notNull(),
  models: json<string[]>("models").notNull(),
  yearFrom: integer("year_from").notNull(),
  yearTo: integer("year_to").notNull(),
  powertrain: text("powertrain").notNull(),
  component: text("component").notNull(),
  issue: text("issue").notNull(),
  symptoms: text("symptoms").notNull(),
  howToCheck: text("how_to_check").notNull(),
  costText: text("cost_text").notNull(), // verbatim from the catalog
  costLowCents: cents("cost_low_cents"), // only when a cited source gives a number
  costHighCents: cents("cost_high_cents"),
  severity: text("severity", { enum: SEVERITY }).notNull(),
  refType: text("ref_type"),
  refId: text("ref_id"),
  status: text("status", { enum: STATUS }).notNull(),
  verified: integer("verified", { mode: "boolean" }).notNull().default(false), // true only when status = verified
  notes: text("notes"),
  lastCheckedAt: text("last_checked_at"),
});

export const catalogSources = sqliteTable("catalog_sources", {
  ...base(),
  url: text("url").notNull().unique(),
  title: text("title"),
  retrievedAt: text("retrieved_at"), // left empty until Brian decides (see plan)
});

export const knownIssueSources = sqliteTable(
  "known_issue_sources",
  {
    issueId: text("issue_id").notNull().references(() => knownIssues.id, { onDelete: "cascade" }),
    sourceId: text("source_id").notNull().references(() => catalogSources.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.issueId, t.sourceId] })],
);

export const catalogVersions = sqliteTable("catalog_versions", {
  ...base(),
  make: text("make").notNull(),
  version: text("version").notNull(),
  loadedAt: text("loaded_at").notNull(),
  sourceFile: text("source_file").notNull(),
  rowCount: integer("row_count").notNull(),
  report: json<Record<string, unknown>>("report"),
});
