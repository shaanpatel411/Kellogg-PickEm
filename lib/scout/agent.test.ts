import { describe, it, expect } from 'vitest'
import { investigate, parseFindings, type ModelClient } from './agent'
import { fixtureBundle } from './fixtures'

type Block = Record<string, unknown>
let n = 0
const msg = (content: Block[], stop_reason = 'tool_use') => ({
  id: `m${++n}`, type: 'message', role: 'assistant', model: 'fake', content, stop_reason, stop_sequence: null,
  usage: { input_tokens: 100, output_tokens: 20 },
})
const call = (name: string, input: Block, id = `t${++n}`) => ({ type: 'tool_use', id, name, input })

const GOOD = {
  status: 'explained',
  signals: [{
    kind: 'line_move', title: 'Line moved toward SF', detail: 'GB went from +3 to +4.', direction: 'toward_away',
    evidence: ['line:2026-12-12T12:00:00Z', 'line:2026-12-12T18:00:00Z'],
    claims: { moved_points: 1, event_time: null, move_time: '2026-12-12T18:00:00Z' },
  }],
}

function scripted(responses: ReturnType<typeof msg>[]) {
  const seen: unknown[] = []
  const client: ModelClient = {
    async create(params) {
      seen.push(structuredClone(params))
      const r = responses.shift()
      if (!r) throw new Error('script exhausted')
      return r as never
    },
  }
  return { client, seen }
}

describe('investigate', () => {
  it('runs tools, then ends when the model submits findings', async () => {
    const { client, seen } = scripted([
      msg([{ type: 'text', text: 'Checking the line.' }, call('get_line_history', { game_id: 'g1' })]),
      msg([call('submit_findings', GOOD)]),
    ])
    const r = await investigate(fixtureBundle(), client)
    expect(r.status).toBe('ok')
    expect(r.findings?.signals[0].title).toBe('Line moved toward SF')
    expect(r.seenEvidence.has('line:2026-12-12T18:00:00Z')).toBe(true)
    expect(r.usage).toEqual({ input: 200, output: 40 })
    // second request carries the assistant turn back unchanged plus one tool_result message
    const second = seen[1] as { messages: { role: string; content: Block[] }[] }
    expect(second.messages.at(-2)!.role).toBe('assistant')
    expect(second.messages.at(-1)!.content[0]).toMatchObject({ type: 'tool_result' })
    expect(r.steps.map(s => s.kind)).toEqual(['model', 'tool', 'model', 'submit'])
  })

  it('returns a tool error to the model instead of crashing', async () => {
    const { client, seen } = scripted([
      msg([call('get_injuries', { team: 'NYJ' })]),
      msg([call('submit_findings', { status: 'no_explanation', signals: [] })]),
    ])
    const r = await investigate(fixtureBundle(), client)
    expect(r.status).toBe('ok')
    const result = (seen[1] as { messages: { content: Block[] }[] }).messages.at(-1)!.content[0]
    expect(result).toMatchObject({ type: 'tool_result', is_error: true })
    expect(String(result.content)).toMatch(/not in this game/)
  })

  it('stops at the step cap when the model never submits', async () => {
    const responses = Array.from({ length: 12 }, () => msg([call('get_game_context', { game_id: 'g1' })]))
    const { client, seen } = scripted(responses)
    const r = await investigate(fixtureBundle(), client)
    expect(r.status).toBe('failed')
    expect(r.error).toBe('step_cap')
    expect(seen).toHaveLength(8)
  })

  it('rejects invalid findings once, then accepts a valid resubmission', async () => {
    const { client, seen } = scripted([
      msg([call('submit_findings', { status: 'maybe', signals: [] })]),
      msg([call('submit_findings', GOOD)]),
    ])
    const r = await investigate(fixtureBundle(), client)
    expect(r.status).toBe('ok')
    expect((seen[1] as { messages: { content: Block[] }[] }).messages.at(-1)!.content[0]).toMatchObject({ is_error: true })
  })

  it('nudges once when the model stops without submitting', async () => {
    const { client } = scripted([
      msg([{ type: 'text', text: 'I think SF.' }], 'end_turn'),
      msg([call('submit_findings', GOOD)]),
    ])
    expect((await investigate(fixtureBundle(), client)).status).toBe('ok')
  })

  it('fails on a refusal', async () => {
    const { client } = scripted([msg([], 'refusal')])
    const r = await investigate(fixtureBundle(), client)
    expect(r).toMatchObject({ status: 'failed', error: 'refusal' })
  })

  it('fails when the time budget runs out', async () => {
    let t = 0
    const { client } = scripted(Array.from({ length: 5 }, () => msg([call('get_game_context', { game_id: 'g1' })])))
    const r = await investigate(fixtureBundle(), client, { budgetMs: 45_000, now: () => (t += 20_000) })
    expect(r).toMatchObject({ status: 'failed', error: 'budget' })
  })
})

describe('review round', () => {
  it('sends verifier rejections back once, then accepts the revision', async () => {
    const { client, seen } = scripted([
      msg([call('submit_findings', GOOD)]),
      msg([call('submit_findings', { status: 'no_explanation', signals: [] })]),
    ])
    const review = () => [{ title: 'Line moved toward SF', kind: 'line_move', direction: 'toward_away', kept: false, reason: 'evidence: line:x was never returned by a tool' }]
    const r = await investigate(fixtureBundle(), client, { review })
    expect(r.status).toBe('ok')
    expect(r.findings?.status).toBe('no_explanation')
    const feedback = (seen[1] as { messages: { content: Block[] }[] }).messages.at(-1)!.content[0]
    expect(feedback).toMatchObject({ type: 'tool_result', is_error: true })
    expect(String(feedback.content)).toMatch(/DROPPED: Line moved toward SF — evidence/)
    expect(r.steps.some(s => s.kind === 'review')).toBe(true)
  })

  it('reviews only once, so a second submission ends the run', async () => {
    const { client } = scripted([msg([call('submit_findings', GOOD)]), msg([call('submit_findings', GOOD)])])
    const review = () => [{ title: 't', kind: 'line_move', direction: 'toward_away', kept: false, reason: 'numbers: x' }]
    const r = await investigate(fixtureBundle(), client, { review })
    expect(r.status).toBe('ok')
    expect(r.findings?.signals).toHaveLength(1)
  })

  it('accepts immediately when everything passes review', async () => {
    const { client, seen } = scripted([msg([call('submit_findings', GOOD)])])
    const r = await investigate(fixtureBundle(), client, { review: () => [{ title: 't', kind: 'line_move', direction: 'toward_away', kept: true, reason: 'passed all checks' }] })
    expect(r.status).toBe('ok')
    expect(seen).toHaveLength(1)
  })
})

describe('parseFindings', () => {
  it('accepts the schema and turns null claims into absent ones', () => {
    const f = parseFindings(GOOD)!
    expect(f.signals[0].claims).toEqual({ moved_points: 1, move_time: '2026-12-12T18:00:00Z' })
  })
  it('rejects a signal with no evidence', () => {
    expect(parseFindings({ status: 'explained', signals: [{ ...GOOD.signals[0], evidence: [] }] })).toBeNull()
  })
  it('rejects an unknown direction', () => {
    expect(parseFindings({ status: 'explained', signals: [{ ...GOOD.signals[0], direction: 'sideways' }] })).toBeNull()
  })
})
