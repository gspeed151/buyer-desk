# Buyer Desk: Build Sheet for OpenCode

Version 1.0, written 2026-12-06 (Pacific). Owner: Brian. Builder: OpenCode.

This one file is the whole spec. It replaces the missing LotRadar build sheets. Every LotRadar module is re-specified here from the LotRadar HANDOFF.md (kept beside this file as `LOTRADAR_HANDOFF_original.md` for reference only). Where this file and that one disagree, this file wins.

---

## 0. How OpenCode should use this file

1. Put three files in an empty repo folder on the Mac mini: `AGENTS.md`, `BUILD_SHEET.md` (this file), `LOTRADAR_HANDOFF_original.md`.
2. Open OpenCode in that folder. OpenCode reads `AGENTS.md` automatically.
3. First prompt: "Read AGENTS.md and BUILD_SHEET.md. Plan Phase 0 only. Show me the plan and the file list before writing code."
4. Build one phase at a time. At the end of each phase, report every acceptance item as PASS or FAIL with proof (command output, screenshot path, or test name). Brian approves before the next phase starts.
5. Any external endpoint marked PROBE in Section 6 gets a probe script first (`scripts/probes/<name>.ts`). Save the raw response to `data/probes/<name>-<date>.json`. Code against the saved shape, never against a guess.

---

## 1. The 60-second version

Brian is starting as the used-car buyer (Kelley Blue Book Instant Cash Offer leads and street buys) at a new Nissan store in Kirkland, Washington. His goal is to earn used-car manager responsibility in about six months.

He needs one personal dashboard on his Mac mini that:

- Keeps him current on Nissan: lineup, trims, news, recalls, and incentives.
- Keeps him current on the used-car market: wholesale index, used-car prices, local comps.
- Tracks his own work: buys, leads, flips, funnel, and pay.
- Holds his tools: appraisal checklist, buy-lead scripts, question list for Victor, learning library, daily quiz.
- Includes the LotRadar build (his earlier vAuto-style project): DMS uploads, Fast Movers report, run-list buy sheet, market scanner, brand network tracker, and listing findability audit.

Working name: **Buyer Desk**. Change it any time in settings.

---

## 2. Hard rules (also in AGENTS.md)

1. **No customer data.** No seller or buyer names, phones, emails, addresses, driver license, payoff, or bank fields anywhere in the schema. Upload mappers drop those columns and never save them. Lead records hold a fake label like "Lead 0142" only.
2. **Practice mode is on by default.** All personal-work modules (buy log, funnel, pay) start on generated fake data. A setting `store_ai_approved` (default false) must be switched on by Brian before real vehicle records are saved. Even then, only vehicle facts (year, make, model, trim, miles, VIN, condition, numbers) are allowed.
3. **No dealer logins, no CRM, no DMS integration, no sending.** The app drafts. It never sends texts, emails, or videos, and never books anything.
4. **No marketplace scraping.** Do not scrape Cars.com, Autotrader, CarGurus, KBB, Facebook Marketplace, Craigslist, or OfferUp. Marketplace data comes only from a licensed adapter (MarketCheck default) or from Brian typing a comp in by hand.
5. **Polite crawling only** for dealer and OEM sites: honor robots.txt, identify the crawler with a contact-free user agent (`BuyerDeskBot/1.0 (personal research)`), at least 3 seconds per domain, no logins, no CAPTCHA solving, no block evasion. Blocked sites get marked blocked with the reason.
6. **No invented facts.** No hardcoded Nissan specs, prices, incentives, or pay terms that are not in this file or in a cited source. Every fact row stores `source_url`, `retrieved_at`, and `verified` (bool). Seed content that cannot be cited ships as an empty table with an "add entry" form.
7. **Settings, not constants.** Every threshold, weight, fee, pack, rate, schedule, and feed URL lives in versioned, editable settings.
8. **Money in integer cents.** Percentages as decimals. Business dates as plain dates. Timestamps in UTC, displayed in America/Los_Angeles.
9. **Explainable numbers.** Every score, verdict, or pay figure stores its inputs and a plain-English reason.
10. **Deterministic math in code with unit tests.** An LLM is only allowed as a fallback for messy text extraction, and it must store the evidence snippet.
11. **No vAuto or Cox names, logos, or copied text in the product UI.** (Citing a Cox Automotive report as a news source with a link is fine.)
12. **No em dashes** in any UI copy, template, or generated text.
13. **Pay and career goals never appear in anything customer-facing** (scripts, drafts, printouts meant for sellers).

---

## 3. Stack (kept from LotRadar so the two never need a merge)

- All-TypeScript pnpm monorepo: `apps/web` (Next.js App Router), `apps/worker` (jobs and crawler), `packages/db`, `packages/core` (pure math), `packages/feeds` (adapters), `packages/ui`.
- Next.js, Tailwind, shadcn/ui, TanStack Table, Recharts.
- PostgreSQL 16+ in Docker, Drizzle ORM and migrations.
- pg-boss for jobs and cron (inside Postgres, no Redis).
- Crawlee + Playwright in the worker only, never serverless.
- SheetJS and papaparse for uploads. `rss-parser` (or `fast-xml-parser`) for feeds.
- zod for every external response and every settings object.
- Vitest (unit), Playwright Test (end to end).
- Node 24 LTS. Must run on a Mac mini M1 with 16 GB RAM. Keep Docker memory under 4 GB.
- Print: a print stylesheet first; `@react-pdf/renderer` later for PDFs.
- Single user for now, but keep `tenant_id` on every business table (default tenant "brian") so LotRadar's multi-tenant plan still fits later.
- Auth: none in Phases 0 to 6 (localhost only, bind to 127.0.0.1). Phase 7 adds Auth.js if Brian ever deploys.

Phase 0 acceptance command from a fresh clone:
`docker compose up -d && pnpm i && pnpm db:reset && pnpm dev` and every page renders on fake data.

---

## 4. App map (left nav)

| Section | Route | Purpose |
|---|---|---|
| Today | `/` | Daily brief: 3 numbers, top news, new recalls, market pulse, one 10-minute next step, quiz card |
| Nissan Intel | `/nissan` | Lineup and trims, news, recalls, incentives, common problems and repair cost notes |
| Market Pulse | `/market` | Wholesale index, used CPI, transaction price notes, local comps, release calendar |
| My Buys | `/buys` | Buy log, lead funnel, flip rate, weekly review |
| Pay | `/pay` | Monthly pay scenarios from the verified plan |
| Appraisal | `/appraisal` | Case-board checklist per car with pass or walk-away |
| Scripts | `/scripts` | Buy-lead first text, follow-up, voicemail, BombBomb video script templates |
| Desk Prep | `/desk` | Questions for Victor, store profile worksheet, milestones toward used-car manager |
| Learn | `/learn` | Learning library and daily quiz |
| LotRadar | `/lotradar/*` | Uploads, Sales Analyzer and Fast Movers, Run List Evaluator, Market Scanner, Brand Tracker, Findability |
| Settings | `/settings` | All settings, feed toggles, import and export |
| Admin | `/admin` | Job health, feed health, crawl health, review queue, probe results |

Design: clean, dense, dark and light mode. Big numbers on Today. Investigator feel: each car and each lead is a "case" with a board of clues that fills in.

---

## 5. Modules

### 5.1 Today (daily brief)

- Top strip, three tiles: **Buys this week**, **Leads answered this week**, **Cars flipped this week** (flipped = a car Brian bought that went to the used lot for retail). Each tile has a +1 button and a weekly goal from settings.
- **Flip rate**: flipped / bought, rolling 30 days. Goal 0.25 (setting).
- **One next step**: picks the first true rule from an editable rule list, for example: "Quiz not done today: take the 10-question quiz", "Recall alert on a model you appraised this week: review it", "Mid-month wholesale index releases today: read it". Each step must take 10 minutes or less.
- **New since yesterday**: Nissan news items, new Nissan recalls, market releases. Max 5 each, newest first, with source and link.
- **Quiz card**: today's quiz status and streak.
- **Wins**: last 3 good things Brian logged (a clean buy, a walk-away that was right). Positive tone.
- Morning job at 06:00 Pacific builds the brief and stores it as a dated snapshot.

### 5.2 Nissan Intel

**Lineup and trims** (`nissan_models`, `nissan_trims`): model, model year, trim, drivetrain, engine, transmission, MSRP, key features, competitor list, source_url, verified. Starts empty plus a model-name list pulled from vPIC `GetModelsForMakeYear` (Section 6). Brian or a cited import fills the rest. A "verify" badge shows on any row older than 90 days.

**News**: Nissan global newsroom RSS plus optional headline searches (Section 6). Tag items with model names found in the title. Filter by model.

**Recalls**: For every model and year in a watch list (default: every Nissan model for the last 15 model years, from vPIC), pull NHTSA recalls daily. Store campaign number, component, summary, consequence, remedy, park-it, park-outside, over-the-air flag, report date. Alert on new campaigns. Per car in the appraisal module, show open-recall campaigns for that year, make, and model, plus a link to the official VIN lookup page so Brian can check the specific VIN by hand.

**Complaints**: NHTSA complaints by make, model, year (PROBE). Show top components by count. This is the "common problems" evidence source.

**Common problems and repair costs** (`known_issues`): model, years, system (CVT, brakes, tires, other), symptom, typical fix, cost low, cost high, source_url, verified, notes. Manual entry only. Never seeded with made-up costs. UI shows "No verified cost yet" when empty.

**Incentives** (`incentives`): model, trim, type (cash, APR, lease, loyalty, conquest), amount or rate, region or ZIP, start, end, conditions, source_url. Manual entry form in Phase 1. Phase 6 adds the MarketCheck OEM incentives adapter if Brian buys a plan. Expired rows grey out automatically.

### 5.3 Market Pulse

- **Wholesale index**: table of monthly and mid-month Manheim Used Vehicle Value Index readings (value, month-over-month, year-over-year, link). No API exists that we know of; Phase 1 is a manual entry form plus a release calendar that reminds Brian on release days. PROBE whether coxautoinc.com offers RSS for its insights pages. If it does and its terms allow, ingest headlines and links only, never full text.
- **Release calendar**: seeded from Cox's published 2026 schedule (Section 6.3). The 2027 schedule is not loaded; add it when Cox publishes it.
- **Used car CPI**: FRED series `CUSR0000SETA02` (used cars and trucks, seasonally adjusted) and `CUSR0000SETA01` (new vehicles). Line chart, last 36 months.
- **Transaction price and market notes**: manual entry of monthly Kelley Blue Book average transaction price headlines with link.
- **Local comps** (`comps`): Brian types in comps he sees (Marketplace, dealer sites, auctions): date seen, source type, URL, year, model, trim, miles, asking price, location ZIP, notes. No scraping. Comps older than 30 days fade out. Simple trend chart per model.
- **Market headlines**: optional Google News RSS search feeds (PROBE, personal use, headlines and links only).

### 5.4 My Buys (buy log and funnel)

**Buy log** (`buys`): date, source (KBB ICO, KBB estimate, store campaign, street, service drive, trade attempt, unknown), year, model, trim, miles, VIN (only when `store_ai_approved`), condition grade, ICO or offer amount, paid amount, recon estimate, disposition (retail lot, wholesale, pending), retail sold date, retail price, front gross, days to sale, buy credited (bool), pay posted (bool), notes. No person fields.

Rules: never turn a KBB estimate into an offer. Lead type is required. If lead type is "KBB ICO", store offer expiration date and show a red badge when expired.

**Funnel** (`funnel_weeks`): per week, unique assigned leads, duplicates, unusable, contacted, booked, shown, appraised, approved, purchased, paid acquisition credits, replacement deliveries, trades (kept separate from outright buys), approval delay hours, lost-buy reasons (picklist plus other), time spent per purchase.

Calculations (unit tested):
- Conversion = purchased / unique assigned leads.
- Required conversion for 12 buys: 12 / leads. Fixtures: 200 leads gives 0.06; 162 leads gives 0.0741.
- Scenario table: at 200 leads, 3% gives 6 buys, 4% gives 8, 8% gives 16. Label these "scenarios, not benchmarks".

**Weekly review page**: the three numbers, funnel bars, lost-buy reasons, flip rate, and one line "what to try next week" that Brian types.

### 5.5 Pay (from the verified plan)

Source: `Proposed_Pay_Plan_SKM_368e26120418090.pdf`, pages 1 to 8, read 2026-12-06. Page 8 is an addendum for another employee, so the buy terms are provisional until Brian gets his own addendum. Every value below is an editable setting with a `verified_source` note. Show a yellow banner: "Provisional. Verify against your own signed plan."

| Setting | Default | Source |
|---|---|---|
| Front commission rate | 0.25 of commissionable gross | p.6 |
| Front minimum per deal (mini) | $300 | p.6 |
| Front maximum per deal | $2,000 | p.6 |
| New pack | $1,425 | p.5 |
| Used pack | $2,075 | p.6 |
| Internal buyer fee on customer-bought cars | $1,500 | p.6 used item 11 |
| External or auction fee | $500 | p.6 used item 10 |
| Buy pay tiers (retro to unit 1) | 1 to 8: $300; 9 to 14: $350; 15+: $400 | p.8 (other employee's addendum) |
| Buy attempt that becomes a trade on a sale Brian closes | that sale's minimum becomes $400 | p.8 |
| Split | 50/50, two people max | p.3 II.I |
| Split mini | $150 | assumption, unconfirmed |
| Back end | 5% after $300 reserve pack and $1,000 service contract pack, only at 12+ units sold AND monthly SSS above national average | p.7 |
| Draw | $1,750 on the 22nd, deducted from month-end pay on the 7th | p.2 II.G |
| Minimum wage | floor in lieu of commission, not added | p.2 II.H |
| WA 2027 minimum wage | $17.73 per hour (verify) | state figure |
| Personal minimum goal | $4,000 per month | Brian |
| Aim | $10,000 per month | Brian |

Calculator inputs: number of eligible buys, list of retail deals (full or split, new or used, commissionable gross after deductions, came-from-buy-trade flag), back-end qualified (bool), hours worked.

Math (in `packages/core/pay.ts`, pure functions):
- Buy pay = buys × tier rate, where tier rate is set by the total count (retroactive).
- Deal pay = clamp(rate × commissionable gross, min, max), times share (1.0 or 0.5). Split mini uses the split mini setting. If the trade flag is set, min becomes $400.
- Back end = 0 unless both conditions are true. Budget 0 by default.
- Gross commission = buy pay + deal pay + back end.
- Floor: monthly pay = max(gross commission, hours × minimum wage).
- Draw is shown as a timing line, never added to income.
- Output leads with gross pay before taxes, then the arithmetic, then "the assumption most likely to change this answer".

Test fixtures (must pass):
- 9 buys + 3 minis = $3,150 + $900 = **$4,050**.
- 12 buys + 5 minis + 3 split minis = $4,200 + $1,500 + $450 = **$6,150**. With the 3 splits unpaid: **$5,700**.
- 8 buys = **$2,400**; 9 buys = **$3,150** (tier jump check).
- 15 buys = **$6,000**.
- Deal with $1,200 commissionable gross = $300 (equals mini). $1,600 gross = $400. $10,000 gross = $2,000 (cap).

Also show "How to reach $10,000" solver: given buys, how much retail pay is needed, and the average commissionable gross per full deal that implies.

Questions for Victor about pay live in Desk Prep, not here.

### 5.6 Appraisal (case board)

One "case" per car (fake data until `store_ai_approved`). Sections, each item with PASS, FLAG, or WALK-AWAY and a note and optional photo upload (stored locally):

1. Paperwork and identity: VIN on dash, door jamb, and title match; title status; liens noted (yes/no only, no payoff numbers); owner count from history report (typed in).
2. History report: source typed in (Carfax, AutoCheck), accidents, title brands, odometer issues.
3. Walk-around: paint meter readings per panel (setting: flag over 2x factory reading or over a threshold in mils, default threshold left blank for Brian to set), panel gaps, overspray, glass, tires (tread depth per corner, DOT age), wheels, lights.
4. Cold start: start noises, smoke, warning lights, idle.
5. Fluids: oil, coolant, CVT or ATF condition (color and smell notes), brake fluid.
6. Scan tool: Foxwell codes (code list, free text), readiness monitors (each monitor: ready, not ready, not supported). Flag if monitors not ready, which can mean a recent code clear.
7. Test drive: CVT shudder, slip, whine, hesitation; brakes; steering; suspension; HVAC.
8. Recalls: auto-filled open campaigns for year, make, and model from NHTSA, plus a checkbox "VIN checked on NHTSA lookup".
9. Known issues: auto-filled rows from `known_issues` for that model and year.
10. Numbers: ICO or offer amount and expiration, recon estimate (line items), expected retail, expected wholesale, max buy (from LotRadar max-bid formula, Section 5.10), verdict.

Walk-away rules are an editable list. Defaults: title brand present, VIN mismatch, odometer discrepancy, frame damage noted, flood signs, CVT failure symptoms on drive. Any WALK-AWAY item turns the case red and shows "Walk-away rule hit: [rule]" with "Better move: [suggestion text from the rule]".

Printable one-page case sheet. Case status: open, bought, passed, walked.

### 5.7 Scripts

Template library (Markdown with variables like `{{store_name}}`, `{{brian_first_name}}`, `{{vehicle}}`, `{{open_time_1}}`). Types: first text, follow-up text, voicemail, BombBomb video script, sell-only visit confirmation, warm handoff note. Each template has a lint step that fails if it contains an em dash, pressure words from a setting list ("today only", "last chance"), or pay or commission terms. Copy to clipboard only. No send buttons.

Seed with 4 short fictional examples written by the builder that pass the lint. Mark them "example, edit before use".

### 5.8 Desk Prep

- **Questions for Victor**: checklist with status (not asked, asked, answered) and answer field. Seed:
  1. Walk me through a Saturday seller visit from appraisal to payment.
  2. What is my buying authority, and who is my backup approver?
  3. How do title and payoff work, and when can the office release funds?
  4. Is the $1,750 draw recoverable if I come up short?
  5. Who cuts the buy check and how fast?
  6. Do split deals pay me, and is a split mini $150?
  7. Does a purchase followed by a replacement or trade earn both credits?
  8. Can I see the last 60 to 90 days of lead allocation and purchases?
  9. When will the store approve AI use, and what details are allowed?
  10. Where is my own signed pay addendum?
- **Store profile worksheet**: key-value list, every value starts as "?" with a verified flag.
- **Milestones**: editable list toward used-car manager (for example: 9 buys in a month, first wholesale call approved by desk, first pricing review). Progress bar. Frame: "Earn responsibility on the desk." Not a promised promotion.

### 5.9 Learn

- **Library**: links with type, topic, and notes. Seed (links only, no copied text):
  - Nissan: NissanUSA.com, usa.nissannews.com, global.nissannews.com
  - Used-car management: Dale Pollak, *Velocity: Outsmarting the Competition*; NADA Academy; NADA Market Beat; NIADA training
  - Valuation: KBB, Black Book, J.D. Power (NADA Guides), Manheim Market Report concepts
  - Market: Cox Automotive Manheim Used Vehicle Value Index pages; Kelley Blue Book ATP reports
  - Rules: Washington DOL dealer and title pages, RCW 46.70, FTC Used Car Rule (Buyers Guide), NHTSA recalls
- **Daily quiz**: 10 questions, about 10 minutes. Question bank table: question, answer, choices, topic (trims, specs, objections, market, process), source_url, verified. Only verified questions go into the daily quiz. Spaced repetition: missed questions come back in 1, 3, then 7 days. Streak counter. Brian or a cited import adds questions; the builder seeds 10 objection-handling and process questions that need no specs, marked example.

### 5.10 LotRadar (re-specified from the LotRadar handoff)

All defaults below come from the LotRadar handoff and are illustrative. Every one is a setting.

**A. Uploads and column mapper**
- CSV or XLSX from any DMS or auction run list.
- Column mapper with saved templates and synonyms (stock, stock_no, stk; vin, vin_number; year, yr, model_year; make; model; trim, series; miles, odometer, mileage; list_price, price, asking; sold_price, sale_price; cost, acv; list_date, in_stock_date, received; sold_date, deal_date; lane; run, run_no; grade, cr, condition; announcements, notes).
- Messy-file handling: title rows above the header, merged headers, Excel serial dates, "$1,234.00", "(500)" as negative, duplicate VINs (keep latest, report the rest), blank rows.
- PII guard: any column whose header matches a customer pattern (name, first, last, phone, cell, email, address, street, city, zip when on a sales file, dl, ssn) is dropped before parse output reaches the database, and the upload report lists what was dropped.

**B. Sales Analyzer and Fast Movers**
- Window: 90 days (setting).
- Days to sale = sold date minus listed date.
- Fast sale threshold: 30 days.
- Fast Mover Score (0 to 100) = 0.50 × speed score + 0.25 × price realization score + 0.25 × gross score. Speed score = 100 × clamp(1 − days_to_sale / 90). Price realization = sold price / last list price, scaled 0.85 to 1.05 onto 0 to 100. Gross score = front gross scaled from $0 to 2 × target gross onto 0 to 100. Store each sub-score.
- Printable Fast Movers report: top 25, columns year, make, model, trim, miles, listed, sold, days, sold price, gross, score.
- Buy-more and stop-buying scorecard by segment (make and model) and mileage band (0 to 30k, 30 to 60k, 60 to 90k, 90 to 120k, 120k+). Buy more: median days under fast threshold and median gross at or above target. Stop buying: median days over 60 or median gross below 0.

**C. Run List Evaluator**
- Upload a run list. Per car: expected retail (from own sales history by model and year, else MMR × 1.15 retail markup if MMR is typed in, else market feed in Phase 6), adjustments of $100 per 1,000 miles and 8% per model year from the comp base.
- Max bid = expected retail − target front gross ($2,500) − recon (by grade) − buy fee ($500) − transport ($2 per mile, min $150, default $300) − holding cost ($35 per day × target days, default 45) − pack (used pack setting).
- Recon by grade (defaults, edit them): 4.5+ $400; 4.0 to 4.4 $800; 3.5 to 3.9 $1,200; 3.0 to 3.4 $1,800; 2.5 to 2.9 $2,600; under 2.5 hard pass. Adders: +$500 over 100k miles; +$500 over 8 model years old.
- Score = 0.35 demand + 0.25 market + 0.25 margin + 0.10 condition + 0.05 fit. Verdicts: BUY 70+, WATCH 50 to 69, PASS under 50.
- Hard-pass announcement keywords (editable): frame damage, flood, salvage, rebuilt, TMU, odometer, airbag, structural, fire, hail (major), non-runner, as-is no start.
- Buy box: at most 10 model years old, at most 120,000 miles, retail $5,000 to $80,000.
- Printable buy sheet sorted by lane and run number with verdict, max bid, and one-line reason.
- Fixture (builder writes and hand-checks): one BUY, one WATCH, one PASS, one hard-pass by keyword. Hand-calculated numbers go in the test file with the arithmetic in comments.

**D. Market Scanner (Phase 6, needs a licensed feed)**
- Comps from MarketCheck within 100 miles of Brian's ZIP (setting), within 1 model year and 15,000 miles, at least 6 comps. When comps are thin, widen in visible steps (radius 150, then 250; years ±2; miles ±25k) and show which step was used.
- Price-to-market = our price / median comp price. Target 0.98 (band 0.96 to 1.00).
- Market days supply target 45 (hot 30, cold 90).
- Price rank, comps' days on market, confidence badge (comps count and widening step).
- Manual comps from Market Pulse join the comp set when flagged "use in scanner".

**E. Brand Network Tracker (brand-config driven)**
- Default brand config: **Nissan, Puget Sound** (dealers within the market radius of Kirkland). The INEOS config from the original LotRadar project ships disabled, with the seed CSV path left empty because the CSV was not provided.
- Weekly dealer discovery: official locator data (PROBE nissanusa.com dealer locator, check robots and terms first), licensed dealer search (Phase 6), manual seed list. Merge by domain then address; conflicts go to a review queue.
- Daily inventory crawl at 05:00 Pacific, 3 seconds per domain: sitemaps first, then rendered search pages, JSON-LD, site JSON, platform selectors, LLM fallback last with evidence.
- Validation: 17-character VIN with check digit, make matches config, price bounds per config (Nissan new: $15,000 to $90,000 default, used: $2,000 to $90,000).
- Price history row only when something changes. "Removed" after 2 missed crawls, labeled "removed (proxy for sold, not confirmed)".
- 30-day page snapshots for evidence.
- Price stack per vehicle: MSRP, advertised price, discount, add-ons, market adjustment, fees. Transparency flags: call for price, MSRP-only, add-ons not itemized. Flags are informational, not legal advice.
- Dashboard: market summary, dealer league table, VIN table, movement feed, "where would our store rank?".
- Acceptance: at least 80% of discovered dealers either crawl successfully or are marked blocked with a reason.

**F. Listing Quality and AI Findability**
- Per site: vehicle data present in raw HTML without JavaScript, schema.org Vehicle or Car JSON-LD present, inventory sitemap present, which search and AI crawlers robots.txt blocks (report only), real price shown and consistent between list and detail page.
- Per listing: 20+ photos, description 300+ characters (both settings).
- 0 to 100 score per site, a fix list, and a printable report.

**G. Settings** and **H. Admin** cover LotRadar too (Sections 5.11 and 5.12).

### 5.11 Settings

- One zod schema, versioned (`settings_version`), stored as JSONB with an audit row on every change (who, when, old, new).
- Groups: General (ZIP, radius, timezone, practice mode, `store_ai_approved`), Goals, Pay, Funnel, Appraisal rules, Scripts lint, Quiz, Feeds (each feed: enabled, URL, schedule, last success), LotRadar defaults, Brand configs.
- JSON import and export. Reset group to defaults.

### 5.12 Admin

- Job list with last run, duration, status, error.
- Feed health: last success, item count, consecutive failures. Three failures in a row shows a red banner on Today.
- Crawl health per domain, blocked list with reasons.
- Review queue (dealer merge conflicts, LLM-extracted rows awaiting approval).
- Probe results viewer.
- Database backup button (pg_dump to `~/BuyerDesk/backups/`, keep last 14).

---

## 6. Data feeds (checked 2026-12-06)

Status key: **VERIFIED** = fetched live today and the shape is known. **SOURCE OK** = official page confirms it exists, not fetched raw. **PROBE** = believed to exist, must be probed before coding. **MANUAL** = no usable feed; Brian enters it. **PAID** = licensed, off until Brian buys it.

### 6.1 Nissan and safety

| Feed | Endpoint | Status | Notes |
|---|---|---|---|
| NHTSA recalls by vehicle | `https://api.nhtsa.gov/recalls/recallsByVehicle?make=nissan&model={model}&modelYear={year}` | VERIFIED | No key. Returns `Count`, `Message`, `results[]` with `Manufacturer`, `NHTSACampaignNumber`, `parkIt`, `parkOutSide`, `overTheAirUpdate`, `ReportReceivedDate`, `Component`, `Summary`, `Consequence`, `Remedy`, `Notes`, `ModelYear`, `Make`, `Model`. 2021 Rogue returned 10. Daily, cache 24 h, 1 request per second. |
| NHTSA recall by campaign | `https://api.nhtsa.gov/recalls/campaignNumber?campaignNumber={id}` | PROBE | For detail refresh. |
| NHTSA complaints | `https://api.nhtsa.gov/complaints/complaintsByVehicle?make=nissan&model={model}&modelYear={year}` | PROBE | Weekly. Group by component. |
| NHTSA safety ratings | `https://api.nhtsa.gov/SafetyRatings/modelyear/{year}/make/nissan/model/{model}` | PROBE | Monthly. |
| NHTSA vPIC VIN decode | `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/{vin}?format=json` | SOURCE OK | No key mentioned; NHTSA states automated rate control. Cache by VIN forever. |
| NHTSA vPIC models | `https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMakeYear/make/nissan/modelyear/{year}?format=json` | SOURCE OK | Seeds the model list. |
| Nissan global newsroom RSS | `https://global.nissannews.com/en/rss` | VERIFIED | Valid RSS 2.0 but loose: dates end in `Z` instead of an offset, `description` holds raw `<img>` children, relative `atom:link`. Use a lenient parser and a custom date parser. Global, not US-only. Read `https://global.nissannews.com/en/pages/terms-of-use` before storing more than title, link, date. Every 3 hours. |
| Nissan USA newsroom | `https://usa.nissannews.com/en-US/releases/` | PROBE | The US subscribe page offers email alerts only, no RSS URL. Probe the releases page for an RSS link or JSON. If none, poll the releases list once a day politely (robots.txt first) for title, date, and link only. Fallback: Brian subscribes to the email alerts himself. |
| Nissan incentives | nissanusa.com offers pages | MANUAL | JavaScript-loaded and ZIP-based. Manual entry in Phase 1. PAID route in Phase 6 via MarketCheck OEM incentives. |
| Fuel economy and specs | `https://www.fueleconomy.gov/ws/rest/vehicle/menu/model?year={year}&make=Nissan` | PROBE | Free government web service, XML. Gives MPG and basic powertrain data with a citable source. |

### 6.2 Market

| Feed | Endpoint | Status | Notes |
|---|---|---|---|
| FRED used cars CPI | Series `CUSR0000SETA02` | SOURCE OK | Try `https://fred.stlouisfed.org/graph/fredgraph.csv?id=CUSR0000SETA02` (PROBE, no key). If blocked, use the FRED API with a free key in `.env` (`FRED_API_KEY`). Monthly. |
| FRED new vehicles CPI | Series `CUSR0000SETA01` | PROBE | Same method. |
| Manheim Used Vehicle Value Index | coxautoinc.com insights pages | MANUAL + PROBE | No public API known. Manual monthly entry plus calendar reminders. Probe for an RSS feed on coxautoinc.com; if found and allowed, headlines and links only. |
| Kelley Blue Book ATP report | mediaroom.kbb.com and coxautoinc.com | MANUAL | Monthly headline and link. |
| Market headlines | `https://news.google.com/rss/search?q={query}&hl=en-US&gl=US&ceid=US:en` | PROBE | Optional, off by default. Personal use, headlines and links only. Queries: "Nissan USA", "used car prices", "Manheim index". |
| MarketCheck | `https://docs.marketcheck.com` | PAID | Phase 6. Inventory search about $0.002 per call and market days supply about $0.006 per call as of September 2026; confirm plan minimums. Adapter must be swappable. Key in `.env` (`MARKETCHECK_API_KEY`). |
| KBB, Black Book, J.D. Power, MMR values | licensed | MANUAL | Never scraped. Brian types values into a case or run list. |
| Facebook Marketplace, Craigslist, OfferUp | none | MANUAL | Comps typed in by Brian (or a teammate) in Market Pulse. |

### 6.3 Manheim index release calendar (seed, 2026 only)

Full month (9 a.m. Eastern, which is 6 a.m. Pacific): Jan 8, Feb 6, Mar 6, Apr 7, May 7, Jun 5, Jul 8, Aug 7, Sep 8, Oct 7, Nov 6, **Dec 7**.
Mid-month (tentative): Jan 21, Feb 18, Mar 18, Apr 17, May 19, Jun 17, Jul 17, Aug 19, Sep 17, Oct 19, Nov 18, **Dec 17**.
Source: Cox Automotive "2026 Manheim Used Vehicle Value Index Release Dates" PDF. Add 2027 when published.

### 6.4 Feed adapter contract

Every adapter in `packages/feeds` exports:
```ts
interface FeedAdapter<T> {
  id: string;                     // "nhtsa-recalls"
  schedule: string;               // cron, from settings
  fetch(ctx): Promise<RawResult>; // respects rate limit and robots
  parse(raw): T[];                // zod-validated
  upsert(items, db): Promise<{inserted:number; updated:number}>;
}
```
Rules: one rate limiter per host; retries with backoff (3 tries); store raw payload for 7 days; a failing feed never breaks the page (show "last updated" time and a stale badge); every adapter has a mock with a saved fixture for tests and for practice mode.

---

## 7. Data model (Drizzle, minimum tables)

All tables: `id` (uuid), `tenant_id`, `created_at`, `updated_at`.

- Settings: `settings`, `settings_audit`
- Nissan: `nissan_models`, `nissan_trims`, `known_issues`, `incentives`, `recalls`, `complaints_summary`, `news_items` (source, title, url, published_at, tags[], read bool)
- Market: `index_readings` (series, period, value, mom, yoy, source_url), `release_calendar`, `cpi_points`, `comps`
- Work: `buys`, `funnel_weeks`, `lost_reasons`, `wins`, `daily_counts`
- Pay: `pay_scenarios` (inputs JSON, outputs JSON, reason text)
- Appraisal: `cases`, `case_items`, `case_photos`, `walkaway_rules`
- Scripts: `templates`
- Desk and learning: `victor_questions`, `store_profile`, `milestones`, `library_links`, `quiz_questions`, `quiz_attempts`
- LotRadar: `uploads`, `mapping_templates`, `vehicles_sold`, `run_lists`, `run_list_items`, `evaluations`, `market_snapshots`, `brand_configs`, `dealers`, `dealer_listings`, `price_history`, `page_snapshots`, `findability_reports`, `review_queue`
- System: `job_runs`, `feed_status`, `probe_results`

There are no columns for any person's name, phone, email, or address. A test (`pii.test.ts`) scans the Drizzle schema and fails if any column name matches the PII pattern list.

---

## 8. Phases and acceptance

Each phase ends with a demo script Brian can run and a PASS/FAIL list.

**Phase 0: Foundation**
- Monorepo, Docker Postgres, Drizzle schema for all tables, fake-data generator (`pnpm seed:fake`), app shell with every nav page rendering placeholder or fake data, settings schema and page, `AGENTS.md` in place, print stylesheet, `pii.test.ts`.
- Accept: fresh clone command in Section 3 works; all routes render; `pnpm test` green; Docker memory under 4 GB.

**Phase 1: Feeds and Today**
- Probes for every PROBE row in 6.1 and 6.2 with saved output. Adapters for NHTSA recalls, vPIC, Nissan global RSS, FRED (or manual fallback), plus whichever probes passed. Manual entry forms for index readings, incentives, known issues, comps, ATP notes. Release calendar seed. Today page live. Morning brief job.
- Accept: Today shows real recalls and real Nissan news; feed health page shows each feed's last success; turning off Wi-Fi shows stale badges without errors.

**Phase 2: Personal tools**
- Pay calculator with all fixtures passing, buy log, funnel, weekly review, appraisal case board with walk-away rules and printable sheet, scripts with lint, Desk Prep, Learn library and quiz.
- Accept: all pay fixtures in 5.5 pass; funnel fixtures pass; script lint rejects an em dash and "today only"; a case with a title brand turns red.

**Phase 3: LotRadar uploads, Sales Analyzer, Fast Movers**
- Accept: a messy sample CSV (builder creates one with title rows, serial dates, "(500)", duplicate VINs, and a customer name column) imports cleanly; the name column is dropped and reported; Fast Movers prints on one or two pages.

**Phase 4: Run List Evaluator**
- Accept: the four fixtures in 5.10 C produce the hand-checked numbers; buy sheet prints by lane and run.

**Phase 5: Brand Network Tracker (Nissan Puget Sound) and Findability**
- Accept: at least 80% of discovered dealers crawl or are blocked with a reason; robots.txt honored (test with a local fixture site that disallows a path); price history only writes on change; findability report prints.

**Phase 6: Licensed market data (only if Brian buys a plan)**
- MarketCheck adapter, Market Scanner, OEM incentives import, comps widening.
- Accept: a monthly cost estimate shows before the first live call; the scanner works on the mock adapter when no key is set.

**Phase 7: Hardening (optional)**
- Backups, error pages, PDF export, optional Auth.js if Brian ever deploys off the Mac mini.

---

## 9. Testing

- Unit: all math in `packages/core` (pay, funnel, fast mover score, max bid, run-list score, price-to-market, VIN check digit).
- Contract: every adapter parses its saved probe fixture.
- PII: schema scan and upload-mapper drop test.
- End to end: Today loads; add a buy and see the tile go up; run the quiz; print a case sheet.
- Copy lint: a test greps `apps/web` UI strings and `templates` for the em dash character and fails if found.

---

## 10. Open items for Brian

1. Get your own signed pay addendum and update the Pay settings.
2. Ask Victor the Desk Prep questions, especially AI approval and allowed details.
3. Your ZIP and radius for the Nissan Puget Sound brand config.
4. Whether to buy a MarketCheck plan before Phase 6, and the monthly budget.
5. Paint meter threshold you trust (mils) for the appraisal flag.
6. Which auctions you'll use and their buy fees (for Run List Evaluator).
7. A 90-day sold export from the store, with customer columns removed, once the store allows it.
8. Whether to keep the INEOS tracker config at all.

---

## 11. Caveats

- Nothing here has been built or run. Endpoints marked VERIFIED were fetched 2026-12-06; everything else must be probed.
- Pay terms come from a plan that includes another employee's addendum. Treat buy tiers as provisional.
- LotRadar defaults are illustrative and should be checked by a working used-car manager before Brian relies on them.
- Compliance notes (FTC, Washington DOL, RCW 46.70) are reminders, not legal advice. The LotRadar handoff's regulation notes date from September 2026 and are California-heavy; recheck for Washington.
- The Nissan lineup changes. The app pulls model names from vPIC and leaves trims, prices, and incentives to cited entries so nothing goes stale silently.
