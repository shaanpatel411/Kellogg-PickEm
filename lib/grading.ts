// Pick grading against the spread. Spreads are stored from the HOME team's
// perspective (negative = home favored), matching games.spread and
// picks.spread_at_pick_time.

export type PickResult = 'win' | 'loss' | 'push'

export function gradePick(input: {
  pickedTeam: string
  homeTeam: string
  homeSpread: number
  homeScore: number
  awayScore: number
}): PickResult {
  const homeCoverMargin = input.homeScore - input.awayScore + input.homeSpread
  if (homeCoverMargin === 0) return 'push'
  const homeCovered = homeCoverMargin > 0
  const pickedHome = input.pickedTeam === input.homeTeam
  return homeCovered === pickedHome ? 'win' : 'loss'
}

export function pointsFor(result: PickResult | 'pending'): number {
  if (result === 'win') return 1
  if (result === 'push') return 0.5
  return 0
}

export interface EntryScore {
  userId: string
  points: number
  tiebreakerGuess: number | null
}

// Most points wins. Among the top scorers, the closest tiebreaker guess to the
// actual total wins; exact ties (or no actual total yet) share the win.
export function weeklyWinners(entries: EntryScore[], tiebreakerActualTotal: number | null): string[] {
  if (entries.length === 0) return []
  const top = Math.max(...entries.map(e => e.points))
  const leaders = entries.filter(e => e.points === top)
  if (tiebreakerActualTotal === null) return leaders.map(e => e.userId)

  const distance = (e: EntryScore) =>
    e.tiebreakerGuess === null ? Infinity : Math.abs(e.tiebreakerGuess - tiebreakerActualTotal)
  const best = Math.min(...leaders.map(distance))
  return leaders.filter(e => distance(e) === best).map(e => e.userId)
}

// The week's tiebreaker is the Sunday Night Football total; weeks without one
// (e.g. week 18) use the week's last game by kickoff.
export function pickTiebreakerGame<G extends { kickoff_slot: string | null; kickoff_time: string }>(
  games: G[]
): G | null {
  if (games.length === 0) return null
  const snf = games.find(g => g.kickoff_slot === 'sun_night')
  if (snf) return snf
  return games.reduce((latest, g) =>
    new Date(g.kickoff_time).getTime() > new Date(latest.kickoff_time).getTime() ? g : latest
  )
}
