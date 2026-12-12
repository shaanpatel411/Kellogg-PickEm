import { describe, it, expect } from 'vitest'
import scoreboard from './__fixtures__/scoreboard-week13.json'
import summary from './__fixtures__/summary-kc-lar.json'
import { normalizeEspnTeam, parseScoreboard, parseClosingLine } from './results'

describe('normalizeEspnTeam', () => {
  it('maps ESPN WSH to our WAS', () => {
    expect(normalizeEspnTeam('WSH')).toBe('WAS')
  })
  it('passes through codes that already match', () => {
    expect(normalizeEspnTeam('KC')).toBe('KC')
  })
})

describe('parseScoreboard', () => {
  const results = parseScoreboard(scoreboard)

  it('parses a final game with home/away, scores, period and kickoff', () => {
    const kcLar = results.find(r => r.eventId === '401873096')!
    expect(kcLar).toMatchObject({
      homeTeam: 'LAR',
      awayTeam: 'KC',
      status: 'final',
      homeScore: 10,
      awayScore: 17,
      period: 4,
      broadcastNetwork: 'Prime Video',
    })
    expect(new Date(kcLar.kickoffTime).toISOString()).toBe('2026-12-04T01:15:00.000Z')
  })

  it('normalizes ESPN abbreviations inside events', () => {
    const wsh = results.find(r => r.eventId === '401873102')!
    expect(wsh.awayTeam).toBe('WAS')
  })

  it('maps an in-progress game with its clock', () => {
    const live = results.find(r => r.eventId === '401873098')!
    expect(live.status).toBe('in_progress')
    expect(live.period).toBe(3)
    expect(live.clock).toBe('7:42')
    expect(live.homeScore).toBe(12)
  })

  it('maps a scheduled game with null scores', () => {
    const pre = results.find(r => r.eventId === '999000001')!
    expect(pre.status).toBe('scheduled')
    expect(pre.homeScore).toBeNull()
    expect(pre.awayScore).toBeNull()
  })

  it('returns [] for a payload with no events', () => {
    expect(parseScoreboard({})).toEqual([])
  })
})

describe('parseClosingLine', () => {
  it('reads the home spread and total from pickcenter', () => {
    expect(parseClosingLine(summary)).toEqual({ homeSpread: 1.5, overUnder: 43.5 })
  })
  it('returns null when pickcenter is empty', () => {
    expect(parseClosingLine({ pickcenter: [] })).toBeNull()
  })
  it('returns null when pickcenter is missing', () => {
    expect(parseClosingLine({})).toBeNull()
  })
  it('returns null when the spread is missing', () => {
    expect(parseClosingLine({ pickcenter: [{ overUnder: 40 }] })).toBeNull()
  })
})
