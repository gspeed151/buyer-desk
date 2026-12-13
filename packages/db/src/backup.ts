/**
 * Safe online backup of the SQLite file (works while the app runs).
 * Writes to <BuyerDesk>/backups and, if set, to settings.backups.offDriveFolder. Keeps the last N of each.
 * Usage: tsx src/backup.ts [reason]   (also exported for tests)
 */
import fs from "node:fs";
import path from "node:path";
import { desc } from "drizzle-orm";
import { openDb, dbPath } from "./client";
import * as s from "./schema";

function prune(dir: string, keep: number) {
  const files = fs.readdirSync(dir).filter((f) => /^buyerdesk-.*\.db$/.test(f)).sort();
  for (const f of files.slice(0, Math.max(0, files.length - keep))) fs.rmSync(path.join(dir, f));
}

export async function backupNow(reason = "manual", file = dbPath()) {
  const { db, sqlite } = openDb(file);
  const row = db.select().from(s.settings).orderBy(desc(s.settings.createdAt)).get();
  const cfg = (row?.value as { backups?: { keepLast?: number; offDriveFolder?: string } } | undefined)?.backups ?? {};
  const keep = cfg.keepLast ?? 14;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const name = `buyerdesk-${stamp}.db`;
  const onDrive = path.join(path.dirname(path.dirname(file)), "backups");
  const targets = [onDrive, cfg.offDriveFolder].filter((d): d is string => !!d);
  const written: string[] = [];
  for (const dir of targets) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      const dest = path.join(dir, name);
      await sqlite.backup(dest);
      prune(dir, keep);
      written.push(dest);
      db.insert(s.backups).values({ takenAt: new Date().toISOString(), path: dest, bytes: fs.statSync(dest).size, reason }).run();
    } catch (e) {
      console.error(`Backup to ${dir} failed: ${(e as Error).message}`);
    }
  }
  sqlite.close();
  return written;
}

if (process.argv[1]?.endsWith("backup.ts")) {
  backupNow(process.argv[2] ?? "manual").then((w) => console.log(w.length ? `Backed up to:\n${w.join("\n")}` : "No backup written."));
}
