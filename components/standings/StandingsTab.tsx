'use client'
import { useEffect, useState } from 'react'
import { theme } from '@/lib/ui/theme'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useSeason } from '@/lib/league/SeasonContext'
import { OverallStandings } from './OverallStandings'
import { WeeklyView } from './WeeklyView'
import { PayoutsView } from './PayoutsView'

type View = 'standings' | 'weekly' | 'payouts'
const KEY = 'standings.view'

export function StandingsTab() {
  const { loading } = useSeason()
  const [view, setView] = useState<View>('standings')
  useEffect(() => {
    const saved = localStorage.getItem(KEY)
    if (saved === 'standings' || saved === 'weekly' || saved === 'payouts') setView(saved)
  }, [])
  const choose = (v: View) => { setView(v); localStorage.setItem(KEY, v) }
  return (
    <div style={{ padding: '12px 16px 40px' }}>
      <div style={{ marginBottom: 12 }}>
        <SegmentedControl options={[{ id: 'standings', label: 'Standings' }, { id: 'weekly', label: 'Weekly' }, { id: 'payouts', label: 'Payouts' }]} value={view} onChange={choose} />
      </div>
      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: theme.labelSecondary, fontSize: 13 }}>Loading…</div>
      ) : view === 'standings' ? <OverallStandings /> : view === 'weekly' ? <WeeklyView /> : <PayoutsView />}
    </div>
  )
}
