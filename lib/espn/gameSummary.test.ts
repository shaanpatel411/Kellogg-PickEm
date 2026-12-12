import { describe, it, expect } from 'vitest'
import finalJson from './__fixtures__/summary-final-trim.json'
import preJson from './__fixtures__/summary-pre-trim.json'
import { parseGameSummary } from './gameSummary'

describe('parseGameSummary', () => {
  const s = parseGameSummary(finalJson)

  it('reads state and the score', () => {
    expect(s.state).toBe('post')
    expect(s.homeScore).toBe(10)
    expect(s.awayScore).toBe(17)
  })

  it('builds the 8 Super Bob stat rows in order with numeric values', () => {
    expect(s.stats.map(r => r.label)).toEqual(['Total Yards', 'First Downs', 'Passing Yards', 'Rushing Yards', '3rd Down', 'Time of Poss.', 'Turnovers', 'Penalties'])
    const yards = s.stats[0]
    expect(yards.away).toBe('399')
    expect(yards.awayValue).toBe(399)
    expect(typeof yards.homeValue).toBe('number')
    const top = s.stats[5]
    expect(top.away).toBe('32:04')
    expect(top.awayValue).toBeCloseTo(32 + 4 / 60, 2)
  })

  it('lists drives newest first with their plays', () => {
    expect(s.drives.length).toBeGreaterThan(0)
    expect(s.drives[0].plays.length).toBeGreaterThan(0)
    expect(s.drives[0].plays[0].text.length).toBeGreaterThan(0)
    expect(s.drives[s.drives.length - 1].team).toBe('KC')
  })

  it('handles a game that has not started', () => {
    const pre = parseGameSummary(preJson)
    expect(pre.state).toBe('pre')
    expect(pre.stats).toEqual([])
    expect(pre.drives).toEqual([])
    expect(pre.homeScore).toBeNull()
  })

  it('survives a payload without a boxscore', () => {
    expect(parseGameSummary({ header: (finalJson as { header: unknown }).header }).stats).toEqual([])
  })
})
