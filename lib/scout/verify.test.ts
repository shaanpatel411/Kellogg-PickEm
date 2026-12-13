import { describe, it, expect } from 'vitest'
import { verify, computePull, lineFacts } from './verify'
import { fixtureBundle } from './fixtures'
import type { ProposedSignal } from './types'

const L1 = 'line:2026-12-12T12:00:00Z'
const L2 = 'line:2026-12-12T18:00:00Z'
const INJ = 'inj:GB:jordan-love:2026-12-12T15:00:00Z'
const seen = new Set([L1, L2, INJ, 'news:101', 'res:SF:14', 'res:SF:13', 'res:SF:12', 'res:GB:13'])

const move: ProposedSignal = {
  kind: 'line_move', title: 'Line moved toward SF', detail: 'GB +3 to +4.', direction: 'toward_away',
  evidence: [L1, L2], claims: { moved_points: 1, move_time: '2026-12-12T18:00:00Z' },
}
const injury: ProposedSignal = {
  kind: 'injury', title: 'Packers QB is questionable', detail: 'Love limited all week.', direction: 'toward_away',
  evidence: [INJ, L2], claims: { event_time: '2026-12-12T15:00:00Z', move_time: '2026-12-12T18:00:00Z' },
}
const run = (s: ProposedSignal, b = fixtureBundle()) => verify({ status: 'explained', signals: [s] }, b, seen)

describe('verify', () => {
  it('keeps a well-supported line move and injury', () => {
    const r = verify({ status: 'explained', signals: [move, injury] }, fixtureBundle(), seen)
    expect(r.kept.map(s => s.title)).toEqual([move.title, injury.title])
    expect(r.decisions.every(d => d.kept)).toBe(true)
  })

  it('drops a signal citing evidence the agent was never shown', () => {
    const r = run({ ...injury, evidence: ['inj:GB:aaron-jones:2026-12-12T10:00:00Z'] })
    expect(r.kept).toEqual([])
    expect(r.decisions[0].reason).toMatch(/^evidence/)
  })

  it('drops a move whose size is off by more than a quarter point', () => {
    expect(run({ ...move, claims: { moved_points: 1.5 } }).decisions[0].reason).toMatch(/^numbers/)
    expect(run({ ...move, claims: { moved_points: 1.25 } }).kept).toHaveLength(1)
  })

  it('drops an injury whose status we never saw change (ESPN\'s updated time is only a refresh)', () => {
    const b = fixtureBundle()
    b.injuries[0].prevStatus = null
    expect(run(injury, b).decisions[0].reason).toMatch(/^timing: .*never saw/)
    expect(run({ ...injury, direction: 'priced_in', evidence: [INJ, L1] }, b).decisions[0].reason).toMatch(/^timing: .*never saw/)
  })

  it('drops a cause that happened after the move it claims to explain', () => {
    const late = 'inj:GB:jordan-love:2026-12-12T19:00:00Z'
    const r = verify({ status: 'explained', signals: [{ ...injury, evidence: [late, L2] }] }, fixtureBundle(), new Set([...seen, late]))
    expect(r.kept).toEqual([])
    expect(r.decisions[0].reason).toMatch(/^timing/)
  })

  it('keeps priced-in news that broke after the move, or within 30 minutes of it', () => {
    const after = { ...injury, kind: 'news' as const, direction: 'priced_in' as const, evidence: ['news:101', L1] }
    expect(run(after).kept).toHaveLength(1) // move 12:00, news 16:00
    const before = { ...after, evidence: ['news:101', L2] } // news 16:00, move 18:00 → it pushed the line, not priced in
    expect(run(before).decisions[0].reason).toMatch(/^timing/)
  })

  it('drops a line move whose direction contradicts the actual move', () => {
    expect(run({ ...move, direction: 'toward_home' }).decisions[0].reason).toMatch(/^direction/)
  })

  it('drops a line move citing fewer than two readings', () => {
    expect(run({ ...move, evidence: [L2], claims: {} }).decisions[0].reason).toMatch(/^direction/)
  })

})

describe('verify: recent results (labeled Likely)', () => {
  // SF beat SEA 31-10 as 3-point favorites (beat the spread by 18); that game ended
  // Sat 16:30, between the 12:00 and 18:00 readings, and the line moved toward SF.
  const result: ProposedSignal = {
    kind: 'result', title: 'SF beat SEA 31-10', detail: 'SF won by 21 as 3-point favorites.', direction: 'toward_away',
    evidence: ['res:SF:14', L1, L2], claims: { event_time: '2026-12-12T16:30:00Z', move_time: '2026-12-12T18:00:00Z' },
  }
  const reason = (s: ProposedSignal) => run(s).decisions[0].reason

  it('keeps a recent, decisive result that ended between the readings and matches the move', () => {
    expect(run(result).kept).toHaveLength(1)
  })

  it('drops a result pointed at the wrong team', () => {
    expect(reason({ ...result, direction: 'toward_home' })).toMatch(/^direction/)
  })

  it('drops a result when the cited readings moved the other way', () => {
    const b = fixtureBundle()
    b.snapshots = b.snapshots.map(x => ({ ...x, home_spread: x.captured_at === '2026-12-12T18:00:00Z' ? 2 : x.home_spread }))
    expect(run(result, b).decisions[0].reason).toMatch(/^direction/)
  })

  it('drops a result from a game that ended after the move', () => {
    const b = fixtureBundle()
    b.results[0] = { ...b.results[0], endedAt: '2026-12-12T19:00:00Z' }
    expect(run(result, b).decisions[0].reason).toMatch(/^timing/)
  })

  it('drops a result our first reading already reflected', () => {
    const gb: ProposedSignal = { ...result, title: 'GB lost to DET 34-14', detail: 'GB lost by 20 as 3-point underdogs.', evidence: ['res:GB:13', L1, L2] }
    expect(reason(gb)).toMatch(/^timing/)
  })

  it('drops a result that beat or missed the spread by under 3', () => {
    expect(reason({ ...result, title: 'SF lost at LAR', detail: 'SF lost 24-20.', direction: 'toward_home', evidence: ['res:SF:13', L1, L2] })).toMatch(/^result/)
  })

  it('drops a result older than the team\'s two most recent games', () => {
    expect(reason({ ...result, title: 'SF beat ARI', detail: 'SF won 27-17.', evidence: ['res:SF:12', L1, L2] })).toMatch(/^result/)
  })

  it('never treats a result as priced in', () => {
    expect(reason({ ...result, direction: 'priced_in' })).toMatch(/^direction/)
  })

  it('needs a cited result and two line readings', () => {
    expect(reason({ ...result, evidence: [L1, L2] })).toMatch(/^result/)
    expect(reason({ ...result, evidence: ['res:SF:14', L2] })).toMatch(/^direction/)
  })

  it('drops a result whose copy carries a number the game did not have', () => {
    expect(reason({ ...result, detail: 'SF won by 24 as 3-point favorites.' })).toMatch(/^numbers/)
  })
})

describe('computePull', () => {
  it('counts causes by direction and leans toward the side with more', () => {
    const s = (direction: ProposedSignal['direction'], kind: ProposedSignal['kind'] = 'injury'): ProposedSignal =>
      ({ kind, title: 't', detail: 'd', direction, evidence: ['x'] })
    const p = computePull([s('toward_home'), s('toward_home'), s('toward_away'), s('priced_in'), s('toward_away', 'line_move')])
    expect(p).toEqual({ home: 2, away: 1, pricedIn: 1, lean: 1 / 3 })
  })
  it('is neutral with nothing kept', () => expect(computePull([])).toEqual({ home: 0, away: 0, pricedIn: 0, lean: 0 }))
})

describe('lineFacts: what to watch (context when nothing explains the line)', () => {
  it('gives each team\'s last result, away team first', () => {
    const w = lineFacts(fixtureBundle(), []).watch!
    expect(w.results).toEqual([
      { team: 'SF', opponent: 'SEA', home: true, score: 31, oppScore: 10, cover: 18 },
      { team: 'GB', opponent: 'DET', home: false, score: 14, oppScore: 34, cover: -17 },
    ])
  })

  it('lists the injury report: QB, then skill positions, then the rest; most serious first; 3 per team', () => {
    const b = fixtureBundle()
    b.injuries = [
      { team: 'GB', player: 'A Guard', position: 'G', status: 'Out', prevStatus: null, updated: '2026-12-13T19:00Z' },
      { team: 'GB', player: 'Jordan Love', position: 'QB', status: 'Questionable', prevStatus: null, updated: '2026-12-13T19:00Z' },
      { team: 'GB', player: 'A Receiver', position: 'WR', status: 'Doubtful', prevStatus: null, updated: '2026-12-13T19:00Z' },
      { team: 'GB', player: 'A Linebacker', position: 'LB', status: 'Out', prevStatus: null, updated: '2026-12-13T19:00Z' },
      { team: 'GB', player: 'Fine Guy', position: 'TE', status: 'Active', prevStatus: null, updated: '2026-12-13T19:00Z' },
      { team: 'SF', player: 'Kurtis Rourke', position: 'QB', status: 'Out', prevStatus: null, updated: '2026-12-13T20:32Z' },
    ]
    expect(lineFacts(b, []).watch!.injuries.map(i => `${i.team} ${i.position} ${i.player} ${i.status}`)).toEqual([
      'SF QB Kurtis Rourke Out',
      'GB QB Jordan Love Questionable',
      'GB WR A Receiver Doubtful',
      'GB G A Guard Out',
    ])
  })

  it('says since when the line has been steady, only if it has not moved', () => {
    expect(lineFacts(fixtureBundle(), []).watch!.steadySince).toBeNull() // 3 → 4
    const b = fixtureBundle()
    b.snapshots = b.snapshots.map(x => ({ ...x, home_spread: 3 }))
    expect(lineFacts(b, []).watch!.steadySince).toBe('2026-12-12T12:00:00Z')
  })
})

describe('lineFacts', () => {
  it('summarises market, our first reading as the open, agreement, key crossings and the biggest mover', () => {
    const f = lineFacts(fixtureBundle(), [move, injury])
    expect(f).toMatchObject({ pool: 3, market: 4, opened: { spread: 3, at: '2026-12-12T12:00:00Z' }, booksAgree: 3, books: 3, crossed: [] })
    expect(f.biggestMover).toEqual({ day: 'Sat', points: 1, cause: 'Packers QB is questionable' })
  })
  it('flags a key-number crossing between the pool line and the market', () => {
    const b = fixtureBundle()
    b.game.pool = 2.5
    expect(lineFacts(b, []).crossed).toEqual([3])
  })
  it('copes with no pool line and fewer than two books', () => {
    const f = lineFacts(fixtureBundle({ snapshots: [{ captured_at: '2026-12-12T12:00:00Z', book: 'dk', home_spread: 3 }] }), [])
    expect(f.market).toBeNull()
    expect(f.crossed).toEqual([])
    const g = fixtureBundle()
    g.game.pool = null
    g.snapshots = g.snapshots.map(x => ({ ...x, home_spread: x.captured_at === '2026-12-12T12:00:00Z' ? 2.5 : x.home_spread }))
    expect(lineFacts(g, []).crossed).toEqual([3]) // first reading 2.5 → market 4
  })
})
