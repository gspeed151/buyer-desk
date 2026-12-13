/**
 * NHTSA vPIC VIN decode and recalls by vehicle. Free, no key.
 * Shapes follow the 2026-12-06 notes (BUILD_SHEET 6.1, WEBMASTER_HANDOFF 4): vPIC decode and
 * recalls are VERIFIED there. Run `pnpm probe` on the Mac to save raw output before trusting more fields.
 * Called from the server side only (browser CORS is unproven).
 */

export const VPIC_BASE = "https://vpic.nhtsa.dot.gov/api/vehicles";
export const RECALLS_BASE = "https://api.nhtsa.gov/recalls/recallsByVehicle";

export interface VinDecode {
  vin: string;
  year: number | null;
  make: string | null;
  model: string | null;
  trim: string | null;
  body: string | null;
  cab: string | null;
  drive: string | null;
  displacementL: number | null;
  cylinders: number | null;
  engineModel: string | null;
  transmission: "manual" | "automatic" | "cvt" | null;
  transmissionText: string | null;
  plantCity: string | null;
  errorCode: string;
  errorText: string | null;
}

const clean = (v: unknown): string | null => {
  const s = typeof v === "string" ? v.trim() : v == null ? "" : String(v);
  return s && s !== "Not Applicable" && s !== "0" ? s : null;
};
const num = (v: unknown): number | null => {
  const n = Number(clean(v));
  return Number.isFinite(n) && n > 0 ? n : null;
};

export function transmissionKind(text: string | null): VinDecode["transmission"] {
  if (!text) return null;
  const t = text.toLowerCase();
  if (t.includes("cvt") || t.includes("continuously variable")) return "cvt";
  if (t.includes("manual")) return "manual";
  if (t.includes("automatic")) return "automatic";
  return null;
}

/** Parses a DecodeVinValues response (`{ Results: [ {...} ] }`). */
export function parseVpic(vin: string, body: unknown): VinDecode {
  const r = ((body as { Results?: Record<string, unknown>[] })?.Results ?? [])[0];
  if (!r) throw new Error("vPIC answered with no Results row");
  const transmissionText = clean(r.TransmissionStyle);
  const disp = num(r.DisplacementL);
  return {
    vin,
    year: num(r.ModelYear),
    make: clean(r.Make),
    model: clean(r.Model),
    trim: [clean(r.Trim), clean(r.Series)].filter(Boolean).join(" ") || null,
    body: clean(r.BodyClass),
    cab: clean(r.BodyCabType),
    drive: clean(r.DriveType),
    displacementL: disp == null ? null : Math.round(disp * 10) / 10,
    cylinders: num(r.EngineCylinders),
    engineModel: clean(r.EngineModel),
    transmission: transmissionKind(transmissionText),
    transmissionText,
    plantCity: clean(r.PlantCity),
    errorCode: String(r.ErrorCode ?? ""),
    errorText: clean(r.ErrorText),
  };
}

export function vpicUrl(vin: string, modelYear?: number | null) {
  const q = new URLSearchParams({ format: "json" });
  if (modelYear) q.set("modelyear", String(modelYear));
  return `${VPIC_BASE}/DecodeVinValues/${encodeURIComponent(vin)}?${q}`;
}

export async function fetchVpic(vin: string, opts: { fetch?: typeof fetch; modelYear?: number | null; timeoutMs?: number } = {}): Promise<unknown> {
  const f = opts.fetch ?? fetch;
  const res = await f(vpicUrl(vin, opts.modelYear), { signal: AbortSignal.timeout(opts.timeoutMs ?? 8000) });
  if (!res.ok) throw new Error(`vPIC HTTP ${res.status}`);
  return res.json();
}

export interface RecallRow {
  campaignNumber: string;
  component: string | null;
  summary: string | null;
  consequence: string | null;
  remedy: string | null;
  parkIt: boolean;
  parkOutside: boolean;
  reportReceivedDate: string | null;
}

export function recallsUrl(make: string, model: string, year: number) {
  const q = new URLSearchParams({ make, model, modelYear: String(year) });
  return `${RECALLS_BASE}?${q}`;
}

/** Parses a recallsByVehicle response (`{ Count, results: [ {...} ] }`). */
export function parseRecalls(body: unknown): RecallRow[] {
  const rows = (body as { results?: Record<string, unknown>[] })?.results ?? [];
  return rows.map((r) => ({
    campaignNumber: String(r.NHTSACampaignNumber ?? ""),
    component: clean(r.Component),
    summary: clean(r.Summary),
    consequence: clean(r.Consequence),
    remedy: clean(r.Remedy),
    parkIt: r.parkIt === true,
    parkOutside: r.parkOutSide === true,
    reportReceivedDate: clean(r.ReportReceivedDate),
  })).filter((r) => r.campaignNumber);
}

/**
 * NHTSA answers "no rows for this vehicle" as HTTP 400 with a normal JSON body: recalls give
 * `{Count:0, Message:"Results returned successfully", results:[]}` and complaints the lowercase twin
 * (seen live 2026-12-13 for a 2012 370Z and a 2005 Frontier). That is data, not a failure. Any other 400,
 * a non-JSON body, or a 5xx is a failure, so the feed health page can show it.
 */
export function parseNhtsaBody(status: number, text: string, what: string): unknown {
  let json: unknown = null;
  try { json = JSON.parse(text); } catch { json = null; }
  const ok = status >= 200 && status < 300;
  if (ok && json !== null) return json;
  const r = json as { results?: unknown; Results?: unknown } | null;
  if (status === 400 && r && typeof r === "object" && (Array.isArray(r.results) || Array.isArray(r.Results))) return json;
  throw new Error(`NHTSA ${what} HTTP ${status}${json === null ? " with a non-JSON body" : ""}`);
}

export async function readNhtsaBody(res: Response, what: string): Promise<unknown> {
  return parseNhtsaBody(res.status, await res.text(), what);
}

export async function fetchRecalls(make: string, model: string, year: number, opts: { fetch?: typeof fetch; timeoutMs?: number } = {}): Promise<unknown> {
  const f = opts.fetch ?? fetch;
  const res = await f(recallsUrl(make, model, year), { signal: AbortSignal.timeout(opts.timeoutMs ?? 8000) });
  return readNhtsaBody(res, "recalls");
}

/**
 * Owner complaints by vehicle (BUILD_SHEET 6.1). Shape confirmed live 2026-12-13 (2019 Altima, 237 rows):
 * `{count, message, results[]}` where each result has odiNumber, manufacturer, crash, fire, numberOfInjuries,
 * numberOfDeaths, dateOfIncident, dateComplaintFiled, vin, components, summary, products[]. We keep only counts
 * per component. `components` joins several parts with a bare comma ("AIR BAGS,SEAT BELTS") while one part can
 * hold a comma plus space ("FUEL SYSTEM, GASOLINE"), so the split is on commas with no space after them.
 * An empty answer comes back as HTTP 400 with a normal body; see parseNhtsaBody.
 */
export const COMPLAINTS_BASE = "https://api.nhtsa.gov/complaints/complaintsByVehicle";

export function complaintsUrl(make: string, model: string, year: number) {
  const q = new URLSearchParams({ make, model, modelYear: String(year) });
  return `${COMPLAINTS_BASE}?${q}`;
}

export interface ComplaintSummary { component: string; count: number }

export function parseComplaints(body: unknown): { total: number; byComponent: ComplaintSummary[] } {
  const b = (body ?? {}) as Record<string, unknown>;
  const rows = ((b.results ?? b.Results ?? []) as Record<string, unknown>[]);
  const counts = new Map<string, number>();
  for (const r of rows) {
    const comps = String(r.components ?? r.Components ?? "").split(/,(?!\s)/).map((c) => c.trim().toUpperCase()).filter(Boolean);
    for (const c of comps.length ? comps : ["UNKNOWN"]) counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  const byComponent = [...counts].map(([component, count]) => ({ component, count })).sort((a, b) => b.count - a.count || a.component.localeCompare(b.component));
  return { total: rows.length, byComponent };
}

export async function fetchComplaints(make: string, model: string, year: number, opts: { fetch?: typeof fetch; timeoutMs?: number } = {}): Promise<unknown> {
  const f = opts.fetch ?? fetch;
  const res = await f(complaintsUrl(make, model, year), { signal: AbortSignal.timeout(opts.timeoutMs ?? 8000) });
  return readNhtsaBody(res, "complaints");
}

/** NHTSA writes ReportReceivedDate as day/month/year ("20/05/2010"). Returns YYYY-MM-DD or null. */
export function nhtsaDateToIso(d: string | null | undefined): string | null {
  const m = (d ?? "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [, dd, mm, yyyy] = m;
  return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
}
