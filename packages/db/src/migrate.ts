import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDb, dbPath } from "./client";

export const migrationsFolder = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "migrations");

export function runMigrations(file = dbPath()) {
  const { db, sqlite } = openDb(file);
  migrate(db, { migrationsFolder });
  sqlite.close();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  runMigrations();
  console.log("Migrations applied to", dbPath());
}
