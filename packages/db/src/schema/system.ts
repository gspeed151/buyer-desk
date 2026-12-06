import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { base, json } from "./_base";

export const settings = sqliteTable("settings", {
  ...base(),
  settingsVersion: integer("settings_version").notNull(),
  value: json<Record<string, unknown>>("value").notNull(),
});

export const settingsAudit = sqliteTable("settings_audit", {
  ...base(),
  changedBy: text("changed_by").notNull().default("brian"),
  path: text("path").notNull(),
  oldValue: json<unknown>("old_value"),
  newValue: json<unknown>("new_value"),
});

export const jobRuns = sqliteTable("job_runs", {
  ...base(),
  job: text("job").notNull(),
  startedAt: text("started_at").notNull(),
  finishedAt: text("finished_at"),
  durationMs: integer("duration_ms"),
  status: text("status", { enum: ["running", "ok", "failed"] }).notNull(),
  error: text("error"),
});

export const feedStatus = sqliteTable("feed_status", {
  ...base(),
  feedId: text("feed_id").notNull().unique(),
  lastSuccessAt: text("last_success_at"),
  lastAttemptAt: text("last_attempt_at"),
  itemCount: integer("item_count").notNull().default(0),
  consecutiveFailures: integer("consecutive_failures").notNull().default(0),
  lastError: text("last_error"),
});

export const probeResults = sqliteTable("probe_results", {
  ...base(),
  probe: text("probe").notNull(),
  ranAt: text("ran_at").notNull(),
  ok: integer("ok", { mode: "boolean" }).notNull(),
  rawPath: text("raw_path"),
  summary: text("summary"),
});

/** Suggestion: one row per outside source with a plain status (Connections page). */
export const connections = sqliteTable("connections", {
  ...base(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  status: text("status", { enum: ["not_started", "needs_paid_plan", "needs_store_approval", "not_allowed", "connected"] }).notNull(),
  plannedPhase: text("planned_phase"),
  description: text("description").notNull(),
  docsUrl: text("docs_url"),
});

export const backups = sqliteTable("backups", {
  ...base(),
  takenAt: text("taken_at").notNull(),
  path: text("path").notNull(),
  bytes: integer("bytes"),
  reason: text("reason"),
});
