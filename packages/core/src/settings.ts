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

/** One-click searches on the big sites. Opening a link is you browsing; the app never reads those pages. */
export function defaultSearchLinks(): { key: string; label: string; url: string; note: string }[] {
  return [
    { key: "cargurus", label: "CarGurus", url: "https://www.cargurus.com/Cars/searchResults.action?zip={zip}&distance={radius}&startYear={yearFrom}&endYear={yearTo}&searchText={query}", note: "Check the deal ratings and days on lot." },
    { key: "cars-com", label: "Cars.com", url: "https://www.cars.com/shopping/results/?stock_type=used&makes[]={makeSlug}&models[]={makeSlug}-{modelSlug}&year_min={yearFrom}&year_max={yearTo}&zip={zip}&maximum_distance={radius}", note: "" },
    { key: "autotrader", label: "Autotrader", url: "https://www.autotrader.com/cars-for-sale/used-cars/{makeSlug}/{modelSlug}?zip={zip}&searchRadius={radius}&startYear={yearFrom}&endYear={yearTo}", note: "" },
    { key: "facebook", label: "Facebook Marketplace", url: "https://www.facebook.com/marketplace/seattle/search?query={query}&minYear={yearFrom}&maxYear={yearTo}&radius={radiusKm}", note: "Private sellers. Check the location filter says 100 miles." },
    { key: "craigslist", label: "Craigslist", url: "https://seattle.craigslist.org/search/cta?auto_make_model={make}+{model}&min_auto_year={yearFrom}&max_auto_year={yearTo}&postal={zip}&search_distance={radius}", note: "Private sellers and small lots." },
    { key: "kbb", label: "KBB values", url: "https://www.kbb.com/{makeSlug}/{modelSlug}/{year}/", note: "Values, not comps. Type what you get into the case." },
  ];
}

export function defaultComps() {
  return { zip: "98033", radiusMiles: 100, yearsEitherSide: 0, cacheMinutes: 60, maxListings: 50, marketcheckUrl: "https://api.marketcheck.com/v2/search/car/active", searchLinks: defaultSearchLinks() };
}

export const settingsSchema = z.object({
  general: z.object({
    appName: z.string().default("Buyer Desk"),
    zip: z.string().default(""),
    radiusMiles: z.number().int().default(100),
    timezone: z.string().default("America/Los_Angeles"),
    practiceMode: z.boolean().default(false),
    // Victor (the store) approved AI use 2026-12-14. Set false to go back to practice data.
    storeAiApproved: z.boolean().default(true),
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
  // Market comps screen. Search links are templates: {year} {make} {model} {makeSlug} {modelSlug} {zip} {radius} {radiusKm} {query} {vin}.
  comps: z.object({
    zip: z.string().default("98033"),
    radiusMiles: z.number().int().min(1).default(100),
    yearsEitherSide: z.number().int().min(0).max(3).default(0),
    cacheMinutes: z.number().min(0).default(60),
    maxListings: z.number().int().min(1).max(50).default(50),
    marketcheckUrl: z.string().default("https://api.marketcheck.com/v2/search/car/active"),
    searchLinks: z.array(z.object({ key: z.string(), label: z.string(), url: z.string(), note: z.string().default("") })).default(() => defaultSearchLinks()),
  }).default(() => defaultComps()),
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
  comps: "Market comps",
  backups: "Backups",
};
