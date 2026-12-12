const DAY_MS = 24 * 60 * 60 * 1000

// Lines go live Tuesday 18:00 UTC (the weekly cron's schedule). Returns the
// latest such moment strictly before the week's first kickoff.
export function tuesdayLinesPostedBefore(lockTimeIso: string): string {
  const lock = new Date(lockTimeIso)
  const candidate = new Date(Date.UTC(lock.getUTCFullYear(), lock.getUTCMonth(), lock.getUTCDate(), 18))
  while (candidate.getUTCDay() !== 2 || candidate.getTime() >= lock.getTime()) {
    candidate.setTime(candidate.getTime() - DAY_MS)
  }
  return candidate.toISOString()
}
