'use client'
// Super Bob's floating pick tray (`rQ`): a chip per staged pick (team color +
// logo + spread badge, tap to remove), dashed slots for the rest, and the
// Submit button. Shakes when you try to over-pick.
import { useEffect, useState, type ReactNode } from 'react'
import { theme } from '@/lib/ui/theme'
import { teamColors } from '@/lib/teams'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { spreadText, teamSpread } from '@/lib/league/format'

interface TrayGame { id: string; home_team: string; away_team: string; spread: number | null }

export function PickTray({ games, draft, required, linesPending, submitting, shakeNonce, onRemove, onSubmit, accessory }: {
  games: TrayGame[]
  draft: Map<string, string>
  required: number
  linesPending: boolean
  submitting: boolean
  shakeNonce: number
  onRemove: (gameId: string, team: string) => void
  onSubmit: () => void
  accessory?: ReactNode
}) {
  const [shaking, setShaking] = useState(false)
  useEffect(() => {
    if (shakeNonce === 0) return
    setShaking(false)
    const raf = requestAnimationFrame(() => setShaking(true))
    const t = setTimeout(() => setShaking(false), 700)
    return () => { cancelAnimationFrame(raf); clearTimeout(t) }
  }, [shakeNonce])

  const chips = [...draft.entries()].flatMap(([gameId, team]) => {
    const game = games.find(g => g.id === gameId)
    return game ? [{ gameId, team, spread: teamSpread(game, team) }] : []
  })
  const count = draft.size
  const canSubmit = count > 0 && !submitting && !linesPending

  return (
    <div style={{
      position: 'relative', display: 'flex', alignItems: 'center', gap: 6, padding: '10px 6px 10px 4px',
      background: theme.bgSecondary, borderRadius: 16, boxShadow: '0 10px 30px rgba(0,0,0,0.25), 0 2px 8px rgba(0,0,0,0.18)',
      border: `1px solid ${theme.separator}`, minHeight: 68,
      animation: shaking ? 'pendingShake 0.5s ease-in-out, pendingFlashRing 0.6s ease-out' : undefined,
    }}>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6, padding: '8px 6px', margin: '-8px 0' }}>
        {chips.length === 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingLeft: 6 }}>
            <div style={{ display: 'flex', gap: 4 }}>
              {Array.from({ length: required }).map((_, i) => (
                <div key={i} style={{ width: 6, height: 6, borderRadius: 3, background: theme.fillTertiary }} />
              ))}
            </div>
            <span style={{ fontSize: 13, fontWeight: 500, color: theme.labelSecondary, lineHeight: 1.3 }}>
              {linesPending ? 'Picks open once lines are posted' : `Tap to select ${required} picks`}
            </span>
          </div>
        ) : (
          <div className="scrollbar-hide" style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 6, overflowX: 'auto', padding: '8px 6px', margin: '-8px 0' }}>
            {chips.map(c => <PickChip key={`${c.gameId}-${c.team}`} {...c} onRemove={() => onRemove(c.gameId, c.team)} />)}
            {Array.from({ length: Math.max(0, required - chips.length) }).map((_, i) => (
              <div key={`empty-${i}`} data-empty-slot style={{ width: 32, height: 32, borderRadius: 16, border: `1.5px dashed ${theme.separator}`, flexShrink: 0 }} />
            ))}
          </div>
        )}
      </div>
      {accessory}
      <button onClick={onSubmit} disabled={!canSubmit} style={{
        padding: '12px 14px', borderRadius: 10, border: 'none', flexShrink: 0, fontFamily: 'inherit',
        background: canSubmit ? theme.accent : theme.fillTertiary, color: canSubmit ? '#FFF' : theme.labelTertiary,
        fontSize: 14, fontWeight: 700, cursor: canSubmit ? 'pointer' : 'not-allowed', opacity: submitting ? 0.6 : 1,
        transition: 'background 0.2s, box-shadow 0.2s', boxShadow: canSubmit ? `0 4px 12px ${theme.accent}66` : 'none',
      }}>
        {submitting ? '…' : count === 0 ? 'Submit' : `Submit ${count}`}
      </button>
    </div>
  )
}

function PickChip({ team, spread, onRemove }: { gameId: string; team: string; spread: number | null; onRemove: () => void }) {
  const c = teamColors(team).primary
  const label = spreadText(spread)
  return (
    <button type="button" onClick={onRemove} aria-label={`${team} ${label} — tap to remove`} style={{
      position: 'relative', width: 32, height: 32, borderRadius: 16, border: 'none', padding: 0,
      background: `linear-gradient(135deg, ${c}, ${c}DD)`, display: 'flex', alignItems: 'center', justifyContent: 'center',
      cursor: 'pointer', flexShrink: 0, animation: 'slideInChip 0.22s ease-out', boxShadow: `0 2px 8px ${c}66`,
    }}>
      <TeamLogo code={team} size={22} style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.35))' }} />
      <span style={{
        position: 'absolute', top: -5, right: -6, minWidth: 20, height: 16, padding: '0 4px', borderRadius: 8,
        background: theme.bg, color: theme.label, border: `1.5px solid ${c}`, fontSize: 9, fontWeight: 800,
        display: 'flex', alignItems: 'center', justifyContent: 'center', letterSpacing: '-0.02em', boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
      }}>{label}</span>
    </button>
  )
}
