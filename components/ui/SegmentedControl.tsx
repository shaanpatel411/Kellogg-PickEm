'use client'
// iOS segmented control with a sliding thumb (Super Bob `sY`, slide variant).
import { theme } from '@/lib/ui/theme'

export function SegmentedControl<T extends string>({ options, value, onChange }: {
  options: { id: T; label: string }[]; value: T; onChange: (id: T) => void
}) {
  const n = options.length
  const idx = Math.max(0, options.findIndex(o => o.id === value))
  return (
    <div role="tablist" style={{ position: 'relative', display: 'flex', background: theme.fillTertiary, borderRadius: 10, padding: 2, gap: 2 }}>
      <span aria-hidden style={{
        position: 'absolute', top: 2, bottom: 2, left: 2,
        width: `calc((100% - ${4 + (n - 1) * 2}px) / ${n})`, borderRadius: 8,
        background: theme.bgSecondary, boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
        transform: `translateX(calc(${idx} * (100% + 2px)))`, transition: 'transform 320ms cubic-bezier(0.32, 0.72, 0, 1)',
      }} />
      {options.map(o => (
        <button key={o.id} role="tab" aria-selected={o.id === value} onClick={() => onChange(o.id)}
          style={{
            position: 'relative', flex: 1, padding: '7px 10px', borderRadius: 8, border: 'none', background: 'transparent',
            color: o.id === value ? theme.label : theme.labelSecondary, fontSize: 13, fontWeight: o.id === value ? 600 : 400,
            fontFamily: 'inherit', cursor: 'pointer', transition: 'color 240ms ease',
          }}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
