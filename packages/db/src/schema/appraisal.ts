import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { base, cents, json, practice } from "./_base";

export const cases = sqliteTable("cases", {
  ...base(), ...practice(),
  label: text("label").notNull(), // "Case 0007", never a person
  year: integer("year").notNull(),
  make: text("make").notNull().default("Nissan"),
  model: text("model").notNull(),
  trim: text("trim"),
  miles: integer("miles"),
  vin: text("vin"),
  kbbLowCents: cents("kbb_low_cents"),
  kbbHighCents: cents("kbb_high_cents"),
  kbbSource: text("kbb_source", { enum: ["ICO", "manual"] }),
  status: text("status", { enum: ["open", "bought", "passed", "walked"] }).notNull().default("open"),
  offerCents: cents("offer_cents"),
  offerExpiresOn: text("offer_expires_on"),
  expectedRetailCents: cents("expected_retail_cents"),
  expectedWholesaleCents: cents("expected_wholesale_cents"),
  maxBuyCents: cents("max_buy_cents"),
  verdict: text("verdict"),
  verdictReason: text("verdict_reason"),
});

export const caseItems = sqliteTable("case_items", {
  ...base(),
  caseId: text("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
  section: integer("section").notNull(), // 1 to 10, BUILD_SHEET 5.6
  item: text("item").notNull(),
  result: text("result", { enum: ["pass", "flag", "walk_away", "todo"] }).notNull().default("todo"),
  note: text("note"),
  data: json<Record<string, unknown>>("data"),
});

export const casePhotos = sqliteTable("case_photos", {
  ...base(),
  caseId: text("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
  caseItemId: text("case_item_id"),
  localPath: text("local_path").notNull(),
});

export const walkawayRules = sqliteTable("walkaway_rules", {
  ...base(),
  rule: text("rule").notNull(),
  betterMove: text("better_move").notNull(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const reconLines = sqliteTable("recon_lines", {
  ...base(),
  caseId: text("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  amountCents: cents("amount_cents").notNull(),
});
