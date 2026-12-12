const THROTTLE_MS = 60 * 1000
const LIVE_LOOKBACK_MS = 5 * 60 * 60 * 1000
const PREGAME_MS = 10 * 60 * 1000

// A live score refresh is worth an ESPN call only if the last sync is at least
// a minute old AND some game is live-ish: kicked off within the last 5 hours
// and not yet final, or kicking off within 10 minutes.
export function shouldRefresh(now: Date, lastSyncAt: Date | null, kickoffs: Date[], statuses: string[]): boolean {
  if (lastSyncAt && now.getTime() - lastSyncAt.getTime() < THROTTLE_MS) return false
  const t = now.getTime()
  return kickoffs.some((kickoff, i) => {
    const k = kickoff.getTime()
    const startedRecently = k <= t && t - k <= LIVE_LOOKBACK_MS && statuses[i] !== 'final'
    const startingSoon = k > t && k - t <= PREGAME_MS
    return startedRecently || startingSoon
  })
}
