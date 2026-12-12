'use client'
// Super Bob's week switcher (`ll`) and "Jump to week" sheet (`lo`).
import { theme } from '@/lib/ui/theme'
import { GlassButton } from '@/components/ui/GlassButton'
import { ChevronLeft, ChevronRight, ChevronDown } from '@/components/ui/Icons'
import { Sheet } from '@/components/ui/Sheet'

export function WeekNav({ week, totalWeeks, gameCount, onPrev, onNext, onPick }: {
  week: number; totalWeeks: number; gameCount: number; onPrev: () => void; onNext: () => void; onPick: () => void
}) {
  const atStart = week <= 1
  const atEnd = week >= totalWeeks
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderBottom: `1px solid ${theme.separator}` }}>
      <GlassButton ariaLabel="Previous week" size={32} onClick={onPrev} disabled={atStart}
        background={atStart ? 'transparent' : undefined} style={{ opacity: atStart ? 0.4 : 1 }}>
        <ChevronLeft size={18} strokeWidth={2.25} color={atStart ? theme.labelTertiary : theme.label} />
      </GlassButton>
      <div style={{ flex: 1 }} />
      <button onClick={onPick} aria-label="Pick a week" style={{
        background: 'transparent', border: 'none', padding: '4px 8px', borderRadius: 10, cursor: 'pointer',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, flexShrink: 0, fontFamily: 'inherit',
      }}>
        <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', fontSize: 14, fontWeight: 700, color: theme.label, letterSpacing: '-0.2px', lineHeight: '16px' }}>
          Week {week}
          <ChevronDown size={14} strokeWidth={2.5} color={theme.labelTertiary} style={{ position: 'absolute', left: '100%', top: '50%', transform: 'translateY(-50%)', marginLeft: 4 }} />
        </span>
        <span style={{ fontSize: 11, color: theme.labelSecondary, marginTop: 1, lineHeight: '13px' }}>
          {gameCount} {gameCount === 1 ? 'game' : 'games'}
        </span>
      </button>
      <div style={{ flex: 1 }} />
      <GlassButton ariaLabel="Next week" size={32} onClick={onNext} disabled={atEnd}
        background={atEnd ? 'transparent' : undefined} style={{ opacity: atEnd ? 0.4 : 1 }}>
        <ChevronRight size={18} strokeWidth={2.25} color={atEnd ? theme.labelTertiary : theme.label} />
      </GlassButton>
    </div>
  )
}

export function WeekJumpSheet({ open, onClose, viewedWeek, currentWeek, weeks, onSelect }: {
  open: boolean; onClose: () => void; viewedWeek: number; currentWeek: number
  weeks: { week_number: number; gameCount: number }[]; onSelect: (week: number) => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Jump to week">
      {weeks.map(w => {
        const selected = w.week_number === viewedWeek
        return (
          <button key={w.week_number} onClick={() => { onSelect(w.week_number); onClose() }} style={{
            width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '12px 12px', marginTop: 2,
            background: selected ? theme.accentSoft : 'transparent', border: 'none', borderRadius: 10, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
          }}>
            <span style={{ flex: 1, fontSize: 15, fontWeight: selected ? 700 : 600, color: selected ? theme.accent : theme.label }}>Week {w.week_number}</span>
            <span style={{ fontSize: 12, color: theme.labelSecondary }}>{w.gameCount ? `${w.gameCount} ${w.gameCount === 1 ? 'game' : 'games'}` : '—'}</span>
            {w.week_number === currentWeek && (
              <span style={{ fontSize: 10, fontWeight: 700, color: theme.green, background: `${theme.green}1A`, borderRadius: 6, padding: '2px 6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Current</span>
            )}
          </button>
        )
      })}
    </Sheet>
  )
}
