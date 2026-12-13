import { describe, it, expect } from 'vitest'
import { runTool, TOOL_DEFS, lineSeries } from './tools'
import { fixtureBundle } from './fixtures'

describe('lineSeries', () => {
  it('groups book readings into one market median per capture time', () => {
    expect(lineSeries(fixtureBundle().snapshots)).toEqual([
      { at: '2026-12-12T12:00:00Z', market: 3, books: 3 },
      { at: '2026-12-12T18:00:00Z', market: 4, books: 3 },
    ])
  })
})

describe('runTool', () => {
  const b = fixtureBundle()

  it('get_line_history returns the series and current books; the opening line is our first reading', () => {
    const r = runTool(b, 'get_line_history', { game_id: 'g1' })
    expect(r.evidenceIds).toEqual(['line:2026-12-12T12:00:00Z', 'line:2026-12-12T18:00:00Z'])
    expect((r.content as { opening_home_line: unknown }).opening_home_line)
      .toEqual({ evidence_id: 'line:2026-12-12T12:00:00Z', home_line: 3, at: '2026-12-12T12:00:00Z' })
    const c = r.content as { pool_home_line: number; series: { evidence_id: string; market_home_line: number }[]; current_books: unknown[] }
    expect(c.pool_home_line).toBe(3)
    expect(c.series[1]).toMatchObject({ evidence_id: 'line:2026-12-12T18:00:00Z', market_home_line: 4 })
    expect(c.current_books).toHaveLength(3)
  })

  it('get_injuries filters to one team and carries the previous status', () => {
    const r = runTool(b, 'get_injuries', { team: 'SF' })
    expect(r.evidenceIds).toEqual(['inj:SF:deebo-samuel-sr:2026-12-11T20:00:00Z'])
    expect(r.content).toEqual([expect.objectContaining({ player: 'Deebo Samuel Sr.', status: 'Out', previous_status: 'Questionable' })])
  })

  it('get_news filters by team', () => {
    const r = runTool(b, 'get_news', { team: 'GB' })
    expect(r.evidenceIds).toEqual(['news:101'])
    expect(runTool(b, 'get_news', { team: 'SF' }).evidenceIds).toEqual([])
  })

  it('get_recent_results returns the last 3 games, newest first, with score, spread and end time', () => {
    const r = runTool(b, 'get_recent_results', { team: 'SF' })
    expect(r.evidenceIds).toEqual(['res:SF:14', 'res:SF:13', 'res:SF:12'])
    expect((r.content as unknown[])[0]).toEqual({
      evidence_id: 'res:SF:14', week: 14, opponent: 'SEA', home_or_away: 'home', result: 'W 31-10',
      team_line: -3, beat_spread_by: 18, ended_at: '2026-12-12T16:30:00Z',
    })
    expect(runTool(b, 'get_recent_results', { team: 'GB' }).evidenceIds).toEqual(['res:GB:13'])
  })

  it('get_game_context describes the matchup', () => {
    const r = runTool(b, 'get_game_context', { game_id: 'g1' })
    expect(r.evidenceIds).toEqual(['ctx:g1'])
    expect(r.content).toMatchObject({ home: 'GB', away: 'SF', venue: 'Lambeau Field' })
  })

  it('rejects a team outside this game', () => {
    expect(() => runTool(b, 'get_injuries', { team: 'NYJ' })).toThrow(/not in this game/)
  })

  it('rejects an unknown tool', () => {
    expect(() => runTool(b, 'get_weather', {})).toThrow(/unknown tool/)
  })
})

describe('TOOL_DEFS', () => {
  it('defines the five read tools plus submit_findings, all strict', () => {
    expect(TOOL_DEFS.map(t => t.name)).toEqual([
      'get_line_history', 'get_injuries', 'get_news', 'get_recent_results', 'get_game_context', 'submit_findings',
    ])
    for (const t of TOOL_DEFS) {
      expect(t.strict).toBe(true)
      expect((t.input_schema as { additionalProperties?: boolean }).additionalProperties).toBe(false)
    }
  })
})
