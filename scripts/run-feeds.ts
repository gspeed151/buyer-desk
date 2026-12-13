/**
 * pnpm feeds:run            runs every enabled feed that is due
 * pnpm feeds:run --all      runs every enabled feed now, due or not
 * pnpm feeds:run fred-cpi   runs one feed now (even if turned off)
 * Same code the app runs on its own every 10 minutes while open. Safe to run while the app is open.
 */
import { FEED_IDS, closeInterruptedRuns, isFeedId, openDb, runDueFeeds, runFeed, type FeedRunResult } from "../packages/db/src";

const args = process.argv.slice(2);
const bad = args.filter((a) => a !== "--all" && !isFeedId(a));
if (bad.length) {
  console.error(`Unknown feed "${bad[0]}". Choose from: ${FEED_IDS.join(", ")} or --all`);
  process.exit(2);
}
const { db, sqlite } = openDb();
const log = (l: string) => console.log(l);
try {
  const stuck = closeInterruptedRuns(db);
  if (stuck) console.log(`Marked ${stuck} unfinished run(s) from last time as interrupted.`);
  const results: FeedRunResult[] = [];
  if (args.includes("--all")) for (const id of FEED_IDS) results.push(await runFeed(db, id, { log }));
  else if (args.length) for (const id of args.filter(isFeedId)) results.push(await runFeed(db, id, { log }, { force: true }));
  else results.push(...(await runDueFeeds(db, { log })));
  for (const r of results) {
    const failed = r.failedRequests ? ` (${r.failedRequests} failed)` : "";
    console.log(`${r.feedId.padEnd(20)} ${r.status.padEnd(8)} ${r.inserted} new, ${r.updated} updated, ${r.requests} requests${failed}, ${Math.round(r.durationMs / 1000)}s${r.reason ? `  ${r.reason}` : ""}`);
  }
} finally {
  sqlite.close();
}
