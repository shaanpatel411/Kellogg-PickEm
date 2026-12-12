import { describe, it, expect } from 'vitest'
import { standings, withMovement, weeklyBoard, payoutProjection, dflWatch, weeklyWinnerList, type SeasonPick, type StandingRow } from './season'
import type { WeekGame } from './useWeek'

function game(id: string, weekId: string, status: WeekGame['status'], extra: Partial<WeekGame> = {}): WeekGame {
  return {
    id, week_id: weekId, home_team: 'H', away_team: 'A', spread: -3, over_under: 44, kickoff_time: '2026-10-04T17:00:00Z',
    kickoff_slot: 'sun_early', broadcast_network: null, status, home_score: status === 'scheduled' ? null : 24,
    away_score: status === 'scheduled' ? null : 17, period: null, clock: null, ...extra,
  }
}
const pick = (user: string, week: string, g: string, team: string, result: SeasonPick['result']): SeasonPick =>
  ({ user_id: user, week_id: week, game_id: g, picked_team: team, result })

const players = [
  { id: 'a', name: 'Amy Ames', display_name: 'Amy' },
  { id: 'b', name: 'Ben Bo', display_name: 'Ben' },
  { id: 'c', name: 'Cal Cy', display_name: 'Cal' },
  { id: 'd', name: 'Dee Do', display_name: 'Dee' },
]
const weeks = [{ id: 'w1', week_number: 1 }, { id: 'w2', week_number: 2 }]
const games = [game('g1', 'w1', 'final'), game('g2', 'w1', 'final'), game('g3', 'w2', 'final')]

describe('standings (official)', () => {
  const picks = [
    pick('a', 'w1', 'g1', 'H', 'win'), pick('a', 'w1', 'g2', 'H', 'win'), pick('a', 'w2', 'g3', 'H', 'win'),
    pick('b', 'w1', 'g1', 'H', 'win'), pick('b', 'w1', 'g2', 'H', 'win'), pick('b', 'w2', 'g3', 'H', 'win'),
    pick('c', 'w1', 'g1', 'A', 'loss'), pick('c', 'w2', 'g3', 'H', 'push'),
  ]
  const rows = standings({ players, weeks, games, picks, required: 2, mode: 'official' })
  const by = (id: string) => rows.find(r => r.userId === id)!

  it('scores points and shares ranks for identical records', () => {
    expect(by('a')).toMatchObject({ wins: 3, losses: 0, pushes: 0, points: 3, rank: 1 })
    expect(by('b').rank).toBe(1)
    expect(by('c')).toMatchObject({ wins: 0, losses: 1, pushes: 1, points: 0.5, rank: 3 })
  })

  it('lists a player with no graded picks last and unranked', () => {
    expect(rows[rows.length - 1].userId).toBe('d')
    expect(by('d').rank).toBeNull()
  })

  it('counts a missed graded week as automatic losses', () => {
    const missed = standings({ players: players.slice(0, 1), weeks, games, picks: picks.filter(p => p.user_id === 'a' && p.week_id === 'w1'), required: 2, mode: 'official' })
    expect(missed[0]).toMatchObject({ wins: 2, losses: 2, missedWeeks: 1 })
  })

  it('does not count a missed week that is still in progress', () => {
    const live = [...games.slice(0, 2), game('g3', 'w2', 'in_progress')]
    const r = standings({ players: players.slice(0, 1), weeks, games: live, picks: picks.filter(p => p.user_id === 'a' && p.week_id === 'w1'), required: 2, mode: 'official' })
    expect(r[0]).toMatchObject({ losses: 0, missedWeeks: 0 })
  })
})

describe('standings (live)', () => {
  it('grades a started game at its current score', () => {
    const live = [game('g1', 'w1', 'in_progress', { home_score: 21, away_score: 3 })]
    const r = standings({ players: players.slice(0, 1), weeks: weeks.slice(0, 1), games: live, picks: [pick('a', 'w1', 'g1', 'H', 'pending')], required: 1, mode: 'live' })
    expect(r[0]).toMatchObject({ wins: 1, points: 1 })
  })
})

describe('withMovement', () => {
  it('reports places gained and null for newcomers', () => {
    const cur = [{ userId: 'a', rank: 1 }, { userId: 'b', rank: 2 }, { userId: 'n', rank: 3 }] as StandingRow[]
    const prev = [{ userId: 'a', rank: 3 }, { userId: 'b', rank: 1 }] as StandingRow[]
    const m = withMovement(cur, prev)
    expect(m.map(r => r.delta)).toEqual([2, -1, null])
  })
})

describe('weeklyBoard', () => {
  it('lists submitters as in-but-not-graded before any game is final', () => {
    const g = [game('x1', 'w9', 'scheduled')]
    const b = weeklyBoard({ weekId: 'w9', games: g, picks: [pick('a', 'w9', 'x1', 'H', 'pending')], entries: [{ user_id: 'a', week_id: 'w9' }], players })
    expect(b.ranked).toEqual([])
    expect(b.inNotGraded).toEqual(['a'])
    expect(b.notIn).toEqual(['b', 'c', 'd'])
    expect(b.submittedCount).toBe(1)
  })
  it('ranks graded entries and totals the pool record', () => {
    const p = [pick('a', 'w1', 'g1', 'H', 'win'), pick('a', 'w1', 'g2', 'H', 'loss'), pick('b', 'w1', 'g1', 'H', 'win'), pick('b', 'w1', 'g2', 'H', 'win')]
    const b = weeklyBoard({ weekId: 'w1', games, picks: p, entries: [{ user_id: 'a', week_id: 'w1' }, { user_id: 'b', week_id: 'w1' }], players })
    expect(b.ranked.map(r => r.userId)).toEqual(['b', 'a'])
    expect([b.poolWins, b.poolLosses, b.poolPushes]).toEqual([3, 1, 0])
  })
})

describe('payoutProjection', () => {
  it('splits combined prizes across a tie straddling the cutoff', () => {
    const rows = [1, 2, 3, 4, 4, 4, 7].map((rank, i) => ({ userId: `u${i}`, rank, points: 10 - rank, wins: 0, losses: 0, pushes: 0, missedWeeks: 0, graded: 1 }))
    const groups = payoutProjection(rows, [1000, 650, 450, 300, 200])
    expect(groups).toHaveLength(4)
    expect(groups[3]).toMatchObject({ startRank: 4, payoutEach: (300 + 200) / 3 })
    expect(groups[3].members).toHaveLength(3)
  })
})

describe('dflWatch', () => {
  it('ignores players who missed a week and counts them', () => {
    const rows: StandingRow[] = [
      { userId: 'top', rank: 1, points: 9, wins: 9, losses: 0, pushes: 0, missedWeeks: 0, graded: 9 },
      { userId: 'low', rank: 2, points: 2, wins: 2, losses: 7, pushes: 0, missedWeeks: 0, graded: 9 },
      { userId: 'skip', rank: 3, points: 1, wins: 1, losses: 8, pushes: 0, missedWeeks: 1, graded: 9 },
    ]
    const w = dflWatch(rows)
    expect(w.eligible[0].userId).toBe('low')
    expect(w.ineligibleCount).toBe(1)
  })
})

describe('weeklyWinnerList', () => {
  it('splits the pot between winners tied on points and tiebreaker distance', () => {
    const g = [game('g1', 'w1', 'final', { kickoff_slot: 'sun_night', home_score: 24, away_score: 20 })]
    const p = [pick('a', 'w1', 'g1', 'H', 'win'), pick('b', 'w1', 'g1', 'H', 'win'), pick('c', 'w1', 'g1', 'A', 'loss')]
    const e = [{ user_id: 'a', week_id: 'w1', tiebreaker_guess: 40 }, { user_id: 'b', week_id: 'w1', tiebreaker_guess: 48 }, { user_id: 'c', week_id: 'w1', tiebreaker_guess: 44 }]
    const list = weeklyWinnerList({ weeks: weeks.slice(0, 1), games: g, picks: p, entries: e, prize: 25 })
    expect(list[0].snfTotal).toBe(44)
    expect(list[0].winners.map(w => w.userId).sort()).toEqual(['a', 'b'])
    expect(list[0].each).toBe(12.5)
  })
  it('skips weeks that are still in progress', () => {
    const g = [game('g1', 'w1', 'in_progress')]
    expect(weeklyWinnerList({ weeks: weeks.slice(0, 1), games: g, picks: [], entries: [], prize: 25 })).toEqual([])
  })
})
