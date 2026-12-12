'use client'
// Super Bob's Weekly standings: week chips, the week's pool record, ranked
// entrants (tap to see their card), then who's in / not in yet.
import { useMemo, useState } from 'react'
import { theme } from '@/lib/ui/theme'
import { Avatar } from '@/components/ui/Avatar'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { ChevronDown } from '@/components/ui/Icons'
import { useLeague, playerName } from '@/lib/league/LeagueContext'
import { useSeason } from '@/lib/league/SeasonContext'
import { weeklyBoard } from '@/lib/league/season'
import { spreadText, teamSpread } from '@/lib/league/format'
import { Card } from './shared'

function submittedLabel(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return `Submitted ${d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'America/Chicago' })} ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' })}`
}

export function WeeklyView() {
  const { weeks, players, me } = useLeague()
  const { games, picks, entries } = useSeason()
  const started = useMemo(() => {
    const now = Date.now()
    const has = new Set(games.filter(g => new Date(g.kickoff_time).getTime() <= now).map(g => g.week_id))
    return weeks.filter(w => has.has(w.id)).sort((a, b) => b.week_number - a.week_number)
  }, [weeks, games])
  const [weekId, setWeekId] = useState<string | null>(null)
  const week = started.find(w => w.id === weekId) ?? started[0]
  const [open, setOpen] = useState<string | null>(null)
  const playerList = useMemo(() => [...players.values()], [players])
  const board = useMemo(() => week ? weeklyBoard({ weekId: week.id, games, picks, entries, players: playerList }) : null, [week, games, picks, entries, playerList])
  if (!week || !board) return <div style={{ padding: 30, textAlign: 'center', color: theme.labelSecondary, fontSize: 13 }}>No games have kicked off yet.</div>

  const weekGames = new Map(games.filter(g => g.week_id === week.id).map(g => [g.id, g]))
  const color = (w: number, l: number) => (w > l ? theme.green : l > w ? theme.red : theme.orange)

  return (
    <>
      <div className="scrollbar-hide" style={{ display: 'flex', alignItems: 'center', gap: 6, overflowX: 'auto', padding: '2px 0 12px' }}>
        <span style={{ fontSize: 11, color: theme.labelSecondary, flexShrink: 0, marginRight: 2 }}>Week</span>
        {started.map(w => {
          const sel = w.id === week.id
          return (
            <button key={w.id} onClick={() => { setWeekId(w.id); setOpen(null) }} style={{
              flexShrink: 0, minWidth: 30, height: 26, borderRadius: 8, border: sel ? 'none' : `1px solid ${theme.separator}`, cursor: 'pointer', fontFamily: 'inherit',
              background: sel ? theme.accent : theme.bgSecondary, color: sel ? '#FFF' : theme.label, fontSize: 12, fontWeight: sel ? 700 : 500,
            }}>{w.week_number}</button>
          )
        })}
      </div>

      <Card style={{ marginBottom: 14, boxShadow: theme.tileShadow }}>
        <div style={{ padding: '12px 16px 4px', fontSize: 11, fontWeight: 600, color: theme.labelSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Week {week.week_number} pool record</div>
        <div style={{ display: 'flex', padding: '4px 0 12px' }}>
          {[[board.poolWins, 'Wins', theme.green], [board.poolLosses, 'Losses', theme.red], [board.poolPushes, 'Pushes', theme.orange]].map(([n, label, c], i) => (
            <div key={label as string} style={{ flex: 1, textAlign: 'center', borderLeft: i ? `1px solid ${theme.separator}` : 'none' }}>
              <div style={{ fontSize: 20, fontWeight: 700, color: c as string }}>{n}</div>
              <div style={{ fontSize: 10, color: theme.labelTertiary }}>{label}</div>
            </div>
          ))}
        </div>
      </Card>

      <div style={{ fontSize: 11, fontWeight: 600, color: theme.labelSecondary, textTransform: 'uppercase', letterSpacing: '0.04em', padding: '0 4px 8px' }}>
        Week {week.week_number} · {board.submittedCount} of {players.size} in
      </div>
      <Card>
        {board.ranked.map((r, i) => {
          const p = players.get(r.userId)
          const expanded = open === r.userId
          const myCard = picks.filter(pk => pk.user_id === r.userId && pk.week_id === week.id)
          const entry = entries.find(e => e.user_id === r.userId && e.week_id === week.id)
          return (
            <div key={r.userId} style={{ borderBottom: `1px solid ${theme.separator}` }}>
              <button onClick={() => setOpen(expanded ? null : r.userId)} aria-expanded={expanded} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', background: r.userId === me ? theme.accentSoft : 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                <span style={{ width: 20, fontSize: 12, fontWeight: 600, color: i === 0 ? theme.gold : theme.labelSecondary }}>{i + 1}</span>
                <span style={{ flex: 1, fontSize: 14, fontWeight: r.userId === me ? 700 : 400, color: r.userId === me ? theme.accent : theme.label }}>{playerName(p)}</span>
                <span style={{ fontSize: 14, fontWeight: 700, color: color(r.wins, r.losses), fontVariantNumeric: 'tabular-nums' }}>{r.wins}-{r.losses}{r.pushes ? `-${r.pushes}` : ''}</span>
                <ChevronDown size={13} strokeWidth={2.5} color={theme.labelTertiary} style={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform .25s' }} />
              </button>
              {expanded && (
                <div style={{ padding: '4px 16px 12px', background: theme.bg, animation: 'fadeIn .25s ease' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontWeight: 700, color: theme.labelSecondary, letterSpacing: '0.05em', textTransform: 'uppercase', padding: '8px 0 6px' }}>
                    <span>{p?.name ?? playerName(p)}’s picks</span>
                    <span style={{ fontWeight: 500, textTransform: 'none', letterSpacing: 0 }}>{submittedLabel(entry?.last_submitted_at ?? null)}</span>
                  </div>
                  {myCard.map(pk => {
                    const g = weekGames.get(pk.game_id)
                    if (!g) return null
                    const final = g.status === 'final'
                    const tag = pk.result === 'win' ? ['WIN', theme.green] : pk.result === 'loss' ? ['LOSS', theme.red] : pk.result === 'push' ? ['PUSH', theme.orange] : null
                    return (
                      <div key={pk.game_id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0' }}>
                        <TeamLogo code={pk.picked_team} size={18} />
                        <span style={{ fontSize: 13, fontWeight: 700 }}>{pk.picked_team}</span>
                        <span style={{ fontSize: 12, color: theme.labelSecondary }}>{spreadText(teamSpread(g, pk.picked_team))} · {g.away_team} @ {g.home_team}</span>
                        <span style={{ flex: 1 }} />
                        {final && <span style={{ fontSize: 12, color: theme.labelSecondary, fontVariantNumeric: 'tabular-nums' }}>{g.away_score}-{g.home_score}</span>}
                        {tag && <span style={{ fontSize: 9.5, fontWeight: 800, color: tag[1], background: `${tag[1]}1F`, padding: '2px 6px', borderRadius: 5 }}>{tag[0]}</span>}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
        {[...board.inNotGraded.map(id => [id, true] as const), ...board.notIn.map(id => [id, false] as const)].map(([id, inn]) => {
          const p = players.get(id)
          return (
            <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', borderBottom: `1px solid ${theme.separator}` }}>
              <span style={{ width: 20 }} />
              <Avatar name={playerName(p)} color={p?.avatar_color ?? theme.ash} size={20} />
              <span style={{ flex: 1, fontSize: 14, color: inn ? theme.label : theme.labelTertiary }}>{playerName(p)}</span>
              <span style={{ fontSize: 12, fontWeight: 600, color: inn ? theme.green : theme.labelTertiary }}>{inn ? '✓ In' : '— —'}</span>
            </div>
          )
        })}
      </Card>
    </>
  )
}
