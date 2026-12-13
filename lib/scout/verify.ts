// Stage 2 — Verify. Plain code, no model. Every proposed signal must pass
// every check or it is dropped, with the reason recorded in the trace.
// This is the guard against the feature's core risk: a confident wrong cause.
//
//   1. evidence  — every cited id was actually returned by a tool in this run
//   2. numbers   — moved_points matches the cited line readings (±0.25)
//   3. timing    — a cause that pushed the line happened before the move (an
//                  injury only counts if we saw its status change);
//                  "priced in" means the move came first (or within 30 min)
//   4. direction — a line_move's direction matches the sign of the real move
//   5. results   — a recent result (shown as LIKELY) must be one of the team's
//                  two latest games, beat/miss the spread by 3+, have ended
//                  between the two cited readings, point the same way as both
//                  the result and the real move, and quote only its own numbers
import type { ScoutBundle } from './data'
import { crossedKeys, marketOf } from './market'
import { injuryEvidenceId, lineSeries, recentResults } from './tools'
import type { Findings, LineFacts, ProposedSignal, Pull, WatchFacts } from './types'

export const NUMBER_TOLERANCE = 0.25
export const PRICED_IN_WINDOW_MS = 30 * 60_000
export const RESULT_MIN_COVER = 3
export const RESULT_RECENT_GAMES = 2

const NUM = /\d+(?:\.\d+)?/g
const nums = (xs: number[]) => new Set(xs.map(x => String(Math.abs(x))))

function checkResult(s: ProposedSignal, b: ScoutBundle, cited: Reading[], actual: number | null): string | null {
  const id = s.evidence.find(e => e.startsWith('res:'))
  const [, team, week] = id?.split(':') ?? []
  const r = b.results.find(x => x.team === team && String(x.week) === week)
  if (!id || !r) return 'result: cites no recent result'
  if (!recentResults(b, team, RESULT_RECENT_GAMES).includes(r)) return `result: not one of ${team}'s ${RESULT_RECENT_GAMES} most recent games`
  if (Math.abs(r.cover) < RESULT_MIN_COVER) return `result: ${team} ${r.cover >= 0 ? 'beat' : 'missed'} the spread by only ${Math.abs(r.cover)}`
  if (s.direction === 'priced_in') return 'direction: a result explains a move or is left out; it is never "priced in"'
  if (actual === null) return 'direction: a result must cite two line readings around the move'
  if (actual === 0) return 'direction: the cited readings show no move'
  const moved = actual < 0 ? 'toward_home' : 'toward_away'
  const teamSide = team === b.game.home ? 'toward_home' : 'toward_away'
  const fromResult = r.cover > 0 ? teamSide : teamSide === 'toward_home' ? 'toward_away' : 'toward_home'
  if (s.direction !== fromResult) return `direction: that result points ${fromResult}, signal says ${s.direction}`
  if (s.direction !== moved) return `direction: line moved ${moved}, signal says ${s.direction}`
  const ended = Date.parse(r.endedAt)
  if (cited.at(-1)!.t <= ended) return 'timing: the game ended after the move, so it cannot have caused it'
  if (cited[0].t >= ended) return 'timing: the earlier reading already came after that game'
  const allowed = nums([r.score, r.oppScore, r.spread, r.cover, r.score - r.oppScore, r.week, actual, ...cited.map(c => c.market)])
  const bad = `${s.title} ${s.detail}`.match(NUM)?.find(n => !allowed.has(n))
  if (bad) return `numbers: ${bad} is not in that game or the cited readings`
  return null
}

export interface Decision { title: string; kind: string; direction: string; kept: boolean; reason: string }

interface Reading { id: string; t: number; market: number }

function readings(b: ScoutBundle): Map<string, Reading> {
  const m = new Map<string, Reading>()
  for (const s of lineSeries(b.snapshots)) m.set(`line:${s.at}`, { id: `line:${s.at}`, t: Date.parse(s.at), market: s.market })
  return m
}

function eventTime(b: ScoutBundle, id: string): number | null {
  if (id.startsWith('inj:')) {
    const t = Date.parse(id.split(':').slice(3).join(':'))
    return Number.isFinite(t) ? t : null
  }
  if (id.startsWith('news:')) {
    const n = b.news.find(x => `news:${x.id}` === id)
    return n ? Date.parse(n.published) : null
  }
  return null
}

function check(s: ProposedSignal, b: ScoutBundle, seen: Set<string>, lines: Map<string, Reading>): string | null {
  const unseen = s.evidence.find(id => !seen.has(id))
  if (unseen) return `evidence: ${unseen} was never returned by a tool`

  const cited = s.evidence.map(id => lines.get(id)).filter((r): r is Reading => !!r).sort((x, y) => x.t - y.t)
  const actual = cited.length >= 2 ? cited.at(-1)!.market - cited[0].market : null

  if (s.claims?.moved_points !== undefined) {
    if (actual === null) return 'numbers: a moved_points claim needs two cited line readings'
    if (Math.abs(s.claims.moved_points - actual) > NUMBER_TOLERANCE)
      return `numbers: claimed ${s.claims.moved_points}, readings show ${actual}`
  }

  if (s.kind === 'line_move') {
    if (actual === null) return 'direction: a line move must cite two line readings'
    if (actual === 0) return 'direction: the cited readings show no move'
    const real = actual < 0 ? 'toward_home' : 'toward_away'
    if (s.direction !== real) return `direction: line moved ${real}, signal says ${s.direction}`
  }

  if (s.kind === 'result') return checkResult(s, b, cited, actual)

  if (s.kind === 'injury') {
    // ESPN's updated time is a refresh stamp (whole lists refresh at once on game day).
    // We only know when an injury broke if we saw its status change between reports.
    const changed = s.evidence.filter(id => id.startsWith('inj:'))
      .every(id => b.injuries.some(i => injuryEvidenceId(i) === id && i.prevStatus !== null))
    if (!changed) return 'timing: we never saw this status change, so we don\'t know when it was reported'
  }

  if (s.kind === 'injury' || s.kind === 'news') {
    const events = s.evidence.map(id => eventTime(b, id)).filter((t): t is number => t !== null)
    const event = events.length ? Math.min(...events) : s.claims?.event_time ? Date.parse(s.claims.event_time) : NaN
    const lastLine = cited.filter(r => Number.isFinite(r.t)).at(-1)
    const moveT = lastLine?.t ?? (s.claims?.move_time && lines.has(`line:${s.claims.move_time}`) ? Date.parse(s.claims.move_time) : NaN)
    if (!Number.isFinite(event)) return 'timing: no event time for this cause'
    if (!Number.isFinite(moveT)) return 'timing: cites no line reading to explain'
    if (s.direction === 'priced_in') {
      if (moveT > event + PRICED_IN_WINDOW_MS) return 'timing: it came out before the move, so it pushed the line rather than being priced in'
    } else if (event >= moveT) {
      return 'timing: it came out after the move, so it cannot have caused it'
    }
  }
  return null
}

export function verify(findings: Findings, bundle: ScoutBundle, seen: Set<string>): { kept: ProposedSignal[]; decisions: Decision[] } {
  const lines = readings(bundle)
  const kept: ProposedSignal[] = []
  const decisions: Decision[] = []
  for (const s of findings.signals) {
    const why = check(s, bundle, seen, lines)
    decisions.push({ title: s.title, kind: s.kind, direction: s.direction, kept: !why, reason: why ?? 'passed all checks' })
    if (!why) kept.push(s)
  }
  return { kept, decisions }
}

/** The Pull counts causes, not the move itself (the move is the effect being explained). */
export function computePull(kept: ProposedSignal[]): Pull {
  const causes = kept.filter(s => s.kind !== 'line_move')
  const home = causes.filter(s => s.direction === 'toward_home').length
  const away = causes.filter(s => s.direction === 'toward_away').length
  const pricedIn = causes.filter(s => s.direction === 'priced_in').length
  return { home, away, pricedIn, lean: (home - away) / Math.max(1, home + away) }
}

const DAY = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'America/Chicago' })

export function lineFacts(b: ScoutBundle, kept: ProposedSignal[]): LineFacts {
  const series = lineSeries(b.snapshots)
  const last = series.at(-1)?.at
  const { market, booksAgree, books } = marketOf(b.snapshots.filter(s => s.captured_at === last).map(s => s.home_spread))
  const opened = series[0] ? { spread: series[0].market, at: series[0].at } : null
  const base = b.game.pool ?? opened?.spread ?? null
  const crossed = market !== null && base !== null ? crossedKeys(base, market) : []

  let biggestMover: LineFacts['biggestMover'] = null
  const moves = kept.filter(s => s.kind === 'line_move' && s.claims?.moved_points !== undefined)
    .sort((x, y) => Math.abs(y.claims!.moved_points!) - Math.abs(x.claims!.moved_points!))
  if (moves[0]) {
    const m = moves[0]
    const cause = kept.find(s => s.kind !== 'line_move' && s.direction === m.direction)
    const when = m.claims?.move_time ?? m.evidence.filter(e => e.startsWith('line:')).map(e => e.slice(5)).sort().at(-1)
    biggestMover = {
      day: when ? DAY.format(new Date(when)) : '',
      points: Math.abs(m.claims!.moved_points!),
      cause: cause?.title ?? 'No clear cause',
    }
  }
  const steadySince = market !== null && opened && opened.spread === market ? opened.at : null
  return { pool: b.game.pool, market, opened, booksAgree, books, crossed, biggestMover, venue: b.game.venue, records: b.game.records, watch: watchFacts(b, steadySince) }
}

const POSITION_RANK = ['QB', 'RB', 'WR', 'TE']
const STATUS_RANK = ['Out', 'Doubtful', 'Questionable']
const INJURIES_PER_TEAM = 3

/** What to watch: each team's last result and its injury report (away team first). */
export function watchFacts(b: ScoutBundle, steadySince: string | null): WatchFacts {
  const teams = [b.game.away, b.game.home]
  const results = teams.flatMap(team => recentResults(b, team, 1))
    .map(({ team, opponent, home, score, oppScore, cover }) => ({ team, opponent, home, score, oppScore, cover }))
  const rank = (xs: string[], x: string | null) => { const i = xs.indexOf(x ?? ''); return i < 0 ? xs.length : i }
  const injuries = teams.flatMap(team => b.injuries
    .filter(i => i.team === team && STATUS_RANK.includes(i.status))
    .map((i, order) => ({ i, order }))
    .sort((x, y) => rank(POSITION_RANK, x.i.position) - rank(POSITION_RANK, y.i.position)
      || rank(STATUS_RANK, x.i.status) - rank(STATUS_RANK, y.i.status) || x.order - y.order)
    .slice(0, INJURIES_PER_TEAM)
    .map(({ i }) => ({ team: i.team, player: i.player, position: i.position, status: i.status, updated: i.updated })))
  return { steadySince, results, injuries }
}
