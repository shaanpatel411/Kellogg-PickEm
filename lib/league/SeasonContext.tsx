'use client'
// Every game, visible pick and entry for the season, loaded once and shared
// by Standings, My Season and Pool Stats. Others' picks become visible at
// each game's kickoff (RLS). Refreshes every 60s while a game is live.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { WeekGame } from './useWeek'
import { isLive } from './useWeek'
import type { SeasonPick } from './season'

export interface EntryLite { user_id: string; week_id: string; tiebreaker_guess: number | null; first_submitted_at: string | null; last_submitted_at: string | null }
interface SeasonData { games: WeekGame[]; picks: SeasonPick[]; entries: EntryLite[]; loading: boolean; reload: () => Promise<void> }

const Ctx = createContext<SeasonData | null>(null)

async function pageAll<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await fetchPage(from, from + 999)
    if (error) throw error
    out.push(...(data ?? []))
    if (!data || data.length < 1000) return out
  }
}

export function SeasonProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<SeasonData, 'reload'>>({ games: [], picks: [], entries: [], loading: true })

  const load = useCallback(async () => {
    const supabase = createClient()
    const [games, picks, entries] = await Promise.all([
      pageAll<WeekGame>((f, t) => supabase.from('games').select('id, week_id, home_team, away_team, spread, over_under, kickoff_time, kickoff_slot, broadcast_network, status, home_score, away_score, period, clock').order('id').range(f, t)),
      pageAll<SeasonPick>((f, t) => supabase.from('picks').select('user_id, week_id, game_id, picked_team, result').order('id').range(f, t)),
      pageAll<EntryLite>((f, t) => supabase.from('week_entries').select('user_id, week_id, tiebreaker_guess, first_submitted_at, last_submitted_at').order('id').range(f, t)),
    ])
    setState({ games, picks, entries, loading: false })
  }, [])

  useEffect(() => { load().catch(err => console.error('Season load failed', err)) }, [load])

  const anyLive = state.games.some(g => isLive(g))
  useEffect(() => {
    if (!anyLive) return
    const id = window.setInterval(async () => {
      if (document.hidden) return
      try { await fetch('/api/scores/refresh', { method: 'POST' }) } catch {}
      await load()
    }, 60_000)
    return () => window.clearInterval(id)
  }, [anyLive, load])

  const value = useMemo(() => ({ ...state, reload: load }), [state, load])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSeason(): SeasonData {
  const v = useContext(Ctx)
  if (!v) throw new Error('useSeason must be used inside SeasonProvider')
  return v
}
