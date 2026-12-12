'use client'
// Submitted / missed week: "Your picks" felt card, then "Other games".
import { useState } from 'react'
import { theme } from '@/lib/ui/theme'
import { useLeague } from '@/lib/league/LeagueContext'
import type { WeekData, WeekGame } from '@/lib/league/useWeek'
import type { WeekRow } from '@/lib/league/LeagueContext'
import { YourPicksCard } from './YourPicksCard'
import { OtherGameRow } from './OtherGameRow'
import { Toast } from '@/components/ui/Toast'

function Heading({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 6px 9px' }}>
      <span style={{ fontSize: 18, fontWeight: 700, color: theme.label, letterSpacing: '-0.02em' }}>{title}</span>
      {right}
    </div>
  )
}

export function SubmittedView({ week, data, missed, onEdit, tiebreakerGame, onOpenGame }: {
  week: WeekRow; data: WeekData; missed: boolean; onEdit?: () => void; tiebreakerGame: WeekGame | null; onOpenGame: (gameId: string) => void
}) {
  const { me, players, settings } = useLeague()
  const [expanded, setExpanded] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const mine = new Set(data.myPicks.map(p => p.game_id))
  const others = data.games.filter(g => !mine.has(g.id)).sort((a, b) => a.kickoff_time.localeCompare(b.kickoff_time))
  const guess = data.myEntry?.tiebreaker_guess ?? null

  const share = async () => {
    const lines = data.myPicks.map(p => {
      const g = data.games.find(x => x.id === p.game_id)
      return g ? `${p.picked_team} ${g.home_team === p.picked_team ? 'vs' : '@'} ${g.home_team === p.picked_team ? g.away_team : g.home_team}` : p.picked_team
    })
    const text = `My Week ${week.week_number} picks: ${lines.join(', ')}`
    try {
      if (navigator.share) await navigator.share({ title: "Kellogg Pick'Em", text })
      else { await navigator.clipboard.writeText(text); setToast('Copied your picks'); setTimeout(() => setToast(null), 2200) }
    } catch { /* share sheet dismissed */ }
  }

  return (
    <div style={{ padding: '20px 16px 40px' }}>
      <Heading title="Your picks" />
      <YourPicksCard games={data.games} myPicks={data.myPicks} allPicks={data.allPicks} players={players} me={me}
        tiebreaker={tiebreakerGame && guess !== null ? { game: tiebreakerGame, guess } : null}
        onEdit={onEdit} onShare={data.myPicks.length ? share : undefined} onOpenGame={onOpenGame}
        missed={missed} required={settings?.picks_per_week ?? 5} />
      {others.length > 0 && (
        <>
          <Heading title={missed ? 'Games this week' : 'Other games'}
            right={<span style={{ fontSize: 12.5, fontWeight: 500, color: theme.labelTertiary }}>{others.length} games</span>} />
          <div className="load-stagger" style={{ padding: 8, background: theme.bgSecondary, borderRadius: 22, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {others.map(g => (
              <OtherGameRow key={g.id} game={g} expanded={expanded === g.id} onToggle={() => setExpanded(expanded === g.id ? null : g.id)}
                onOpen={() => onOpenGame(g.id)} allPicks={data.allPicks} players={players} me={me} />
            ))}
          </div>
        </>
      )}
      <Toast message={toast} />
    </div>
  )
}
