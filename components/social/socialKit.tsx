'use client'
// Shared pieces for Chat and Announcements: reaction bar, composer, times.
import { useState } from 'react'
import { theme } from '@/lib/ui/theme'

export const EMOJIS = ['🔥', '😂', '👍', '😬', '🎉', '💀']

export function timeLabel(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' })
}
export function dayLabel(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'America/Chicago' })
}
export function relLabel(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m ago`
  const h = Math.round(mins / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.round(h / 24)
  return d < 7 ? `${d}d ago` : new Date(iso).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' })
}

export function Reactions({ counts, mine, onToggle }: { counts: Map<string, number>; mine: Set<string>; onToggle: (emoji: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
      {[...counts.entries()].filter(([, n]) => n > 0).map(([e, n]) => (
        <button key={e} onClick={() => onToggle(e)} aria-pressed={mine.has(e)} style={{
          display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit',
          border: `1px solid ${mine.has(e) ? theme.accent : 'transparent'}`, background: mine.has(e) ? theme.accentSoft : theme.fillTertiary, fontSize: 12,
        }}>{e}<span style={{ fontSize: 11, fontWeight: 600, color: theme.labelSecondary }}>{n}</span></button>
      ))}
      <div style={{ position: 'relative' }}>
        <button onClick={() => setOpen(v => !v)} aria-label="Add reaction" style={{ width: 26, height: 24, borderRadius: 999, border: 'none', background: theme.fillTertiary, cursor: 'pointer', fontSize: 12, color: theme.labelSecondary }}>☺︎</button>
        {open && (
          <div style={{ position: 'absolute', bottom: 30, left: 0, zIndex: 5, display: 'flex', gap: 2, padding: 4, background: theme.bgSecondary, borderRadius: 999, boxShadow: '0 6px 20px rgba(0,0,0,0.18)', border: `1px solid ${theme.separator}` }}>
            {EMOJIS.map(e => (
              <button key={e} onClick={() => { onToggle(e); setOpen(false) }} aria-label={`React ${e}`} style={{ width: 30, height: 30, borderRadius: 15, border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 17 }}>{e}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export function Composer({ placeholder, onSend, busy }: { placeholder: string; onSend: (text: string) => Promise<void> | void; busy?: boolean }) {
  const [text, setText] = useState('')
  const send = async () => {
    const t = text.trim()
    if (!t || busy) return
    await onSend(t)
    setText('')
  }
  return (
    <div style={{ flexShrink: 0, padding: '8px 12px calc(env(safe-area-inset-bottom) + 10px)', borderTop: `1px solid ${theme.separator}`, background: theme.bgSecondary }}>
      <div style={{ maxWidth: 680, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 8, background: theme.fillTertiary, borderRadius: 20, padding: '4px 4px 4px 14px' }}>
        <input value={text} onChange={e => setText(e.target.value.slice(0, 1000))} onKeyDown={e => { if (e.key === 'Enter') send() }}
          placeholder={placeholder} aria-label={placeholder}
          style={{ flex: 1, border: 'none', background: 'transparent', outline: 'none', fontSize: 15, fontFamily: 'inherit', color: theme.label, minWidth: 0 }} />
        <button onClick={send} disabled={!text.trim() || busy} aria-label="Send" style={{
          width: 32, height: 32, borderRadius: 16, border: 'none', cursor: text.trim() ? 'pointer' : 'default',
          background: text.trim() ? theme.accent : theme.fillSecondary, color: '#FFF', fontSize: 16, fontWeight: 800,
        }}>↑</button>
      </div>
    </div>
  )
}
