'use client'
// iOS switch (Super Bob `ZD`).
export function Toggle({ value, onChange, tone = '#34C759', label }: {
  value: boolean; onChange: (v: boolean) => void; tone?: string; label: string
}) {
  return (
    <button type="button" role="switch" aria-checked={value} aria-label={label} onClick={() => onChange(!value)}
      style={{
        width: 51, height: 31, borderRadius: 16, cursor: 'pointer', border: 'none', padding: 0, margin: 0,
        background: value ? tone : 'rgba(120,120,128,0.32)', position: 'relative', transition: 'background 0.2s', flexShrink: 0,
      }}>
      <span style={{
        position: 'absolute', top: 2, left: value ? 22 : 2, width: 27, height: 27, borderRadius: 14,
        background: '#FFF', boxShadow: '0 2px 4px rgba(0,0,0,0.3)', transition: 'left 0.2s',
      }} />
    </button>
  )
}
