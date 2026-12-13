// Loads everything the investigator may look at into one in-memory bundle,
// BEFORE the agent runs. Tools are read-only views over this bundle, so:
//  - a run is reproducible (the bundle is saved with evals),
//  - tool calls are instant and can't fail on the network mid-loop,
//  - the verifier can check every claim against exactly what the agent saw.
import type { SupabaseClient } from '@supabase/supabase-js'
import { TEAM_SHORT_NAMES } from '@/lib/teams'
import { normalizeEspnTeam } from '@/lib/espn/results'
import type { ReportInputs } from './types'

export interface ScoutBundle {
  game: {
    id: string; home: string; away: string; kickoff: string; venue: string | null
    records: { home: string | null; away: string | null }
    pool: number | null
  }
  snapshots: { captured_at: string; book: string; home_spread: number }[]
  opener: { spread: number; at: string | null } | null
  injuries: { team: string; player: string; position: string | null; status: string; prevStatus: string | null; updated: string }[]
  news: { id: string; headline: string; description: string; published: string; teams: string[] }[]
  ats: { team: string; week: number; result: 'W' | 'L' | 'P'; margin: number }[]
}

type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

export function injuryKey(team: string, player: string): string {
  return `${team}:${player}`
}

/** Pure: ESPN game summary → injuries, news, venue, records. */
export function parseScoutSummary(json: unknown, teams: { home: string; away: string }, prev: ReportInputs | null) {
  const d = (json ?? {}) as Json
  const injuries: ScoutBundle['injuries'] = []
  for (const t of d.injuries ?? []) {
    const team = normalizeEspnTeam(t.team?.abbreviation ?? '')
    if (team !== teams.home && team !== teams.away) continue
    for (const i of t.injuries ?? []) {
      const player = i.athlete?.displayName
      if (!player || !i.status) continue
      const before = prev?.injuries?.[injuryKey(team, player)] ?? null
      injuries.push({
        team, player, position: i.athlete?.position?.abbreviation ?? null, status: i.status,
        prevStatus: before && before !== i.status ? before : null, updated: i.date ?? '',
      })
    }
  }

  const news: ScoutBundle['news'] = []
  for (const a of d.news?.articles ?? []) {
    const cats: string[] = (a.categories ?? []).filter((c: Json) => c.type === 'team').map((c: Json) => String(c.description ?? ''))
    const hit = [teams.home, teams.away].filter(code => cats.some(c => c.includes(TEAM_SHORT_NAMES[code] ?? code)))
    if (hit.length === 0 || !a.published) continue
    news.push({ id: String(a.id), headline: String(a.headline ?? ''), description: String(a.description ?? ''), published: a.published, teams: hit })
  }

  const comp = d.header?.competitions?.[0] ?? {}
  const rec = (side: 'home' | 'away') => {
    const c = (comp.competitors ?? []).find((x: Json) => x.homeAway === side)
    return c?.record?.[0]?.summary ?? null
  }
  return { injuries, news, venue: d.gameInfo?.venue?.fullName ?? null, records: { home: rec('home'), away: rec('away') } }
}

/** Pure: ESPN core odds → DraftKings opening home spread. */
export function parseOpener(json: unknown): { spread: number; at: string | null } | null {
  const items: Json[] = ((json ?? {}) as Json).items ?? []
  const dk = items.find(i => /draftkings/i.test(i.provider?.name ?? '')) ?? items[0]
  const raw = dk?.homeTeamOdds?.open?.pointSpread?.american
  const n = raw === undefined ? NaN : Number(String(raw).replace('+', ''))
  return Number.isFinite(n) ? { spread: n, at: null } : null
}

async function getJson(url: string): Promise<unknown | null> {
  try {
    const res = await fetch(url, { cache: 'no-store' })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

export async function loadBundle(admin: SupabaseClient, gameId: string, prev: ReportInputs | null): Promise<ScoutBundle> {
  const { data: g, error } = await admin.from('games')
    .select('id, home_team, away_team, kickoff_time, spread, espn_event_id, weeks(lines_snapshot_at)')
    .eq('id', gameId).single()
  if (error || !g) throw new Error(`game ${gameId} not found`)
  const locked = !!(g.weeks as unknown as { lines_snapshot_at: string | null } | null)?.lines_snapshot_at
  const teams = { home: g.home_team as string, away: g.away_team as string }

  const [snapRes, summary, odds, ats] = await Promise.all([
    admin.from('line_snapshots').select('captured_at, book, home_spread').eq('game_id', gameId).order('captured_at'),
    g.espn_event_id ? getJson(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${g.espn_event_id}`) : null,
    g.espn_event_id ? getJson(`https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/events/${g.espn_event_id}/competitions/${g.espn_event_id}/odds`) : null,
    loadAts(admin, [teams.home, teams.away]),
  ])
  const s = parseScoutSummary(summary, teams, prev)
  return {
    game: {
      id: g.id, home: teams.home, away: teams.away, kickoff: g.kickoff_time, venue: s.venue, records: s.records,
      pool: locked && g.spread !== null ? Number(g.spread) : null,
    },
    snapshots: (snapRes.data ?? []).map(r => ({ captured_at: new Date(r.captured_at).toISOString(), book: r.book, home_spread: Number(r.home_spread) })),
    opener: parseOpener(odds),
    injuries: s.injuries,
    news: s.news,
    ats,
  }
}

/** ATS results from our own graded games (the pool's locked line), both teams. */
async function loadAts(admin: SupabaseClient, teams: string[]): Promise<ScoutBundle['ats']> {
  const list = teams.join(',')
  const { data } = await admin.from('games')
    .select('home_team, away_team, spread, final_home_score, final_away_score, weeks(week_number)')
    .eq('status', 'final').not('spread', 'is', null)
    .or(`home_team.in.(${list}),away_team.in.(${list})`)
  const out: ScoutBundle['ats'] = []
  for (const r of data ?? []) {
    if (r.final_home_score === null || r.final_away_score === null) continue
    const week = (r.weeks as unknown as { week_number: number } | null)?.week_number ?? 0
    const homeMargin = r.final_home_score - r.final_away_score + Number(r.spread)
    for (const team of teams) {
      if (team !== r.home_team && team !== r.away_team) continue
      const margin = team === r.home_team ? homeMargin : -homeMargin
      out.push({ team, week, margin, result: margin > 0 ? 'W' : margin < 0 ? 'L' : 'P' })
    }
  }
  return out
}
