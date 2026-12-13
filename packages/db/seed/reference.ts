/** Reference rows that come straight from BUILD_SHEET.md (no invented facts). Safe in practice and real mode. */
import { CONNECTIONS } from "@bd/feeds";
import { defaultSettings, SETTINGS_VERSION } from "@bd/core";
import type { DB } from "../src/client";
import * as s from "../src/schema";

const VICTOR = [
  "Walk me through a Saturday seller visit from appraisal to payment.",
  "What is my buying authority, and who is my backup approver?",
  "How do title and payoff work, and when can the office release funds?",
  "Is the $1,750 draw recoverable if I come up short?",
  "Who cuts the buy check and how fast?",
  "Do split deals pay me, and is a split mini $150?",
  "Does a purchase followed by a replacement or trade earn both credits?",
  "Can I see the last 60 to 90 days of lead allocation and purchases?",
  "When will the store approve AI use, and what details are allowed?",
  "Where is my own signed pay addendum?",
];

const WALKAWAY = [
  ["Title brand present", "Pass, or price it as wholesale only after the desk approves."],
  ["VIN mismatch", "Stop. Do not make an offer until the title, dash and door jamb VINs match."],
  ["Odometer discrepancy", "Pass. Note it on the case and move on."],
  ["Frame damage noted", "Pass, or get a second look from the desk before any number."],
  ["Flood signs", "Pass. Flood cars are not worth the risk."],
  ["CVT failure symptoms on drive", "Pass, or offer wholesale only with a transmission line item."],
];

const LIBRARY: [string, string | null, string, string][] = [
  ["NissanUSA.com", "https://www.nissanusa.com", "site", "Nissan"],
  ["Nissan USA newsroom", "https://usa.nissannews.com", "site", "Nissan"],
  ["Nissan global newsroom", "https://global.nissannews.com", "site", "Nissan"],
  ["Dale Pollak, Velocity: Outsmarting the Competition", null, "book", "Used-car management"],
  ["NADA Academy", "https://www.nada.org", "course", "Used-car management"],
  ["NADA Market Beat", "https://www.nada.org", "report", "Used-car management"],
  ["NIADA training", "https://www.niada.com", "course", "Used-car management"],
  ["Kelley Blue Book", "https://www.kbb.com", "site", "Valuation"],
  ["Black Book", "https://www.blackbook.com", "site", "Valuation"],
  ["J.D. Power (NADA Guides)", "https://www.jdpower.com", "site", "Valuation"],
  ["Manheim Market Report concepts", null, "concept", "Valuation"],
  ["Cox Automotive Manheim Used Vehicle Value Index", "https://www.coxautoinc.com", "report", "Market"],
  ["Kelley Blue Book average transaction price reports", "https://mediaroom.kbb.com", "report", "Market"],
  ["Washington DOL dealer and title pages", "https://dol.wa.gov", "rule", "Rules"],
  ["RCW 46.70 (dealers and manufacturers)", "https://app.leg.wa.gov/RCW/default.aspx?cite=46.70", "rule", "Rules"],
  ["FTC Used Car Rule (Buyers Guide)", "https://www.ftc.gov/legal-library/browse/rules/used-car-rule", "rule", "Rules"],
  ["NHTSA recalls lookup", "https://www.nhtsa.gov/recalls", "rule", "Rules"],
];

const MILESTONES: [string, number | null][] = [
  ["9 buys in a month", 9],
  ["First wholesale call approved by the desk", 1],
  ["First pricing review", 1],
];

const STORE_PROFILE = ["Store name", "Used car manager", "Sales manager (Victor)", "Lot capacity (used)", "Wholesale partner", "Auctions used", "Recon turnaround (days)", "Buy check turnaround", "AI use approved"];

// Fictional examples written by the builder. They pass the lint: no em dash, no pressure or pay words.
const TEMPLATES = [
  { type: "first_text" as const, title: "First text after an Instant Cash Offer", body: "Hi, this is {{brian_first_name}} at {{store_name}}. Thanks for requesting an offer on your {{vehicle}}. I can look it over in about 20 minutes. Would {{open_time_1}} or {{open_time_2}} work for you?" },
  { type: "follow_up_text" as const, title: "Follow-up text, next day", body: "Hi, {{brian_first_name}} at {{store_name}} again. Just checking whether you still want a firm number on your {{vehicle}}. Happy to work around your schedule." },
  { type: "voicemail" as const, title: "Voicemail", body: "Hi, this is {{brian_first_name}} from {{store_name}}, calling about the offer on your {{vehicle}}. I have time {{open_time_1}} if you want to bring it by. I will also send a quick text. Thanks." },
  { type: "visit_confirmation" as const, title: "Sell-only visit confirmation", body: "You are all set for {{open_time_1}} at {{store_name}}. Please bring the title or loan info and both keys if you have them. You are welcome to sell without buying anything." },
];

const QUIZ: [string, string, string[], "objections" | "process"][] = [
  ["A seller says the online offer was higher. What is a good first step?", "Walk the car with them and show what you found", ["Walk the car with them and show what you found", "Match the online number right away", "End the visit", "Ask for their bank details"], "objections"],
  ["An Instant Cash Offer has expired. What should you do before quoting?", "Re-appraise and get desk approval for a new number", ["Honor the old number anyway", "Re-appraise and get desk approval for a new number", "Tell them to request a new one online only", "Ignore the date"], "process"],
  ["Which item is a default walk-away rule?", "VIN mismatch between title and car", ["Low tire tread", "VIN mismatch between title and car", "Dirty interior", "Missing floor mats"], "process"],
  ["Readiness monitors show 'not ready'. What could that mean?", "Codes were cleared recently", ["The car is brand new", "Codes were cleared recently", "The battery is full", "Nothing at all"], "process"],
  ["A seller is unsure about selling today. Best response?", "Give a written offer with its expiry and no pressure", ["Say the offer is today only", "Give a written offer with its expiry and no pressure", "Lower the number to push them", "Stop replying"], "objections"],
  ["What does a KBB estimate become when you make an offer?", "Nothing until you appraise; never turn an estimate into an offer", ["The offer itself", "Nothing until you appraise; never turn an estimate into an offer", "A floor price", "The retail price"], "process"],
  ["A seller asks if they must buy a car to sell theirs. Answer?", "No, a sell-only visit is welcome", ["Yes, always", "No, a sell-only visit is welcome", "Only on weekends", "Only for trucks"], "objections"],
  ["Where do customer names belong in Buyer Desk?", "Nowhere; use a label like Lead 0142", ["In the buy log", "Nowhere; use a label like Lead 0142", "In the notes", "In the case title"], "process"],
  ["A seller says another dealer offered more. First move?", "Ask what the offer covered and when it expires", ["Call them a liar", "Ask what the offer covered and when it expires", "Add 2,000 dollars", "Walk away immediately"], "objections"],
  ["Before buying, how do you check open recalls on the exact car?", "Run the VIN on the NHTSA recall lookup", ["Ask the seller", "Run the VIN on the NHTSA recall lookup", "Check the window sticker", "Skip it for older cars"], "process"],
];

// Manheim index release dates, 2026 only (BUILD_SHEET 6.3, from Cox Automotive's 2026 release dates PDF).
const FULL = ["01-08", "02-06", "03-06", "04-07", "05-07", "06-05", "07-08", "08-07", "09-08", "10-07", "11-06", "12-07"];
const MID = ["01-21", "02-18", "03-18", "04-17", "05-19", "06-17", "07-17", "08-19", "09-17", "10-19", "11-18", "12-17"];

export function loadReference(db: DB) {
  db.transaction((tx) => {
    tx.insert(s.settings).values({ settingsVersion: SETTINGS_VERSION, value: defaultSettings() as unknown as Record<string, unknown> }).run();
    tx.insert(s.connections).values(CONNECTIONS.map((c) => ({ ...c }))).run();
    tx.insert(s.victorQuestions).values(VICTOR.map((question, i) => ({ question, sortOrder: i + 1 }))).run();
    tx.insert(s.walkawayRules).values(WALKAWAY.map(([rule, betterMove], i) => ({ rule, betterMove, sortOrder: i + 1 }))).run();
    tx.insert(s.libraryLinks).values(LIBRARY.map(([title, url, type, topic]) => ({ title, url, type, topic }))).run();
    tx.insert(s.milestones).values(MILESTONES.map(([title, target], i) => ({ title, target, sortOrder: i + 1 }))).run();
    tx.insert(s.storeProfile).values(STORE_PROFILE.map((key) => ({ key }))).run();
    tx.insert(s.templates).values(TEMPLATES.map((t) => ({ ...t, isExample: true }))).run();
    tx.insert(s.quizQuestions).values(QUIZ.map(([question, answer, choices, topic]) => ({ question, answer, choices, topic, isExample: true, verified: false }))).run();
    tx.insert(s.releaseCalendar).values([
      ...FULL.map((d) => ({ series: "manheim_uvvi", kind: "full_month" as const, releaseDate: `2026-${d}`, tentative: false })),
      ...MID.map((d) => ({ series: "manheim_uvvi", kind: "mid_month" as const, releaseDate: `2026-${d}`, tentative: true })),
    ]).run();
    tx.insert(s.brandConfigs).values([
      { key: "nissan-puget-sound", name: "Nissan, Puget Sound", enabled: true, config: { make: "Nissan", centerZip: "", radiusMiles: 100, priceBounds: { newCents: [1_500_000, 9_000_000], usedCents: [200_000, 9_000_000] } } },
      { key: "ineos", name: "INEOS (from original LotRadar)", enabled: false, config: { seedCsvPath: "" } },
    ]).run();
    tx.insert(s.feedStatus).values(CONNECTIONS.filter((c) => c.status !== "not_allowed").map((c) => ({ feedId: c.key }))).run();
  });
}
