'use client'
// Full-screen overlay page with Super Bob's Anton title + close button
// (used by Announcements, Chat and Account).
import type { ReactNode } from 'react'
import { theme, FONT_DISPLAY, FONT_BODY } from '@/lib/ui/theme'
import { GlassButton } from '@/components/ui/GlassButton'
import { CloseIcon } from '@/components/ui/Icons'

export function Overlay({ title, accentWord, subtitle, onClose, children, footer }: {
  title: string; accentWord?: string; subtitle?: string; onClose: () => void; children: ReactNode; footer?: ReactNode
}) {
  return (
    <div role="dialog" aria-modal="true" aria-label={accentWord ? `${title} ${accentWord}` : title}
      style={{ position: 'fixed', inset: 0, zIndex: 120, background: theme.bg, display: 'flex', flexDirection: 'column', fontFamily: FONT_BODY, animation: 'fadeIn 160ms ease' }}>
      <header style={{
        flexShrink: 0, paddingTop: 'calc(max(12px, env(safe-area-inset-top)) + 32px)', paddingLeft: 16, paddingRight: 16, paddingBottom: 10,
        borderBottom: `1px solid ${theme.separator}`, background: theme.bgSecondary,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, maxWidth: 680, margin: '0 auto' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 26, letterSpacing: 0.5, lineHeight: 1, textTransform: 'uppercase', color: theme.label }}>
              {title}{accentWord && <span style={{ color: theme.accent }}>{accentWord}</span>}
            </div>
            {subtitle && <div style={{ fontSize: 11, color: theme.labelSecondary, marginTop: 2 }}>{subtitle}</div>}
          </div>
          <GlassButton ariaLabel="Close" onClick={onClose}><CloseIcon size={16} strokeWidth={2.5} color={theme.label} /></GlassButton>
        </div>
      </header>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        <div style={{ maxWidth: 680, width: '100%', margin: '0 auto' }}>{children}</div>
      </div>
      {footer}
    </div>
  )
}
