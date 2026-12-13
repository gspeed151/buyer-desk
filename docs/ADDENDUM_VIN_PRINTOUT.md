# Addendum A: VIN-to-printout (pre-appraisal sheet)

Adds to BUILD_SHEET.md Section 5.6 (Appraisal). Written 2026-12-06. Same hard rules as AGENTS.md. Build it in the Appraisal phase, after the case board works.

## 1. What Brian gets

On a new case: type or paste a VIN, press Decode, and get a one or two page printable sheet with:
- Header: year, make, model, trim, cab and drive, engine and transmission, generation, VIN, stated miles, appointment, customer name, KBB range.
- Top issues for that exact year and model, sorted RED, AMBER, INFO, each with how to check and a Pass / Flag / Walk box.
- Recall list for the year, make, and model from NHTSA, plus the reminder to run the exact VIN for open recalls.
- The general checklist and walk-away rules.
- A public market snapshot if one is on file, labeled "not KBB".
- Numbers box: recon, expected retail, expected wholesale, max buy (from the LotRadar max-bid formula), verdict.

A working static prototype is in the project folder: `appraisal-intel/pre_appraisal_sheet_generator.html`. Copy its layout. Sample output: `appraisal-intel/example_2005_nissan_frontier_sheet.html`.

## 2. Customer name vs. the no-PII rule

AGENTS.md says no person names in the database, and `pii.test.ts` enforces it. Keep it that way:
- The customer name field is **print-only**. It lives in component state, prints, and is discarded. Never persisted, never logged, never sent anywhere.
- Add a test that renders the sheet with a name, saves the case, and asserts the name is not in the database or logs.
- Until `settings.store_ai_approved` is true, show a banner on the field: "Practice mode: use a fictional name."

## 3. Data

Seed from `appraisal-intel/nissan_appraisal_db.json` (schema_version 1.0). New tables or columns:

| Table | Columns |
|---|---|
| `makes` | name, schema_version, built_at |
| `generations` | make, model, body, generation, year_from, year_to, engines (json), transmissions (json), trims (json), status |
| `known_issues` (extend the existing one) | issue_code, make, models (json), year_from, year_to, powertrain, component, issue, symptoms, how_to_check, cost_text, severity (RED/AMBER/INFO), ref_type, ref_id, source_ids (json), status (verified/partial/unverified), notes |
| `sources` | key, title, url, retrieved_at |
| `market_snapshots` | make, model, year, source_key, listings, low_cents, high_cents, avg_cents, avg_miles, kind, retrieved_at |
| `vin_cache` | vin, vpic_json, decoded_at (cache forever) |
| `cases` (extend) | vin, kbb_low_cents, kbb_high_cents, kbb_source ("ICO" or "manual") |

Importer: `scripts/import-appraisal-db.ts {file}` upserts by issue_code and generation key. A new make is just a new JSON file in the same shape (see `appraisal-intel/CATALOGING_PROCESS.md`).

## 4. Feeds

| Feed | Endpoint | Status |
|---|---|---|
| vPIC decode | `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/{vin}?format=json` | VERIFIED 2026-12-06 (partial VIN with `*` and `&modelyear=` works; returns ErrorCode 6 for incomplete) |
| NHTSA recalls by vehicle | see Section 6.1 | VERIFIED |
| NHTSA complaints | see Section 6.1 | PROBE. A fetch failed from the cloud on 2026-12-06; probe from the Mac mini before coding |

Decode logic: validate 17 chars, no I/O/Q; check digit; call vPIC; read position 10 for year as a fallback; match `Model` to `generations` case-insensitively; if no match, show "No data for this make or model yet" and still print the general checklist.

## 5. Matching rule

An issue applies when `model in issue.models AND year_from <= year <= year_to`. If the issue has a powertrain filter and the decoded engine or transmission is known and clearly different (for example a manual-transmission truck on an automatic-only issue), show it greyed out with "may not apply: {reason}" instead of hiding it.

## 6. Print

- Letter size, print CSS, one to two pages.
- Footer: data version, built date, source keys used.
- Every unverified fact prints with its status word.
- No em dashes in any template text.

## 7. Acceptance

1. Decode a full test VIN and a partial VIN; both fill year and model.
2. A 2005 Frontier prints NIS-001 (RED), NIS-022 (RED), NIS-002 (AMBER), and the four 2005 recall rows, in that severity order.
3. A 2019 Altima prints NIS-016 and no CVT settlement row; a 2017 Altima prints NIS-013a and NIS-018.
4. A model with no rows prints the general checklist and a "no data yet" line.
5. Customer name never appears in the DB, logs, or exports (test).
6. Importing a second make file adds it with no code change.
7. vPIC offline: the sheet still builds from typed year and model.
