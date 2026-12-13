import { z } from "zod";

/**
 * One versioned settings object (BUILD_SHEET 5.11). Every threshold, fee, weight and URL lives here.
 * Money in cents, rates as decimals. Defaults come only from BUILD_SHEET.md; each pay value notes its source.
 */
export const SETTINGS_VERSION = 1;

const cents = z.number().int();
const rate = z.number().min(0).max(1);
const sourced = <T extends z.ZodTypeAny>(v: T) => z.object({ value: v, source: z.string() });

/** The feeds that run while the app is open (BUILD_SHEET 6.1, 6.2). Every URL and interval is editable in Settings. */
export function defaultFeeds(): Record<string, { enabled: boolean; url: string; schedule: string }> {
  return {
    "nissan-usa-news": { enabled: true, url: "https://usa.nissannews.com/en-US/rss", schedule: "every 3h" },
    "nissan-global-news": { enabled: false, url: "https://global.nissannews.com/en/rss", schedule: "every 3h" },
    "nhtsa-recalls": { enabled: true, url: "https://api.nhtsa.gov/recalls/recallsByVehicle", schedule: "every 24h" },
    "nhtsa-complaints": { enabled: true, url: "https://api.nhtsa.gov/complaints/complaintsByVehicle", schedule: "every 168h" },
    "fred-cpi": { enabled: true, url: "https://fred.stlouisfed.org/graph/fredgraph.csv?id=CUSR0000SETA02", schedule: "every 24h" },
  };
}

/** "every 3h" or "3h" to hours; anything unreadable means once a day. */
export function scheduleHours(schedule: string): number {
  const m = schedule.match(/(\d+(?:\.\d+)?)\s*h/i);
  const n = m ? Number(m[1]) : NaN;
  return Number.isFinite(n) && n > 0 ? n : 24;
}

export const settingsSchema = z.object({
  general: z.object({
    appName: z.string().default("Buyer Desk"),
    zip: z.string().default(""),
    radiusMiles: z.number().int().default(100),
    timezone: z.string().default("America/Los_Angeles"),
    practiceMode: z.boolean().default(true),
    storeAiApproved: z.boolean().default(false),
    // Politeness floor for every outside request (AGENTS.md: 3 seconds per domain minimum).
    minSecondsBetweenRequests: z.number().min(0).default(3),
  }),
  goals: z.object({
    buysPerWeek: z.number().int().default(3),
    leadsAnsweredPerWeek: z.number().int().default(40),
    flipsPerWeek: z.number().int().default(1),
    flipRateGoal: rate.default(0.25),
    monthlyPayMinimumCents: cents.default(400_000),
    monthlyPayAimCents: cents.default(1_000_000),
  }),
  pay: z.object({
    banner: z.string().default("Provisional. Verify against your own signed plan."),
    frontCommissionRate: sourced(rate).default({ value: 0.25, source: "pay plan p.6" }),
    frontMinCents: sourced(cents).default({ value: 30_000, source: "pay plan p.6" }),
    frontMaxCents: sourced(cents).default({ value: 200_000, source: "pay plan p.6" }),
    newPackCents: sourced(cents).default({ value: 142_500, source: "pay plan p.5" }),
    usedPackCents: sourced(cents).default({ value: 207_500, source: "pay plan p.6" }),
    internalBuyerFeeCents: sourced(cents).default({ value: 150_000, source: "pay plan p.6 used item 11" }),
    externalAuctionFeeCents: sourced(cents).default({ value: 50_000, source: "pay plan p.6 used item 10" }),
    buyTiers: sourced(z.array(z.object({ fromUnit: z.number().int(), centsPerBuy: cents }))).default({
      value: [
        { fromUnit: 1, centsPerBuy: 30_000 },
        { fromUnit: 9, centsPerBuy: 35_000 },
        { fromUnit: 15, centsPerBuy: 40_000 },
      ],
      source: "pay plan p.8 (another employee's addendum, provisional)",
    }),
    tradeFromBuyMinCents: sourced(cents).default({ value: 40_000, source: "pay plan p.8" }),
    splitShare: sourced(rate).default({ value: 0.5, source: "pay plan p.3 II.I" }),
    splitMiniCents: sourced(cents).default({ value: 15_000, source: "assumption, unconfirmed" }),
    backEndRate: sourced(rate).default({ value: 0.05, source: "pay plan p.7" }),
    drawCents: sourced(cents).default({ value: 175_000, source: "pay plan p.2 II.G" }),
    minimumWageCentsPerHour: sourced(cents).default({ value: 1_773, source: "WA 2027 state figure (verify)" }),
  }),
  appraisal: z.object({
    paintMeterThresholdMils: z.number().nullable().default(null),
    paintMeterFactoryMultiple: z.number().default(2),
  }),
  scriptsLint: z.object({
    pressureWords: z.array(z.string()).default(["today only", "last chance"]),
    payWords: z.array(z.string()).default(["commission", "spiff", "my pay", "bonus"]),
  }),
  quiz: z.object({
    questionsPerDay: z.number().int().default(10),
    repeatDays: z.array(z.number().int()).default([1, 3, 7]),
  }),
  // schedule is "every Nh" (hours). Turn a feed off here and it is skipped with no error.
  feeds: z.record(
    z.string(),
    z.object({ enabled: z.boolean(), url: z.string(), schedule: z.string() }),
  ).default(() => defaultFeeds()),
  lotradar: z.object({
    salesWindowDays: z.number().int().default(90),
    fastSaleDays: z.number().int().default(30),
    targetFrontGrossCents: cents.default(250_000),
    buyFeeCents: cents.default(50_000),
    transportCentsPerMile: cents.default(200),
    transportMinCents: cents.default(15_000),
    transportDefaultCents: cents.default(30_000),
    holdingCentsPerDay: cents.default(3_500),
    targetDays: z.number().int().default(45),
  }),
  backups: z.object({
    keepLast: z.number().int().default(14),
    offDriveFolder: z.string().default(""), // e.g. iCloud Drive/BuyerDesk-Backups, set by Brian
  }),
});

export type Settings = z.infer<typeof settingsSchema>;

export function defaultSettings(): Settings {
  return settingsSchema.parse({
    general: {}, goals: {}, pay: {}, appraisal: {}, scriptsLint: {}, quiz: {}, lotradar: {}, backups: {},
  });
}

export const SETTINGS_GROUP_LABELS: Record<keyof Settings, string> = {
  general: "General",
  goals: "Goals",
  pay: "Pay (provisional)",
  appraisal: "Appraisal rules",
  scriptsLint: "Scripts lint",
  quiz: "Quiz",
  feeds: "Feeds",
  lotradar: "LotRadar defaults",
  backups: "Backups",
};
