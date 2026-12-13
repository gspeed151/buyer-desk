# Decisions log

Newest first. Dates are Pacific.

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12-13 | Kept SQLite on AI_DRIVE (Brian re-confirmed after Chett flagged the spec says Postgres) | Portable between Macs, no Docker. Jobs use a small in-app scheduler; backups copy the db file. |
| 2026-12-13 | Catalog now loads from `nissan_appraisal_db.json` (schema 1.0) via `pnpm import:appraisal [file]`, not the CSVs | Chett's handoff: the JSON is the feed; data.py and build.py (in `tools/appraisal-intel/`) regenerate it. Issues upsert by code so ids stay stable. |
| 2026-12-13 | Source `retrieved_at` now filled from the JSON | The JSON carries retrieved dates (2026-12-06), which settles the open item below. |
| 2026-12-13 | Pre-appraisal sheet: catalog recall rows print in the issue table, sorted RED, AMBER, INFO; live NHTSA recalls get their own table | Matches the prototype and acceptance check 2 (NIS-001, NIS-022, NIS-002, then the four 2005 recall rows). |
| 2026-12-13 | vPIC and NHTSA recalls are called server side and cached (VIN forever, recalls 24 h) | Browser CORS is unproven. `pnpm probe` records the CORS header on the Mac. |
| 2026-12-13 | Customer name is print-only: browser state, never in a server action | ADDENDUM 2. Tested by scanning the db, WAL and logs after a save. |
| 2026-12-13 | `tools/appraisal-intel/build.py` output folder is overridable with `APPRAISAL_OUT` | So it can run outside the Claude project folder. No other change to Chett's scripts. |
| 2026-12-06 | Catalog IDs may carry a letter suffix (NIS-011a) | The Nissan v1 CSV uses suffixes for split rows. CATALOGING_PROCESS.md says `{MAKE3}-###`; loader accepts both. |
| 2026-12-06 | Source `retrieved_at` left empty | The issues CSV has links but no retrieved dates. Waiting on Brian: stamp 2026-12-06 or leave blank. |
| 2026-12-06 | NIS-021 and NIS-022 load with no source | They have no source in the CSV and are marked unverified. They show in the verify queue. |
| 2026-12-06 | SQLite (one file) instead of Postgres in Docker | Buyer Desk lives on a USB drive (AI_DRIVE) and moves between Macs. Docker cannot travel on a drive. Drizzle keeps the schema portable to Postgres later. |
| 2026-12-06 | No pg-boss; a small scheduler later | pg-boss needs Postgres. Phase 0 has no jobs. |
| 2026-12-06 | Portable Node in `runtime/`, Start and Stop double-click files | Nothing installed on any Mac; Apple Silicon only for now. |
| 2026-12-06 | Backups on Stop and once a day at Start, last 14 kept; optional second folder (e.g. iCloud) in Settings | If the drive is lost, at most a day is lost. |
| 2026-12-06 | Code in private GitHub repo `buyer-desk`, working copy on AI_DRIVE | History and review through pull requests. |
| 2026-12-06 | Connections page added (not in the build sheet) | One place that says what is connected, waiting, or not allowed. |
| 2026-12-06 | Catalog tables are make-neutral | Trade-ins are not all Nissans. |
| 2026-12-06 | shadcn/ui deferred; hand-written Tailwind components | Fewer moving parts for the shell. Can adopt shadcn when forms grow in Phase 2. |
