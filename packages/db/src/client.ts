import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

/** The database is one SQLite file. Default lives in <repo>/data so it travels with the BuyerDesk folder. */
export function dbPath(): string {
  if (process.env.BUYERDESK_DB_PATH) return process.env.BUYERDESK_DB_PATH;
  // walk up from cwd to the folder that holds pnpm-workspace.yaml
  let dir = process.cwd();
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(dir, "pnpm-workspace.yaml"))) break;
    dir = path.dirname(dir);
  }
  return path.join(dir, "data", "buyerdesk.db");
}

export function openDb(file = dbPath()) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  return { sqlite, db: drizzle(sqlite, { schema }) };
}

export type DB = ReturnType<typeof openDb>["db"];
