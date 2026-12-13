import { describe, it, expect, afterAll } from 'vitest'
import { writeFileSync } from 'fs'
import { investigate, INVESTIGATOR_MODEL } from '@/lib/scout/agent'
import { verify } from '@/lib/scout/verify'
import { detectTriggers } from '@/lib/scout/market'
import { costUsd } from '@/lib/scout/cost'
import { SCENARIOS } from './scenarios'

const hasKey = !!process.env.ANTHROPIC_API_KEY
const results: Record<string, unknown>[] = []

describe('scout agent scenarios', () => {
  for (const sc of SCENARIOS) {
    it.skipIf(!hasKey)(sc.name, async () => {
      const { investigatorClient } = await import('@/lib/scout/anthropic')
      const t0 = Date.now()
      const run = await investigate(sc.bundle, investigatorClient(), { review: (f, seen) => verify(f, sc.bundle, seen).decisions })
      expect(run.status, run.error).toBe('ok')
      const { kept, decisions } = verify(run.findings!, sc.bundle, run.seenEvidence)
      const failure = sc.check(run.findings!.status, kept)
      const cost = costUsd(INVESTIGATOR_MODEL, run.usage)
      results.push({
        scenario: sc.name, pass: !failure, failure, agentStatus: run.findings!.status,
        kept: kept.map(k => `${k.kind}/${k.direction}: ${k.title}`), decisions,
        tools: run.steps.filter(s => s.kind === 'tool').map(s => s.name),
        revised: run.steps.some(s => s.kind === 'review'),
        tokens: run.usage, costUsd: cost, seconds: (Date.now() - t0) / 1000,
      })
      console.log(`${failure ? 'FAIL' : 'PASS'}  ${sc.name}  · ${run.usage.input + run.usage.output} tokens · $${cost.toFixed(4)}`)
      expect(failure).toBeNull()
    })
  }

  it('4. A quarter-point wobble → no trigger, so no model call at all', () => {
    const triggers = detectTriggers({
      now: new Date('2026-12-13T12:00:00Z'),
      report: { updated_at: '2026-12-13T09:00:00Z', inputs: { market: -3, injuries: {}, newsIds: [] } },
      market: -3.25, injuries: {}, newsIds: [],
    })
    results.push({ scenario: '4. quarter-point wobble', pass: triggers.length === 0, triggers, costUsd: 0 })
    console.log(`${triggers.length === 0 ? 'PASS' : 'FAIL'}  4. A quarter-point wobble → no trigger · $0`)
    expect(triggers).toEqual([])
  })

  if (!hasKey) it('note', () => console.log('ANTHROPIC_API_KEY not set — model scenarios skipped.'))
})

afterAll(() => {
  if (!hasKey) return
  const file = `evals/scout/results/${new Date().toISOString().replace(/[:.]/g, '-')}.json`
  writeFileSync(file, JSON.stringify({ model: INVESTIGATOR_MODEL, ranAt: new Date().toISOString(), results }, null, 2))
  console.log(`saved ${file}`)
})
