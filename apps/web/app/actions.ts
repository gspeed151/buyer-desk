"use server";
import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { db, s, getSettings } from "@/lib/db";
import { today } from "@/lib/dates";
import { settingsSchema, SETTINGS_VERSION, type Settings } from "@bd/core";
import { isFeedId, runFeed } from "@bd/db";

const COUNTERS = { buys: s.dailyCounts.buys, leadsAnswered: s.dailyCounts.leadsAnswered, flipped: s.dailyCounts.flipped } as const;

export async function bumpCounter(formData: FormData) {
  const key = String(formData.get("key")) as keyof typeof COUNTERS;
  const col = COUNTERS[key];
  if (!col) return;
  const d = today();
  const practice = !getSettings().value.general.storeAiApproved;
  const row = db().select().from(s.dailyCounts).where(and(eq(s.dailyCounts.day, d), eq(s.dailyCounts.isPractice, practice))).get();
  if (row) db().update(s.dailyCounts).set({ [key]: sql`${col} + 1` }).where(eq(s.dailyCounts.id, row.id)).run();
  else db().insert(s.dailyCounts).values({ day: d, isPractice: practice, [key]: 1 }).run();
  revalidatePath("/");
}

export type SaveResult = { ok: boolean; message: string };

export async function saveSettingsGroup(_prev: SaveResult | null, formData: FormData): Promise<SaveResult> {
  const group = String(formData.get("group")) as keyof Settings;
  const raw = String(formData.get("json") ?? "");
  let parsedGroup: unknown;
  try { parsedGroup = JSON.parse(raw); } catch { return { ok: false, message: "That is not valid JSON. Check for a missing comma or quote." }; }
  const current = getSettings().value;
  const next = { ...current, [group]: parsedGroup };
  const check = settingsSchema.safeParse(next);
  if (!check.success) return { ok: false, message: check.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  db().transaction((tx) => {
    tx.insert(s.settings).values({ settingsVersion: SETTINGS_VERSION, value: check.data as unknown as Record<string, unknown> }).run();
    tx.insert(s.settingsAudit).values({ path: group, oldValue: current[group], newValue: check.data[group] }).run();
  });
  revalidatePath("/", "layout");
  return { ok: true, message: `Saved ${group}.` };
}

export async function resetSettingsGroup(formData: FormData) {
  const group = String(formData.get("group")) as keyof Settings;
  const current = getSettings().value;
  const defaults = settingsSchema.parse({ general: {}, goals: {}, pay: {}, appraisal: {}, scriptsLint: {}, quiz: {}, lotradar: {}, backups: {} });
  const next = { ...current, [group]: defaults[group] };
  db().transaction((tx) => {
    tx.insert(s.settings).values({ settingsVersion: SETTINGS_VERSION, value: next as unknown as Record<string, unknown> }).run();
    tx.insert(s.settingsAudit).values({ path: group, oldValue: current[group], newValue: defaults[group] }).run();
  });
  revalidatePath("/", "layout");
}

/** Admin "Run now": starts the feed in the background and returns at once; Admin shows it as running. */
export async function runFeedNow(formData: FormData) {
  const id = String(formData.get("feedId"));
  if (!isFeedId(id)) return;
  void runFeed(db(), id, {}, { force: true }).then(() => { revalidatePath("/admin"); revalidatePath("/"); }).catch(() => undefined);
  await new Promise((r) => setTimeout(r, 300));
  revalidatePath("/admin");
}
