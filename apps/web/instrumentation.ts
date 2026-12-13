/** Starts the feed scheduler once when the server boots (Next.js instrumentation hook). */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { startFeedScheduler } = await import("@bd/db");
  startFeedScheduler();
}
