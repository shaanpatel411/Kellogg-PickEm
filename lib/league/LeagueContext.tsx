'use client'
// League-wide data every tab needs (settings, weeks, players, me), loaded
// once per session with the browser Supabase client (RLS applies).
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createClient } from '@/lib/supabase/client'

export interface LeagueSettings { league_name: string; season_year: number; picks_per_week: number; entry_fee: number; place_prizes: number[]; weekly_prize: number }
export interface WeekRow { id: string; week_number: number; season_year: number; lock_time: string; lines_snapshot_at: string | null; gameCount: number }
export interface Player { id: string; name: string; display_name: string | null; avatar_color: string | null; is_demo: boolean }

interface LeagueData {
  me: string
  settings: LeagueSettings | null
  weeks: WeekRow[]
  players: Map<string, Player>
  currentWeek: number
  loading: boolean
}

const Ctx = createContext<LeagueData | null>(null)

// The active week is the one whose lines were snapshotted most recently
// (same rule the server has always used).
export function currentWeekNumber(weeks: WeekRow[]): number {
  const snapped = weeks.filter(w => w.lines_snapshot_at)
  if (snapped.length === 0) return weeks[0]?.week_number ?? 1
  return snapped.reduce((a, b) => (b.lines_snapshot_at! > a.lines_snapshot_at! ? b : a)).week_number
}

export function LeagueProvider({ me, children }: { me: string; children: ReactNode }) {
  const [state, setState] = useState<Omit<LeagueData, 'me' | 'currentWeek'>>({ settings: null, weeks: [], players: new Map(), loading: true })

  useEffect(() => {
    const supabase = createClient()
    let cancelled = false
    ;(async () => {
      const [settingsRes, weeksRes, gamesRes, usersRes] = await Promise.all([
        supabase.from('league_settings').select('league_name, season_year, picks_per_week, entry_fee, place_prizes, weekly_prize').eq('id', 1).maybeSingle(),
        supabase.from('weeks').select('id, week_number, season_year, lock_time, lines_snapshot_at').order('week_number'),
        supabase.from('games').select('week_id'),
        supabase.from('users').select('id, name, display_name, avatar_color, is_demo'),
      ])
      if (cancelled) return
      const counts = new Map<string, number>()
      for (const g of gamesRes.data ?? []) counts.set(g.week_id, (counts.get(g.week_id) ?? 0) + 1)
      const season = settingsRes.data?.season_year
      setState({
        settings: settingsRes.data as LeagueSettings | null,
        weeks: (weeksRes.data ?? [])
          .filter(w => !season || w.season_year === season)
          .map(w => ({ ...w, gameCount: counts.get(w.id) ?? 0 })),
        players: new Map((usersRes.data ?? []).map(u => [u.id, u as Player])),
        loading: false,
      })
    })()
    return () => { cancelled = true }
  }, [])

  const value = useMemo<LeagueData>(() => ({ ...state, me, currentWeek: currentWeekNumber(state.weeks) }), [state, me])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useLeague(): LeagueData {
  const v = useContext(Ctx)
  if (!v) throw new Error('useLeague must be used inside LeagueProvider')
  return v
}

export function playerName(p: Player | undefined): string {
  return p?.display_name || p?.name || 'Player'
}
