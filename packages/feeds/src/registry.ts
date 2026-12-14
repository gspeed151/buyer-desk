/**
 * Every outside source Buyer Desk might ever use, with a plain status.
 * Phase 0 connects none of them. This list feeds the Connections page.
 */
export type ConnectionStatus = "not_started" | "needs_paid_plan" | "needs_store_approval" | "not_allowed" | "connected";

export interface ConnectionDef {
  key: string;
  name: string;
  category: string;
  status: ConnectionStatus;
  plannedPhase: string | null;
  description: string;
  docsUrl: string | null;
}

export const CONNECTIONS: ConnectionDef[] = [
  { key: "nhtsa-recalls", name: "NHTSA recalls", category: "Nissan and safety", status: "not_started", plannedPhase: "Daily feed", description: "Free government recall list by model and year, pulled daily for every catalog model from the last 15 years. Feeds Today and the pre-appraisal sheet.", docsUrl: "https://www.nhtsa.gov/nhtsa-datasets-and-apis" },
  { key: "nhtsa-complaints", name: "NHTSA complaints", category: "Nissan and safety", status: "not_started", plannedPhase: "Weekly feed", description: "Owner complaints grouped by part, pulled weekly for every catalog model from the last 15 years. The evidence behind common problems.", docsUrl: "https://www.nhtsa.gov/nhtsa-datasets-and-apis" },
  { key: "nhtsa-ratings", name: "NHTSA safety ratings", category: "Nissan and safety", status: "not_started", plannedPhase: "Phase 1 (probe first)", description: "Crash test star ratings by model and year.", docsUrl: "https://www.nhtsa.gov/nhtsa-datasets-and-apis" },
  { key: "vpic", name: "vPIC VIN decoder and model list", category: "Nissan and safety", status: "not_started", plannedPhase: "Used by the pre-appraisal sheet", description: "Free government VIN decoder and the official Nissan model list per year.", docsUrl: "https://vpic.nhtsa.dot.gov/api/" },
  { key: "nissan-global-news", name: "Nissan global newsroom", category: "Nissan and safety", status: "not_started", plannedPhase: "Feed, off by default", description: "Nissan global press releases by RSS. Titles, dates and links only. Turn on in Settings under feeds if you want it.", docsUrl: "https://global.nissannews.com/en/rss" },
  { key: "nissan-usa-news", name: "Nissan USA newsroom", category: "Nissan and safety", status: "not_started", plannedPhase: "Feed, every 3 hours", description: "US press releases by RSS (found by the 2026-12-13 probe). Titles, dates, links and topic tags only.", docsUrl: "https://usa.nissannews.com/en-US/rss" },
  { key: "fueleconomy", name: "fueleconomy.gov", category: "Nissan and safety", status: "not_started", plannedPhase: "Phase 1 (probe first)", description: "Free government MPG and basic powertrain data.", docsUrl: "https://www.fueleconomy.gov/feg/ws/" },
  { key: "fred-cpi", name: "FRED used car prices (CPI)", category: "Market", status: "not_started", plannedPhase: "Daily check, monthly data", description: "Used cars and trucks price index from the St. Louis Fed, no key needed. Shows on Market Pulse and Today.", docsUrl: "https://fred.stlouisfed.org/series/CUSR0000SETA02" },
  { key: "manheim-index", name: "Manheim Used Vehicle Value Index", category: "Market", status: "not_started", plannedPhase: "Phase 1 (typed in by hand)", description: "No public feed. You type the monthly reading; the app reminds you on release days.", docsUrl: null },
  { key: "google-news", name: "Market headlines", category: "Market", status: "not_started", plannedPhase: "Phase 1 (optional, off)", description: "Headline search feeds for used car prices. Headlines and links only.", docsUrl: null },
  { key: "marketcheck", name: "MarketCheck live comps", category: "Market", status: "not_started", plannedPhase: "Market comps screen (built, needs a key)", description: "Licensed dealer listings within your radius, on the Market comps screen. Free plan is 500 searches a month; turns on when MARKETCHECK_API_KEY is in apps/web/.env.local. Paid plans start at $299 a month.", docsUrl: "https://docs.marketcheck.com" },
  { key: "manheim-mmr", name: "Manheim MMR by VIN", category: "Market", status: "needs_store_approval", plannedPhase: "Slot ready on Market comps", description: "Wholesale value by VIN. Needs a Manheim dealer account and API access from Manheim's developer site.", docsUrl: "https://developer.manheim.com/apis/marketplace/valuations.html" },
  { key: "valuation-books", name: "KBB, Black Book, J.D. Power, MMR values", category: "Market", status: "not_started", plannedPhase: "Any phase (typed in)", description: "Licensed values. Never scraped. You type them into a case or run list.", docsUrl: null },
  { key: "store-inventory", name: "Store inventory list", category: "Store data", status: "needs_store_approval", plannedPhase: "Phase 3", description: "A spreadsheet you export and drop in by hand, with customer columns removed. No login.", docsUrl: null },
  { key: "store-sold-90", name: "90-day sold export", category: "Store data", status: "needs_store_approval", plannedPhase: "Phase 3", description: "Feeds Fast Movers. You drop in the file; customer columns are dropped automatically.", docsUrl: null },
  { key: "kbb-ico-leads", name: "KBB Instant Cash Offer lead list", category: "Store data", status: "needs_store_approval", plannedPhase: "Later, if the store allows", description: "Vehicle facts and offer amounts only, never seller names or contact details.", docsUrl: null },
  { key: "auction-run-lists", name: "Auction run lists", category: "Store data", status: "not_started", plannedPhase: "Phase 4", description: "Run list files you download from the auction and drop in.", docsUrl: null },
  { key: "nissan-dealer-locator", name: "Nissan dealer locator", category: "Dealer network", status: "not_started", plannedPhase: "Phase 5 (probe and robots.txt first)", description: "Finds Puget Sound Nissan dealers for the Brand Tracker.", docsUrl: null },
  { key: "dealer-sites", name: "Dealer website crawl", category: "Dealer network", status: "not_started", plannedPhase: "Phase 5", description: "Polite crawl of dealer sites: robots.txt honored, 3 seconds per site, no logins.", docsUrl: null },
  { key: "dms-crm", name: "DMS or CRM login", category: "Never", status: "not_allowed", plannedPhase: null, description: "No dealer system logins or write access. Use exported files instead.", docsUrl: null },
  { key: "sending", name: "Sending texts, emails or videos", category: "Never", status: "not_allowed", plannedPhase: null, description: "The app drafts. You copy and send from your own tools.", docsUrl: null },
  { key: "marketplaces", name: "Marketplace scraping", category: "Never", status: "not_allowed", plannedPhase: null, description: "No scraping Cars.com, Autotrader, CarGurus, KBB, Facebook Marketplace, Craigslist or OfferUp. Market comps builds one-click searches you open yourself, and you save what you find.", docsUrl: null },
];

export const STATUS_LABELS: Record<ConnectionStatus, string> = {
  not_started: "Not started",
  needs_paid_plan: "Needs a paid plan",
  needs_store_approval: "Needs store approval",
  not_allowed: "Not allowed by our rules",
  connected: "Connected",
};
