/**
 * The curve for the update progress bar (components/update-bar.tsx).
 *
 * The bar starts slow while Fico gets ready, then races to 100% once the new version has really
 * taken over. Waiting phase: it creeps toward CRAWL_CAP and never reaches it, so it can wait as long
 * as the switch takes without looking stuck at a round number. Finishing phase: it speeds up
 * (ease-in) from wherever it was to exactly 100 in FINISH_MS. The page reloads only after the bar
 * has been drawn at 100.
 */

/** The waiting phase never goes past this. */
export const CRAWL_CAP = 35
/** How slowly the waiting phase creeps (ms). Bigger is slower. */
export const CRAWL_TAU_MS = 2500
/** The bar always crawls at least this long, even when the switch is instant. */
export const MIN_CRAWL_MS = 1000
/** How long the race from the crawl to 100% takes. */
export const FINISH_MS = 550
/** How long a full bar stays on screen before the reload. */
export const HOLD_AT_FULL_MS = 300

/** Percent shown `elapsed` ms into the waiting phase. Starts at 0, slow, and stays under CRAWL_CAP. */
export function crawlProgress(elapsed: number): number {
  const t = Math.max(0, elapsed)
  return CRAWL_CAP * (1 - Math.exp(-t / CRAWL_TAU_MS))
}

/**
 * Percent shown `elapsed` ms into the finishing phase, starting from `from`. Speeds up as it goes
 * and is exactly 100 once `elapsed` reaches FINISH_MS.
 */
export function finishProgress(from: number, elapsed: number): number {
  if (elapsed >= FINISH_MS) return 100
  const k = Math.max(0, elapsed) / FINISH_MS
  const start = Math.min(100, Math.max(0, from))
  return start + (100 - start) * k * k * k
}
