export const DISPLAY_TZ = "America/Los_Angeles";

/** Timestamps are stored in UTC; show them in Pacific. */
export function formatPacific(iso: string | null | undefined, withTime = true): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: DISPLAY_TZ,
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
  }).format(new Date(iso));
}

/** Today's business date in Pacific, as YYYY-MM-DD. */
export function pacificToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: DISPLAY_TZ }).format(now);
}
