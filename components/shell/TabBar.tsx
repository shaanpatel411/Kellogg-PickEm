'use client'
// Super Bob's bottom tab bar: four equal tabs, a frosted pill behind the
// active one, 22px stroke icons and 10px labels.
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { theme } from '@/lib/ui/theme'
import { PicksIcon, StandingsIcon, SeasonIcon, StatsIcon } from '@/components/ui/Icons'
import { TABS, tabForPath } from './tabs'

const ICONS = [PicksIcon, StandingsIcon, SeasonIcon, StatsIcon]

export function TabBar() {
  const pathname = usePathname() ?? '/picks'
  const active = TABS.indexOf(tabForPath(pathname))
  return (
    <nav style={{
      position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 50, background: theme.bgSecondary,
      paddingBottom: 'max(8px, env(safe-area-inset-bottom))', borderTop: `1px solid ${theme.separator}`,
      boxShadow: '0 -2px 10px rgba(0,0,0,0.06)',
    }}>
      <div style={{ display: 'flex', maxWidth: 960, width: '100%', margin: '0 auto', position: 'relative' }}>
        <div aria-hidden style={{
          position: 'absolute', top: 6, height: 50, left: `calc(${25 * active}% + 6px)`, width: 'calc(25% - 12px)',
          borderRadius: 999, background: 'rgba(255,255,255,0.72)', border: '1px solid rgba(0,0,0,0.09)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.70), 0 2px 10px rgba(0,0,0,0.10)',
          backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', zIndex: 0, pointerEvents: 'none',
          transition: 'left 420ms cubic-bezier(.3,1.28,.55,1)',
        }} />
        {TABS.map((tab, i) => {
          const isActive = i === active
          const Icon = ICONS[i]
          return (
            <Link key={tab.href} href={tab.href} aria-current={isActive ? 'page' : undefined} aria-label={tab.label}
              style={{
                flex: 1, padding: '12px 4px 4px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                color: isActive ? theme.accent : '#8E8E93', position: 'relative', zIndex: 1, textDecoration: 'none',
                WebkitTapHighlightColor: 'transparent',
              }}>
              <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
              <span style={{ fontSize: 10, fontWeight: isActive ? 600 : 400, letterSpacing: '0.02em' }}>{tab.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
