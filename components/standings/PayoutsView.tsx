'use client'
// Super Bob's Payouts: prize table, "If the Season Ended Today" (ties split
// the combined prizes), DFL Watch, and Weekly Winners.
import { useMemo } from 'react'
import { theme } from '@/lib/ui/theme'
import { useLeague, playerName } from '@/lib/league/LeagueContext'
import { useSeason } from '@/lib/league/SeasonContext'
import { standings, payoutProjection, dflWatch, weeklyWinnerList } from '@/lib/league/season'
import { Card, CardTitle, money, pts } from './shared'

const ord = (n: number) => (n === 1 ? 'First place' : n === 2 ? 'Second place' : n === 3 ? 'Third place' : `${n}th place`)
const rec = (w: number, l: number, p: number) => `${w}-${l}${p ? `-${p}` : ''}`

export function PayoutsView() {
  const { players, weeks, me, settings } = useLeague()
  const { games, picks, entries } = useSeason()
  const prizes = settings?.place_prizes ?? []
  const playerList = useMemo(() => [...players.values()], [players])
  const live = useMemo(() => standings({ players: playerList, weeks, games, picks, required: settings?.picks_per_week ?? 5, mode: 'live' }), [playerList, weeks, games, picks, settings])
  const groups = useMemo(() => payoutProjection(live, prizes), [live, prizes])
  const dfl = useMemo(() => dflWatch(live), [live])
  const winners = useMemo(() => weeklyWinnerList({ weeks, games, picks, entries, prize: settings?.weekly_prize ?? 0 }), [weeks, games, picks, entries, settings])
  const name = (id: string) => playerName(players.get(id))
  const youTag = (id: string) => id === me && <span style={{ fontSize: 10, fontWeight: 700, color: theme.accent, marginLeft: 6 }}>YOU</span>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Card>
        <CardTitle title="Season Payouts" sub={`Top ${prizes.length} places pay. Preview season — amounts are illustrative.`} />
        {prizes.map((amt, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px', borderTop: `1px solid ${theme.separator}` }}>
            <span style={{ width: 18, fontSize: 14, fontWeight: 700, color: i === 0 ? theme.gold : theme.labelSecondary }}>{i + 1}</span>
            <span style={{ flex: 1, fontSize: 13, color: theme.labelSecondary }}>{ord(i + 1)}</span>
            <span style={{ fontSize: 14, fontWeight: 700, color: theme.green }}>{money(amt)}</span>
          </div>
        ))}
      </Card>

      <Card>
        <CardTitle title="If the Season Ended Today" sub={`Current top ${prizes.length} by points — every place pays. Live, including games in progress.`} />
        {groups.map(g => (
          <div key={g.startRank} style={{ borderTop: `1px solid ${theme.separator}` }}>
            {g.members.map((m, j) => (
              <div key={m.userId} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px', background: m.userId === me ? theme.accentSoft : 'transparent' }}>
                <span style={{ width: 26, fontSize: 14, fontWeight: 700, color: g.startRank === 1 ? theme.gold : theme.labelSecondary }}>{j === 0 ? (g.members.length > 1 ? `T-${g.startRank}` : g.startRank) : ''}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: m.userId === me ? 700 : 500 }}>{name(m.userId)}{youTag(m.userId)}</div>
                  <div style={{ fontSize: 11, color: theme.labelSecondary }}>{rec(m.wins, m.losses, m.pushes)} · {pts(m.points)} pts</div>
                </div>
                <span style={{ fontSize: 14, fontWeight: 700, color: theme.green }}>{money(g.payoutEach)}</span>
              </div>
            ))}
            {g.members.length > 1 && (
              <div style={{ fontSize: 10, color: theme.labelTertiary, padding: '0 16px 10px 54px' }}>
                Tied for {g.startRank}-{g.startRank + g.members.length - 1}; combined payouts split {g.members.length} ways.
              </div>
            )}
          </div>
        ))}
        <div style={{ fontSize: 10, color: theme.labelTertiary, padding: '10px 16px', borderTop: `1px solid ${theme.separator}` }}>
          Payouts shown are a live projection and may not yet be verified by the commissioners.
        </div>
      </Card>

      <Card>
        <CardTitle title="DFL Watch" right={<span style={{ fontSize: 10, color: theme.labelTertiary }}>{dfl.ineligibleCount} ineligible</span>}
          sub={`Lowest points among eligible entrants. Last place gets their entry fee back.`} />
        {dfl.eligible.map((r, i) => {
          const last = i === 0
          return (
            <div key={r.userId} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px', borderTop: `1px solid ${theme.separator}`, background: last ? `${theme.red}0D` : 'transparent', borderLeft: last ? `3px solid ${theme.red}` : '3px solid transparent' }}>
              <span style={{ width: 20, fontSize: 14, fontWeight: 700, color: last ? theme.red : theme.labelTertiary }}>{last ? '💀' : i + 1}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{name(r.userId)}{youTag(r.userId)}</div>
                <div style={{ fontSize: 11, color: theme.labelSecondary }}>{rec(r.wins, r.losses, r.pushes)} · {pts(r.points)} pts{last && <span style={{ color: theme.red, fontWeight: 700 }}> · CURRENTLY LAST</span>}</div>
              </div>
            </div>
          )
        })}
      </Card>

      <Card>
        <CardTitle title="Weekly Winners" />
        {winners.map(w => (
          <div key={w.weekNumber} style={{ borderTop: `1px solid ${theme.separator}`, padding: '10px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: 15, fontWeight: 700 }}>Week {w.weekNumber}</span>
              {w.snfTotal !== null && <span style={{ fontSize: 11, color: theme.labelSecondary }}>SNF total: {w.snfTotal}</span>}
            </div>
            {w.winners.map((x, i) => (
              <div key={x.userId} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0 2px', borderTop: i > 0 ? `1px solid ${theme.separator}` : 'none', marginTop: i > 0 ? 6 : 4 }}>
                <span style={{ fontSize: 18 }} aria-hidden>🏆</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{name(x.userId)}{youTag(x.userId)}</div>
                  <div style={{ fontSize: 11, color: theme.labelSecondary }}>
                    {rec(x.wins, x.losses, x.pushes)} · {pts(x.points)} pts{x.guess !== null && x.off !== null ? ` · TB ${x.guess} (off ${x.off})` : ''}
                  </div>
                </div>
                <span style={{ fontSize: 14, fontWeight: 700, color: theme.green }}>{money(w.each)}</span>
              </div>
            ))}
            {w.winners.length > 1 && <div style={{ fontSize: 10, color: theme.labelTertiary, marginTop: 4 }}>Pot split among {w.winners.length} winners.</div>}
          </div>
        ))}
      </Card>
    </div>
  )
}
