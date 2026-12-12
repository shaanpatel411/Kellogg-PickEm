// Season-wide standings math (Super Bob's standings / weekly_records /
// payouts), computed client-side from every pick the viewer can see.
import { gradePick, pointsFor, weeklyWinners, pickTiebreakerGame } from '@/lib/grading'
import type { WeekGame } from './useWeek'

export interface SeasonPick { user_id: string; week_id: string; game_id: string; picked_team: string; result: 'pending' | 'win' | 'loss' | 'push' | string }
export interface SeasonWeek { id: string; week_number: number }
export interface PlayerLite { id: string; name: string; display_name: string | null }
export interface StandingRow { userId: string; wins: number; losses: number; pushes: number; points: number; missedWeeks: number; rank: number | null; graded: number }
type Result = 'win' | 'loss' | 'push'

export function gradedWeekIds(weeks: SeasonWeek[], games: WeekGame[]): Set<string> {
  const byWeek = new Map<string, WeekGame[]>()
  for (const g of games) byWeek.set(g.week_id, [...(byWeek.get(g.week_id) ?? []), g])
  return new Set(weeks.filter(w => {
    const gs = byWeek.get(w.id) ?? []
    return gs.length > 0 && gs.every(g => g.status === 'final')
  }).map(w => w.id))
}

// Final result if graded; the live grade if the game has a score; else null.
export function liveResult(pick: SeasonPick, game: WeekGame | undefined): Result | null {
  if (!game) return null
  if (pick.result === 'win' || pick.result === 'loss' || pick.result === 'push') return pick.result
  if (game.home_score === null || game.away_score === null || game.spread === null || game.status === 'scheduled') return null
  return gradePick({ pickedTeam: pick.picked_team, homeTeam: game.home_team, homeSpread: Number(game.spread), homeScore: game.home_score, awayScore: game.away_score })
}

function nameOf(p: PlayerLite | undefined): string { return p?.display_name || p?.name || '' }

function rankRows(rows: StandingRow[], players: Map<string, PlayerLite>): StandingRow[] {
  const sorted = [...rows].sort((a, b) => {
    const ag = a.graded > 0, bg = b.graded > 0
    if (ag !== bg) return ag ? -1 : 1
    return b.points - a.points || a.losses - b.losses || a.pushes - b.pushes || nameOf(players.get(a.userId)).localeCompare(nameOf(players.get(b.userId)))
  })
  let prev: StandingRow | null = null
  let rank = 0
  return sorted.map((r, i) => {
    if (r.graded === 0) return { ...r, rank: null }
    if (!prev || prev.points !== r.points || prev.losses !== r.losses || prev.pushes !== r.pushes) rank = i + 1
    prev = r
    return { ...r, rank }
  })
}

export function standings(args: {
  players: PlayerLite[]; weeks: SeasonWeek[]; games: WeekGame[]; picks: SeasonPick[]
  required: number; mode: 'official' | 'live'; throughWeek?: number
}): StandingRow[] {
  const { players, games, picks, required, mode, throughWeek } = args
  const weeks = throughWeek ? args.weeks.filter(w => w.week_number <= throughWeek) : args.weeks
  const weekIds = new Set(weeks.map(w => w.id))
  const graded = gradedWeekIds(weeks, games)
  const gameById = new Map(games.map(g => [g.id, g]))
  const rows = new Map<string, StandingRow>(players.map(p => [p.id, { userId: p.id, wins: 0, losses: 0, pushes: 0, points: 0, missedWeeks: 0, rank: null, graded: 0 }]))
  const picksPerUserWeek = new Map<string, number>()

  for (const pick of picks) {
    if (!weekIds.has(pick.week_id)) continue
    const row = rows.get(pick.user_id)
    if (!row) continue
    picksPerUserWeek.set(`${pick.user_id}:${pick.week_id}`, (picksPerUserWeek.get(`${pick.user_id}:${pick.week_id}`) ?? 0) + 1)
    if (mode === 'official' && !graded.has(pick.week_id)) continue
    const res = liveResult(pick, gameById.get(pick.game_id))
    if (!res) continue
    if (res === 'win') row.wins++
    else if (res === 'loss') row.losses++
    else row.pushes++
  }

  // A fully graded week with no picks counts as `required` automatic losses —
  // but only for entrants (anyone who has picked at least once this season);
  // someone who has never picked isn't in the pool yet.
  const entrants = new Set(picks.map(p => p.user_id))
  for (const w of weeks) {
    if (!graded.has(w.id)) continue
    for (const row of rows.values()) {
      if (!entrants.has(row.userId)) continue
      if ((picksPerUserWeek.get(`${row.userId}:${w.id}`) ?? 0) === 0) {
        row.missedWeeks++
        row.losses += required
      }
    }
  }

  for (const row of rows.values()) {
    row.points = row.wins + 0.5 * row.pushes
    row.graded = row.wins + row.losses + row.pushes
  }
  return rankRows([...rows.values()], new Map(players.map(p => [p.id, p])))
}

export function withMovement(current: StandingRow[], previous: StandingRow[]): (StandingRow & { delta: number | null })[] {
  const prevRank = new Map(previous.map(r => [r.userId, r.rank]))
  return current.map(r => {
    const before = prevRank.get(r.userId)
    return { ...r, delta: before == null || r.rank == null ? null : before - r.rank }
  })
}

export interface BoardRow { userId: string; wins: number; losses: number; pushes: number; points: number }

export function weeklyBoard(args: {
  weekId: string; games: WeekGame[]; picks: SeasonPick[]; entries: { user_id: string; week_id: string }[]; players: PlayerLite[]
}) {
  const { weekId, games, picks, entries, players } = args
  const weekGames = new Map(games.filter(g => g.week_id === weekId).map(g => [g.id, g]))
  const tally = new Map<string, BoardRow>()
  const submitted = new Set(entries.filter(e => e.week_id === weekId).map(e => e.user_id))
  let poolWins = 0, poolLosses = 0, poolPushes = 0
  for (const p of picks) {
    if (p.week_id !== weekId) continue
    submitted.add(p.user_id)
    const g = weekGames.get(p.game_id)
    if (!g || g.status !== 'final') continue
    const res = liveResult(p, g)
    if (!res) continue
    const row = tally.get(p.user_id) ?? { userId: p.user_id, wins: 0, losses: 0, pushes: 0, points: 0 }
    if (res === 'win') { row.wins++; poolWins++ } else if (res === 'loss') { row.losses++; poolLosses++ } else { row.pushes++; poolPushes++ }
    row.points = pointsFor('win') * row.wins + pointsFor('push') * row.pushes
    tally.set(p.user_id, row)
  }
  const names = new Map(players.map(p => [p.id, nameOf(p)]))
  const ranked = [...tally.values()].sort((a, b) => b.points - a.points || a.losses - b.losses || (names.get(a.userId) ?? '').localeCompare(names.get(b.userId) ?? ''))
  const byName = (a: string, b: string) => (names.get(a) ?? '').localeCompare(names.get(b) ?? '')
  return {
    ranked,
    inNotGraded: [...submitted].filter(u => !tally.has(u)).sort(byName),
    notIn: players.map(p => p.id).filter(u => !submitted.has(u)).sort(byName),
    poolWins, poolLosses, poolPushes,
    submittedCount: submitted.size,
  }
}

export function payoutProjection(rows: StandingRow[], prizes: number[]): { startRank: number; members: StandingRow[]; payoutEach: number }[] {
  const ranked = rows.filter(r => r.rank !== null).sort((a, b) => a.rank! - b.rank!)
  const groups: { startRank: number; members: StandingRow[]; payoutEach: number }[] = []
  for (const r of ranked) {
    const last = groups[groups.length - 1]
    if (last && last.startRank === r.rank) last.members.push(r)
    else {
      if (r.rank! > prizes.length) break
      groups.push({ startRank: r.rank!, members: [r], payoutEach: 0 })
    }
  }
  for (const g of groups) {
    const pot = prizes.slice(g.startRank - 1, g.startRank - 1 + g.members.length).reduce((s, x) => s + x, 0)
    g.payoutEach = pot / g.members.length
  }
  return groups
}

export function dflWatch(rows: StandingRow[]): { eligible: StandingRow[]; ineligibleCount: number } {
  const eligible = rows.filter(r => r.missedWeeks === 0 && r.graded > 0)
    .sort((a, b) => a.points - b.points || b.losses - a.losses)
  return { eligible: eligible.slice(0, 3), ineligibleCount: rows.filter(r => r.missedWeeks > 0).length }
}

export interface WeeklyWinner { userId: string; wins: number; losses: number; pushes: number; points: number; guess: number | null; off: number | null }

export function weeklyWinnerList(args: {
  weeks: SeasonWeek[]; games: WeekGame[]; picks: SeasonPick[]; entries: { user_id: string; week_id: string; tiebreaker_guess: number | null }[]; prize: number
}): { weekNumber: number; snfTotal: number | null; winners: WeeklyWinner[]; each: number }[] {
  const { weeks, games, picks, entries, prize } = args
  const graded = gradedWeekIds(weeks, games)
  const out = []
  for (const w of [...weeks].sort((a, b) => b.week_number - a.week_number)) {
    if (!graded.has(w.id)) continue
    const weekGames = games.filter(g => g.week_id === w.id)
    const tb = pickTiebreakerGame(weekGames)
    const total = tb && tb.home_score !== null && tb.away_score !== null ? tb.home_score + tb.away_score : null
    const gameById = new Map(weekGames.map(g => [g.id, g]))
    const tally = new Map<string, WeeklyWinner>()
    for (const p of picks) {
      if (p.week_id !== w.id) continue
      const res = liveResult(p, gameById.get(p.game_id))
      if (!res) continue
      const guess = entries.find(e => e.user_id === p.user_id && e.week_id === w.id)?.tiebreaker_guess ?? null
      const row = tally.get(p.user_id) ?? { userId: p.user_id, wins: 0, losses: 0, pushes: 0, points: 0, guess, off: guess !== null && total !== null ? Math.abs(guess - total) : null }
      if (res === 'win') row.wins++; else if (res === 'loss') row.losses++; else row.pushes++
      row.points = row.wins + 0.5 * row.pushes
      tally.set(p.user_id, row)
    }
    if (tally.size === 0) continue
    const ids = weeklyWinners([...tally.values()].map(r => ({ userId: r.userId, points: r.points, tiebreakerGuess: r.guess })), total)
    const winners = ids.map(id => tally.get(id)!)
    out.push({ weekNumber: w.week_number, snfTotal: total, winners, each: winners.length ? prize / winners.length : 0 })
  }
  return out
}
