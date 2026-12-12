'use client'
// Shared building blocks for My Season and Pool Stats (Super Bob's oK/oG/oQ).
import type { CSSProperties, ReactNode } from 'react'
import { theme } from '@/lib/ui/theme'

export const TILE_BG = '#EFEFF0'

export function SectionHeader({ title, meta, right }: { title: string; meta?: ReactNode; right?: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 6px 9px', gap: 10 }}>
      <span style={{ fontSize: 18, fontWeight: 700, color: theme.label, letterSpacing: '-0.02em' }}>{title}</span>
      {right ?? (meta !== undefined && <span style={{ fontSize: 12.5, fontWeight: 500, color: theme.labelTertiary }}>{meta}</span>)}
    </div>
  )
}

export function Group({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div style={{ padding: 8, background: theme.bgSecondary, borderRadius: 22, marginBottom: 20, ...style }}>{children}</div>
}

export function Tile({ children, style, last }: { children: ReactNode; style?: CSSProperties; last?: boolean }) {
  return <div style={{ background: TILE_BG, borderRadius: 14, overflow: 'hidden', boxShadow: theme.tileShadow, marginBottom: last ? 0 : 8, ...style }}>{children}</div>
}

export function Chip({ label, color }: { label: string; color: string }) {
  return (
    <span style={{ display: 'inline-block', fontSize: 9.5, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color, background: `${color}1F`, padding: '3px 7px', borderRadius: 6 }}>
      {label}
    </span>
  )
}

export function RecordChip({ w, l, p }: { w: number; l: number; p: number }) {
  const c = w > l ? theme.green : l > w ? theme.red : theme.orange
  return <span style={{ fontSize: 10.5, fontWeight: 700, color: c, background: `${c}1F`, padding: '3px 7px', borderRadius: 6, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{w}-{l}{p ? `-${p}` : ''}</span>
}

export function ShowAll({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{ width: '100%', background: TILE_BG, borderRadius: 14, border: 'none', padding: '12px', color: theme.accent, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
      {label}
    </button>
  )
}

export function StatTile({ chip, chipColor, value, caption, onClick }: { chip: string; chipColor: string; value: ReactNode; caption: ReactNode; onClick?: () => void }) {
  return (
    <div onClick={onClick} style={{ background: TILE_BG, borderRadius: 14, boxShadow: theme.tileShadow, padding: '12px 12px 11px', minWidth: 0, cursor: onClick ? 'pointer' : undefined }}>
      <Chip label={chip} color={chipColor} />
      <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.5px', marginTop: 8, color: theme.label, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</div>
      <div style={{ fontSize: 10.5, color: theme.labelSecondary, marginTop: 2, lineHeight: 1.35 }}>{caption}</div>
    </div>
  )
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`
}

export const fmt1 = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))
export const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmt1(Math.abs(n))}`
