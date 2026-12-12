import type { GenEntry, GenPick } from './generateEntry'

export interface EntryRows {
  entry: {
    user_id: string; week_id: string; tiebreaker_guess: number
    first_submitted_at: string; last_submitted_at: string; generated: boolean
  }
  history: {
    user_id: string; week_id: string; submitted_at: string
    picks: GenPick[]; tiebreaker_guess: number; generated: boolean
  }[]
  picks: {
    user_id: string; week_id: string; game_id: string; picked_team: string
    spread_at_pick_time: number; generated: boolean
  }[]
}

// Turns a generated entry into DB rows. A half-played week can't have
// submissions from the future: if the generated card's last submission is
// after "now", its submissions are rescaled from the week's whole window
// [windowStart, windowEnd] into [windowStart, now − 1 min]. Every card uses
// the same mapping, so order is kept and players don't pile up at "now".
export function buildEntryRows(input: {
  userId: string
  weekId: string
  entry: GenEntry
  gamesById: Map<string, { id: string; spread: number | null }>
  generated: boolean
  now: Date
  windowStart: string
  windowEnd: string
}): EntryRows {
  const { userId, weekId, entry, gamesById, generated, now } = input
  const start = new Date(input.windowStart).getTime()
  const limit = now.getTime() - 60 * 1000
  const raw = entry.submissions.map(s => new Date(s.submittedAt).getTime())
  const last = raw[raw.length - 1]
  const end = Math.max(new Date(input.windowEnd).getTime(), last)
  const scale = last > limit && end > start ? Math.max(0, limit - start) / (end - start) : 1
  const history = entry.submissions.map((s, i) => {
    const t = scale === 1 ? raw[i] : Math.round(start + (raw[i] - start) * scale)
    return {
      user_id: userId, week_id: weekId, submitted_at: new Date(t).toISOString(),
      picks: s.picks, tiebreaker_guess: entry.tiebreakerGuess, generated,
    }
  })
  return {
    entry: {
      user_id: userId, week_id: weekId, tiebreaker_guess: entry.tiebreakerGuess,
      first_submitted_at: history[0].submitted_at,
      last_submitted_at: history[history.length - 1].submitted_at,
      generated,
    },
    history,
    picks: entry.picks.map(p => ({
      user_id: userId, week_id: weekId, game_id: p.gameId, picked_team: p.pickedTeam,
      spread_at_pick_time: Number(gamesById.get(p.gameId)!.spread),
      generated,
    })),
  }
}
