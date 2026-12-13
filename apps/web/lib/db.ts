import "server-only";
import { openDb, type DB } from "@bd/db";
import { defaultFeeds, defaultSettings, settingsSchema, type Settings } from "@bd/core";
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
  const value = parsed.success ? parsed.data : defaultSettings();
  // Settings saved before the feeds existed have an empty feeds map: defaults fill it, saved edits win.
  return { id: row.id, value: { ...value, feeds: { ...defaultFeeds(), ...value.feeds } } };
}

export { s };
