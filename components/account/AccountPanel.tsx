'use client'
// Super Bob's Account screen: profile header, name + avatar, pick reminders,
// contest facts, help, build, sign out.
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { theme } from '@/lib/ui/theme'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from '@/components/ui/Avatar'
import { Toggle } from '@/components/ui/Toggle'
import { Sheet } from '@/components/ui/Sheet'
import { Overlay } from '@/components/shell/Overlay'
import { AVATAR_COLORS } from '@/lib/demo/players'
import { useLeague, playerName } from '@/lib/league/LeagueContext'

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: theme.labelSecondary, textTransform: 'uppercase', letterSpacing: '0.04em', padding: '0 6px 6px' }}>{label}</div>
      <div style={{ background: theme.bgSecondary, borderRadius: 12, overflow: 'hidden' }}>{children}</div>
    </div>
  )
}

function Row({ icon, iconBg, label, sub, value, onClick, danger, last }: { icon: string; iconBg: string; label: string; sub?: string; value?: React.ReactNode; onClick?: () => void; danger?: boolean; last?: boolean }) {
  return (
    <div role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} onClick={onClick} onKeyDown={e => { if (onClick && e.key === 'Enter') onClick() }}
      style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderBottom: last ? 'none' : `1px solid ${theme.separator}`, cursor: onClick ? 'pointer' : 'default' }}>
      <span aria-hidden style={{ width: 28, height: 28, borderRadius: 8, background: `${iconBg}1F`, color: iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, flexShrink: 0 }}>{icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, color: danger ? theme.red : theme.label }}>{label}</div>
        {sub && <div style={{ fontSize: 11, color: theme.labelTertiary }}>{sub}</div>}
      </div>
      {value !== undefined && <span style={{ fontSize: 14, color: theme.labelSecondary, display: 'flex', alignItems: 'center', gap: 6 }}>{value}</span>}
      {onClick && <span style={{ color: theme.labelTertiary }}>›</span>}
    </div>
  )
}

export function AccountPanel({ onClose, email }: { onClose: () => void; email: string }) {
  const router = useRouter()
  const { me, players, settings, weeks } = useLeague()
  const profile = players.get(me)
  const [name, setName] = useState(playerName(profile))
  const [color, setColor] = useState(profile?.avatar_color ?? theme.accent)
  const [reminders, setReminders] = useState(true)
  const [editing, setEditing] = useState<'name' | 'avatar' | null>(null)
  const [draftName, setDraftName] = useState(name)
  const [commish, setCommish] = useState<string[]>([])
  const build = (process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? 'dev').slice(0, 7)

  useEffect(() => {
    createClient().from('users').select('reminders_enabled').eq('id', me).maybeSingle().then(({ data }) => setReminders(data?.reminders_enabled ?? true))
    fetch('/api/commissioners').then(r => (r.ok ? r.json() : { emails: [] })).then(d => setCommish(d.emails ?? []))
  }, [me])

  const save = async (patch: Record<string, unknown>) => {
    await createClient().from('users').update(patch).eq('id', me)
    router.refresh()
  }

  return (
    <Overlay title="Account" subtitle="Your profile & settings" onClose={onClose}>
      <div style={{ padding: '20px 16px 40px' }}>
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <div style={{ display: 'inline-block' }}><Avatar name={name} color={color} size={64} /></div>
          <div style={{ fontSize: 18, fontWeight: 700, marginTop: 8 }}>{name}</div>
          <div style={{ fontSize: 13, color: theme.labelSecondary }}>{email}</div>
          <span style={{ display: 'inline-block', marginTop: 6, fontSize: 11, fontWeight: 600, color: theme.accent, background: theme.accentSoft, padding: '3px 9px', borderRadius: 999 }}>
            {settings?.league_name ?? "Kellogg Pick'Em"} {settings?.season_year ?? ''}
          </span>
        </div>

        <Group label="Account">
          <Row icon="✎" iconBg={theme.accent} label="Your Name" sub={profile?.name} value={name} onClick={() => { setDraftName(name); setEditing('name') }} />
          <Row icon="◐" iconBg={theme.purple} label="Avatar" value={<span style={{ width: 16, height: 16, borderRadius: 8, background: color, display: 'inline-block' }} />} onClick={() => setEditing('avatar')} last />
        </Group>

        <Group label="Notifications">
          <Row icon="🔔" iconBg={theme.orange} label="Pick Reminders" sub="Preview season — reminders aren’t sent yet" value={
            <Toggle value={reminders} label="Pick reminders" tone={theme.green} onChange={v => { setReminders(v); save({ reminders_enabled: v }) }} />
          } last />
        </Group>

        <Group label="Contest">
          <Row icon="🏆" iconBg={theme.gold} label={settings?.league_name ?? "Kellogg Pick'Em"} value={settings?.season_year} />
          <Row icon="$" iconBg={theme.green} label="Entry fee" value={<span style={{ fontSize: 11, fontWeight: 700, color: theme.green, background: `${theme.green}1F`, padding: '2px 7px', borderRadius: 6 }}>${settings?.entry_fee ?? 0} · PREVIEW</span>} />
          <Row icon="◎" iconBg={theme.teal} label="Required Picks" value={`${settings?.picks_per_week ?? 5} per week`} />
          <Row icon="▦" iconBg={theme.indigo} label="Season" value={`Weeks 1–${weeks.length || 18}`} last />
        </Group>

        <Group label="Help">
          <Row icon="?" iconBg={theme.accent} label="Questions? Email the commissioners"
            onClick={commish.length ? () => { window.location.href = `mailto:${commish.join(',')}?subject=${encodeURIComponent("Kellogg Pick'Em question")}` } : undefined} last />
        </Group>

        <Group label="About">
          <Row icon="⌁" iconBg={theme.ash} label="Build" value={build} last />
        </Group>

        <div style={{ background: theme.bgSecondary, borderRadius: 12 }}>
          <Row icon="↩" iconBg={theme.red} label="Sign Out" danger last onClick={async () => { await createClient().auth.signOut(); router.replace('/login') }} />
        </div>
      </div>

      <Sheet open={editing === 'name'} onClose={() => setEditing(null)} title="Your name">
        <div style={{ padding: 8 }}>
          <input value={draftName} onChange={e => setDraftName(e.target.value.slice(0, 40))} aria-label="Display name" autoFocus
            style={{ width: '100%', padding: 12, borderRadius: 10, border: `1.5px solid ${theme.separator}`, fontSize: 16, fontFamily: 'inherit', boxSizing: 'border-box' }} />
          <div style={{ fontSize: 11, color: theme.labelTertiary, margin: '6px 2px 12px' }}>This is how you show up in standings and chat.</div>
          <button disabled={!draftName.trim()} onClick={async () => { const n = draftName.trim(); setName(n); setEditing(null); await save({ display_name: n }) }}
            style={{ width: '100%', padding: 12, borderRadius: 10, border: 'none', background: theme.accent, color: '#FFF', fontWeight: 700, fontSize: 15, cursor: 'pointer', fontFamily: 'inherit' }}>Save</button>
        </div>
      </Sheet>
      <Sheet open={editing === 'avatar'} onClose={() => setEditing(null)} title="Avatar color">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 10, padding: 12 }}>
          {AVATAR_COLORS.map(c => (
            <button key={c} aria-label={`Use color ${c}`} aria-pressed={c === color} onClick={async () => { setColor(c); setEditing(null); await save({ avatar_color: c }) }}
              style={{ aspectRatio: '1', borderRadius: '50%', background: c, border: c === color ? `3px solid ${theme.label}` : '3px solid transparent', cursor: 'pointer' }} />
          ))}
        </div>
      </Sheet>
    </Overlay>
  )
}
