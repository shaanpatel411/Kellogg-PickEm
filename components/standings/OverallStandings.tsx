'use client'
// Super Bob's "Overall Standings" card: Official/Live toggle, rank movement,
// avatars, YOU tag, colored records (tap for points), pool total, and the
// missed-week asterisk note. Tap a name to flip display/real names.
import { useMemo, useState } from 'react'
import { theme } from '@/lib/ui/theme'
import { Avatar } from '@/components/ui/Avatar'
import { useLeague, playerName } from '@/lib/league/LeagueContext'
import { useSeason } from '@/lib/league/SeasonContext'
import { standings, withMovement, gradedWeekIds } from '@/lib/league/season'
import { Card, CardTitle, Record, pts } from './shared'

export function OverallStandings() {
  const { players, weeks, me, settings } = useLeague()
  const { games, picks } = useSeason()
  const [mode, setMode] = useState<'official' | 'live'>('official')
  const [realNames, setRealNames] = useState(false)
  const [showPoints, setShowPoints] = useState(false)
  const required = settings?.picks_per_week ?? 5
  const playerList = useMemo(() => [...players.values()], [players])

  const rows = useMemo(() => {
    const current = standings({ players: playerList, weeks, games, picks, required, mode })
    if (mode === 'live') return current.map(r => ({ ...r, delta: null as number | null }))
    const graded = gradedWeekIds(weeks, games)
    const gradedNums = weeks.filter(w => graded.has(w.id)).map(w => w.week_number).sort((a, b) => a - b)
    if (gradedNums.length < 2) return current.map(r => ({ ...r, delta: null as number | null }))
    const prev = standings({ players: playerList, weeks, games, picks, required, mode: 'official', throughWeek: gradedNums[gradedNums.length - 2] })
    return withMovement(current, prev)
  }, [playerList, weeks, games, picks, required, mode])

  const entrants = rows.filter(r => r.graded > 0)
  const pool = entrants.reduce((t, r) => ({ w: t.w + r.wins, l: t.l + r.losses, p: t.p + r.pushes }), { w: 0, l: 0, p: 0 })
  const showDeltas = mode === 'official' && rows.some(r => r.delta !== null)

  return (
    <>
      <Card>
        <CardTitle title="Overall Standings"
          sub={mode === 'official' ? 'Official — through last graded week. Updates Tuesday night after MNF.' : 'Live — every game that has started, scored as it stands right now.'}
          right={
            <div style={{ display: 'flex', background: theme.fillTertiary, borderRadius: 8, padding: 2 }}>
              {(['official', 'live'] as const).map(m => (
                <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m} style={{
                  border: 'none', borderRadius: 6, padding: '3px 8px', fontSize: 11, fontWeight: mode === m ? 600 : 400, cursor: 'pointer', fontFamily: 'inherit',
                  background: mode === m ? theme.bgSecondary : 'transparent', color: mode === m ? theme.label : theme.labelSecondary,
                  boxShadow: mode === m ? '0 1px 2px rgba(0,0,0,0.1)' : 'none', textTransform: 'capitalize',
                }}>{m}</button>
              ))}
            </div>
          } />
        <div style={{ height: 1, background: theme.separator }} />
        <div role="button" tabIndex={0} aria-label="Toggle between display names and real names"
          onClick={() => setRealNames(v => !v)} onKeyDown={e => { if (e.key === 'Enter') setRealNames(v => !v) }} style={{ cursor: 'pointer' }}>
          {rows.map((r, i) => {
            const p = players.get(r.userId)
            const isMe = r.userId === me
            const name = realNames ? p?.name ?? playerName(p) : playerName(p)
            return (
              <div key={r.userId} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', background: isMe ? theme.accentSoft : 'transparent', borderBottom: i < rows.length - 1 ? `1px solid ${theme.separator}` : 'none' }}>
                <div style={{ width: showDeltas ? 54 : 30, display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                  <span style={{ width: 26, fontSize: 13, fontWeight: 600, color: r.rank === 1 ? theme.gold : theme.labelSecondary }}>{r.rank ?? '—'}</span>
                  {showDeltas && r.delta !== null && r.delta !== 0 && (
                    <span style={{ fontSize: 10, fontWeight: 700, color: r.delta > 0 ? theme.green : theme.red }}>{r.delta > 0 ? '▲' : '▼'}{Math.abs(r.delta)}</span>
                  )}
                </div>
                <Avatar name={playerName(p)} color={p?.avatar_color ?? theme.ash} size={28} />
                <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 15, fontWeight: isMe ? 700 : 400, color: isMe ? theme.accent : theme.label, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {name}{r.missedWeeks > 0 && <span style={{ color: theme.labelTertiary, fontWeight: 600 }}>*</span>}
                  </span>
                  {isMe && <span style={{ fontSize: 10, color: theme.accent, fontWeight: 700 }}>YOU</span>}
                </div>
                <span onClick={e => { e.stopPropagation(); setShowPoints(v => !v) }} style={{ flexShrink: 0 }}>
                  {showPoints
                    ? <span style={{ fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{pts(r.points)} <span style={{ fontSize: 10, fontWeight: 600, color: theme.labelTertiary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>pts</span></span>
                    : <Record wins={r.wins} losses={r.losses} pushes={r.pushes} />}
                </span>
              </div>
            )
          })}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px', borderTop: `1px solid ${theme.separator}` }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: theme.labelSecondary, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Overall record <span style={{ color: theme.labelTertiary, fontWeight: 600, textTransform: 'none', letterSpacing: 0 }}>· {entrants.length} entrants</span>
          </span>
          <Record wins={pool.w} losses={pool.l} pushes={pool.p} />
        </div>
      </Card>
      <div style={{ fontSize: 11, color: theme.labelTertiary, padding: '8px 4px 0' }}>
        <span style={{ fontWeight: 700 }}>*</span> Missed at least one week’s picks. Ineligible for the dead-last award.
      </div>
    </>
  )
}
