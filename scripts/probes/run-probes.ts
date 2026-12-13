/**
 * pnpm probe
 * Run on Brian's Mac (not the cloud). Hits each public source once, politely, and saves the raw
 * answer under data/probes/ so no code is written against a guessed response shape
 * (WEBMASTER_HANDOFF Section 2 and 9, questions 3 to 6). No logins, no keys, no customer data.
 */
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve(process.cwd(), "data/probes");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const UA = "BuyerDesk/0.1 (personal research tool; polite probe)";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const lastHit = new Map<string, number>();

const PROBES: { key: string; url: string; question: string }[] = [
  { key: "vpic-decode-full", url: "https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/1N6AD07W05C400000?format=json", question: "Q3 vPIC decode (made-up VIN; check CORS header)" },
  { key: "vpic-decode-partial", url: "https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/1N6AD07W*5C******?format=json&modelyear=2005", question: "Q3 vPIC partial VIN" },
  { key: "nhtsa-recalls", url: "https://api.nhtsa.gov/recalls/recallsByVehicle?make=nissan&model=frontier&modelYear=2005", question: "Q3 recalls (check CORS header)" },
  { key: "nhtsa-complaints", url: "https://api.nhtsa.gov/complaints/complaintsByVehicle?make=nissan&model=frontier&modelYear=2005", question: "Q4 complaints" },
  { key: "nhtsa-ratings", url: "https://api.nhtsa.gov/SafetyRatings/modelyear/2019/make/nissan/model/altima", question: "Safety ratings" },
  { key: "nissan-usa-robots", url: "https://usa.nissannews.com/robots.txt", question: "Q5 robots.txt" },
  { key: "nissan-usa-releases", url: "https://usa.nissannews.com/en-US/releases/", question: "Q5 look for RSS or JSON links in the page head" },
  { key: "nissan-usa-rss-guess", url: "https://usa.nissannews.com/en-US/rss", question: "Q5 RSS guess" },
  { key: "nissan-global-rss", url: "https://global.nissannews.com/en/rss", question: "Global RSS still works" },
  { key: "fred-cpi-csv", url: "https://fred.stlouisfed.org/graph/fredgraph.csv?id=CUSR0000SETA02", question: "Q6 FRED CSV without a key" },
];

async function polite(host: string) {
  const wait = (lastHit.get(host) ?? 0) + 3000 - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
}

fs.mkdirSync(OUT, { recursive: true });
const summary: Record<string, unknown>[] = [];
for (const p of PROBES) {
  const host = new URL(p.url).host;
  await polite(host);
  const started = Date.now();
  try {
    const res = await fetch(p.url, { headers: { "user-agent": UA, origin: "http://127.0.0.1:3000" }, signal: AbortSignal.timeout(20000) });
    const body = await res.text();
    const ext = (res.headers.get("content-type") ?? "").includes("json") ? "json" : "txt";
    const file = path.join(OUT, `${stamp}-${p.key}.${ext}`);
    fs.writeFileSync(file, body);
    const feedLinks = p.key === "nissan-usa-releases" ? [...body.matchAll(/<link[^>]+(rss|atom|json)[^>]*>/gi)].map((m) => m[0]) : undefined;
    summary.push({ key: p.key, question: p.question, url: p.url, status: res.status, ms: Date.now() - started, contentType: res.headers.get("content-type"), cors: res.headers.get("access-control-allow-origin"), bytes: body.length, file: path.relative(process.cwd(), file), feedLinks });
    console.log(`${p.key}: HTTP ${res.status}, CORS ${res.headers.get("access-control-allow-origin") ?? "none"}, ${body.length} bytes`);
  } catch (e) {
    summary.push({ key: p.key, question: p.question, url: p.url, error: String(e), ms: Date.now() - started });
    console.log(`${p.key}: FAILED ${String(e)}`);
  }
}
const sumFile = path.join(OUT, `${stamp}-SUMMARY.json`);
fs.writeFileSync(sumFile, JSON.stringify(summary, null, 2));
console.log(`\nSummary: ${path.relative(process.cwd(), sumFile)}`);
