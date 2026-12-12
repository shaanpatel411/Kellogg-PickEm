'use client'
// Placeholder until Task 7 builds the felt "Your picks" card.
import { theme } from '@/lib/ui/theme'
import type { WeekData, WeekGame } from '@/lib/league/useWeek'
import type { WeekRow } from '@/lib/league/LeagueContext'

export function SubmittedView({ data, missed, onEdit }: { week: WeekRow; data: WeekData; missed: boolean; onEdit?: () => void; tiebreakerGame: WeekGame | null }) {
  return (
    <div style={{ padding: 20 }}>
      <div style={{ fontWeight: 700 }}>{missed ? 'Missed week' : 'Submitted'}</div>
      {data.myPicks.map(p => <div key={p.id} style={{ fontSize: 13, color: theme.labelSecondary }}>{p.picked_team} · {p.result}</div>)}
      {onEdit && <button onClick={onEdit}>EDIT</button>}
    </div>
  )
}
