import "server-only";
import { scheduleHours } from "@bd/core";
import { FEED_IDS, FEED_LABELS, feedSetting, isRunning, type FeedId } from "@bd/db";
import { db, s, getSettings } from "./db";

export interface FeedHealth {
  id: FeedId;
  label: string;
  enabled: boolean;
  schedule: string;
  url: string;
  lastSuccessAt: string | null;
  lastAttemptAt: string | null;
  itemCount: number;
  consecutiveFailures: number;
  lastError: string | null;
  /** True when the last success is older than twice the schedule (or never happened while enabled). */
  stale: boolean;
  running: boolean;
}

export function feedHealth(now = new Date()): FeedHealth[] {
  const st = getSettings().value;
  const rows = db().select().from(s.feedStatus).all();
  return FEED_IDS.map((id) => {
    const cfg = feedSetting(st, id);
    const row = rows.find((r) => r.feedId === id);
    const hours = scheduleHours(cfg.schedule);
    const age = row?.lastSuccessAt ? now.getTime() - Date.parse(row.lastSuccessAt) : Infinity;
    return {
      id, label: FEED_LABELS[id], enabled: cfg.enabled, schedule: cfg.schedule, url: cfg.url,
      lastSuccessAt: row?.lastSuccessAt ?? null, lastAttemptAt: row?.lastAttemptAt ?? null,
      itemCount: row?.itemCount ?? 0, consecutiveFailures: row?.consecutiveFailures ?? 0, lastError: row?.lastError ?? null,
      stale: cfg.enabled && age > hours * 2 * 3600000, running: isRunning(id),
    };
  });
}

export const feedById = (health: FeedHealth[], id: FeedId) => health.find((h) => h.id === id)!;
