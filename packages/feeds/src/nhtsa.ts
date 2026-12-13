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

export async function fetchRecalls(make: string, model: string, year: number, opts: { fetch?: typeof fetch; timeoutMs?: number } = {}): Promise<unknown> {
  const f = opts.fetch ?? fetch;
  const res = await f(recallsUrl(make, model, year), { signal: AbortSignal.timeout(opts.timeoutMs ?? 8000) });
  if (!res.ok) throw new Error(`NHTSA recalls HTTP ${res.status}`);
  return res.json();
}
