import { describe, it, expect } from 'vitest'
import {
  teamRecords, splitRecords, coverMargin, skillLuck, streaks, bestCall, people, chase, simulateFinish,
  heroPill, seasonHeroStyle, headToHead,
} from './mySeason'
import { divisionOf } from '@/lib/teams'
import type { SeasonPick, StandingRow } from './season'
import type { WeekGame } from './useWeek'

function g(id: string, home: string, away: string, spread: number, hs: number, as: number, slot = 'sun_early', kickoff = '2026-10-04T17:00:00Z'): WeekGame {
  return { id, week_id: 'w1', home_team: home, away_team: away, spread, over_under: 44, kickoff_time: kickoff, kickoff_slot: slot, broadcast_network: null, status: 'final', home_score: hs, away_score: as, period: 4, clock: null }
}
const p = (user: string, game: string, team: string, result: SeasonPick['result'], week = 'w1'): SeasonPick => ({ user_id: user, week_id: week, game_id: game, picked_team: team, result })

// CHI@GB (division, SNF): GB -3, GB 24-20 → GB covers by 1 (hook)
// KC@LAR: LAR +1.5, KC 17-10 → KC covers by 5.5
// MIA@BUF: BUF -7, BUF 27-20 → push
const games = new Map([
  ['a', g('a', 'GB', 'CHI', -3, 24, 20, 'sun_night')],
  ['b', g('b', 'LAR', 'KC', 1.5, 10, 17)],
  ['c', g('c', 'BUF', 'MIA', -7, 27, 20)],
])

describe('divisionOf', () => {
  it('knows NFL divisions', () => {
    expect(divisionOf('GB')).toBe('NFC North')
    expect(divisionOf('CHI')).toBe(divisionOf('DET'))
    expect(divisionOf('KC')).toBe('AFC West')
  })
})

describe('coverMargin', () => {
  it('is positive when the pick beats the number', () => {
    expect(coverMargin(p('me', 'a', 'GB', 'win'), games.get('a')!)).toBe(1)
    expect(coverMargin(p('me', 'a', 'CHI', 'loss'), games.get('a')!)).toBe(-1)
    expect(coverMargin(p('me', 'b', 'KC', 'win'), games.get('b')!)).toBe(5.5)
  })
})

describe('teamRecords', () => {
  const mine = [p('me', 'a', 'GB', 'win'), p('me', 'b', 'LAR', 'loss'), p('me', 'c', 'BUF', 'push')]
  it('counts teams you backed', () => {
    const backed = teamRecords(mine, games, 'backed')
    expect(backed.find(t => t.team === 'GB')).toMatchObject({ count: 1, w: 1, l: 0, p: 0 })
    expect(backed.find(t => t.team === 'LAR')).toMatchObject({ w: 0, l: 1 })
  })
  it('counts teams you faded (the opponent)', () => {
    const faded = teamRecords(mine, games, 'faded')
    expect(faded.find(t => t.team === 'CHI')).toMatchObject({ count: 1, w: 1 })
    expect(faded.map(t => t.team).sort()).toEqual(['CHI', 'KC', 'MIA'])
  })
})

describe('splitRecords', () => {
  it('classifies favorites, dogs, home, away, primetime and division', () => {
    const s = splitRecords([p('me', 'a', 'GB', 'win'), p('me', 'b', 'KC', 'win'), p('me', 'c', 'MIA', 'push')], games)
    expect(s.favorites).toEqual({ w: 2, l: 0, p: 0 }) // GB -3, KC -1.5
    expect(s.underdogs).toEqual({ w: 0, l: 0, p: 1 }) // MIA +7
    expect(s.home).toEqual({ w: 1, l: 0, p: 0 })
    expect(s.away).toEqual({ w: 1, l: 0, p: 1 })
    expect(s.primetime).toEqual({ w: 1, l: 0, p: 0 })
    expect(s.division).toEqual({ w: 1, l: 0, p: 1 }) // CHI@GB, MIA@BUF
  })
})

describe('skillLuck', () => {
  it('counts hook results and crowd agreement', () => {
    const all = [
      p('me', 'a', 'GB', 'win'), p('x', 'a', 'GB', 'win'), p('y', 'a', 'CHI', 'loss'),
      p('me', 'b', 'LAR', 'loss'), p('x', 'b', 'KC', 'win'), p('y', 'b', 'KC', 'win'),
    ]
    const s = skillLuck({ me: 'me', allPicks: all, games, editsPoints: [] })
    expect(s.hookWon).toBe(1)
    expect(s.hookLost).toBe(0)
    expect(s.withCrowd).toEqual({ w: 1, l: 0, p: 0 })
    expect(s.againstCrowd).toEqual({ w: 0, l: 1, p: 0 })
    expect(s.avgCover).toBeCloseTo((1 + -5.5) / 2)
  })
  it('summarizes edits', () => {
    expect(skillLuck({ me: 'me', allPicks: [], games, editsPoints: [{ first: 3, final: 2 }, { first: 2, final: 2 }] }).edits).toEqual({ weeks: 2, delta: -1 })
  })
})

describe('streaks', () => {
  it('finds the current and best cover streaks, ignoring pushes', () => {
    const r = ['win', 'win', 'win', 'loss', 'win', 'push', 'win'] as const
    expect(streaks([...r])).toEqual({ current: 2, best: 3 })
  })
})

describe('bestCall', () => {
  it('picks your winning pick with the fewest takers', () => {
    const all = [p('me', 'a', 'GB', 'win'), p('x', 'a', 'GB', 'win'), p('me', 'b', 'KC', 'win'), p('me', 'c', 'MIA', 'push')]
    expect(bestCall('me', all, games)).toMatchObject({ team: 'KC', takers: 1 })
  })
})

describe('people', () => {
  it('finds your twin and nemesis', () => {
    const all = [
      p('me', 'a', 'GB', 'win'), p('me', 'b', 'KC', 'win'), p('me', 'c', 'BUF', 'push'),
      p('twin', 'a', 'GB', 'win'), p('twin', 'b', 'KC', 'win'),
      p('nem', 'a', 'CHI', 'loss'), p('nem', 'b', 'LAR', 'loss'), p('nem', 'c', 'MIA', 'push'),
    ]
    const r = people('me', all)
    expect(r.twin).toMatchObject({ userId: 'twin', same: 2 })
    expect(r.nemesis).toMatchObject({ userId: 'nem', opposite: 3, youWon: 2 })
  })
})

describe('headToHead', () => {
  it('compares shared and split picks', () => {
    const all = [p('me', 'a', 'GB', 'win'), p('me', 'b', 'KC', 'win'), p('them', 'a', 'GB', 'win'), p('them', 'b', 'LAR', 'loss')]
    const h = headToHead('me', 'them', all)
    expect(h.same).toBe(1)
    expect(h.split).toBe(1)
    expect(h.splitWonByMe).toBe(1)
  })
})

const row = (userId: string, points: number, rank: number): StandingRow => ({ userId, points, rank, wins: points, losses: 0, pushes: 0, missedWeeks: 0, graded: 10 })

describe('chase', () => {
  const rows = [row('a', 42, 1), row('b', 40, 2), row('c', 39, 3), row('d', 38, 4), row('e', 37.5, 5), row('f', 30, 6), row('me', 25.5, 7)]
  it('measures distance to the money and to first', () => {
    const c = chase({ rows, me: 'me', paidPlaces: 5, weeksGraded: 13, totalWeeks: 18, picksPerWeek: 5 })!
    expect(c.kind).toBe('chasing')
    expect(c.toMoney).toBe(12)
    expect(c.toFirst).toBe(16.5)
  })
  it('flags spoiler season when the money is out of reach', () => {
    const c = chase({ rows, me: 'me', paidPlaces: 5, weeksGraded: 13, totalWeeks: 18, picksPerWeek: 5 })!
    expect(c.neededPerWeek).toBeGreaterThan(5)
    expect(c.spoiler).toBe(true)
    expect(c.topHalfPerWeek).toBeGreaterThan(0)
  })
  it('reports the lead when you are first', () => {
    expect(chase({ rows, me: 'a', paidPlaces: 5, weeksGraded: 13, totalWeeks: 18, picksPerWeek: 5 })).toMatchObject({ kind: 'leading', cushion: 2 })
  })
})

describe('simulateFinish', () => {
  const rows = Array.from({ length: 20 }, (_, i) => row(`u${i}`, 45 - i * 1.5, i + 1))
  const rates = new Map(rows.map((r, i) => [r.userId, 0.65 - i * 0.015]))
  it('is deterministic', () => {
    const a = simulateFinish({ rows, coverRates: rates, me: 'u0', weeksLeft: 5, picksPerWeek: 5, paidPlaces: 5, runs: 500 })
    const b = simulateFinish({ rows, coverRates: rates, me: 'u0', weeksLeft: 5, picksPerWeek: 5, paidPlaces: 5, runs: 500 })
    expect(a).toEqual(b)
  })
  it('favors the leader and buries last place', () => {
    expect(simulateFinish({ rows, coverRates: rates, me: 'u0', weeksLeft: 5, picksPerWeek: 5, paidPlaces: 5, runs: 500 }).cashPct).toBeGreaterThan(80)
    expect(simulateFinish({ rows, coverRates: rates, me: 'u19', weeksLeft: 5, picksPerWeek: 5, paidPlaces: 5, runs: 500 }).cashPct).toBeLessThan(1)
  })
})

describe('hero helpers', () => {
  it('labels recent form', () => {
    expect(heroPill([5, 4])).toBe('On a heater')
    expect(heroPill([3, 3])).toBe('Rolling')
    expect(heroPill([2, 2])).toBe('Steady')
    expect(heroPill([1, 2])).toBe('Grinding')
  })
  it('colors the season card by net record per week', () => {
    expect(seasonHeroStyle(40, 25, 13).gradient).toContain('#266C3A')
    expect(seasonHeroStyle(25, 39, 13).gradient).toContain('#6B2626')
    expect(seasonHeroStyle(30, 30, 13).gradient).toContain('#8A6220')
  })
})
