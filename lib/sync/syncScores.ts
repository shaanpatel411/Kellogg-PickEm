import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchWeekResults, fetchClosingLine, type EspnGameResult } from '@/lib/espn/results'
import { gradePick, type PickResult } from '@/lib/grading'
import { computeKickoffSlot } from '@/lib/schedule'
import { TEAM_SHORT_NAMES } from '@/lib/teams'

export interface GameRow {
  id: string
  week_id: string
  home_team: string
  away_team: string
  kickoff_time: string
  espn_event_id: string | null
}

const MATCH_WINDOW_MS = 4 * 24 * 60 * 60 * 1000

// ESPN event id wins; otherwise the same home/away pair within ±4 days of
// kickoff (division rivals meet twice a season, so the pair alone isn't a key).
export function matchEventToGame(event: EspnGameResult, games: GameRow[]): GameRow | null {
  const linked = games.find(g => g.espn_event_id === event.eventId)
  if (linked) return linked

  const eventMs = new Date(event.kickoffTime).getTime()
  let best: GameRow | null = null
  let bestDiff = Infinity
  for (const g of games) {
    if (g.home_team !== event.homeTeam || g.away_team !== event.awayTeam) continue
    if (g.espn_event_id && g.espn_event_id !== event.eventId) continue
    const diff = Math.abs(new Date(g.kickoff_time).getTime() - eventMs)
    if (diff <= MATCH_WINDOW_MS && diff < bestDiff) {
      best = g
      bestDiff = diff
    }
  }
  return best
}

// PostgREST caps responses at 1000 rows; page through everything. Callers
// must order by a unique column so pages don't skip or repeat rows.
export async function selectAll<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>
): Promise<T[]> {
  const pageSize = 1000
  const rows: T[] = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await build(from, from + pageSize - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < pageSize) return rows
  }
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

export async function syncWeekScores(
  admin: SupabaseClient,
  seasonYear: number,
  week: number,
  opts: { withLines: boolean }
): Promise<{ updated: number; inserted: number; gamesMissingLines: number }> {
  const { data: weekRow, error: weekError } = await admin
    .from('weeks')
    .select('id')
    .eq('season_year', seasonYear)
    .eq('week_number', week)
    .single()
  if (weekError || !weekRow) throw weekError ?? new Error(`No week row for ${seasonYear} wk ${week}`)

  const seasonGames = await selectAll<GameRow>((from, to) =>
    admin
      .from('games')
      .select('id, week_id, home_team, away_team, kickoff_time, espn_event_id, weeks!inner(season_year)')
      .eq('weeks.season_year', seasonYear)
      .order('id')
      .range(from, to)
  )

  const events = await fetchWeekResults(seasonYear, week)
  let updated = 0
  let inserted = 0
  let gamesMissingLines = 0

  for (const event of events) {
    const scoreFields = {
      espn_event_id: event.eventId,
      week_id: weekRow.id,
      kickoff_time: event.kickoffTime,
      kickoff_slot: computeKickoffSlot(event.kickoffTime),
      status: event.status,
      home_score: event.homeScore,
      away_score: event.awayScore,
      period: event.period,
      clock: event.clock,
      ...(event.status === 'final'
        ? { final_home_score: event.homeScore, final_away_score: event.awayScore }
        : {}),
      ...(event.broadcastNetwork ? { broadcast_network: event.broadcastNetwork } : {}),
      updated_at: new Date().toISOString(),
    }

    let lineFields = {}
    if (opts.withLines) {
      const line = await fetchClosingLine(event.eventId)
      if (line) {
        lineFields = {
          spread: line.homeSpread,
          favorite_team: line.homeSpread < 0 ? event.homeTeam : line.homeSpread > 0 ? event.awayTeam : null,
          over_under: line.overUnder,
        }
      } else {
        gamesMissingLines++
      }
    }

    const match = matchEventToGame(event, seasonGames)
    if (match) {
      const { error } = await admin.from('games').update({ ...scoreFields, ...lineFields }).eq('id', match.id)
      if (error) throw error
      match.espn_event_id = event.eventId
      updated++
    } else {
      const { error } = await admin.from('games').insert({
        ...scoreFields,
        ...lineFields,
        home_team: event.homeTeam,
        away_team: event.awayTeam,
        home_team_full: TEAM_SHORT_NAMES[event.homeTeam] ?? event.homeTeam,
        away_team_full: TEAM_SHORT_NAMES[event.awayTeam] ?? event.awayTeam,
      })
      if (error) throw error
      inserted++
    }
  }

  return { updated, inserted, gamesMissingLines }
}

interface FinalGame { id: string; home_team: string; home_score: number; away_score: number }
interface PendingPick { id: string; game_id: string; picked_team: string; spread_at_pick_time: number | null }

// Grades every still-pending pick on a final game. Idempotent: graded picks
// are no longer 'pending', so reruns only touch newly final games.
export async function gradeFinalGames(admin: SupabaseClient, weekIds?: string[]): Promise<number> {
  const finals = await selectAll<FinalGame>((from, to) => {
    let q = admin
      .from('games')
      .select('id, home_team, home_score, away_score')
      .eq('status', 'final')
      .not('home_score', 'is', null)
      .not('away_score', 'is', null)
    if (weekIds) q = q.in('week_id', weekIds)
    return q.order('id').range(from, to)
  })
  if (finals.length === 0) return 0
  const gameById = new Map(finals.map(g => [g.id, g]))

  const byResult: Record<PickResult, string[]> = { win: [], loss: [], push: [] }
  for (const ids of chunk([...gameById.keys()], 100)) {
    const pending = await selectAll<PendingPick>((from, to) =>
      admin
        .from('picks')
        .select('id, game_id, picked_team, spread_at_pick_time')
        .eq('result', 'pending')
        .in('game_id', ids)
        .order('id')
        .range(from, to)
    )
    for (const pick of pending) {
      const game = gameById.get(pick.game_id)
      if (!game || pick.spread_at_pick_time === null) continue
      const result = gradePick({
        pickedTeam: pick.picked_team,
        homeTeam: game.home_team,
        homeSpread: Number(pick.spread_at_pick_time),
        homeScore: game.home_score,
        awayScore: game.away_score,
      })
      byResult[result].push(pick.id)
    }
  }

  let graded = 0
  for (const result of Object.keys(byResult) as PickResult[]) {
    for (const ids of chunk(byResult[result], 200)) {
      const { error } = await admin.from('picks').update({ result }).in('id', ids)
      if (error) throw error
      graded += ids.length
    }
  }
  return graded
}
