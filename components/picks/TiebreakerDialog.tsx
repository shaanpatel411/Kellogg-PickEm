'use client'
// Super Bob's "One last thing" dialog: the SNF total-points tiebreaker,
// asked at submit time.
import { useState } from 'react'
import { theme } from '@/lib/ui/theme'

export function TiebreakerDialog({ gameLabel, started, initial, submitting, error, onBack, onSubmit }: {
  gameLabel: string; started: boolean; initial: number | null; submitting: boolean; error: string | null
  onBack: () => void; onSubmit: (guess: number | null) => void
}) {
  const [value, setValue] = useState(initial !== null ? String(initial) : '')
  const [localError, setLocalError] = useState<string | null>(null)
  const submit = () => {
    if (started) return onSubmit(null)
    const v = value.trim()
    if (!v) return setLocalError('Enter a guess to submit')
    const n = Number(v)
    if (!Number.isInteger(n) || n < 0) return setLocalError('Enter a non-negative whole number')
    onSubmit(n)
  }
  const shown = localError ?? error
  return (
    <div onClick={onBack} style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div role="dialog" aria-modal="true" aria-label="Tiebreaker" onClick={e => e.stopPropagation()} style={{
        background: theme.bg, color: theme.label, borderRadius: 16, maxWidth: 380, width: '100%', padding: 20,
        border: `1px solid ${theme.separator}`, boxShadow: '0 20px 50px rgba(0,0,0,0.5)', animation: 'popIn 180ms ease',
      }}>
        <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 4 }}>One last thing</div>
        <div style={{ fontSize: 13, color: theme.labelSecondary, marginBottom: 16, lineHeight: 1.4 }}>
          {started
            ? "The tiebreaker game has already kicked off, so this week's guess window is closed. Your picks will submit without a tiebreaker."
            : 'Enter your tiebreaker guess — the combined final score of Sunday Night Football. Used to break weekly ties.'}
        </div>
        <div style={{ padding: '10px 12px', background: theme.bgSecondary, borderRadius: 10, marginBottom: 14, fontSize: 12, fontWeight: 600, color: theme.labelSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          {gameLabel}
        </div>
        {!started && (
          <input type="number" inputMode="numeric" autoFocus aria-label="Tiebreaker total points" value={value} placeholder="e.g. 47"
            onChange={e => { setValue(e.target.value); setLocalError(null) }}
            onKeyDown={e => { if (e.key === 'Enter') submit() }}
            style={{
              width: '100%', padding: 14, borderRadius: 12, border: `1.5px solid ${shown ? theme.red : value ? theme.accent : theme.separator}`,
              background: theme.fillTertiary, color: theme.label, fontSize: 22, fontWeight: 700, outline: 'none', textAlign: 'center', boxSizing: 'border-box', fontFamily: 'inherit',
            }} />
        )}
        {shown && <div role="alert" style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: theme.red }}>{shown}</div>}
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button onClick={onBack} disabled={submitting} style={{ flex: 1, padding: 12, borderRadius: 10, border: 'none', background: theme.fillSecondary, color: theme.label, fontSize: 14, fontWeight: 600, cursor: 'pointer', opacity: submitting ? 0.6 : 1, fontFamily: 'inherit' }}>Back</button>
          <button onClick={submit} disabled={submitting} style={{ flex: 1, padding: 12, borderRadius: 10, border: 'none', background: theme.accent, color: '#FFF', fontSize: 14, fontWeight: 700, cursor: 'pointer', opacity: submitting ? 0.6 : 1, fontFamily: 'inherit' }}>
            {submitting ? 'Submitting…' : 'Submit picks'}
          </button>
        </div>
      </div>
    </div>
  )
}
