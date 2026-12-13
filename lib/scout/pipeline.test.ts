import { describe, it, expect } from 'vitest'
import { planRuns, runScout, alertMessage, type ScoutStore } from './pipeline'
import { fixtureBundle } from './fixtures'
import type { ReportRow } from './types'

describe('planRuns', () => {
  const c = (gameId: string, triggers: string[], kickoff = '2026-12-20T18:00:00Z') => ({ gameId, triggers: triggers as never, kickoff })

  it('drops games with nothing new', () => expect(planRuns([c('a', [])])).toEqual([]))

  it('scouts up to 20 games per check, so a Sunday-night re-post is covered in one pass', () => {
    const many = Array.from({ length: 25 }, (_, i) => c(`g${i}`, ['line_move']))
    expect(planRuns(many)).toHaveLength(20)
  })

  it('runs the most important changes first, then the soonest kickoff, up to the cap', () => {
    const plan = planRuns([
      c('stale', ['stale']), c('new', ['new_game']), c('news', ['news']),
      c('move-late', ['line_move'], '2026-12-21T18:00:00Z'), c('move-early', ['line_move'], '2026-12-18T01:15:00Z'),
      c('inj', ['injury_change']), c('x', ['stale']), c('y', ['stale']),
    ], 6)
    expect(plan.map(p => p.gameId)).toEqual(['move-early', 'move-late', 'inj', 'news', 'new', 'stale'])
    expect(plan[0].trigger).toBe('line_move')
  })
})

describe('alertMessage', () => {
  it('names the side, the new number, any key crossed, and the kickoff', () => {
    expect(alertMessage({ home: 'SF', away: 'GB' }, -3, [3], '2026-12-18T01:15:00Z', 'Packers QB is questionable'))
      .toBe('SF moved to −3 (crossed 3) · Thu 7:15 PM · Packers QB is questionable')
  })
})

function memoryStore(prev: ReportRow | null = null) {
  const calls = { saved: [] as ReportRow[], finished: [] as Record<string, unknown>[] }
  const store: ScoutStore = {
    prevReport: async () => prev,
    loadBundle: async () => fixtureBundle(),
    startRun: async () => 'run-1',
    finishRun: async (_id, patch) => { calls.finished.push(patch) },
    saveReport: async row => { calls.saved.push(row) },
  }
  return { store, calls }
}

const submit = (input: unknown) => ({
  content: [{ type: 'tool_use', id: 't1', name: 'submit_findings', input }], stop_reason: 'tool_use',
  usage: { input_tokens: 1000, output_tokens: 200 },
})
const writerDown = { create: async () => { throw new Error('down') } }

describe('runScout', () => {
  it('saves a verified report and a complete trace', async () => {
    const { store, calls } = memoryStore()
    const script = [
      { content: [{ type: 'tool_use', id: 't0', name: 'get_line_history', input: { game_id: 'g1' } }], stop_reason: 'tool_use', usage: { input_tokens: 0, output_tokens: 0 } },
    ]
    const investigator = { create: async () => (script.shift() ?? submit({
      status: 'explained',
      signals: [{ kind: 'line_move', title: 'Line moved toward SF', detail: 'x', direction: 'toward_away',
        evidence: ['line:2026-12-12T12:00:00Z', 'line:2026-12-12T18:00:00Z'], claims: { moved_points: 1, event_time: null, move_time: null } }],
    })) as never }
    const r = await runScout(store, 'g1', 'manual', { investigator, writer: writerDown })
    expect(r.status).toBe('ok')
    expect(calls.saved).toHaveLength(1)
    expect(calls.saved[0]).toMatchObject({ game_id: 'g1', run_id: 'run-1', status: 'ok', inputs: { market: 4 } })
    expect(calls.saved[0].signals).toHaveLength(1)
    expect(calls.finished[0]).toMatchObject({ status: 'ok', input_tokens: 1000, output_tokens: 200 })
    expect((calls.finished[0].verifier as unknown[]).length).toBeGreaterThan(0)
  })

  it('saves a no-explanation report when nothing survives verification', async () => {
    const { store, calls } = memoryStore()
    const investigator = { create: async () => submit({
      status: 'explained',
      signals: [{ kind: 'injury', title: 'Made up', detail: 'x', direction: 'toward_home', evidence: ['inj:GB:nobody:2026-12-01T00:00:00Z'], claims: { moved_points: null, event_time: null, move_time: null } }],
    }) as never }
    const r = await runScout(store, 'g1', 'manual', { investigator, writer: writerDown })
    expect(r.status).toBe('no_explanation')
    expect(calls.saved[0].text.headline).toBe('No clear explanation for this move yet.')
  })

  it('keeps the previous report when the agent fails', async () => {
    const { store, calls } = memoryStore()
    const investigator = { create: async () => { throw new Error('overloaded') } }
    const r = await runScout(store, 'g1', 'manual', { investigator, writer: writerDown })
    expect(r.status).toBe('failed')
    expect(calls.saved).toEqual([])
    expect(calls.finished[0]).toMatchObject({ status: 'failed' })
  })
})
