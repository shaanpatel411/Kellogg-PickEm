// Server-side rules for submitting a weekly card. Day-grouped locking: once a
// game's calendar day has kicked off, its pick (or absence of one) is frozen.
import { getDayGroupLockTime } from '@/lib/schedule'

export interface GameLite { id: string; home_team: string; away_team: string; spread: number | null; kickoff_time: string }
export interface CardPick { gameId: string; team: string }

type Result =
  | { ok: true; toUpsert: CardPick[]; toDelete: string[] }
  | { ok: false; error: string; status: number }

export function validateEntry(input: {
  picks: CardPick[]
  tiebreakerGuess: number | null
  required: number
  games: GameLite[]
  existing: { game_id: string; picked_team: string }[]
  now: Date
  tiebreakerGameStarted: boolean
}): Result {
  const { picks, tiebreakerGuess, required, games, existing, now, tiebreakerGameStarted } = input
  const byId = new Map(games.map(g => [g.id, g]))
  const locked = (gameId: string) => {
    const lockAt = getDayGroupLockTime(games, gameId)
    return lockAt !== null && now.getTime() >= new Date(lockAt).getTime()
  }

  if (picks.length !== required || new Set(picks.map(p => p.gameId)).size !== picks.length) {
    return { ok: false, status: 422, error: `Pick exactly ${required} games` }
  }

  const existingByGame = new Map(existing.map(e => [e.game_id, e.picked_team]))
  const toUpsert: CardPick[] = []
  for (const pick of picks) {
    const game = byId.get(pick.gameId)
    if (!game || (pick.team !== game.home_team && pick.team !== game.away_team)) {
      return { ok: false, status: 422, error: 'That pick is not in this week' }
    }
    if (existingByGame.get(pick.gameId) === pick.team) {
      if (!locked(pick.gameId)) toUpsert.push(pick)
      continue
    }
    if (locked(pick.gameId)) return { ok: false, status: 423, error: 'That game is locked' }
    if (game.spread === null) return { ok: false, status: 422, error: "Lines aren't posted for that game yet" }
    toUpsert.push(pick)
  }

  const kept = new Set(picks.map(p => p.gameId))
  const toDelete: string[] = []
  for (const e of existing) {
    if (kept.has(e.game_id)) continue
    if (locked(e.game_id)) return { ok: false, status: 423, error: 'That game is locked' }
    toDelete.push(e.game_id)
  }

  if (tiebreakerGuess === null) {
    if (!tiebreakerGameStarted) return { ok: false, status: 422, error: 'Enter a tiebreaker guess' }
  } else if (!Number.isInteger(tiebreakerGuess) || tiebreakerGuess < 0) {
    return { ok: false, status: 422, error: 'Enter a non-negative whole number' }
  }

  return { ok: true, toUpsert, toDelete }
}
