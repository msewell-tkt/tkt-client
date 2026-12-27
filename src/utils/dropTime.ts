/**
 * The time of day, in minutes after midnight, for a job dropped on the scheduler between the jobs at `before` and
 * `after` (null when there is none on that side). `own` is the job's current time, null when it has none; it is kept
 * whenever it already fits there.
 */
export function dropMinutes(own: number | null, before: number | null, after: number | null): number {
  if (own !== null && (before === null || own >= before) && (after === null || own <= after)) return own
  if (before === null) return after === null ? DEFAULT_START : Math.max(after - GAP, 0)
  if (after === null) return Math.max(before, Math.min(before + GAP, LAST))
  const halfway = Math.round((before + after) / 2 / STEP) * STEP
  return Math.min(Math.max(halfway, before), after)
}

/** 8:00 AM, for a job with no time dropped on an empty day. */
const DEFAULT_START = 8 * 60
const GAP = 60
const STEP = 15
/** 11:45 PM: a time worked out from the job above never runs into the next day. */
const LAST = 23 * 60 + 45
