/** The one-time switch to real records after the store approved AI use (migration 0002). */
import { describe, it, expect } from "vitest";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { desc } from "drizzle-orm";
import { resetDb } from "../packages/db/src/reset";
import { runMigrations } from "../packages/db/src/migrate";
import { openDb } from "../packages/db/src/client";
import { defaultSettings, SETTINGS_VERSION } from "../packages/core/src";
import * as s from "../packages/db/src/schema";

describe("store AI approval migration", () => {
  it("turns an existing practice-mode database into real-records mode once, keeping other settings", () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "bd-appr-")), "t.db");
    resetDb(file);
    let { db, sqlite } = openDb(file);
    const old = defaultSettings();
    old.general.storeAiApproved = false;
    old.general.practiceMode = true;
    old.general.zip = "98033";
    db.insert(s.settings).values({ settingsVersion: SETTINGS_VERSION, value: old as unknown as Record<string, unknown>, createdAt: "2099-01-01T00:00:00.000Z" }).run();
    // Pretend 0002 has not run yet on this drive.
    sqlite.prepare("DELETE FROM __drizzle_migrations WHERE created_at = (SELECT max(created_at) FROM __drizzle_migrations)").run();
    sqlite.close();

    runMigrations(file);
    ({ db, sqlite } = openDb(file));
    const latest = db.select().from(s.settings).orderBy(desc(s.settings.createdAt)).get()!;
    const g = (latest.value as { general: Record<string, unknown> }).general;
    expect(g.storeAiApproved).toBe(true);
    expect(g.practiceMode).toBe(false);
    expect(g.zip).toBe("98033");
    const audit = db.select().from(s.settingsAudit).all().find((a) => a.path === "general.storeAiApproved");
    expect(audit).toBeTruthy();
    sqlite.close();

    // Running migrations again changes nothing (Brian can switch it back off in Settings and it stays off).
    ({ db, sqlite } = openDb(file));
    sqlite.prepare("UPDATE settings SET value = json_set(value, '$.general.storeAiApproved', json('false'))").run();
    sqlite.close();
    runMigrations(file);
    ({ db, sqlite } = openDb(file));
    const after = db.select().from(s.settings).orderBy(desc(s.settings.createdAt)).get()!;
    expect((after.value as { general: Record<string, unknown> }).general.storeAiApproved).toBe(false);
    sqlite.close();
  });
});
