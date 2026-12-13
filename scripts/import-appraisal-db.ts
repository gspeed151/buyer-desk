/**
 * pnpm import:appraisal [file ...]
 * Loads appraisal-intel JSON files (schema_version 1.0) into the database.
 * With no file, loads the bundled Nissan file. A new make needs only its JSON file.
 */
import path from "node:path";
import { openDb, dbPath } from "../packages/db/src/client";
import { importAppraisalDb, DEFAULT_FILES } from "../packages/db/seed/appraisal-db";

const files = process.argv.slice(2).map((f) => path.resolve(f));
const { db, sqlite } = openDb();
let bad = 0;
for (const f of files.length ? files : DEFAULT_FILES) {
  const r = importAppraisalDb(db, f);
  bad += r.generations.rejected.length + r.issues.rejected.length;
  console.log(`${r.file}: ${r.make} v${r.schemaVersion} built ${r.built}. ${r.generations.loaded} generations, ${r.issues.loaded} issues, ${r.checklistItems} checklist items, ${r.walkawayRules} walk-away rules, ${r.marketSnapshots} market snapshots, ${r.sources} sources.`);
  for (const x of [...r.generations.rejected, ...r.issues.rejected]) console.log(`  rejected row ${x.row}${x.id ? ` (${x.id})` : ""}: ${x.error}`);
}
sqlite.close();
console.log(`Database: ${dbPath()}`);
process.exit(bad ? 1 : 0);
