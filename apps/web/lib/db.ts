import "server-only";
import { openDb, type DB } from "@bd/db";
import { defaultSettings, settingsSchema, type Settings } from "@bd/core";
import * as s from "@bd/db/schema";
import { desc } from "drizzle-orm";

const g = globalThis as unknown as { __bd?: { db: DB } };
export function db(): DB {
  if (!g.__bd) g.__bd = { db: openDb().db };
  return g.__bd.db;
}

export function getSettings(): { id: string | null; value: Settings } {
  const row = db().select().from(s.settings).orderBy(desc(s.settings.createdAt)).get();
  if (!row) return { id: null, value: defaultSettings() };
  const parsed = settingsSchema.safeParse(row.value);
  return { id: row.id, value: parsed.success ? parsed.data : defaultSettings() };
}

export { s };
