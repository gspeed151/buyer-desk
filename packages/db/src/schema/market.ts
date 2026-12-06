import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { base, bool, cents, practice } from "./_base";

export const indexReadings = sqliteTable("index_readings", {
  ...base(), ...practice(),
  series: text("series").notNull(), // e.g. manheim_uvvi_full, manheim_uvvi_mid
  period: text("period").notNull(), // YYYY-MM or YYYY-MM-mid
  value: real("value").notNull(),
  mom: real("mom"), // decimal, 0.012 = 1.2%
  yoy: real("yoy"),
  sourceUrl: text("source_url"),
});

export const releaseCalendar = sqliteTable("release_calendar", {
  ...base(),
  series: text("series").notNull(),
  kind: text("kind", { enum: ["full_month", "mid_month"] }).notNull(),
  releaseDate: text("release_date").notNull(), // plain date
  tentative: bool("tentative").notNull().default(false),
  sourceUrl: text("source_url"),
});

export const cpiPoints = sqliteTable("cpi_points", {
  ...base(), ...practice(),
  seriesId: text("series_id").notNull(),
  period: text("period").notNull(),
  value: real("value").notNull(),
});

export const comps = sqliteTable("comps", {
  ...base(), ...practice(),
  dateSeen: text("date_seen").notNull(),
  sourceType: text("source_type").notNull(),
  url: text("url"),
  year: integer("year").notNull(),
  make: text("make").notNull().default("Nissan"),
  model: text("model").notNull(),
  trim: text("trim"),
  miles: integer("miles"),
  askingCents: cents("asking_cents"),
  locationZip: text("location_zip"),
  useInScanner: bool("use_in_scanner").notNull().default(false),
  notes: text("notes"),
});

export const marketNotes = sqliteTable("market_notes", {
  ...base(), ...practice(),
  kind: text("kind").notNull(), // kbb_atp, general
  period: text("period"),
  headline: text("headline").notNull(),
  sourceUrl: text("source_url"),
});
