/**
 * FRED used car price index (BUILD_SHEET 6.2). The CSV download needs no key and answered
 * `observation_date,CUSR0000SETA02` rows in the 2026-12-13 probe. Monthly data, so a daily check is plenty.
 */
export const FRED_USED_CARS = "CUSR0000SETA02";
export const FRED_NEW_VEHICLES = "CUSR0000SETA01";

export const fredCsvUrl = (seriesId: string) => `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(seriesId)}`;
export const fredPageUrl = (seriesId: string) => `https://fred.stlouisfed.org/series/${encodeURIComponent(seriesId)}`;

export interface CpiPoint { seriesId: string; period: string; value: number }

/** Parses FRED's two-column CSV. Missing values are written as "." and are skipped. */
export function parseFredCsv(text: string, seriesId = FRED_USED_CARS): CpiPoint[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) throw new Error("FRED CSV was empty");
  const header = lines[0].split(",");
  if (header[0] !== "observation_date") throw new Error(`FRED CSV header was "${lines[0]}", not observation_date`);
  const col = header.indexOf(seriesId);
  if (col < 0) throw new Error(`FRED CSV has no ${seriesId} column`);
  const out: CpiPoint[] = [];
  for (const line of lines.slice(1)) {
    const cells = line.split(",");
    const date = cells[0], raw = cells[col];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || raw == null || raw === ".") continue;
    const value = Number(raw);
    if (!Number.isFinite(value)) continue;
    out.push({ seriesId, period: date.slice(0, 7), value });
  }
  return out;
}

/** Month-over-month and year-over-year change for the newest point, as decimals (0.012 = 1.2%). */
export function cpiChange(points: CpiPoint[]): { latest: CpiPoint; mom: number | null; yoy: number | null } | null {
  if (!points.length) return null;
  const sorted = [...points].sort((a, b) => a.period.localeCompare(b.period));
  const latest = sorted[sorted.length - 1];
  const prev = sorted[sorted.length - 2];
  const [y, m] = latest.period.split("-").map(Number);
  const lastYear = sorted.find((p) => p.period === `${y - 1}-${String(m).padStart(2, "0")}`);
  return { latest, mom: prev ? latest.value / prev.value - 1 : null, yoy: lastYear ? latest.value / lastYear.value - 1 : null };
}
