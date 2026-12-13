'use client'
// Super Bob's app chrome: sticky Anton header (title + league subtitle +
// announcements / chat / account buttons), content column, bottom tab bar.
import { useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { theme, FONT_BODY, FONT_DISPLAY } from '@/lib/ui/theme'
import { GlassButton } from '@/components/ui/GlassButton'
import { Avatar } from '@/components/ui/Avatar'
import { MegaphoneIcon, ChatIcon } from '@/components/ui/Icons'
import { TabBar } from './TabBar'
import { tabForPath } from './tabs'
import { ChatPanel } from '@/components/social/ChatPanel'
import { AnnouncementsPanel } from '@/components/social/AnnouncementsPanel'
import { AccountPanel } from '@/components/account/AccountPanel'
import { useLeague } from '@/lib/league/LeagueContext'
import { useLineAlerts } from '@/components/scout/lineAlerts'

export interface ShellProfile { name: string; displayName: string; avatarColor: string; email: string }
type Panel = 'announcements' | 'chat' | 'account' | null

export function AppShell({ profile, leagueLabel, children, panels }: {
  profile: ShellProfile
  leagueLabel: string
  children: ReactNode
  panels?: Partial<Record<Exclude<Panel, null>, (close: () => void) => ReactNode>>
}) {
  const tab = tabForPath(usePathname() ?? '/picks')
  const [panel, setPanel] = useState<Panel>(null)
  const close = () => setPanel(null)
  const { me } = useLeague()
  const lineAlerts = useLineAlerts(me)
  const openAnnouncements = () => { lineAlerts.markSeen(); setPanel('announcements') }

  const renderPanel = () => {
    if (!panel) return null
    const custom = panels?.[panel]
    if (custom) return custom(close)
    if (panel === 'chat') return <ChatPanel onClose={close} />
    if (panel === 'announcements') return <AnnouncementsPanel onClose={close} leagueLabel={leagueLabel} lineAlerts={lineAlerts.alerts} />
    return <AccountPanel onClose={close} email={profile.email} />
  }

  return (
    <div style={{ minHeight: '100svh', background: theme.bg, fontFamily: FONT_BODY, display: 'flex', flexDirection: 'column', color: theme.label }}>
      <header style={{
        position: 'sticky', top: 0, zIndex: 50,
        paddingTop: 'calc(max(12px, env(safe-area-inset-top)) + 32px)',
        paddingLeft: 'max(16px, env(safe-area-inset-left))', paddingRight: 'max(16px, env(safe-area-inset-right))', paddingBottom: 10,
        borderBottom: `1px solid ${theme.separator}`, background: theme.bgSecondary,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', maxWidth: 680, margin: '0 auto' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ margin: 0, fontWeight: 400, fontFamily: FONT_DISPLAY, fontSize: 26, color: theme.label, letterSpacing: 0.5, lineHeight: 1, textTransform: 'uppercase' }}>
              {tab.title}{tab.accentWord && <span style={{ color: theme.accent }}>{tab.accentWord}</span>}
            </h1>
            <div style={{ fontSize: 11, color: theme.labelSecondary, marginTop: 2 }}>{leagueLabel}</div>
          </div>
          <span style={{ position: 'relative', display: 'inline-flex' }}>
            <GlassButton ariaLabel={lineAlerts.unseen ? 'Announcements (new line alert)' : 'Announcements'} onClick={openAnnouncements}>
              <MegaphoneIcon size={16} strokeWidth={2.2} color={theme.label} />
            </GlassButton>
            {lineAlerts.unseen && <span aria-hidden style={{ position: 'absolute', top: 1, right: 1, width: 9, height: 9, borderRadius: 5, background: theme.red, boxShadow: `0 0 0 2px ${theme.bgSecondary}` }} />}
          </span>
          <GlassButton ariaLabel="League chat" onClick={() => setPanel('chat')}>
            <ChatIcon size={16} strokeWidth={2.2} color={theme.label} />
          </GlassButton>
          <button type="button" aria-label="Account" onClick={() => setPanel('account')}
            style={{ border: 'none', padding: 0, background: 'transparent', cursor: 'pointer', borderRadius: 17 }}>
            <Avatar name={profile.displayName || profile.name} color={profile.avatarColor} size={34} />
          </button>
        </div>
      </header>
      <main style={{ flex: 1, width: '100%', maxWidth: 680, margin: '0 auto', paddingBottom: 'calc(80px + env(safe-area-inset-bottom) + 20px)' }}>
        {children}
      </main>
      <TabBar />
      {renderPanel()}
    </div>
  )
}
