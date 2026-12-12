'use client'
// Everything the Picks tab shows for one week: games (live scores included),
// my picks + entry, and every pick RLS lets me see (others' picks appear at
// each game's kickoff). Refreshes live scores every 60s while a game is on.
import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export interface WeekGame {
  id: string
  week_id: string
  home_team: string
  away_team: string
  spread: number | null
  over_under: number | null
  kickoff_time: string
  kickoff_slot: string | null
  broadcast_network: string | null
  status: 'scheduled' | 'in_progress' | 'final'
  home_score: number | null
  away_score: number | null
  period: number | null
  clock: string | null
}
export interface PickRow { id: string; user_id: string; game_id: string; picked_team: string; spread_at_pick_time: number; result: string }
export interface EntryRow { user_id: string; tiebreaker_guess: number | null; first_submitted_at: string | null; last_submitted_at: string | null }

export interface WeekData {
  games: WeekGame[]
  myPicks: PickRow[]
  myEntry: EntryRow | null
  allPicks: PickRow[]
  entries: EntryRow[]
  loading: boolean
  reload: () => Promise<void>
}

const GAME_FIELDS = 'id, week_id, home_team, away_team, spread, over_under, kickoff_time, kickoff_slot, broadcast_network, status, home_score, away_score, period, clock'

export function isLive(g: WeekGame, now = Date.now()): boolean {
  return g.status === 'in_progress' || (g.status !== 'final' && new Date(g.kickoff_time).getTime() <= now && now - new Date(g.kickoff_time).getTime() < 5 * 3600 * 1000)
}

export function useWeek(weekId: string | null, me: string): WeekData {
  const [data, setData] = useState<Omit<WeekData, 'reload'>>({ games: [], myPicks: [], myEntry: null, allPicks: [], entries: [], loading: true })
  const latest = useRef(weekId)
  latest.current = weekId

  const load = useCallback(async () => {
    if (!weekId) return
    const supabase = createClient()
    const [gamesRes, picksRes, entriesRes] = await Promise.all([
      supabase.from('games').select(GAME_FIELDS).eq('week_id', weekId).order('kickoff_time'),
      supabase.from('picks').select('id, user_id, game_id, picked_team, spread_at_pick_time, result').eq('week_id', weekId),
      supabase.from('week_entries').select('user_id, tiebreaker_guess, first_submitted_at, last_submitted_at').eq('week_id', weekId),
    ])
    if (latest.current !== weekId) return // a newer week was selected meanwhile
    const allPicks = (picksRes.data ?? []) as PickRow[]
    const entries = (entriesRes.data ?? []) as EntryRow[]
    setData({
      games: (gamesRes.data ?? []) as WeekGame[],
      allPicks,
      myPicks: allPicks.filter(p => p.user_id === me),
      entries,
      myEntry: entries.find(e => e.user_id === me) ?? null,
      loading: false,
    })
  }, [weekId, me])

  useEffect(() => {
    setData(d => ({ ...d, loading: true }))
    load()
  }, [load])

  // Live: nudge the server's throttled ESPN sync, then reload, every 60s.
  const anyLive = data.games.some(g => isLive(g))
  useEffect(() => {
    if (!anyLive) return
    const tick = async () => {
      if (document.hidden) return
      try { await fetch('/api/scores/refresh', { method: 'POST' }) } catch {}
      await load()
    }
    const id = window.setInterval(tick, 60_000)
    return () => window.clearInterval(id)
  }, [anyLive, load])

  return { ...data, reload: load }
}
