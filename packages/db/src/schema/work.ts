import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { base, bool, cents, json, practice } from "./_base";

export const LEAD_SOURCES = ["kbb_ico", "kbb_estimate", "store_campaign", "street", "service_drive", "trade_attempt", "unknown"] as const;

/** No person fields, by rule. Lead label is a fake handle like "Lead 0142". */
export const buys = sqliteTable("buys", {
  ...base(), ...practice(),
  leadLabel: text("lead_label"),
  buyDate: text("buy_date").notNull(),
  source: text("source", { enum: LEAD_SOURCES }).notNull(),
  year: integer("year").notNull(),
  make: text("make").notNull().default("Nissan"),
  model: text("model").notNull(),
  trim: text("trim"),
  miles: integer("miles"),
  vin: text("vin"), // only when settings.store_ai_approved
  conditionGrade: real("condition_grade"),
  offerCents: cents("offer_cents"),
  offerExpiresOn: text("offer_expires_on"),
  paidCents: cents("paid_cents"),
  reconEstimateCents: cents("recon_estimate_cents"),
  disposition: text("disposition", { enum: ["retail_lot", "wholesale", "pending"] }).notNull().default("pending"),
  retailSoldDate: text("retail_sold_date"),
  retailPriceCents: cents("retail_price_cents"),
  frontGrossCents: cents("front_gross_cents"),
  daysToSale: integer("days_to_sale"),
  buyCredited: bool("buy_credited").notNull().default(false),
  payPosted: bool("pay_posted").notNull().default(false),
  notes: text("notes"),
});

export const funnelWeeks = sqliteTable("funnel_weeks", {
  ...base(), ...practice(),
  weekStart: text("week_start").notNull(),
  uniqueAssigned: integer("unique_assigned").notNull().default(0),
  duplicates: integer("duplicates").notNull().default(0),
  unusable: integer("unusable").notNull().default(0),
  contacted: integer("contacted").notNull().default(0),
  booked: integer("booked").notNull().default(0),
  shown: integer("shown").notNull().default(0),
  appraised: integer("appraised").notNull().default(0),
  approved: integer("approved").notNull().default(0),
  purchased: integer("purchased").notNull().default(0),
  paidCredits: integer("paid_credits").notNull().default(0),
  replacementDeliveries: integer("replacement_deliveries").notNull().default(0),
  trades: integer("trades").notNull().default(0),
  approvalDelayHours: real("approval_delay_hours"),
  minutesPerPurchase: integer("minutes_per_purchase"),
  tryNextWeek: text("try_next_week"),
});

export const lostReasons = sqliteTable("lost_reasons", {
  ...base(), ...practice(),
  weekStart: text("week_start").notNull(),
  reason: text("reason").notNull(),
  other: text("other"),
  count: integer("count").notNull().default(1),
});

export const wins = sqliteTable("wins", {
  ...base(), ...practice(),
  happenedOn: text("happened_on").notNull(),
  text: text("text").notNull(),
});

export const dailyCounts = sqliteTable("daily_counts", {
  ...base(), ...practice(),
  day: text("day").notNull(),
  buys: integer("buys").notNull().default(0),
  leadsAnswered: integer("leads_answered").notNull().default(0),
  flipped: integer("flipped").notNull().default(0),
});

export const payScenarios = sqliteTable("pay_scenarios", {
  ...base(), ...practice(),
  name: text("name"),
  inputs: json<Record<string, unknown>>("inputs").notNull(),
  outputs: json<Record<string, unknown>>("outputs").notNull(),
  reason: text("reason").notNull(),
});
