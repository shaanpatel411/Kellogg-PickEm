// Posts Pick'Em Bot's league-chat cards (lines published, week final, weekly
// recap) for every week that has reached that point. Idempotent: a card that
// already exists for (kind, week) is never posted twice.
import type { SupabaseClient } from '@supabase/supabase-js'
import { selectAll } from '@/lib/sync/syncScores'
import { gradedWeekIds, weeklyWinnerList, type SeasonPick } from '@/lib/league/season'
import { teamSpread } from '@/lib/league/format'
import type { WeekGame } from '@/lib/league/useWeek'
import { linesPublishedPost, weekFinalPost, weeklyRecapPost } from './recap'

const HOUR = 3600_000

// Week-final cards land the Tuesday after the last game, 10am Central.
function tuesdayAfter(ms: number): number {
  const d = new Date(ms + 5 * HOUR)
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 16))
  while (t.getUTCDay() !== 2 || t.getTime() < ms) t.setUTCDate(t.getUTCDate() + 1)
  return t.getTime()
}

export async function postLeagueEvents(admin: SupabaseClient): Promise<number> {
  const { data: settings } = await admin.from('league_settings').select('season_year, weekly_prize').eq('id', 1).single()
  const season = settings?.season_year ?? 2026
  const { data: weeks } = await admin.from('weeks').select('id, week_number, lines_snapshot_at').eq('season_year', season)
  const games = await selectAll<WeekGame>((f, t) => admin.from('games').select('id, week_id, home_team, away_team, spread, over_under, kickoff_time, kickoff_slot, broadcast_network, status, home_score, away_score, period, clock').order('id').range(f, t))
  const picks = await selectAll<SeasonPick>((f, t) => admin.from('picks').select('user_id, week_id, game_id, picked_team, result').order('id').range(f, t))
  const entries = await selectAll<{ user_id: string; week_id: string; tiebreaker_guess: number | null }>((f, t) => admin.from('week_entries').select('user_id, week_id, tiebreaker_guess').order('id').range(f, t))
  const { data: users } = await admin.from('users').select('id, name, display_name')
  const { data: existing } = await admin.from('league_messages').select('kind, week_id').neq('kind', 'user')
  const have = new Set((existing ?? []).map(m => `${m.kind}:${m.week_id}`))
  const nameOf = (id: string) => { const u = users?.find(x => x.id === id); return u?.display_name || u?.name || 'Someone' }
  const graded = gradedWeekIds(weeks ?? [], games)
  const rows: object[] = []

  for (const w of weeks ?? []) {
    const wg = games.filter(g => g.week_id === w.id)
    if (wg.length === 0) continue
    if (w.lines_snapshot_at && !have.has(`lines_published:${w.id}`)) {
      rows.push({ ...linesPublishedPost(w.week_number, wg.length), user_id: null, week_id: w.id, created_at: w.lines_snapshot_at })
    }
    if (!graded.has(w.id)) continue
    const lastKick = Math.max(...wg.map(g => new Date(g.kickoff_time).getTime()))
    const wp = picks.filter(p => p.week_id === w.id)
    const card = new Map<string, { w: number; l: number; p: number }>()
    let poolW = 0, poolL = 0, poolP = 0
    for (const p of wp) {
      const c = card.get(p.user_id) ?? { w: 0, l: 0, p: 0 }
      if (p.result === 'win') { c.w++; poolW++ } else if (p.result === 'loss') { c.l++; poolL++ } else if (p.result === 'push') { c.p++; poolP++ }
      card.set(p.user_id, c)
    }
    const cards = [...card.values()]
    const perfects = cards.filter(c => c.l === 0 && c.p === 0 && c.w > 0).length
    const winless = cards.filter(c => c.w === 0 && c.l > 0).length
    if (!have.has(`week_final:${w.id}`)) {
      const f = weekFinalPost({ weekNumber: w.week_number, poolW, poolL, poolP, perfects, winless })
      rows.push({ kind: f.kind, body: f.body, payload: f.payload, user_id: null, week_id: w.id, created_at: new Date(tuesdayAfter(lastKick)).toISOString() })
    }
    if (!have.has(`weekly_recap:${w.id}`)) {
      const ww = weeklyWinnerList({ weeks: [w], games, picks, entries, prize: settings?.weekly_prize ?? 0 })[0]
      const sides = new Map<string, { gameId: string; team: string; users: string[]; result: string }>()
      for (const p of wp) {
        const k = `${p.game_id}:${p.picked_team}`
        const s = sides.get(k) ?? { gameId: p.game_id, team: p.picked_team, users: [], result: p.result }
        s.users.push(p.user_id)
        sides.set(k, s)
      }
      const total = card.size
      const gameById = new Map(wg.map(g => [g.id, g]))
      const top = [...sides.values()].sort((a, b) => b.users.length - a.users.length)[0]
      const best = [...sides.values()].filter(s => s.result === 'win').sort((a, b) => a.users.length - b.users.length)[0]
      const describe = (s: typeof top) => {
        const g = gameById.get(s.gameId)!
        const home = s.team === g.home_team
        return { team: s.team, spread: teamSpread(g, s.team), opponent: home ? g.away_team : g.home_team, score: home ? `${g.home_score}–${g.away_score}` : `${g.away_score}–${g.home_score}` }
      }
      const recap = weeklyRecapPost({
        weekNumber: w.week_number,
        winners: (ww?.winners ?? []).map(x => ({ name: nameOf(x.userId), w: x.wins, l: x.losses, p: x.pushes, guess: x.guess, off: x.off })),
        perfects, disasters: winless,
        mostBacked: top ? { ...describe(top), takers: top.users.length, total, result: top.result as 'win' | 'loss' | 'push' } : null,
        bestCall: best && best !== top ? { team: best.team, spread: describe(best).spread, takers: best.users.length, total, names: best.users.slice(0, 3).map(nameOf) } : null,
      })
      rows.push({ kind: recap.kind, body: recap.body, payload: { title: recap.title }, user_id: null, week_id: w.id, created_at: new Date(tuesdayAfter(lastKick) + 60_000).toISOString() })
    }
  }
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await admin.from('league_messages').insert(rows.slice(i, i + 200))
    if (error) throw error
  }
  return rows.length
}
