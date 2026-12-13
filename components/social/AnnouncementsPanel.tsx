'use client'
// Super Bob's Announcements: commissioner posts with reactions and comments.
// Commissioners get a composer.
import { useCallback, useEffect, useState } from 'react'
import { theme } from '@/lib/ui/theme'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from '@/components/ui/Avatar'
import { Sheet } from '@/components/ui/Sheet'
import { Overlay } from '@/components/shell/Overlay'
import { useLeague, playerName } from '@/lib/league/LeagueContext'
import { Reactions, Composer, relLabel } from './socialKit'
import type { AlertEvent } from '@/components/scout/lineAlerts'

interface Ann { id: string; author_id: string; title: string; body: string; created_at: string }
interface Rx { announcement_id: string; user_id: string; emoji: string }
interface Cm { id: string; announcement_id: string; user_id: string; body: string; created_at: string }

export function AnnouncementsPanel({ onClose, leagueLabel, lineAlerts = [] }: { onClose: () => void; leagueLabel: string; lineAlerts?: AlertEvent[] }) {
  const { me, players } = useLeague()
  const [anns, setAnns] = useState<Ann[]>([])
  const [rx, setRx] = useState<Rx[]>([])
  const [cms, setCms] = useState<Cm[]>([])
  const [isCommish, setIsCommish] = useState(false)
  const [comments, setComments] = useState<Ann | null>(null)
  const [draft, setDraft] = useState({ title: '', body: '' })
  const [composing, setComposing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const supabase = createClient()
    const [a, r, c, u] = await Promise.all([
      supabase.from('announcements').select('id, author_id, title, body, created_at').order('created_at', { ascending: false }),
      supabase.from('announcement_reactions').select('announcement_id, user_id, emoji'),
      supabase.from('announcement_comments').select('id, announcement_id, user_id, body, created_at').order('created_at'),
      supabase.from('users').select('role').eq('id', me).maybeSingle(),
    ])
    setAnns((a.data ?? []) as Ann[]); setRx((r.data ?? []) as Rx[]); setCms((c.data ?? []) as Cm[])
    setIsCommish(u.data?.role === 'commissioner')
  }, [me])
  useEffect(() => {
    load()
    const id = window.setInterval(() => { if (!document.hidden) load() }, 10000)
    return () => window.clearInterval(id)
  }, [load])

  const toggle = async (annId: string, emoji: string) => {
    const supabase = createClient()
    if (rx.some(r => r.announcement_id === annId && r.user_id === me && r.emoji === emoji)) await supabase.from('announcement_reactions').delete().match({ announcement_id: annId, user_id: me, emoji })
    else await supabase.from('announcement_reactions').insert({ announcement_id: annId, user_id: me, emoji })
    load()
  }
  const post = async () => {
    setError(null)
    const { error: e } = await createClient().from('announcements').insert({ author_id: me, title: draft.title.trim(), body: draft.body.trim() })
    if (e) { setError("Couldn't post that. Try again."); return }
    setDraft({ title: '', body: '' }); setComposing(false); load()
  }
  const comment = async (body: string) => {
    if (!comments) return
    await createClient().from('announcement_comments').insert({ announcement_id: comments.id, user_id: me, body })
    load()
  }

  return (
    <Overlay title="Announcements" subtitle={leagueLabel} onClose={onClose}>
      <div style={{ padding: '12px 16px 32px' }}>
        {lineAlerts.length > 0 && (
          <div style={{ background: theme.bgSecondary, borderRadius: 14, marginBottom: 12, overflow: 'hidden', border: `1px solid ${theme.accent}33` }}>
            <div style={{ padding: '10px 14px 6px', fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', color: theme.accent }}>LINE ALERTS</div>
            {lineAlerts.slice(0, 8).map(a => (
              <div key={a.id} style={{ padding: '8px 14px', borderTop: `1px solid ${theme.separator}`, display: 'flex', gap: 8, alignItems: 'baseline' }}>
                <div style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>{a.message}</div>
                <div style={{ fontSize: 11, color: theme.labelTertiary, flexShrink: 0 }}>{relLabel(a.created_at)}</div>
              </div>
            ))}
          </div>
        )}
        {isCommish && (composing ? (
          <div style={{ background: theme.bgSecondary, borderRadius: 14, padding: 12, marginBottom: 12, border: `1px solid ${theme.accent}40` }}>
            <input value={draft.title} onChange={e => setDraft(d => ({ ...d, title: e.target.value.slice(0, 120) }))} placeholder="Title" aria-label="Announcement title"
              style={{ width: '100%', border: 'none', outline: 'none', fontSize: 15, fontWeight: 700, fontFamily: 'inherit', marginBottom: 6, background: 'transparent' }} />
            <textarea value={draft.body} onChange={e => setDraft(d => ({ ...d, body: e.target.value.slice(0, 2000) }))} placeholder="What should the league know?" aria-label="Announcement body" rows={4}
              style={{ width: '100%', border: 'none', outline: 'none', fontSize: 14, fontFamily: 'inherit', resize: 'vertical', background: 'transparent' }} />
            {error && <div role="alert" style={{ color: theme.red, fontSize: 12, marginTop: 4 }}>{error}</div>}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
              <button onClick={() => setComposing(false)} style={{ padding: '8px 12px', borderRadius: 10, border: 'none', background: theme.fillSecondary, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>Cancel</button>
              <button onClick={post} disabled={!draft.title.trim() || !draft.body.trim()} style={{ padding: '8px 14px', borderRadius: 10, border: 'none', background: theme.accent, color: '#FFF', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', opacity: draft.title.trim() && draft.body.trim() ? 1 : 0.5 }}>Post</button>
            </div>
          </div>
        ) : (
          <button onClick={() => setComposing(true)} style={{ width: '100%', padding: 12, marginBottom: 12, borderRadius: 14, border: `1.5px dashed ${theme.accent}66`, background: theme.accentSoft, color: theme.accent, fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit' }}>
            + New announcement
          </button>
        ))}
        {anns.length === 0 && <div style={{ padding: 40, textAlign: 'center', color: theme.labelSecondary, fontSize: 13 }}>No announcements yet. The commissioners will post league news here.</div>}
        {anns.map(a => {
          const counts = new Map<string, number>(), mine = new Set<string>()
          for (const r of rx) if (r.announcement_id === a.id) { counts.set(r.emoji, (counts.get(r.emoji) ?? 0) + 1); if (r.user_id === me) mine.add(r.emoji) }
          const n = cms.filter(c => c.announcement_id === a.id).length
          return (
            <div key={a.id} style={{ background: theme.bgSecondary, borderRadius: 14, marginBottom: 12, overflow: 'hidden' }}>
              <div style={{ padding: '12px 14px' }}>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{a.title}</div>
                <div style={{ fontSize: 11, color: theme.labelTertiary, marginTop: 2 }}>From {playerName(players.get(a.author_id))} · {relLabel(a.created_at)}</div>
                <div style={{ fontSize: 14, color: theme.labelSecondary, marginTop: 8, lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>{a.body}</div>
                <div style={{ marginTop: 10 }}><Reactions counts={counts} mine={mine} onToggle={e => toggle(a.id, e)} /></div>
              </div>
              <button onClick={() => setComments(a)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 6, padding: '9px 14px', border: 'none', borderTop: `1px solid ${theme.separator}`, background: 'transparent', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, color: n ? theme.label : theme.labelTertiary }}>
                {n ? <b>{n} {n === 1 ? 'comment' : 'comments'}</b> : 'No comments yet — say something'}<span style={{ marginLeft: 'auto' }}>›</span>
              </button>
            </div>
          )
        })}
      </div>
      <Sheet open={!!comments} onClose={() => setComments(null)} title="Comments" maxHeight="85vh">
        {comments && (
          <>
            {cms.filter(c => c.announcement_id === comments.id).map(c => {
              const p = players.get(c.user_id)
              return (
                <div key={c.id} style={{ display: 'flex', gap: 8, padding: '8px 4px', borderBottom: `1px solid ${theme.separator}` }}>
                  <Avatar name={playerName(p)} color={p?.avatar_color ?? theme.ash} size={26} />
                  <div><div style={{ fontSize: 12, fontWeight: 700 }}>{playerName(p)} <span style={{ fontWeight: 400, color: theme.labelTertiary }}>{relLabel(c.created_at)}</span></div><div style={{ fontSize: 14 }}>{c.body}</div></div>
                </div>
              )
            })}
            <div style={{ margin: '8px -8px -16px' }}><Composer placeholder="Add a comment" onSend={comment} /></div>
          </>
        )}
      </Sheet>
    </Overlay>
  )
}
