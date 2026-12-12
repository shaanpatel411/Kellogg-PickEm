import { describe, it, expect } from 'vitest'
import {
  seasonPulse, coverLeaders, coldestWhenWrong, heatMap, teamPopularity, hiveMind, contrarianIndex,
  primetimePulse, divisionBreakdown, tiebreakerOracle, badBeat, pleaseStop, editVerdicts,
} from './poolStats'
import type { SeasonPick } from './season'
import type { WeekGame } from './useWeek'

const wk = [{ id: 'w1', week_number: 1 }, { id: 'w2', week_number: 2 }]
function g(id: string, week: string, home: string, away: string, spread: number, hs: number, as: number, slot = 'sun_early'): WeekGame {
  return { id, week_id: week, home_team: home, away_team: away, spread, over_under: 44, kickoff_time: `2026-10-0${week === 'w1' ? 4 : 11}T17:00:00Z`, kickoff_slot: slot, broadcast_network: null, status: 'final', home_score: hs, away_score: as, period: 4, clock: null }
}
const p = (u: string, game: WeekGame, team: string, result: SeasonPick['result']): SeasonPick => ({ user_id: u, week_id: game.week_id, game_id: game.id, picked_team: team, result })

// w1: GB -3 wins 24-20 (GB covers by 1); KC@LAR LAR +1.5, KC 17-10 (KC covers by 5.5)
const a1 = g('a1', 'w1', 'GB', 'CHI', -3, 24, 20, 'sun_night')
const b1 = g('b1', 'w1', 'LAR', 'KC', 1.5, 10, 17, 'thu_night')
// w2: DET -7 wins 30-10 (covers by 13); MIA@BUF BUF -7 27-20 push
const a2 = g('a2', 'w2', 'DET', 'MIN', -7, 30, 10, 'mon_night')
const b2 = g('b2', 'w2', 'BUF', 'MIA', -7, 27, 20)
const games = [a1, b1, a2, b2]

const picks: SeasonPick[] = [
  p('u1', a1, 'GB', 'win'), p('u1', b1, 'KC', 'win'), p('u1', a2, 'DET', 'win'), p('u1', b2, 'BUF', 'push'),
  p('u2', a1, 'CHI', 'loss'), p('u2', b1, 'LAR', 'loss'), p('u2', a2, 'MIN', 'loss'), p('u2', b2, 'MIA', 'push'),
  p('u3', a1, 'GB', 'win'), p('u3', b1, 'KC', 'win'), p('u3', a2, 'DET', 'win'), p('u3', b2, 'BUF', 'push'),
]

describe('seasonPulse', () => {
  it('computes the pool cover rate per week with pushes excluded', () => {
    const s = seasonPulse(wk, games, picks, 'u1')
    expect(s.weeks[0]).toMatchObject({ weekNumber: 1, w: 4, l: 2, p: 0, pct: 67, mine: 100 })
    expect(s.overall).toBe(Math.round((6 / 9) * 100))
    expect(s.best.weekNumber).toBe(1)
  })
})

describe('coverLeaders / coldestWhenWrong', () => {
  it('ranks by average cover margin', () => {
    const c = coverLeaders(games, picks)
    expect(c[0].userId).not.toBe('u2')
    expect(c.find(r => r.userId === 'u2')!.avg).toBeLessThan(0)
  })
  it('ranks the coldest losers among those with 3+ losses', () => {
    const c = coldestWhenWrong(games, picks)
    expect(c.map(r => r.userId)).toEqual(['u2'])
    expect(c[0].avg).toBeLessThan(0)
  })
})

describe('heatMap', () => {
  it('counts perfect and disaster weeks', () => {
    const h = heatMap(wk, games, picks, 2)
    expect(h.perfects.get('u1')).toBe(1) // w1 2-0
    expect(h.disasters.get('u2')).toBe(1) // w1 0-2
    expect(h.totalPerfects).toBe(2)
    expect(h.totalDisasters).toBe(1)
  })
})

describe('teamPopularity', () => {
  it('counts how often each team was picked and its ATS record', () => {
    const t = teamPopularity(picks)
    expect(t.find(x => x.team === 'GB')).toMatchObject({ count: 2, w: 2, l: 0 })
  })
})

describe('hiveMind', () => {
  it('finds games where the pool piled onto one side', () => {
    const h = hiveMind(wk, games, picks, { minPicks: 3, share: 0.6 })
    expect(h.games.map(x => x.team)).toContain('GB')
    expect(h.record.w).toBeGreaterThan(0)
  })
})

describe('contrarianIndex', () => {
  it('measures crowd agreement and win rate per player', () => {
    const c = contrarianIndex(picks)
    expect(c.find(r => r.userId === 'u2')!.agreement).toBe(0)
    expect(c.find(r => r.userId === 'u1')!.agreement).toBe(1)
  })
})

describe('primetimePulse', () => {
  it('splits pool cover rate by TNF / SNF / MNF', () => {
    const pt = primetimePulse(games, picks)
    expect(pt.slots.find(s => s.slot === 'SNF')).toMatchObject({ w: 2, decided: 3 })
    expect(pt.king?.userId).toBe('u1')
  })
})

describe('divisionBreakdown', () => {
  it('records the pool backing each division', () => {
    const d = divisionBreakdown(picks, games)
    expect(d.divisions.find(x => x.division === 'NFC North')).toMatchObject({ w: 4, l: 2 })
    expect(d.rivals.w + d.rivals.l).toBeGreaterThan(0)
  })
})

describe('tiebreakerOracle', () => {
  it('averages points off the SNF total', () => {
    const entries = [{ user_id: 'u1', week_id: 'w1', tiebreaker_guess: 40 }, { user_id: 'u2', week_id: 'w1', tiebreaker_guess: 50 }]
    const o = tiebreakerOracle(wk, games, picks, entries)
    expect(o[0]).toMatchObject({ userId: 'u1', avgOff: 4, closest: 4 })
  })
})

describe('badBeat', () => {
  it('finds the losing side that missed the number by the least and took the most people down', () => {
    const b = badBeat(wk.slice(0, 1), games, picks)!
    expect(b.team).toBe('CHI')
    expect(b.missedBy).toBe(1)
    expect(b.victims).toEqual(['u2'])
  })
})

describe('pleaseStop', () => {
  it('finds a player who keeps backing a team that keeps losing', () => {
    const lose = (w: string, i: number) => g(`x${i}`, w, 'LAC', 'TB', -3, 10, 20)
    const xs = [lose('w1', 1), lose('w2', 2), { ...lose('w2', 3), week_id: 'w3' }]
    const ws = [...wk, { id: 'w3', week_number: 3 }]
    const ps = xs.map(x => p('fan', x, 'LAC', 'loss'))
    const r = pleaseStop(ws, xs, ps)
    expect(r[0]).toMatchObject({ userId: 'fan', team: 'LAC', streak: 3 })
  })
})

describe('editVerdicts', () => {
  it('names the overthinker, the save and the lateral movers', () => {
    const v = editVerdicts([
      { userId: 'a', first: 5, final: 4 }, { userId: 'b', first: 2, final: 4 }, { userId: 'c', first: 3, final: 3 },
    ])
    expect(v.overthinker).toMatchObject({ userId: 'a', delta: -1 })
    expect(v.save).toMatchObject({ userId: 'b', delta: 2 })
    expect(v.lateral.map(x => x.userId)).toEqual(['c'])
  })
})
