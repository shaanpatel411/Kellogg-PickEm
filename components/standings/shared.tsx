'use client'
// Small pieces shared across the Standings views.
import { theme } from '@/lib/ui/theme'

export function Record({ wins, losses, pushes, size = 14, alwaysPushes = true }: { wins: number; losses: number; pushes: number; size?: number; alwaysPushes?: boolean }) {
  const dash = <span style={{ fontSize: size - 2, color: theme.labelTertiary, margin: '0 2px' }}>-</span>
  return (
    <span style={{ display: 'inline-flex', alignItems: 'baseline', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
      <span style={{ fontSize: size, fontWeight: 600, color: theme.green }}>{wins}</span>{dash}
      <span style={{ fontSize: size, color: theme.red }}>{losses}</span>
      {(alwaysPushes || pushes > 0) && <>{dash}<span style={{ fontSize: size, color: theme.orange }}>{pushes}</span></>}
    </span>
  )
}

export function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div style={{ background: theme.bgSecondary, borderRadius: 12, overflow: 'hidden', ...style }}>{children}</div>
}

export function CardTitle({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <div style={{ padding: '14px 16px 10px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: theme.labelSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{title}</span>
        {right}
      </div>
      {sub && <div style={{ fontSize: 11, color: theme.labelTertiary, marginTop: 3 }}>{sub}</div>}
    </div>
  )
}

export function money(n: number): string {
  return Number.isInteger(n) ? `$${n.toLocaleString()}` : `$${n.toFixed(2)}`
}

export const pts = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))
