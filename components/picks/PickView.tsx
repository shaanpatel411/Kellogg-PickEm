'use client'
// Super Bob's pick sheet (`rG`): "Available · sorted by kickoff" tiles you can
// pick, "Kicked off · not pickable" tiles below, and the floating tray with
// Submit. Includes the editing banner and the Costanza flip.
import { useState } from 'react'
import { theme } from '@/lib/ui/theme'
import { isGameLocked } from '@/lib/schedule'
import type { WeekGame } from '@/lib/league/useWeek'
import { PickTile, SectionLabel } from './PickTile'
import { PickTray } from './PickTray'

export function isLocked(games: WeekGame[], gameId: string, now = Date.now()): boolean {
  const g = games.find(x => x.id === gameId)
  return !!g && isGameLocked(g.kickoff_time, now)
}

// Tap a team: add it, switch sides, or remove it. Returns null when the card
// is already full and the tap is for a new game (the tray shakes instead).
export function toggleDraft(prev: Map<string, string>, gameId: string, team: string, required: number): Map<string, string> | null {
  const next = new Map(prev)
  if (next.get(gameId) === team) next.delete(gameId)
  else {
    if (!next.has(gameId) && next.size >= required) return null
    next.set(gameId, team)
  }
  return next
}

export function PickView({ games, draft, onToggle, required, submitting, editing, onCancelEdit, onSubmit, costanza, onOpenGame }: {
  games: WeekGame[]
  draft: Map<string, string>
  onToggle: (gameId: string, team: string) => void
  onOpenGame?: (gameId: string) => void
  required: number
  submitting: boolean
  editing: boolean
  onCancelEdit: () => void
  onSubmit: () => void
  costanza: React.ReactNode
}) {
  const [shake, setShake] = useState(0)
  const sorted = [...games].sort((a, b) => a.kickoff_time.localeCompare(b.kickoff_time))
  const open = sorted.filter(g => !isLocked(games, g.id))
  const closed = sorted.filter(g => isLocked(games, g.id))
  const linesPending = open.length > 0 && open.every(g => g.spread === null)

  // State updates are functional (in the parent), so rapid taps never drop a
  // pick; the shake check reads the last rendered card, which is enough.
  const toggle = (gameId: string, team: string) => {
    if (!draft.has(gameId) && draft.size >= required) { setShake(s => s + 1); return }
    onToggle(gameId, team)
  }

  return (
    <>
      {editing && (
        <div style={{ margin: '12px 16px 0', padding: '10px 14px', background: `${theme.orange}15`, borderLeft: `3px solid ${theme.orange}`, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: theme.label }}>Editing your picks</div>
            <div style={{ fontSize: 11, color: theme.labelSecondary, marginTop: 2 }}>Your current submission will be replaced when you submit.</div>
          </div>
          <button onClick={onCancelEdit} style={{ padding: '6px 10px', borderRadius: 6, border: `1px solid ${theme.separator}`, background: 'transparent', color: theme.label, fontSize: 11, fontWeight: 600, cursor: 'pointer', flexShrink: 0, fontFamily: 'inherit' }}>Cancel</button>
        </div>
      )}
      <div className="load-stagger" style={{ padding: '14px 16px 88px' }}>
        <SectionLabel>Available · sorted by kickoff</SectionLabel>
        {open.map(g => <PickTile key={g.id} game={g} picked={draft.get(g.id) ?? null} onPick={team => toggle(g.id, team)} locked={false} onScout={onOpenGame ? () => onOpenGame(g.id) : undefined} />)}
        {closed.length > 0 && (
          <div style={{ marginTop: 20 }}>
            <SectionLabel>Kicked off · not pickable</SectionLabel>
            {closed.map(g => <PickTile key={g.id} game={g} picked={draft.get(g.id) ?? null} onPick={() => {}} locked />)}
          </div>
        )}
      </div>
      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 'calc(58px + env(safe-area-inset-bottom) + 16px)', zIndex: 40, padding: '0 12px', pointerEvents: 'none' }}>
        <div style={{ maxWidth: 680, margin: '0 auto', pointerEvents: 'auto', animation: 'popIn 220ms ease' }}>
          <PickTray games={games} draft={draft} required={required} linesPending={linesPending} submitting={submitting}
            shakeNonce={shake} onRemove={(id, team) => toggle(id, team)} onSubmit={onSubmit} accessory={costanza} />
        </div>
      </div>
    </>
  )
}
