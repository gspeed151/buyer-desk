import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { base, bool, cents, json, provenance } from "./_base";

export const nissanModels = sqliteTable("nissan_models", {
  ...base(), ...provenance(),
  model: text("model").notNull(),
  modelYear: integer("model_year").notNull(),
  vpicModelId: integer("vpic_model_id"),
});

export const nissanTrims = sqliteTable("nissan_trims", {
  ...base(), ...provenance(),
  model: text("model").notNull(),
  modelYear: integer("model_year").notNull(),
  trim: text("trim").notNull(),
  drivetrain: text("drivetrain"),
  engine: text("engine"),
  transmission: text("transmission"),
  msrpCents: cents("msrp_cents"),
  keyFeatures: json<string[]>("key_features"),
  competitors: json<string[]>("competitors"),
});

export const incentives = sqliteTable("incentives", {
  ...base(), ...provenance(),
  model: text("model").notNull(),
  trim: text("trim"),
  type: text("type", { enum: ["cash", "apr", "lease", "loyalty", "conquest"] }).notNull(),
  amountCents: cents("amount_cents"),
  rate: integer("rate_bps"), // basis points, avoids floats
  region: text("region"),
  startDate: text("start_date"),
  endDate: text("end_date"),
  conditions: text("conditions"),
});

export const recalls = sqliteTable("recalls", {
  ...base(), ...provenance(),
  campaignNumber: text("campaign_number").notNull(),
  make: text("make").notNull(),
  model: text("model").notNull(),
  modelYear: integer("model_year").notNull(),
  component: text("component"),
  summary: text("summary"),
  consequence: text("consequence"),
  remedy: text("remedy"),
  parkIt: bool("park_it"),
  parkOutside: bool("park_outside"),
  overTheAir: bool("over_the_air"),
  reportReceivedDate: text("report_received_date"),
});

export const complaintsSummary = sqliteTable("complaints_summary", {
  ...base(), ...provenance(),
  make: text("make").notNull(),
  model: text("model").notNull(),
  modelYear: integer("model_year").notNull(),
  component: text("component").notNull(),
  count: integer("count").notNull(),
});

export const newsItems = sqliteTable("news_items", {
  ...base(),
  source: text("source").notNull(),
  title: text("title").notNull(),
  url: text("url").notNull(),
  publishedAt: text("published_at"),
  tags: json<string[]>("tags"),
  read: bool("read").notNull().default(false),
});
