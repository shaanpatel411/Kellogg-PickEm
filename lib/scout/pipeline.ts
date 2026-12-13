// Orchestration. Two entry points:
//   tick()      — the 2-hourly background job: record → detect → run → alert
//   runScout()  — one game through investigate → verify → write → save
//
// The agent never runs because someone opened a screen. Taps read the cached
// scouting_reports row; this module is the only writer of that table.
import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchOddsEvents } from '@/lib/odds-api/adapter'
import { fetchWeekResults } from '@/lib/espn/results'
import { matchEventToGame, type GameRow } from '@/lib/sync/syncScores'
import { DISPLAY_TZ } from '@/lib/league/format'
import { investigate, INVESTIGATOR_MODEL, type ModelClient } from './agent'
import { verify, computePull, lineFacts } from './verify'
import { write, WRITER_MODEL, type WriterClient } from './write'
import { loadBundle, parseScoutSummary, injuryKey, TRACK_WINDOW_MS, type ScoutBundle } from './data'
import { bookSpreads, crossedKeys, detectTriggers, marketOf, MOVE_THRESHOLD } from './market'
import { costUsd } from './cost'
import type { ReportInputs, ReportRow, Trigger } from './types'

export const MAX_RUNS_PER_TICK = 20 // parallel; a Sunday-night re-post moves most games at once
const HORIZON_MS = TRACK_WINDOW_MS // start tracking (and scouting) a game two weeks out
const PRIORITY: Trigger[] = ['manual', 'line_move', 'injury_change', 'news', 'new_game', 'stale']

export interface Clients { investigator: ModelClient; writer: WriterClient }

/** Storage seam: Supabase in production, in-memory in tests. */
export interface ScoutStore {
  prevReport(gameId: string): Promise<ReportRow | null>
  loadBundle(gameId: string, prev: ReportInputs | null): Promise<ScoutBundle>
  startRun(gameId: string, trigger: Trigger, model: string): Promise<string>
  finishRun(runId: string, patch: Record<string, unknown>): Promise<void>
  saveReport(row: ReportRow): Promise<void>
}

export function planRuns(cands: { gameId: string; triggers: Trigger[]; kickoff: string }[], max = MAX_RUNS_PER_TICK) {
  const rank = (ts: Trigger[]) => Math.min(...ts.map(t => PRIORITY.indexOf(t)))
  return cands
    .filter(c => c.triggers.length > 0)
    .sort((a, b) => rank(a.triggers) - rank(b.triggers) || a.kickoff.localeCompare(b.kickoff))
    .slice(0, max)
    .map(c => ({ gameId: c.gameId, trigger: PRIORITY[rank(c.triggers)], kickoff: c.kickoff }))
}

export function inputsOf(b: ScoutBundle, market: number | null): ReportInputs {
  return {
    market,
    injuries: Object.fromEntries(b.injuries.map(i => [injuryKey(i.team, i.player), i.status])),
    newsIds: b.news.map(n => n.id),
  }
}

export async function runScout(store: ScoutStore, gameId: string, trigger: Trigger, clients: Clients) {
  const prev = await store.prevReport(gameId)
  const bundle = await store.loadBundle(gameId, prev?.inputs ?? null)
  const runId = await store.startRun(gameId, trigger, INVESTIGATOR_MODEL)

  const inv = await investigate(bundle, clients.investigator, { review: (f, seen) => verify(f, bundle, seen).decisions })
  const invCost = costUsd(INVESTIGATOR_MODEL, inv.usage)
  if (inv.status === 'failed' || !inv.findings) {
    await store.finishRun(runId, {
      status: 'failed', error: inv.error ?? 'unknown', steps: inv.steps, finished_at: new Date().toISOString(),
      input_tokens: inv.usage.input, output_tokens: inv.usage.output, cost_usd: invCost,
    })
    return { status: 'failed' as const, runId, error: inv.error }
  }

  const { kept, decisions } = verify(inv.findings, bundle, inv.seenEvidence)
  const facts = lineFacts(bundle, kept)
  const pull = computePull(kept)
  const wr = await write(facts, kept, pull, { home: bundle.game.home, away: bundle.game.away }, clients.writer)
  const status = kept.length > 0 ? 'ok' as const : 'no_explanation' as const

  await store.saveReport({
    game_id: gameId, run_id: runId, updated_at: new Date().toISOString(), status,
    line: facts, signals: kept, pull, text: wr.text, sources_count: inv.seenEvidence.size,
    inputs: inputsOf(bundle, facts.market),
  })
  await store.finishRun(runId, {
    status, finished_at: new Date().toISOString(),
    steps: [...inv.steps, { turn: 0, kind: 'writer', name: WRITER_MODEL, result: wr.usedFallback ? `template fallback — ${wr.fallbackReason}` : 'model copy passed post-check', ms: 0 }],
    verifier: [...decisions, { title: '(agent status)', kind: 'meta', direction: '-', kept: true, reason: `agent said ${inv.findings.status}; ${kept.length}/${inv.findings.signals.length} signals kept` }],
    input_tokens: inv.usage.input + wr.usage.input, output_tokens: inv.usage.output + wr.usage.output,
    cost_usd: invCost + costUsd(WRITER_MODEL, wr.usage),
  })
  return { status, runId, kept: kept.length, topCause: kept.find(s => s.kind !== 'line_move')?.title ?? null }
}

export function supabaseStore(admin: SupabaseClient): ScoutStore {
  return {
    async prevReport(gameId) {
      const { data } = await admin.from('scouting_reports').select('*').eq('game_id', gameId).maybeSingle()
      return (data as ReportRow | null) ?? null
    },
    loadBundle: (gameId, prev) => loadBundle(admin, gameId, prev),
    async startRun(gameId, trigger, model) {
      const { data, error } = await admin.from('scout_runs').insert({ game_id: gameId, trigger, model }).select('id').single()
      if (error || !data) throw new Error(`could not start run: ${error?.message}`)
      return data.id
    },
    async finishRun(runId, patch) {
      await admin.from('scout_runs').update(patch).eq('id', runId)
    },
    async saveReport(row) {
      const { error } = await admin.from('scouting_reports').upsert(row, { onConflict: 'game_id' })
      if (error) throw new Error(`could not save report: ${error.message}`)
    },
  }
}

const KICK = (iso: string) => {
  const d = new Date(iso)
  const day = d.toLocaleDateString('en-US', { weekday: 'short', timeZone: DISPLAY_TZ })
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: DISPLAY_TZ })
  return `${day} ${time}`
}

export function alertMessage(teams: { home: string; away: string }, market: number, crossed: number[], kickoff: string, cause: string | null): string {
  const side = market <= 0 ? `${teams.home} moved to ${market === 0 ? 'PK' : `−${Math.abs(market)}`}` : `${teams.away} moved to −${market}`
  return [`${side}${crossed.length ? ` (crossed ${crossed.join(', ')})` : ''}`, KICK(kickoff), cause].filter(Boolean).join(' · ')
}

async function getJson(url: string): Promise<unknown | null> {
  try {
    const r = await fetch(url, { cache: 'no-store' })
    return r.ok ? await r.json() : null
  } catch {
    return null
  }
}

type TickGame = GameRow & { odds_api_id: string | null; weeks: { week_number: number; season_year: number } | null }

export async function tick(admin: SupabaseClient, clients: Clients, now = new Date()) {
  // 1. Record: one Odds API request covers every upcoming game.
  const events = await fetchOddsEvents()
  const { data: rows } = await admin.from('games')
    .select('id, week_id, home_team, away_team, kickoff_time, espn_event_id, odds_api_id, weeks(week_number, season_year)')
    .eq('status', 'scheduled')
    .gt('kickoff_time', now.toISOString())
    .lt('kickoff_time', new Date(now.getTime() + HORIZON_MS).toISOString())
  const games = (rows ?? []) as unknown as TickGame[]
  const capturedAt = new Date(Math.floor(now.getTime() / 60_000) * 60_000).toISOString()
  const marketNow = new Map<string, number | null>()
  const snaps: { game_id: string; captured_at: string; book: string; home_spread: number }[] = []
  for (const g of games) {
    const ev = events.find(e => e.id === g.odds_api_id)
    const spreads = ev ? bookSpreads(ev) : []
    spreads.forEach(s => snaps.push({ game_id: g.id, captured_at: capturedAt, ...s }))
    marketNow.set(g.id, marketOf(spreads.map(s => s.home_spread)).market)
  }
  if (snaps.length) await admin.from('line_snapshots').upsert(snaps, { onConflict: 'game_id,book,captured_at', ignoreDuplicates: true })

  // Link ESPN events (injuries + news live there) for weeks we haven't linked yet.
  const missing = games.filter(g => !g.espn_event_id && g.weeks)
  const weeks = [...new Map(missing.map(g => [`${g.weeks!.season_year}-${g.weeks!.week_number}`, g.weeks!])).values()]
  for (const w of weeks) {
    const results = await fetchWeekResults(w.season_year, w.week_number).catch(() => [])
    for (const ev of results) {
      const g = matchEventToGame(ev, missing)
      if (g && !g.espn_event_id) {
        g.espn_event_id = ev.eventId
        await admin.from('games').update({ espn_event_id: ev.eventId }).eq('id', g.id)
      }
    }
  }

  // 2. Detect: compare each game against its last report.
  const { data: reports } = await admin.from('scouting_reports').select('game_id, updated_at, inputs').in('game_id', games.map(g => g.id))
  const byGame = new Map((reports ?? []).map(r => [r.game_id as string, r as { updated_at: string; inputs: ReportInputs }]))
  const cands = await Promise.all(games.map(async g => {
    const summary = g.espn_event_id ? await getJson(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${g.espn_event_id}`) : null
    const s = parseScoutSummary(summary, { home: g.home_team, away: g.away_team }, null)
    const triggers = detectTriggers({
      now, report: byGame.get(g.id) ?? null, market: marketNow.get(g.id) ?? null,
      injuries: Object.fromEntries(s.injuries.map(i => [injuryKey(i.team, i.player), i.status])),
      newsIds: s.news.map(n => n.id),
    })
    return { gameId: g.id, triggers, kickoff: g.kickoff_time }
  }))

  // 3. Run: the agent only where something changed, in parallel, bounded.
  const plan = planRuns(cands)
  const store = supabaseStore(admin)
  const runs = await Promise.all(plan.map(p =>
    runScout(store, p.gameId, p.trigger, clients).catch(e => ({ status: 'failed' as const, runId: null, error: String(e) })),
  ))

  // 4. Alert: a ≥0.5 move or key-number crossing since the last report.
  const alerts: string[] = []
  for (const g of games) {
    const prev = byGame.get(g.id)?.inputs.market
    const m = marketNow.get(g.id)
    if (prev === undefined || prev === null || m === null || m === undefined) continue
    const crossed = crossedKeys(prev, m)
    if (Math.abs(m - prev) < MOVE_THRESHOLD && crossed.length === 0) continue
    const i = plan.findIndex(p => p.gameId === g.id)
    const run = i >= 0 ? (runs[i] as { topCause?: string | null }) : null
    const message = alertMessage({ home: g.home_team, away: g.away_team }, m, crossed, g.kickoff_time, run?.topCause ?? null)
    await admin.from('scout_alert_events').insert({ game_id: g.id, message })
    alerts.push(message)
  }

  return {
    capturedAt, games: games.length, snapshots: snaps.length,
    planned: plan.map(p => ({ gameId: p.gameId, trigger: p.trigger })),
    runs: runs.map(r => ({ status: r.status, runId: r.runId })), alerts,
  }
}
