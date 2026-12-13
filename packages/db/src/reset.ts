/** pnpm db:reset: delete the SQLite file, rebuild every table, load reference rows, the catalog and practice data. */
import fs from "node:fs";
import { dbPath, openDb } from "./client";
import { runMigrations } from "./migrate";
import { loadReference } from "../seed/reference";
import { loadCatalog } from "../seed/appraisal-db";
import { loadFake } from "../seed/fake";

export function resetDb(file = dbPath(), opts: { fake?: boolean } = { fake: true }) {
  for (const f of [file, `${file}-wal`, `${file}-shm`]) if (fs.existsSync(f)) fs.rmSync(f);
  runMigrations(file);
  const { db, sqlite } = openDb(file);
  loadReference(db);
  const [report] = loadCatalog(db);
  if (opts.fake) loadFake(db);
  sqlite.close();
  return report;
}

const isMain = process.argv[1]?.endsWith("reset.ts");
if (isMain) {
  const rep = resetDb();
  console.log(`Database ready at ${dbPath()}`);
  console.log(`Catalog: ${rep.generations.loaded} generations, ${rep.issues.loaded} issues, ${rep.sources} sources. Rejected: ${rep.generations.rejected.length + rep.issues.rejected.length}.`);
}
