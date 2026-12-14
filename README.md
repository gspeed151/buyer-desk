# Buyer Desk

Brian's personal used-car buyer dashboard. Runs only on your own Mac at http://127.0.0.1:3000. Nothing is on the internet.

The spec is [docs/BUILD_SHEET.md](docs/BUILD_SHEET.md). The rules every builder follows are in [AGENTS.md](AGENTS.md).

## Everyday use (on AI_DRIVE)

1. Plug in AI_DRIVE and open the `BuyerDesk` folder.
2. Double-click **Start Buyer Desk**. Your browser opens Buyer Desk.
   It first checks GitHub for merged updates (skipped quietly when offline), and if there is a new version it rebuilds (a minute or two). The very first time on a new Mac it also downloads a portable copy of Node into `runtime/` (a few minutes, needs internet). Nothing is installed on the Mac itself.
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
| `packages/feeds` | Parsers and clients for the outside sources: NHTSA vPIC, recalls and complaints, Nissan newsroom RSS, FRED CSV, plus the Connections list |
| `packages/db/src/feeds.ts` | The feed runner and the in-app scheduler (what writes feed rows and feed health) |
| `data/raw/` | The last 7 days of raw feed answers, one folder per feed. Safe to delete |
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
pnpm feeds:run  # run the feeds that are due now (add --all for every feed, or one name such as fred-cpi)
pnpm typecheck
pnpm backup     # manual backup
```

Changing tables: edit `packages/db/src/schema/*.ts`, then `pnpm --filter @bd/db generate` to write a new migration.

Adding a make: follow [docs/CATALOGING_PROCESS.md](docs/CATALOGING_PROCESS.md) to make a `{make}_appraisal_db.json` (schema 1.0), then `pnpm import:appraisal path/to/file.json`. No code change. To ship it with every reset, add the file to `DEFAULT_FILES` in `packages/db/seed/appraisal-db.ts`.

New Nissan data: Chett edits `data.py`, runs `APPRAISAL_OUT=some/folder python3 tools/appraisal-intel/build.py`, and the new JSON replaces `packages/db/seed/data/nissan_appraisal_db.json`. Never hand edit the JSON.

## Feeds (what comes in on its own)

While Buyer Desk is open it checks every 10 minutes whether a feed is due and pulls it in the background. Nothing runs when the app is closed.

| Feed | How often | Shows up on |
| --- | --- | --- |
| Nissan USA newsroom RSS | every 3 hours | Today, Nissan Intel |
| NHTSA recalls, every catalog model from the last 15 years | daily | Today, Nissan Intel, the pre-appraisal sheet |
| NHTSA owner complaints, same models | weekly | Nissan Intel (complaints by part) |
| FRED used cars and trucks price index (CUSR0000SETA02) | daily check, new month lands mid-month | Today, Market Pulse |
| Nissan global newsroom RSS | off by default | Nissan Intel |

Rules: requests to one site are at least 3 seconds apart (`general.minSecondsBetweenRequests`), a plain user agent, three tries with backoff, and a failing feed never breaks a page (you see "Stale" or "Failing" next to the last good time instead). Schedules, URLs and the on/off switch are in Settings under **feeds**. Admin shows each feed's last success, item count and failures, with a **Run now** button. Set `BUYERDESK_FEEDS=off` in the environment to keep the scheduler quiet.

## Pre-appraisal sheet

**VIN decoder** in the left menu (`/appraisal/printout`), also linked from the Appraisal page. Type a VIN (or a partial with `*`) or a year and model, press Build, then Print. Letter size, two pages. The customer name prints but is never saved or sent to the server.

## Market comps

**Market comps** in the left menu (`/comps`), also a button on the VIN decoder after you build a sheet. One screen per car, never printed: VIN decode, recalls and known issues, live retail comps within 100 miles of 98033, one-click searches on the big sites, wholesale slots, and the comps you saved. ZIP, radius, years either side, cache time and every search link address are in Settings under Market comps.

- **Live retail comps** come from MarketCheck's licensed API. Get a free key (500 searches a month) at marketcheck.com, then add `MARKETCHECK_API_KEY=your-key` to `apps/web/.env.local` (git ignores it) and restart. Each car is cached 60 minutes so reloads do not spend searches. Run `pnpm probe:marketcheck` once after adding the key to save a real answer to `data/probes/` and check the parser.
- **CarGurus, Cars.com, Autotrader, Facebook Marketplace, Craigslist, KBB** are links you open yourself. Buyer Desk never reads those sites (their terms forbid it). Save what you find with "Add a comp you found"; phone numbers and emails typed into notes are removed.
- **Wholesale** (Manheim MMR, the store's appraisal tool, Black Book, J.D. Power, ACV) shows "Not connected" until keys exist. With keys set it says "Key found, adapter not built yet": each adapter gets built against a real test account.
