/**
 * Builds the data for a pre-appraisal sheet (ADDENDUM_VIN_PRINTOUT.md) from the catalog,
 * the vPIC decode (cached forever by VIN) and NHTSA recalls (cached 24 hours).
 * Never takes, stores or logs a customer name.
 */
import { and, asc, eq, gt } from "drizzle-orm";
import { checkPartialVin, checkVin, displayMake, matchIssues, sameModel, yearFromVin, type CatalogIssue, type SheetIssue } from "@bd/core";
import { fetchRecalls, fetchVpic, parseRecalls, parseVpic, type RecallRow, type VinDecode } from "@bd/feeds";
import type { DB } from "./client";
import { upsertRecalls } from "./feeds";
import * as s from "./schema";

export interface SheetInput {
  vin?: string | null;
  year?: number | null;
  model?: string | null;
  make?: string | null;
}

export interface SheetData {
  make: string;
  model: string | null;
  year: number | null;
  vin: string | null;
  decode: VinDecode | null;
  notes: string[];
  hasData: boolean;
  /** False when the make has no catalog yet (anything but Nissan today). */
  inCatalog: boolean;
  generation: { generation: string; yearFrom: number; yearTo: number; status: string; engines: string[]; transmissions: string[] } | null;
  issues: SheetIssue[];
  recalls: { rows: RecallRow[]; from: "live" | "cache" | "none"; retrievedAt: string | null };
  checklist: { section: string; items: string[] }[];
  walkaway: string[];
  market: { listings: number | null; lowCents: number | null; highCents: number | null; avgCents: number | null; avgMiles: number | null; kind: string; retrievedAt: string | null; sourceKey: string } | null;
  footer: { catalogVersion: string | null; built: string | null; sources: { key: string; title: string | null; url: string }[] };
  builtAt: string;
}

export interface SheetDeps {
  fetch?: typeof fetch;
  now?: Date;
  /** Skip live calls entirely (tests, or when offline is known). */
  offline?: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function catalogModels(db: DB, make = "Nissan"): string[] {
  const gens = db.select({ model: s.vehicleGenerations.model }).from(s.vehicleGenerations).where(eq(s.vehicleGenerations.make, make)).all();
  return [...new Set(gens.map((g) => g.model))].sort();
}

export function catalogMakeNames(db: DB): string[] {
  return db.select({ make: s.catalogMakes.make }).from(s.catalogMakes).all().map((m) => m.make).sort();
}

function catalogIssues(db: DB, make: string): CatalogIssue[] {
  const rows = db.select().from(s.knownIssues).where(eq(s.knownIssues.make, make)).all();
  const links = db.select({ issueId: s.knownIssueSources.issueId, key: s.catalogSources.key }).from(s.knownIssueSources)
    .innerJoin(s.catalogSources, eq(s.catalogSources.id, s.knownIssueSources.sourceId)).all();
  return rows.map((r) => ({
    code: r.code, make: r.make, models: r.models, yearFrom: r.yearFrom, yearTo: r.yearTo, powertrain: r.powertrain,
    component: r.component, issue: r.issue, symptoms: r.symptoms, howToCheck: r.howToCheck, costText: r.costText,
    severity: r.severity, refType: r.refType, refId: r.refId, status: r.status, notes: r.notes,
    sourceKeys: links.filter((l) => l.issueId === r.id && l.key).map((l) => l.key!) ,
  }));
}

async function decodeVin(db: DB, vin: string, partial: boolean, typedYear: number | null, deps: SheetDeps, now: Date): Promise<{ decode: VinDecode | null; note: string | null }> {
  if (!partial) {
    const hit = db.select().from(s.vinCache).where(eq(s.vinCache.vin, vin)).get();
    if (hit) return { decode: parseVpic(vin, hit.vpicJson), note: null };
  }
  if (deps.offline) return { decode: null, note: "VIN decoder skipped (offline). Built from the typed year and model." };
  try {
    const body = await fetchVpic(vin, { fetch: deps.fetch, modelYear: partial ? typedYear : null });
    const decode = parseVpic(vin, body);
    if (!partial) db.insert(s.vinCache).values({ vin, vpicJson: body as Record<string, unknown>, decodedAt: now.toISOString() }).onConflictDoNothing().run();
    const note = decode.errorCode && decode.errorCode !== "0" ? `vPIC note: ${decode.errorText ?? `error code ${decode.errorCode}`}` : null;
    return { decode, note };
  } catch {
    return { decode: null, note: "The NHTSA VIN decoder did not answer. Built from the typed year and model (or VIN position 10 for the year)." };
  }
}

async function recallsFor(db: DB, make: string, model: string, year: number, deps: SheetDeps, now: Date): Promise<SheetData["recalls"]> {
  const since = new Date(now.getTime() - DAY_MS).toISOString();
  const where = and(eq(s.recalls.make, make), eq(s.recalls.model, model), eq(s.recalls.modelYear, year));
  const cached = db.select().from(s.recalls).where(and(where, gt(s.recalls.retrievedAt, since))).orderBy(asc(s.recalls.campaignNumber)).all();
  const toRow = (r: typeof cached[number]): RecallRow => ({
    campaignNumber: r.campaignNumber, component: r.component, summary: r.summary, consequence: r.consequence, remedy: r.remedy,
    parkIt: !!r.parkIt, parkOutside: !!r.parkOutside, reportReceivedDate: r.reportReceivedDate,
  });
  if (cached.length) return { rows: cached.map(toRow), from: "cache", retrievedAt: cached[0].retrievedAt };
  if (deps.offline) return { rows: [], from: "none", retrievedAt: null };
  try {
    const rows = parseRecalls(await fetchRecalls(make, model, year, { fetch: deps.fetch }));
    const at = now.toISOString();
    upsertRecalls(db, { make, model, year }, rows, at);
    return { rows, from: "live", retrievedAt: at };
  } catch {
    return { rows: [], from: "none", retrievedAt: null };
  }
}

export async function prepareSheet(db: DB, input: SheetInput, deps: SheetDeps = {}): Promise<SheetData> {
  const now = deps.now ?? new Date();
  const notes: string[] = [];
  const rawVin = (input.vin ?? "").trim().toUpperCase();
  let vin: string | null = null;
  let decode: VinDecode | null = null;

  if (rawVin) {
    const partial = rawVin.includes("*") || rawVin.includes("_");
    const chk = partial ? checkPartialVin(rawVin) : checkVin(rawVin);
    const softFail = !chk.ok && "checkDigitOnly" in chk && chk.checkDigitOnly;
    if (!chk.ok && !softFail) notes.push(`VIN not used: ${chk.reason}`);
    else {
      if (softFail) notes.push(`${chk.reason} Decoded anyway: some imports and older cars do not use the check digit. Compare it to the door jamb and title.`);
      const useVin: string = partial ? rawVin.replace(/_/g, "*") : rawVin;
      vin = useVin;
      const d = await decodeVin(db, useVin, partial, input.year ?? null, deps, now);
      decode = d.decode;
      if (d.note) notes.push(d.note);
    }
  }

  const makes = catalogMakeNames(db);
  const makeIn = decode?.make ?? (input.make?.trim() || "Nissan");
  const make = makes.find((m) => sameModel(m, makeIn)) ?? displayMake(makeIn);
  const year = decode?.year ?? input.year ?? (vin ? yearFromVin(vin) : null);
  const models = catalogModels(db, make);
  const modelIn = decode?.model ?? input.model ?? null;
  const model = modelIn ? (models.find((m) => sameModel(m, modelIn)) ?? modelIn) : null;
  if (decode?.model && input.model && !sameModel(decode.model, input.model)) notes.push(`The VIN decodes as a ${decode.model}; the typed model (${input.model}) was ignored.`);

  const makeRow = db.select().from(s.catalogMakes).where(eq(s.catalogMakes.make, make)).get();
  const gens = model && year ? db.select().from(s.vehicleGenerations).where(eq(s.vehicleGenerations.make, make)).all()
    .filter((g) => sameModel(g.model, model) && g.yearFrom <= year && year <= g.yearTo) : [];
  const issues = model && year ? matchIssues(catalogIssues(db, make), { make, model, year }, { displacementL: decode?.displacementL, transmission: decode?.transmission }) : [];
  const hasData = !!makeRow && !!model && models.some((m) => sameModel(m, model)) && (gens.length > 0 || issues.length > 0);
  if (!model || !year) notes.push("Year and model are needed to match issues. Type them in if the VIN did not decode.");
  if (!makeRow) notes.push(`${make} is not in the issue catalog yet (Nissan only so far). The decode and NHTSA recalls are live; the checklist below works for any car.`);

  const checklistRows = db.select().from(s.catalogChecklist).where(eq(s.catalogChecklist.make, makeRow ? make : "Nissan")).orderBy(asc(s.catalogChecklist.sortOrder)).all();
  const checklist: SheetData["checklist"] = [];
  for (const r of checklistRows) {
    const last = checklist[checklist.length - 1];
    if (last && last.section === r.section) last.items.push(r.item);
    else checklist.push({ section: r.section, items: [r.item] });
  }
  const walkaway = db.select().from(s.catalogWalkaway).where(eq(s.catalogWalkaway.make, makeRow ? make : "Nissan")).orderBy(asc(s.catalogWalkaway.sortOrder)).all().map((r) => r.rule);

  const mk = model && year ? db.select().from(s.catalogMarketSnapshots).where(and(eq(s.catalogMarketSnapshots.make, make), eq(s.catalogMarketSnapshots.year, year))).all().find((m) => sameModel(m.model, model)) : undefined;

  const recalls = model && year ? await recallsFor(db, make, model, year, deps, now) : { rows: [], from: "none" as const, retrievedAt: null };

  const keys = new Set(issues.flatMap((i) => i.sourceKeys));
  if (mk) keys.add(mk.sourceKey);
  const sources = db.select().from(s.catalogSources).all().filter((x) => x.key && keys.has(x.key))
    .map((x) => ({ key: x.key!, title: x.title, url: x.url })).sort((a, b) => a.key.localeCompare(b.key, "en", { numeric: true }));

  const g = gens[0];
  return {
    make, model, year, vin, decode, notes, hasData, inCatalog: !!makeRow,
    generation: g ? { generation: g.generation, yearFrom: g.yearFrom, yearTo: g.yearTo, status: g.status, engines: g.engines, transmissions: g.transmissions } : null,
    issues, recalls, checklist, walkaway,
    market: mk ? { listings: mk.listings, lowCents: mk.lowCents, highCents: mk.highCents, avgCents: mk.avgCents, avgMiles: mk.avgMiles, kind: mk.kind, retrievedAt: mk.retrievedAt, sourceKey: mk.sourceKey } : null,
    footer: { catalogVersion: makeRow?.catalogVersion ?? null, built: makeRow?.builtOn ?? null, sources },
    builtAt: now.toISOString(),
  };
}

/** Fields a saved case may keep. There is deliberately no name field. */
export interface SaveCaseInput {
  vin?: string | null;
  year: number;
  make: string;
  model: string;
  trim?: string | null;
  miles?: number | null;
  kbbLowCents?: number | null;
  kbbHighCents?: number | null;
  kbbSource?: "ICO" | "manual" | null;
  isPractice: boolean;
}

export function saveCaseFromSheet(db: DB, input: SaveCaseInput): { id: string; label: string } {
  // Copy only known fields so nothing extra (like a name) can ride along.
  const { vin, year, make, model, trim, miles, kbbLowCents, kbbHighCents, kbbSource, isPractice } = input;
  const n = db.select({ id: s.cases.id }).from(s.cases).all().length + 1;
  const label = `Case ${String(n).padStart(4, "0")}`;
  const row = db.insert(s.cases).values({
    label, year, make, model, trim: trim || null, miles: miles ?? null, vin: vin || null,
    kbbLowCents: kbbLowCents ?? null, kbbHighCents: kbbHighCents ?? null, kbbSource: kbbSource ?? null,
    isPractice, status: "open",
  }).returning({ id: s.cases.id }).get();
  return { id: row.id, label };
}
