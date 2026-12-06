# How to catalog a new manufacturer

Use this every time a new make shows up on a lead. Same shape every time so the sheet generator and the dashboard read it without changes. Nissan v1 (built 2026-12-06) is the model to copy.

## The shape

Manufacturer > Model > Generation (year span) > Engine / Transmission > Trim. Issues attach to a model list plus a year range plus a powertrain filter, so one issue row can cover several sister models (for example Frontier, Xterra, Pathfinder 2005 to 2010).

Files per make, in `/mnt/project-files/appraisal-intel/`:
- `{make}_appraisal_db.json` (source of truth)
- `{make}_issues.csv` and `{make}_generations.csv` (spreadsheet views)
- `{make}_appraisal_chart.html` (readable chart)
- Built by `build.py` from `data.py` (copy and rename per make, or add a make key)

## Issue row fields (all required)

| Field | Rule |
|---|---|
| id | `{MAKE3}-###`, never reused |
| models | List; group sister models that share the part |
| year_from, year_to | Group affected years together. Split only if the fix or risk changes |
| powertrain | Engine code and transmission, or "All" |
| component | Plain part name |
| issue | One sentence: what fails |
| symptoms | What the seller or you will notice |
| check | What to do on the walk-around, cold start, scan, or drive. Must be doable in the lot |
| cost | Range with "(UNVERIFIED)" unless a source gives it |
| severity | RED walk-away or major repair, AMBER price it in, INFO know it |
| ref_type, ref_id | Recall campaign number, TSB number, investigation number, or warranty extension name and terms |
| sources | Keys into the sources table. Every source has title, URL, retrieved date |
| status | verified, partial, or unverified |
| notes | Expired coverage, VIN-specific caveats |

## Steps for a new make (about 60 to 90 minutes for a first pass)

1. **Model list.** Pull models per year from vPIC `GetModelsForMakeYear` for 2000 to now. Keep the ones that actually show up used in the Puget Sound market.
2. **Generations.** Group years by platform change. Note engines and transmissions per generation. Mark status unverified until a press kit or vPIC confirms.
3. **Recalls.** For each model and a few years per generation, pull NHTSA `recallsByVehicle`. Log safety-critical ones (airbags, fire, stall, brakes, steering, engine failure) as issues with the campaign ID. Park-it and do-not-drive ones are RED.
4. **Complaints.** Pull NHTSA `complaintsByVehicle`, group by component, and look for the top two or three clusters per generation. Those clusters are where the real-world failures hide.
5. **Warranty extensions and settlements.** Search "{make} {model} warranty extension" and "class action settlement". Log terms, covered years, and whether time or miles has run out today.
6. **TSBs and shop patterns.** Search for known failures by engine code (for example "VQ40DE timing chain"). Use trade sources and NHTSA TSB PDFs first, forums only as a lead to verify.
7. **Repair cost.** Only from a cited source or from your service department. Otherwise mark UNVERIFIED.
8. **Market snapshot.** One or two dated public asking-price snapshots per common year/model (iSeeCars, Edmunds). Label as public asking prices, never as KBB. The KBB range on the sheet always comes from the lead's ICO or is typed in.
9. **General checklist.** Reuse the shared checklist. Add make-specific items only if they apply to the whole make.
10. **Rebuild and spot check.** Run `build.py`, open the chart, print one sample sheet, and check one VIN through vPIC.
11. **Log it.** Add one line to project memory with the make, the version, and the date.

## Rules

- No customer data in the database. Customer name is typed on the sheet at print time only.
- No em dashes.
- Date every fact. Say when you are guessing.
- Never turn an estimate into a price. Never call a public listing price a KBB value.
- Re-verify RED rows every 6 months, and any time a new recall lands.
