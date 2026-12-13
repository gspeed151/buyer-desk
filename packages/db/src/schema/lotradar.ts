import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { base, bool, cents, json, practice } from "./_base";

export const uploads = sqliteTable("uploads", {
  ...base(),
  kind: text("kind", { enum: ["sales", "run_list", "inventory", "other"] }).notNull(),
  fileName: text("file_name").notNull(),
  rowCount: integer("row_count"),
  droppedColumns: json<string[]>("dropped_columns"), // PII guard report
  report: json<Record<string, unknown>>("report"),
});

export const mappingTemplates = sqliteTable("mapping_templates", {
  ...base(),
  name: text("name").notNull(),
  kind: text("kind").notNull(),
  mapping: json<Record<string, string>>("mapping").notNull(),
});

export const vehiclesSold = sqliteTable("vehicles_sold", {
  ...base(), ...practice(),
  uploadId: text("upload_id"),
  stockNo: text("stock_no"),
  vin: text("vin"),
  year: integer("year"),
  make: text("make"),
  model: text("model"),
  trim: text("trim"),
  miles: integer("miles"),
  listPriceCents: cents("list_price_cents"),
  soldPriceCents: cents("sold_price_cents"),
  costCents: cents("cost_cents"),
  listDate: text("list_date"),
  soldDate: text("sold_date"),
  frontGrossCents: cents("front_gross_cents"),
});

export const runLists = sqliteTable("run_lists", {
  ...base(), ...practice(),
  name: text("name").notNull(),
  auction: text("auction"),
  saleDate: text("sale_date"),
  uploadId: text("upload_id"),
});

export const runListItems = sqliteTable("run_list_items", {
  ...base(), ...practice(),
  runListId: text("run_list_id").notNull().references(() => runLists.id, { onDelete: "cascade" }),
  lane: text("lane"),
  runNo: text("run_no"),
  vin: text("vin"),
  year: integer("year"),
  make: text("make"),
  model: text("model"),
  trim: text("trim"),
  miles: integer("miles"),
  grade: real("grade"),
  announcements: text("announcements"),
  mmrCents: cents("mmr_cents"),
});

export const evaluations = sqliteTable("evaluations", {
  ...base(), ...practice(),
  runListItemId: text("run_list_item_id"),
  verdict: text("verdict", { enum: ["BUY", "WATCH", "PASS", "HARD_PASS"] }),
  score: real("score"),
  maxBidCents: cents("max_bid_cents"),
  inputs: json<Record<string, unknown>>("inputs"),
  reason: text("reason"),
});

export const marketSnapshots = sqliteTable("market_snapshots", {
  ...base(), ...practice(),
  takenAt: text("taken_at").notNull(),
  source: text("source").notNull(),
  query: json<Record<string, unknown>>("query"),
  result: json<Record<string, unknown>>("result"),
});

export const brandConfigs = sqliteTable("brand_configs", {
  ...base(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  enabled: bool("enabled").notNull().default(false),
  config: json<Record<string, unknown>>("config").notNull(),
});

export const dealers = sqliteTable("dealers", {
  ...base(),
  brandConfigId: text("brand_config_id"),
  name: text("name").notNull(), // a business name, not a person
  domain: text("domain"),
  city: text("city"),
  state: text("state"),
  crawlStatus: text("crawl_status", { enum: ["not_started", "ok", "blocked", "error"] }).notNull().default("not_started"),
  blockedReason: text("blocked_reason"),
});

export const dealerListings = sqliteTable("dealer_listings", {
  ...base(),
  dealerId: text("dealer_id").notNull(),
  vin: text("vin").notNull(),
  condition: text("condition", { enum: ["new", "used"] }),
  year: integer("year"),
  model: text("model"),
  trim: text("trim"),
  priceCents: cents("price_cents"),
  msrpCents: cents("msrp_cents"),
  firstSeenAt: text("first_seen_at"),
  lastSeenAt: text("last_seen_at"),
  missedCrawls: integer("missed_crawls").notNull().default(0),
  removed: bool("removed").notNull().default(false),
});

export const priceHistory = sqliteTable("price_history", {
  ...base(),
  listingId: text("listing_id").notNull(),
  observedAt: text("observed_at").notNull(),
  priceCents: cents("price_cents"),
  change: json<Record<string, unknown>>("change"),
});

export const pageSnapshots = sqliteTable("page_snapshots", {
  ...base(),
  url: text("url").notNull(),
  takenAt: text("taken_at").notNull(),
  localPath: text("local_path").notNull(),
});

export const findabilityReports = sqliteTable("findability_reports", {
  ...base(),
  domain: text("domain").notNull(),
  score: integer("score"),
  checks: json<Record<string, unknown>>("checks"),
  fixList: json<string[]>("fix_list"),
});

export const reviewQueue = sqliteTable("review_queue", {
  ...base(),
  kind: text("kind").notNull(),
  payload: json<Record<string, unknown>>("payload").notNull(),
  evidence: text("evidence"),
  status: text("status", { enum: ["open", "approved", "rejected"] }).notNull().default("open"),
});
