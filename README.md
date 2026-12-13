# Buyer Desk

Brian's personal used-car buyer dashboard. Runs only on your own Mac at http://127.0.0.1:3000. Nothing is on the internet.

The spec is [docs/BUILD_SHEET.md](docs/BUILD_SHEET.md). The rules every builder follows are in [AGENTS.md](AGENTS.md).

## Everyday use (on AI_DRIVE)

1. Plug in AI_DRIVE and open the `BuyerDesk` folder.
2. Double-click **Start Buyer Desk**. Your browser opens Buyer Desk.
   The very first time on a new Mac it downloads a portable copy of Node into `runtime/` and builds the app (a few minutes, needs internet). Nothing is installed on the Mac itself.
3. When you are done, double-click **Stop Buyer Desk**. It saves a backup, then tells you it is safe to eject.
4. Eject AI_DRIVE before unplugging it.

macOS may ask "are you sure you want to open it?" the first time. Right-click the file, choose Open, then Open again.

## Where things live

| Folder | What is in it |
| --- | --- |
| `data/buyerdesk.db` | The whole database, one SQLite file |
| `backups/` | Dated copies of the database, last 14 kept |
| `runtime/` | Portable Node, the server log. Safe to delete; it comes back on next start |
| `apps/web` | The Next.js app (pages) |
| `packages/db` | Tables, migrations, catalog loader, practice data |
| `packages/core` | Pure math and rules (money, VIN check, settings, PII guard) |
| `packages/feeds` | Feed adapter contract, the Connections list, NHTSA vPIC and recalls clients |
| `tools/appraisal-intel` | Chett's `data.py` (source of truth) and `build.py` (regenerates the JSON, CSVs, chart) |
| `data/probes/` | Raw output from `pnpm probe` |

## For developers

```bash
pnpm i
pnpm db:reset   # rebuild data/buyerdesk.db: tables, Nissan catalog, practice data (erases the file)
pnpm dev        # http://127.0.0.1:3000
pnpm test       # PII scan, em dash scan, catalog load, printout acceptance checks, core math
pnpm import:appraisal [file.json ...]   # load appraisal-intel JSON files (default: the Nissan file)
pnpm probe      # run on the Mac: checks NHTSA, Nissan newsroom and FRED, saves raw answers to data/probes/
pnpm typecheck
pnpm backup     # manual backup
```

Changing tables: edit `packages/db/src/schema/*.ts`, then `pnpm --filter @bd/db generate` to write a new migration.

Adding a make: follow [docs/CATALOGING_PROCESS.md](docs/CATALOGING_PROCESS.md) to make a `{make}_appraisal_db.json` (schema 1.0), then `pnpm import:appraisal path/to/file.json`. No code change. To ship it with every reset, add the file to `DEFAULT_FILES` in `packages/db/seed/appraisal-db.ts`.

New Nissan data: Chett edits `data.py`, runs `APPRAISAL_OUT=some/folder python3 tools/appraisal-intel/build.py`, and the new JSON replaces `packages/db/seed/data/nissan_appraisal_db.json`. Never hand edit the JSON.

## Pre-appraisal sheet

Appraisal, then **New pre-appraisal sheet** (`/appraisal/printout`). Type a VIN (or a partial with `*`) or a year and model, press Build, then Print. Letter size, two pages. The customer name prints but is never saved or sent to the server.
