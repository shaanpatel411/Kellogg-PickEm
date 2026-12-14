// Stage 3 — Write. One small-model call with no tools. It sees ONLY verified
// signals and code-computed line facts, and it only rephrases them. A code
// post-check then rejects any prose containing a number that was not in its
// input; on any problem we fall back to the templates below.
// Section 01 copy and the 02 headline are always templated: they are arithmetic
// on verified counts (the headline must agree with The Pull), so no model is needed.
import type Anthropic from '@anthropic-ai/sdk'
import type { LineFacts, ProposedSignal, Pull, ReportText } from './types'

export const WRITER_MODEL = 'claude-haiku-5-5'
export const NO_EXPLANATION = 'No clear explanation for this move yet.'
export const NO_MOVE = 'Nothing is moving this line right now.'
export const NO_MARKET = 'No line to explain until the books post one.'

type Teams = { home: string; away: string }
export interface WriterClient { create(params: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message> }

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six']
const count = (n: number) => WORDS[n] ?? String(n)
const pts = (n: number) => (n === 0.5 ? 'half a point' : n === 1 ? 'a point' : `${n} points`)
const signed = (n: number) => (n === 0 ? 'PK' : n > 0 ? `+${n}` : `−${Math.abs(n)}`)

/** "SF −3.5" — always from the market favorite's side so pool and market read the same way. */
function lineFor(teams: Teams, homeLine: number, homeFavored: boolean): string {
  return homeFavored ? `${teams.home} ${signed(homeLine)}` : `${teams.away} ${signed(-homeLine)}`
}

/** "across the key number 3" / "onto the key number 10" / "across the key number 7 and onto 10" — '' when none. */
function keyNumbers(f: LineFacts): string {
  if (f.crossed.length === 0 || f.market === null) return ''
  const on = Math.abs(f.market)
  const landed = f.crossed.includes(on) // the line sits on a key number rather than past it
  const passed = f.crossed.filter(k => k !== on)
  const passedCopy = passed.length === 1 ? `the key number ${passed[0]}` : `the key numbers ${passed.slice(0, -1).join(', ')} and ${passed.at(-1)}`
  if (!landed) return `across ${passedCopy}`
  return passed.length === 0 ? `onto the key number ${on}` : `across ${passedCopy} and onto ${on}`
}

function lineCopy(f: LineFacts, teams: Teams): { lineHeadline: string; lineExplain: string } {
  if (f.market === null) return { lineHeadline: 'Not enough books on this game yet', lineExplain: 'We need at least two sportsbooks to call it a market.' }
  const fav = f.market <= 0
  const keys = keyNumbers(f)
  const across = keys ? `, ${keys}` : ''

  if (f.pool === null) {
    const explainOpen = f.opened ? `Vegas opened ${lineFor(teams, f.opened.spread, fav)} and now has ${lineFor(teams, f.market, fav)}${across}.` : `Vegas has ${lineFor(teams, f.market, fav)}.`
    const lineExplain = `Pool line locks Tuesday. ${explainOpen}`
    if (!f.opened || f.opened.spread === f.market) return { lineHeadline: 'Vegas hasn’t moved since the open', lineExplain }
    const move = f.market - f.opened.spread
    return { lineHeadline: `Vegas has moved ${pts(Math.abs(move))} toward ${move < 0 ? teams.home : teams.away} since the open`, lineExplain }
  }

  const gap = f.pool - f.market // > 0: home lays fewer / gets more points in the pool → home is cheaper here
  const lineExplain = `You have ${lineFor(teams, f.pool, fav)}. Vegas has ${lineFor(teams, f.market, fav)}${across}.`
  if (gap === 0) return { lineHeadline: 'The pool line matches Vegas', lineExplain }
  return { lineHeadline: `${gap > 0 ? teams.home : teams.away} is ${pts(Math.abs(gap))} cheaper here than in Vegas`, lineExplain }
}

const unmoved = (f: LineFacts) =>
  f.market !== null && (f.opened?.spread ?? f.market) === f.market && (f.pool ?? f.market) === f.market

function causesHeadline(kept: ProposedSignal[], pull: Pull, teams: Teams, facts: LineFacts): string {
  if (kept.length === 0) return facts.market === null ? NO_MARKET : unmoved(facts) ? NO_MOVE : NO_EXPLANATION
  const { home, away, pricedIn } = pull
  if (home + away + pricedIn === 0) return 'The line moved, but nothing in the news explains it yet.'
  if (home + away === 0) return 'What moved it is already priced in.'
  if (home === away) return `The evidence is split between ${teams.home} and ${teams.away}.`
  const [main, other, side] = home > away ? [home, away, teams.home] : [away, home, teams.away]
  const causes = kept.filter(s => s.kind !== 'line_move' && s.direction !== 'priced_in')
  if (!other && causes.every(s => s.kind === 'result')) return `Recent results likely moved it toward ${side}.`
  const lead = `${count(main)} thing${main === 1 ? ' tilts' : 's tilt'} it toward ${side}.`
  return other ? `${lead} ${count(other)} push${other === 1 ? 'es' : ''} back.` : lead
}

export function templateText(facts: LineFacts, kept: ProposedSignal[], pull: Pull, teams: Teams): ReportText {
  const { lineHeadline, lineExplain } = lineCopy(facts, teams)
  const headline = causesHeadline(kept, pull, teams, facts)
  const causeSignals = kept.filter(s => s.kind !== 'line_move')
  const onlyResults = causeSignals.length > 0 && causeSignals.every(s => s.kind === 'result')
  const causes = causeSignals.map(s => (s.kind === 'result' && !onlyResults ? `${s.title} (likely)` : s.title))
  const factors = !causes.length ? '' : onlyResults
    ? ` Likely factor${causes.length > 1 ? 's' : ''}: ${causes.join('; ')}.` : ` The factors: ${causes.join('; ')}.`
  const fav = (facts.market ?? 0) <= 0
  const path = facts.market !== null && facts.opened && facts.opened.spread !== facts.market
    ? ` Vegas opened ${lineFor(teams, facts.opened.spread, fav)} and now has ${lineFor(teams, facts.market, fav)}.` : ''
  const read = kept.length === 0
    ? `${lineHeadline}.${path} ${headline}`
    : `${lineHeadline}. ${headline}${factors}`
  return { headline, lineHeadline, lineExplain, cards: kept.map(s => ({ title: s.title, detail: s.detail })), read }
}

// "Nothing explains the move" contradicts a LIKELY result on the same card, so it is cut when one is kept.
const NO_CAUSE = String.raw`nothing in [^,.]*?(?:explains|accounts for)|(?:no|without (?:a|any)) (?:other |clear |confirmed |stated )?(?:cause|explanation) in the data`
// Only a comma clause is cut on its own; anything else takes its whole sentence, so no fragment is left behind.
const NO_CAUSE_CLAUSE = new RegExp(String.raw`,\s+(?:and|though|but|with|so|while)\s+[^,.]*?(?:${NO_CAUSE})[^,.]*`, 'gi')
const NO_CAUSE_TAIL = /\s+without (?:a |any )?(?:clear |confirmed |stated )?(?:cause|explanation) in the data/gi
const NO_CAUSE_ANY = new RegExp(NO_CAUSE, 'i')
export function dropNoCauseClaims(text: string): string {
  const kept = text.replace(NO_CAUSE_TAIL, '').replace(NO_CAUSE_CLAUSE, '').split(/(?<=[.!?])\s+/).filter(s => !NO_CAUSE_ANY.test(s)).join(' ').trim()
  return kept || text
}

const NUM = /\d+(?:\.\d+)?/g
export function allowedNumbers(input: unknown): Set<string> {
  return new Set(JSON.stringify(input).match(NUM) ?? [])
}
export function numbersOk(text: string, allowed: Set<string>): boolean {
  return (text.match(NUM) ?? []).every(n => allowed.has(n))
}

/** Pipeline words a reader should never see: they come from the input JSON, not from football. */
const JARGON = /\bverified\b|\bsignals?\b|\bsection\b|\bheadline\b/i

const SYSTEM = `You write copy for a sports-betting "scouting report" card in a friendly NFL pick'em app.
You receive verified facts and signals as JSON. Rephrase them; never add facts.
Rules:
- Use only information in the input. Do not write any number that does not appear in the input.
- Never recommend a side or predict the outcome. It is not a pick.
- Plain, confident, conversational. No hype, no betting jargon beyond "line", "points", "spread".
- Never speculate about causes that are not in the signals. If a move has no cause in the input, say plainly that nothing in the data explains it.
- Do not mention picks, bets or what anyone should do.
- Name injured players with team and position as given ("49ers QB Kurtis Rourke"). Never call anyone "the QB", "the starter" or "both teams' QBs": the data does not say who starts.
- Write spreads exactly as given in market_line, opening_line and pool_line (the favorite's side, e.g. "SEA −9.5"). Never put a minus on the underdog, never write a bare number for a line, and ignore any other sign convention in the signal text.
- Never write clock times, dates, timestamps or evidence ids. Say "before the latest reading" or "after the move" instead.
- Signals with likely: true are recent game results. Timing and direction fit, but nothing confirms they caused the move: always call them likely or probable factors ("likely", "probably"), never the cause. When a likely factor exists, do not also say nothing explains the move; say nothing confirms it.
Return:
- cards: exactly one per input signal, same order. title under 60 characters; detail one sentence.
- read: 3 to 4 sentences tying the line and the signals together. Stay consistent with section_02_headline.
- Never write the words "verified", "signal", "section" or "headline": they name parts of this input, not anything a reader sees.`

const OUTPUT_SCHEMA = {
  type: 'object',
  properties: {
    cards: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, detail: { type: 'string' } }, required: ['title', 'detail'], additionalProperties: false } },
    read: { type: 'string' },
  },
  required: ['cards', 'read'],
  additionalProperties: false,
}

export interface WriteResult { text: ReportText; usedFallback: boolean; fallbackReason?: string; usage: { input: number; output: number } }

export async function write(facts: LineFacts, kept: ProposedSignal[], pull: Pull, teams: Teams, client: WriterClient): Promise<WriteResult> {
  const base = templateText(facts, kept, pull, teams)
  const usage = { input: 0, output: 0 }
  const fallback = (reason: string): WriteResult => ({ text: base, usedFallback: true, fallbackReason: reason, usage })
  if (kept.length === 0) return fallback('no signals: template copy')

  const fav = (facts.market ?? 0) <= 0
  const line = (n: number | null) => (n === null ? null : lineFor(teams, n, fav))
  const side = (d: ProposedSignal['direction']) => (d === 'toward_home' ? teams.home : d === 'toward_away' ? teams.away : 'priced in')
  const input = {
    home: teams.home, away: teams.away,
    market_line: line(facts.market), opening_line: line(facts.opened?.spread ?? null), pool_line: line(facts.pool),
    books_agreeing: facts.booksAgree, books: facts.books, key_numbers: keyNumbers(facts) || null,
    section_01_headline: base.lineHeadline,
    section_02_headline: base.headline,
    lean: { [teams.home]: pull.home, [teams.away]: pull.away, priced_in: pull.pricedIn },
    signals: kept.map(s => ({ kind: s.kind, likely: s.kind === 'result', favors: side(s.direction), title: s.title, detail: s.detail, moved_points: s.claims?.moved_points ?? null })),
  }

  let msg: Anthropic.Message
  try {
    msg = await client.create({
      model: WRITER_MODEL,
      max_tokens: 4000,
      system: SYSTEM,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: OUTPUT_SCHEMA } },
      messages: [{ role: 'user', content: JSON.stringify(input) }],
    })
  } catch (e) {
    return fallback(`api_error: ${e instanceof Error ? e.message : String(e)}`)
  }
  usage.input = msg.usage?.input_tokens ?? 0
  usage.output = msg.usage?.output_tokens ?? 0
  if (msg.stop_reason === 'refusal') return fallback('refusal')

  let out: { cards?: unknown; read?: unknown }
  try {
    const textBlock = msg.content.find(b => b.type === 'text') as { text: string } | undefined
    out = JSON.parse(textBlock?.text ?? '')
  } catch {
    return fallback('parse: output was not JSON')
  }
  const cards = Array.isArray(out.cards) ? (out.cards as { title?: unknown; detail?: unknown }[]) : []
  if (typeof out.read !== 'string' || cards.length !== kept.length ||
      !cards.every(c => typeof c.title === 'string' && typeof c.detail === 'string')) {
    return fallback('shape: read missing or card count mismatch')
  }
  const allowed = allowedNumbers(input)
  const prose = [out.read, ...cards.flatMap(c => [c.title as string, c.detail as string])]
  if (!prose.every(p => numbersOk(p, allowed))) return fallback('numbers: prose contained a number not in the input')
  if (prose.some(p => JARGON.test(p))) return fallback('jargon: prose named a pipeline term')

  const likely = kept.some(s => s.kind === 'result')
  const scrub = likely ? dropNoCauseClaims : (t: string) => t
  const path = facts.market !== null && facts.opened ? `Vegas opened ${line(facts.opened.spread)} and now has ${line(facts.market)}.` : null
  const cardDetail = (d: string) => { const t = scrub(d); return likely && path && NO_CAUSE_ANY.test(t) ? path : t }
  return {
    text: { ...base, read: scrub(out.read), cards: cards.map(c => ({ title: c.title as string, detail: cardDetail(c.detail as string) })) },
    usedFallback: false,
    usage,
  }
}
