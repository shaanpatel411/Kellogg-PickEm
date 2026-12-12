'use client'
// Super Bob's Costanza: when you're in a slump (last graded week ≤ 1.5 pts)
// and your card is full, "do the opposite" flips every pick to the other side.
import { theme } from '@/lib/ui/theme'

export function flipAll(draft: Map<string, string>, games: { id: string; home_team: string; away_team: string }[]): Map<string, string> {
  const next = new Map<string, string>()
  for (const [gameId, team] of draft) {
    const g = games.find(x => x.id === gameId)
    if (!g) continue
    next.set(gameId, team === g.home_team ? g.away_team : g.home_team)
  }
  return next
}

export function CostanzaToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label="Costanza — do the opposite" onClick={onToggle}
      title="Costanza: do the opposite" style={{
        flexShrink: 0, height: 36, padding: '0 10px', borderRadius: 18, border: `1.5px solid ${theme.orange}`,
        background: on ? theme.orange : `${theme.orange}14`, color: on ? '#FFF' : theme.orange,
        fontSize: 11, fontWeight: 800, letterSpacing: '0.02em', cursor: 'pointer', fontFamily: 'inherit',
      }}>
      Costanza
    </button>
  )
}
