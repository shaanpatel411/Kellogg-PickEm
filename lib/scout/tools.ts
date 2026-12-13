// The investigator's tools. Five read-only views over the pre-loaded bundle,
// plus submit_findings, which is how the agent ends its run with structured
// output. Every item a tool returns carries a stable evidence_id; the verifier
// later rejects any claim that cites an id the agent was never shown.
import type Anthropic from '@anthropic-ai/sdk'
import type { ScoutBundle } from './data'
import { median } from './market'

export interface ToolResult { content: unknown; evidenceIds: string[] }

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export function lineSeries(snapshots: ScoutBundle['snapshots']): { at: string; market: number; books: number }[] {
  const byTime = new Map<string, number[]>()
  for (const s of snapshots) {
    if (!byTime.has(s.captured_at)) byTime.set(s.captured_at, [])
    byTime.get(s.captured_at)!.push(s.home_spread)
  }
  return [...byTime.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([at, xs]) => ({ at, market: median(xs)!, books: xs.length }))
}

function teamArg(b: ScoutBundle, input: Record<string, unknown>): string {
  const team = String(input.team ?? '').toUpperCase()
  if (team !== b.game.home && team !== b.game.away) throw new Error(`team ${team || '(none)'} is not in this game (${b.game.away} @ ${b.game.home})`)
  return team
}

export const injuryEvidenceId = (i: ScoutBundle['injuries'][number]) => `inj:${i.team}:${slug(i.player)}:${i.updated}`

/** A team's last 3 completed games, newest first. */
export function recentResults(b: ScoutBundle, team: string, n = 3): ScoutBundle['results'] {
  return b.results.filter(r => r.team === team).sort((x, y) => y.endedAt.localeCompare(x.endedAt)).slice(0, n)
}

export function runTool(b: ScoutBundle, name: string, input: Record<string, unknown>): ToolResult {
  switch (name) {
    case 'get_line_history': {
      const series = lineSeries(b.snapshots)
      const last = series.at(-1)?.at
      const current = b.snapshots.filter(s => s.captured_at === last)
      return {
        evidenceIds: series.map(s => `line:${s.at}`),
        content: {
          note: 'All lines are the HOME team line (negative = home favored). We track each game for the two weeks before kickoff; the opening line is our first reading.',
          home: b.game.home, away: b.game.away,
          pool_home_line: b.game.pool,
          opening_home_line: series[0] ? { evidence_id: `line:${series[0].at}`, home_line: series[0].market, at: series[0].at } : null,
          series: series.map(s => ({ evidence_id: `line:${s.at}`, at: s.at, market_home_line: s.market, books: s.books })),
          current_books: current.map(s => ({ book: s.book, home_line: s.home_spread })),
        },
      }
    }
    case 'get_injuries': {
      const team = teamArg(b, input)
      const rows = b.injuries.filter(i => i.team === team).map(i => ({
        evidence_id: injuryEvidenceId(i),
        player: i.player, position: i.position, status: i.status, previous_status: i.prevStatus, updated_at: i.updated,
      }))
      return { evidenceIds: rows.map(r => r.evidence_id), content: rows }
    }
    case 'get_news': {
      const team = teamArg(b, input)
      const rows = b.news.filter(n => n.teams.includes(team)).map(n => ({
        evidence_id: `news:${n.id}`, headline: n.headline, description: n.description, published_at: n.published,
      }))
      return { evidenceIds: rows.map(r => r.evidence_id), content: rows }
    }
    case 'get_recent_results': {
      const team = teamArg(b, input)
      const rows = recentResults(b, team).map(r => ({
        evidence_id: `res:${team}:${r.week}`, week: r.week, opponent: r.opponent, home_or_away: r.home ? 'home' : 'away',
        result: `${r.score > r.oppScore ? 'W' : r.score < r.oppScore ? 'L' : 'T'} ${r.score}-${r.oppScore}`,
        team_line: r.spread, beat_spread_by: r.cover, ended_at: r.endedAt,
      }))
      return { evidenceIds: rows.map(r => r.evidence_id), content: rows }
    }
    case 'get_game_context': {
      const g = b.game
      return {
        evidenceIds: [`ctx:${g.id}`],
        content: { evidence_id: `ctx:${g.id}`, home: g.home, away: g.away, kickoff: g.kickoff, venue: g.venue, home_record: g.records.home, away_record: g.records.away },
      }
    }
    default:
      throw new Error(`unknown tool ${name}`)
  }
}

const TEAM = { type: 'string', description: 'Team code, e.g. "SF". Must be one of the two teams in this game.' }
const GAME = { type: 'string', description: 'The game id given in the task.' }

export const TOOL_DEFS: Anthropic.Beta.Messages.BetaTool[] = [
  {
    name: 'get_line_history', strict: true,
    description: 'Market line over time (median across sportsbooks at each reading), the opening line, the pool\'s locked line, and each book\'s current line. Use this first: it tells you whether and when the line moved.',
    input_schema: { type: 'object', properties: { game_id: GAME }, required: ['game_id'], additionalProperties: false },
  },
  {
    name: 'get_injuries', strict: true,
    description: 'Current injury report for one team: player, position, status, and previous_status if we saw it change since our last report. updated_at is when ESPN last refreshed the entry, not when the news broke, so only entries with a previous_status have a usable time. It does not say who starts.',
    input_schema: { type: 'object', properties: { team: TEAM }, required: ['team'], additionalProperties: false },
  },
  {
    name: 'get_news', strict: true,
    description: 'Recent headlines that mention one team, with publish times.',
    input_schema: { type: 'object', properties: { team: TEAM }, required: ['team'], additionalProperties: false },
  },
  {
    name: 'get_recent_results', strict: true,
    description: 'A team\'s last 3 games, newest first: opponent, score, the team\'s line, how much it beat (+) or missed (−) the spread by, and roughly when the game ended. Markets re-rate teams after results, so check this when injuries and news do not explain a move.',
    input_schema: { type: 'object', properties: { team: TEAM }, required: ['team'], additionalProperties: false },
  },
  {
    name: 'get_game_context', strict: true,
    description: 'Teams, kickoff time, venue and records.',
    input_schema: { type: 'object', properties: { game_id: GAME }, required: ['game_id'], additionalProperties: false },
  },
  {
    name: 'submit_findings', strict: true,
    description: 'Call exactly once, last, to finish. Report only causes supported by evidence ids you were shown.',
    input_schema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['explained', 'no_explanation'] },
        signals: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              kind: { type: 'string', enum: ['line_move', 'injury', 'news', 'result'] },
              title: { type: 'string', description: 'Under 60 characters.' },
              detail: { type: 'string', description: 'One sentence, under 140 characters.' },
              direction: { type: 'string', enum: ['toward_home', 'toward_away', 'priced_in'] },
              evidence: { type: 'array', items: { type: 'string' }, description: 'evidence_ids from tool results.' },
              claims: {
                type: 'object',
                properties: {
                  moved_points: { type: ['number', 'null'], description: 'Change in market home line between the two cited line readings (later minus earlier).' },
                  event_time: { type: ['string', 'null'], description: 'ISO time the injury/news happened, or the result\'s ended_at.' },
                  move_time: { type: ['string', 'null'], description: 'ISO time of the line reading where the move shows up.' },
                },
                required: ['moved_points', 'event_time', 'move_time'],
                additionalProperties: false,
              },
            },
            required: ['kind', 'title', 'detail', 'direction', 'evidence', 'claims'],
            additionalProperties: false,
          },
        },
      },
      required: ['status', 'signals'],
      additionalProperties: false,
    },
  },
]
