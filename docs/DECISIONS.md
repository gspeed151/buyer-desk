# Decisions log

Newest first. Dates are Pacific.

| Date | Decision | Why |
| --- | --- | --- |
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
