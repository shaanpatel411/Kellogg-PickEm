'use client'
// Pool Stats building blocks (Super Bob `sn` section header, leader cards,
// "You · #N of M" rows).
import type { ReactNode } from 'react'
import { theme } from '@/lib/ui/theme'
import { Avatar } from '@/components/ui/Avatar'
import { useLeague, playerName } from '@/lib/league/LeagueContext'

export function StatSection({ title, meta, caption, children }: { title: string; meta?: string; caption?: string; children: ReactNode }) {
  return (
    <section style={{ marginTop: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 6px 0', gap: 12 }}>
        <span style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em', color: theme.label }}>{title}</span>
        {meta && <span style={{ fontSize: 12.5, fontWeight: 500, color: theme.labelTertiary, whiteSpace: 'nowrap' }}>{meta}</span>}
      </div>
      {caption && <div style={{ fontSize: 12, color: theme.labelSecondary, padding: '5px 6px 0', lineHeight: 1.4 }}>{caption}</div>}
      <div style={{ marginTop: 10 }}>{children}</div>
    </section>
  )
}

export function StatCard({ children, style }: { children: ReactNode; style?: React.CSSProperties }) {
  return <div style={{ background: theme.bgSecondary, borderRadius: 14, overflow: 'hidden', boxShadow: '0 1px 2px rgba(0,0,0,0.04)', ...style }}>{children}</div>
}

export function PlayerRow({ rank, userId, meta, stat, statColor, highlight, separator = true }: {
  rank: number | string; userId: string; meta?: string; stat: ReactNode; statColor?: string; highlight?: boolean; separator?: boolean
}) {
  const { players } = useLeague()
  const p = players.get(userId)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderTop: separator ? `1px solid ${theme.separator}` : 'none', background: highlight ? theme.accentSoft : 'transparent' }}>
      <span style={{ width: 16, fontSize: 12, fontWeight: 600, color: theme.labelTertiary }}>{rank}</span>
      <Avatar name={playerName(p)} color={p?.avatar_color ?? theme.ash} size={28} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{playerName(p)}</div>
        {meta && <div style={{ fontSize: 11, color: theme.labelTertiary, marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{meta}</div>}
      </div>
      <div style={{ fontSize: 14, fontWeight: 700, color: statColor ?? theme.label, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{stat}</div>
    </div>
  )
}

export function YouRow({ rank, of, meta, stat, statColor }: { rank: number; of: number; meta?: string; stat: ReactNode; statColor?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderTop: `1px solid ${theme.separator}`, background: theme.accentSoft }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>You<span style={{ color: theme.labelSecondary, fontWeight: 400 }}> · #{rank} of {of}</span></div>
        {meta && <div style={{ fontSize: 11, color: theme.labelTertiary, marginTop: 1 }}>{meta}</div>}
      </div>
      <div style={{ fontSize: 14, fontWeight: 700, color: statColor ?? theme.label, fontVariantNumeric: 'tabular-nums' }}>{stat}</div>
    </div>
  )
}

export function LeaderHeader({ label, userId, stat, statColor, sub, tint }: { label: string; userId: string; stat: string; statColor: string; sub: string; tint: string }) {
  const { players } = useLeague()
  return (
    <div style={{ padding: '14px 14px 16px', background: `linear-gradient(135deg, ${tint}22, ${tint}08 70%, transparent)` }}>
      <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.08em', color: tint, textTransform: 'uppercase' }}>{label}</div>
      <div style={{ fontSize: 19, fontWeight: 700, marginTop: 6 }}>{playerName(players.get(userId))}</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 2 }}>
        <span style={{ fontSize: 30, fontWeight: 800, color: statColor, letterSpacing: '-0.5px' }}>{stat}</span>
        <span style={{ fontSize: 11.5, color: theme.labelSecondary }}>{sub}</span>
      </div>
    </div>
  )
}

export const signed1 = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(1)}`
export const wl = (w: number, l: number, p = 0) => `${w}-${l}${p ? `-${p}` : ''}`
