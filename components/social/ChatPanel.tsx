'use client'
// Super Bob's league chat: Pick'Em Bot cards (lines published, week final,
// weekly recap) and member messages, grouped by day, with reactions and
// threads. Polls every 8s while open.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { theme } from '@/lib/ui/theme'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from '@/components/ui/Avatar'
import { Sheet } from '@/components/ui/Sheet'
import { useLeague, playerName } from '@/lib/league/LeagueContext'
import { Overlay } from '@/components/shell/Overlay'
import { Reactions, Composer, dayLabel, timeLabel } from './socialKit'

interface Msg { id: string; user_id: string | null; kind: string; week_id: string | null; parent_id: string | null; body: string; payload: Record<string, unknown> | null; created_at: string }
interface Rx { message_id: string; user_id: string; emoji: string }

const EYEBROW: Record<string, [string, string]> = {
  lines_published: ['Lines published', theme.orange],
  week_final: ['Week final', theme.green],
  weekly_recap: ['Weekly recap', theme.accent],
}

export function useChat(open: boolean) {
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [rx, setRx] = useState<Rx[]>([])
  const load = useCallback(async () => {
    const supabase = createClient()
    const [m, r] = await Promise.all([
      supabase.from('league_messages').select('id, user_id, kind, week_id, parent_id, body, payload, created_at').order('created_at').limit(1000),
      supabase.from('message_reactions').select('message_id, user_id, emoji').limit(5000),
    ])
    setMsgs((m.data ?? []) as Msg[])
    setRx((r.data ?? []) as Rx[])
  }, [])
  useEffect(() => {
    if (!open) return
    load()
    const id = window.setInterval(() => { if (!document.hidden) load() }, 8000)
    return () => window.clearInterval(id)
  }, [open, load])
  return { msgs, rx, reload: load }
}

export function ChatPanel({ onClose }: { onClose: () => void }) {
  const { me, players, weeks } = useLeague()
  const { msgs, rx, reload } = useChat(true)
  const [thread, setThread] = useState<Msg | null>(null)
  const [busy, setBusy] = useState(false)
  const bottom = useRef<HTMLDivElement>(null)
  const top = useMemo(() => msgs.filter(m => !m.parent_id), [msgs])
  const replies = useMemo(() => {
    const map = new Map<string, Msg[]>()
    for (const m of msgs) if (m.parent_id) map.set(m.parent_id, [...(map.get(m.parent_id) ?? []), m])
    return map
  }, [msgs])
  const firstLoad = useRef(true)
  useEffect(() => {
    if (top.length && firstLoad.current) { firstLoad.current = false; bottom.current?.scrollIntoView() }
  }, [top.length])

  const send = async (body: string, parentId: string | null = null) => {
    setBusy(true)
    await createClient().from('league_messages').insert({ user_id: me, body, parent_id: parentId })
    await reload()
    setBusy(false)
    if (!parentId) setTimeout(() => bottom.current?.scrollIntoView({ behavior: 'smooth' }), 50)
  }
  const toggle = async (messageId: string, emoji: string) => {
    const supabase = createClient()
    const mineAlready = rx.some(r => r.message_id === messageId && r.user_id === me && r.emoji === emoji)
    if (mineAlready) await supabase.from('message_reactions').delete().match({ message_id: messageId, user_id: me, emoji })
    else await supabase.from('message_reactions').insert({ message_id: messageId, user_id: me, emoji })
    await reload()
  }
  const reactionsFor = (id: string) => {
    const counts = new Map<string, number>(), mine = new Set<string>()
    for (const r of rx) if (r.message_id === id) { counts.set(r.emoji, (counts.get(r.emoji) ?? 0) + 1); if (r.user_id === me) mine.add(r.emoji) }
    return { counts, mine }
  }
  const weekNum = (id: string | null) => weeks.find(w => w.id === id)?.week_number

  let lastDay = ''
  return (
    <Overlay title="League" accentWord="Chat" subtitle={`${players.size} entrants`} onClose={onClose}
      footer={<Composer placeholder="Say something to the league" onSend={b => send(b)} busy={busy} />}>
      <div style={{ padding: '8px 12px 16px' }}>
        {top.length === 0 && <div style={{ padding: 40, textAlign: 'center', color: theme.labelSecondary, fontSize: 13 }}>No messages yet — say something.</div>}
        {top.map(m => {
          const day = dayLabel(m.created_at)
          const sep = day !== lastDay
          lastDay = day
          const { counts, mine } = reactionsFor(m.id)
          const thr = replies.get(m.id) ?? []
          return (
            <div key={m.id}>
              {sep && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0 10px', fontSize: 11, color: theme.labelTertiary }}>
                  <span style={{ flex: 1, height: 1, background: theme.separator }} />{day}<span style={{ flex: 1, height: 1, background: theme.separator }} />
                </div>
              )}
              <MessageCard msg={m} name={m.user_id ? playerName(players.get(m.user_id)) : "Pick'Em Bot"} color={m.user_id ? players.get(m.user_id)?.avatar_color ?? theme.ash : theme.accent}
                weekNumber={weekNum(m.week_id)} mine={m.user_id === me}
                footer={
                  <>
                    <div style={{ padding: '0 12px 8px' }}><Reactions counts={counts} mine={mine} onToggle={e => toggle(m.id, e)} /></div>
                    <button onClick={() => setThread(m)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px', border: 'none', borderTop: `1px solid ${theme.separator}`, background: thr.length ? theme.accentSoft : 'transparent', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, color: thr.length ? theme.label : theme.labelTertiary, textAlign: 'left' }}>
                      {thr.length ? <><b>{thr.length} {thr.length === 1 ? 'message' : 'messages'}</b></> : 'No messages yet — say something'}
                      <span style={{ marginLeft: 'auto', color: theme.labelTertiary }}>›</span>
                    </button>
                  </>
                } />
            </div>
          )
        })}
        <div ref={bottom} />
      </div>
      <Sheet open={!!thread} onClose={() => setThread(null)} title="Thread" maxHeight="85vh">
        {thread && (
          <div>
            <div style={{ padding: '4px 4px 10px', fontSize: 13, color: theme.labelSecondary, whiteSpace: 'pre-wrap' }}>{thread.payload?.title ? <b style={{ color: theme.label }}>{String(thread.payload.title)}<br /></b> : null}{thread.body.length > 240 ? `${thread.body.slice(0, 240)}…` : thread.body}</div>
            {(replies.get(thread.id) ?? []).map(r => {
              const p = r.user_id ? players.get(r.user_id) : undefined
              return (
                <div key={r.id} style={{ display: 'flex', gap: 8, padding: '8px 4px', borderTop: `1px solid ${theme.separator}` }}>
                  <Avatar name={playerName(p)} color={p?.avatar_color ?? theme.ash} size={26} />
                  <div><div style={{ fontSize: 12, fontWeight: 700 }}>{playerName(p)} <span style={{ fontWeight: 400, color: theme.labelTertiary }}>{timeLabel(r.created_at)}</span></div><div style={{ fontSize: 14 }}>{r.body}</div></div>
                </div>
              )
            })}
            <div style={{ margin: '8px -8px -16px' }}><Composer placeholder="Reply in thread" onSend={b => send(b, thread.id)} busy={busy} /></div>
          </div>
        )}
      </Sheet>
    </Overlay>
  )
}

function MessageCard({ msg, name, color, weekNumber, mine, footer }: { msg: Msg; name: string; color: string; weekNumber?: number; mine: boolean; footer: React.ReactNode }) {
  const [expanded, setExpanded] = useState(false)
  const bot = !msg.user_id
  const eyebrow = EYEBROW[msg.kind]
  const long = msg.body.length > 260
  return (
    <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
      <Avatar name={bot ? 'Pick Em' : name} color={color} size={28} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 3 }}>{name}{mine && <span style={{ color: theme.accent }}> · you</span>} <span style={{ fontWeight: 400, color: theme.labelTertiary }}>{timeLabel(msg.created_at)}</span></div>
        <div style={{ background: theme.bgSecondary, borderRadius: 14, border: `1px solid ${theme.separator}`, overflow: 'hidden' }}>
          <div style={{ padding: '10px 12px 8px' }}>
            {eyebrow && <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: eyebrow[1], marginBottom: 4 }}>{eyebrow[0]}{msg.kind !== 'weekly_recap' && weekNumber ? ` · Week ${weekNumber}` : ''}</div>}
            {msg.kind === 'week_final' && msg.payload ? (
              <>
                <div style={{ fontSize: 13, marginBottom: 8 }}>{msg.body}</div>
                <div style={{ display: 'flex', gap: 18 }}>
                  {[[String(msg.payload.poolRecord), 'Pool record'], [String(msg.payload.perfects), 'Perfect weeks'], [String(msg.payload.winless), 'Winless cards']].map(([v, l]) => (
                    <div key={l}><div style={{ fontSize: 19, fontWeight: 800 }}>{v}</div><div style={{ fontSize: 9.5, fontWeight: 700, color: theme.labelTertiary, letterSpacing: '0.05em', textTransform: 'uppercase' }}>{l}</div></div>
                  ))}
                </div>
              </>
            ) : (
              <>
                {msg.payload?.title ? <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>{String(msg.payload.title)}</div> : null}
                <div style={{ fontSize: 13.5, lineHeight: 1.45, whiteSpace: 'pre-wrap', maxHeight: long && !expanded ? 96 : undefined, overflow: 'hidden', maskImage: long && !expanded ? 'linear-gradient(180deg, #000 60%, transparent)' : undefined }}>{msg.body}</div>
                {long && <button onClick={() => setExpanded(v => !v)} style={{ border: 'none', background: 'transparent', padding: '6px 0 0', color: theme.accent, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>{expanded ? 'Show less' : 'Read the recap'}</button>}
              </>
            )}
          </div>
          {footer}
        </div>
      </div>
    </div>
  )
}
