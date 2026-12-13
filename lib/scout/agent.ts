// Stage 1 — Investigate. A hand-written tool-use loop on the Messages API.
//
// Why hand-written (not the SDK tool runner or a framework): our code runs
// every tool, records every step into the trace, and enforces the step cap,
// time budget and failure handling. With five tools the whole loop fits on
// one screen, so the control flow is the code you read here.
//
// The model chooses which tools to call and in what order; it ends the run by
// calling submit_findings with structured, evidence-cited signals. Nothing it
// says is trusted yet: Stage 2 (verify.ts) checks every claim in code.
import type Anthropic from '@anthropic-ai/sdk'
import type { ScoutBundle } from './data'
import { TOOL_DEFS, runTool } from './tools'
import type { Direction, Findings, ProposedSignal, SignalKind } from './types'

type BetaMessage = Anthropic.Beta.Messages.BetaMessage
type BetaParams = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming
type BetaMessageParam = Anthropic.Beta.Messages.BetaMessageParam
type BetaToolResult = Anthropic.Beta.Messages.BetaToolResultBlockParam

export const INVESTIGATOR_MODEL = 'claude-sonnet-5-5'
export const MAX_STEPS = 8
export const BUDGET_MS = 45_000

/** The one seam to the model — swapped for a scripted fake in tests. */
export interface ModelClient { create(params: BetaParams): Promise<BetaMessage> }

export interface TraceStep {
  turn: number
  kind: 'model' | 'tool' | 'submit' | 'review' | 'error'
  name?: string
  input?: unknown
  result?: string
  text?: string
  stop_reason?: string | null
  ms: number
}

/** Code verifier decisions on a submission (see verify.ts). Used for one self-correction round. */
export type Review = (findings: Findings, seen: Set<string>) => { title: string; kept: boolean; reason: string }[]

export interface InvestigateResult {
  status: 'ok' | 'failed'
  findings: Findings | null
  steps: TraceStep[]
  seenEvidence: Set<string>
  usage: { input: number; output: number }
  error?: string
}

export const SYSTEM_PROMPT = `You are the scout for an NFL pick'em pool. Each week the pool locks one point spread per game. Sportsbooks keep moving their lines after that. Your job is to explain what is moving this game's market line relative to the pool's line.

How to work:
- Start with get_line_history to see whether and when the market moved. Then look for causes: injuries and news first, then recent results. Use only what the tools return.
- Markets re-rate teams after games. If the line moved and no injury or news explains it, call get_recent_results for BOTH teams before deciding there is no explanation. A result can explain a move when the team beat or missed the spread by 3 or more, the game ended before the move, and the line moved the way that result points (a team that beat the spread gets more respect; one that missed gets less). These are reported as LIKELY causes, so only cite one that fits all three.
- Every line is the HOME team's line. Negative means home is favored. The home line getting more negative means the market moved toward the home team; more positive means toward the away team.
- A cause can only have pushed the line if it happened BEFORE the line moved. If the news came out after the move, the market already had it: mark it "priced_in".
- An injury's updated_at is when ESPN refreshed the list, not when the news broke. Only an injury with a previous_status (we saw it change) can be a cause or "priced in".
- The injury report does not say who starts. Name the player and position ("49ers QB Kurtis Rourke"); never write "the QB", "the starter" or "both teams' QBs".
- If nothing in the data explains a move, say so with status "no_explanation". Never guess a cause. An honest "no explanation" is a good result.
- Do not predict the game or recommend a side. This is not a pick.

Finish by calling submit_findings exactly once. For each signal:
- kind: line_move (the move itself), injury, news, or result (a recent game result).
- direction: toward_home, toward_away, or priced_in.
- evidence: the evidence_id values that support it, exactly as the tools returned them.
- claims, by kind:
  - line_move: cite TWO line readings (earlier and later). moved_points = later market home line minus earlier. move_time = the later reading's time. event_time = null.
  - injury or news: cite the injury/news evidence_id AND the line reading where the move shows up. event_time = its updated_at / published_at. move_time = that line reading's time. moved_points = null.
  - result: cite the res evidence_id AND two line readings around the move. event_time = the result's ended_at. move_time = the later reading's time. moved_points = null. Never "priced_in". Use only numbers from that result (score, line, margin) in the title and detail.
Keep titles under 60 characters and details to one plain-English sentence for a fan: no timestamps, evidence ids or jargon. Two to four strong signals beat many weak ones.`

function taskMessage(b: ScoutBundle): string {
  return `Game id: ${b.game.id}. ${b.game.away} at ${b.game.home}, kickoff ${b.game.kickoff}. ` +
    `Pool's locked home line: ${b.game.pool === null ? 'not locked yet (locks Tuesday); compare the market to its opening line instead' : b.game.pool}. ` +
    `Explain what is moving the market line, then submit your findings.`
}

const KINDS: SignalKind[] = ['line_move', 'injury', 'news', 'result']
const DIRECTIONS: Direction[] = ['toward_home', 'toward_away', 'priced_in']

/** Validates submit_findings input against the schema; null if anything is off. */
export function parseFindings(x: unknown): Findings | null {
  const o = x as Record<string, unknown> | null
  if (!o || (o.status !== 'explained' && o.status !== 'no_explanation') || !Array.isArray(o.signals)) return null
  const signals: ProposedSignal[] = []
  for (const raw of o.signals as Record<string, unknown>[]) {
    if (!raw || !KINDS.includes(raw.kind as SignalKind) || !DIRECTIONS.includes(raw.direction as Direction)) return null
    if (typeof raw.title !== 'string' || !raw.title.trim() || typeof raw.detail !== 'string') return null
    if (!Array.isArray(raw.evidence) || raw.evidence.length === 0 || !raw.evidence.every(e => typeof e === 'string')) return null
    const c = (raw.claims ?? {}) as Record<string, unknown>
    const claims: ProposedSignal['claims'] = {}
    if (typeof c.moved_points === 'number' && Number.isFinite(c.moved_points)) claims.moved_points = c.moved_points
    if (typeof c.event_time === 'string' && c.event_time) claims.event_time = c.event_time
    if (typeof c.move_time === 'string' && c.move_time) claims.move_time = c.move_time
    signals.push({
      kind: raw.kind as SignalKind, title: raw.title.trim(), detail: raw.detail.trim(),
      direction: raw.direction as Direction, evidence: raw.evidence as string[], claims,
    })
  }
  return { status: o.status, signals }
}

const preview = (s: string) => (s.length > 1500 ? `${s.slice(0, 1500)}…` : s)

export async function investigate(
  bundle: ScoutBundle,
  client: ModelClient,
  opts: { maxSteps?: number; budgetMs?: number; now?: () => number; review?: Review } = {},
): Promise<InvestigateResult> {
  const maxSteps = opts.maxSteps ?? MAX_STEPS
  const budgetMs = opts.budgetMs ?? BUDGET_MS
  const now = opts.now ?? Date.now
  const started = now()

  const steps: TraceStep[] = []
  const seenEvidence = new Set<string>()
  const usage = { input: 0, output: 0 }
  const messages: BetaMessageParam[] = [{ role: 'user', content: taskMessage(bundle) }]
  let nudged = false
  let reviewed = false
  const done = (status: 'ok' | 'failed', findings: Findings | null, error?: string): InvestigateResult =>
    ({ status, findings, steps, seenEvidence, usage, ...(error ? { error } : {}) })

  for (let turn = 1; turn <= maxSteps; turn++) {
    if (now() - started > budgetMs) return done('failed', null, 'budget')

    const t0 = now()
    let response: BetaMessage
    try {
      response = await client.create({
        model: INVESTIGATOR_MODEL,
        max_tokens: 16000,
        // Stable prefix (tools → system) is cached across the loop's turns.
        system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
        tools: TOOL_DEFS,
        output_config: { effort: 'medium' },
        messages,
      })
    } catch (e) {
      steps.push({ turn, kind: 'error', result: String(e), ms: now() - t0 })
      return done('failed', null, `api_error: ${e instanceof Error ? e.message : String(e)}`)
    }
    usage.input += response.usage.input_tokens + (response.usage.cache_read_input_tokens ?? 0) + (response.usage.cache_creation_input_tokens ?? 0)
    usage.output += response.usage.output_tokens
    const text = response.content.filter(b => b.type === 'text').map(b => (b as { text: string }).text).join('\n')
    steps.push({ turn, kind: 'model', stop_reason: response.stop_reason, text: text || undefined, ms: now() - t0 })

    if (response.stop_reason === 'refusal') return done('failed', null, 'refusal')

    // Append the assistant turn unchanged (keeps thinking blocks valid for the next request).
    messages.push({ role: 'assistant', content: response.content } as BetaMessageParam)

    const calls = response.content.filter((b): b is Anthropic.Beta.Messages.BetaToolUseBlock => b.type === 'tool_use')
    if (calls.length === 0) {
      if (nudged) return done('failed', null, 'no_submit')
      nudged = true
      messages.push({ role: 'user', content: 'Finish by calling submit_findings with your signals (or status "no_explanation").' })
      continue
    }

    let findings: Findings | null = null
    const results: BetaToolResult[] = []
    for (const c of calls) {
      const t1 = now()
      if (c.name === 'submit_findings') {
        const parsed = parseFindings(c.input)
        // One self-correction round: show the agent what the code verifier would
        // drop and why. The final verify() in the pipeline still has the last word.
        const dropped = parsed && opts.review && !reviewed ? opts.review(parsed, seenEvidence).filter(d => !d.kept) : []
        if (parsed && dropped.length > 0) {
          reviewed = true
          const msg = 'The verifier would drop these signals:\n' + dropped.map(d => `DROPPED: ${d.title} — ${d.reason}`).join('\n') +
            '\nFix them (cite the right evidence or correct the claims) or remove them, then call submit_findings once more. This is your only revision.'
          steps.push({ turn, kind: 'review', name: c.name, input: c.input, result: msg, ms: now() - t1 })
          results.push({ type: 'tool_result', tool_use_id: c.id, content: msg, is_error: true })
        } else if (parsed) {
          findings = parsed
          steps.push({ turn, kind: 'submit', name: c.name, input: c.input, ms: now() - t1 })
          results.push({ type: 'tool_result', tool_use_id: c.id, content: 'Received.' })
        } else {
          const msg = 'Invalid findings: check status, kind, direction, and that every signal cites at least one evidence_id.'
          steps.push({ turn, kind: 'error', name: c.name, input: c.input, result: msg, ms: now() - t1 })
          results.push({ type: 'tool_result', tool_use_id: c.id, content: msg, is_error: true })
        }
        continue
      }
      try {
        const r = runTool(bundle, c.name, (c.input ?? {}) as Record<string, unknown>)
        r.evidenceIds.forEach(id => seenEvidence.add(id))
        const body = JSON.stringify(r.content)
        steps.push({ turn, kind: 'tool', name: c.name, input: c.input, result: preview(body), ms: now() - t1 })
        results.push({ type: 'tool_result', tool_use_id: c.id, content: body })
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e)
        steps.push({ turn, kind: 'error', name: c.name, input: c.input, result: msg, ms: now() - t1 })
        results.push({ type: 'tool_result', tool_use_id: c.id, content: `Error: ${msg}`, is_error: true })
      }
    }
    if (findings) return done('ok', findings)
    // All results for one turn go back in a single user message.
    messages.push({ role: 'user', content: results })
  }
  return done('failed', null, 'step_cap')
}
