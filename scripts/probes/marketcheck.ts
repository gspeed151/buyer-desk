/**
 * pnpm probe:marketcheck
 * Run on Brian's Mac once a MarketCheck key is in apps/web/.env.local.
 * Makes ONE search (5 rows, 2019 Nissan Altima near the comps ZIP), saves the raw answer
 * to data/probes/ and checks our parser reads it. Uses 1 of the 500 free calls.
 * The key is never printed or saved.
 */
import fs from "node:fs";
import path from "node:path";
import { defaultComps } from "../../packages/core/src/settings";
import { marketCheckUrl, parseMarketCheck, redactKey } from "../../packages/feeds/src/comps";

const envFile = path.resolve(process.cwd(), "apps/web/.env.local");
let key = process.env.MARKETCHECK_API_KEY ?? "";
if (!key && fs.existsSync(envFile)) {
  const m = fs.readFileSync(envFile, "utf8").match(/^\s*MARKETCHECK_API_KEY\s*=\s*"?([^"\n]+)"?/m);
  key = m ? m[1].trim() : "";
}
if (!key) {
  console.log("No MARKETCHECK_API_KEY found (env or apps/web/.env.local). Nothing to probe.");
  process.exit(0);
}
const c = defaultComps();
const u = marketCheckUrl({ year: 2019, make: "Nissan", model: "Altima", zip: c.zip, radiusMiles: c.radiusMiles, rows: 5 }, c.marketcheckUrl);
u.searchParams.set("api_key", key);
const res = await fetch(u, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20000) });
const body = await res.text();
const out = path.resolve(process.cwd(), "data/probes");
fs.mkdirSync(out, { recursive: true });
const file = path.join(out, `${new Date().toISOString().replace(/[:.]/g, "-")}-marketcheck-active.json`);
fs.writeFileSync(file, body.split(key).join("HIDDEN"));
console.log(`HTTP ${res.status} from ${redactKey(u)}\nSaved ${path.relative(process.cwd(), file)}`);
if (res.ok) {
  const r = parseMarketCheck(JSON.parse(body));
  console.log(`Parsed: num_found ${r.numFound}, ${r.listings.length} listings`);
  for (const l of r.listings) console.log(`  ${l.year} ${l.make} ${l.model} ${l.trim ?? ""} | $${(l.priceCents ?? 0) / 100} | ${l.miles} mi | ${l.dealer}, ${l.city} | ${l.distMiles} mi away`);
  const blank = r.listings.filter((l) => l.priceCents == null || l.miles == null || l.distMiles == null).length;
  console.log(blank ? `WARNING: ${blank} listings missing price, miles or distance. Send this file to Forge.` : "Shape looks right.");
}
