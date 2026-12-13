'use client'
// In-app line alerts: events for games you're watching, since you started
// watching. Email/push are deferred (they need a delivery provider).
import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export interface Watch { game_id: string; created_at: string }
export interface AlertEvent { id: string; game_id: string; created_at: string; message: string }

const SEEN_KEY = 'scoutAlertsSeen'

export function visibleAlerts(watches: Watch[], events: AlertEvent[]): AlertEvent[] {
  const since = new Map(watches.map(w => [w.game_id, w.created_at]))
  return events
    .filter(e => since.has(e.game_id) && e.created_at >= since.get(e.game_id)!)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export function hasUnseen(alerts: AlertEvent[], seenIso: string | null): boolean {
  return alerts.length > 0 && (!seenIso || alerts[0].created_at > seenIso)
}

export function useLineAlerts(me: string) {
  const [alerts, setAlerts] = useState<AlertEvent[]>([])
  const [seen, setSeen] = useState<string | null>(null)

  const load = useCallback(async () => {
    const supabase = createClient()
    const { data: watches } = await supabase.from('scout_alerts').select('game_id, created_at').eq('user_id', me)
    if (!watches?.length) { setAlerts([]); return }
    const { data: events } = await supabase.from('scout_alert_events').select('id, game_id, created_at, message')
      .in('game_id', watches.map(w => w.game_id)).order('created_at', { ascending: false }).limit(50)
    setAlerts(visibleAlerts(watches as Watch[], (events ?? []) as AlertEvent[]))
  }, [me])

  useEffect(() => {
    setSeen(window.localStorage.getItem(SEEN_KEY))
    load()
    const id = window.setInterval(() => { if (!document.hidden) load() }, 60_000)
    return () => window.clearInterval(id)
  }, [load])

  const markSeen = useCallback(() => {
    const now = new Date().toISOString()
    window.localStorage.setItem(SEEN_KEY, now)
    setSeen(now)
  }, [])

  return { alerts, unseen: hasUnseen(alerts, seen), markSeen, reload: load }
}
