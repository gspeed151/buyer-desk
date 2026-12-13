export const LR_TABS = [
  { key: "uploads", label: "Uploads", phase: "Phase 3", text: "Drop in CSV or Excel files from the store or an auction. Customer columns (names, phones, emails, addresses) are dropped before anything is saved, and the report lists what was dropped." },
  { key: "fast-movers", label: "Sales Analyzer and Fast Movers", phase: "Phase 3", text: "Scores every sold car on speed, price realization and gross over the last 90 days, plus a buy-more and stop-buying scorecard by model and mileage band." },
  { key: "run-list", label: "Run List Evaluator", phase: "Phase 4", text: "Upload a run list and get BUY, WATCH or PASS with a max bid and a one-line reason, sorted by lane and run." },
  { key: "scanner", label: "Market Scanner", phase: "Phase 6, paid", text: "Licensed comps within your radius, price-to-market and days supply. Needs a MarketCheck plan." },
  { key: "brand-tracker", label: "Brand Tracker", phase: "Phase 5", text: "Nissan dealers in the Puget Sound, their inventory and price moves. Polite crawling only." },
  { key: "findability", label: "Findability", phase: "Phase 5", text: "Checks how well a dealer site's listings can be found by search and AI tools, with a fix list." },
] as const;
