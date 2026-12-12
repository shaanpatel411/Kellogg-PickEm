'use client'
// Who in the pool is on each side of a game. Before kickoff it's a lock
// state ("Picks revealed at kickoff"), matching Super Bob.
import { theme } from '@/lib/ui/theme'
import { teamColors } from '@/lib/teams'
import { Avatar } from '@/components/ui/Avatar'
import { poolSplit } from '@/lib/league/weekView'
import { playerName, type Player } from '@/lib/league/LeagueContext'
import type { PickRow, WeekGame } from '@/lib/league/useWeek'

export function LockedReveal({ text }: { text: string }) {
  return (
    <div style={{ padding: '20px 14px', background: '#F4F4F6', display: 'flex', alignItems: 'center', gap: 12 }}>
      <div style={{ width: 32, height: 32, borderRadius: 16, background: theme.bgSecondary, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, flexShrink: 0 }} aria-hidden>🔒</div>
      <div>
        <div style={{ fontSize: 13, fontWeight: 600, color: theme.label }}>Picks revealed at kickoff</div>
        <div style={{ fontSize: 11, color: theme.labelSecondary, marginTop: 2 }}>{text}</div>
      </div>
    </div>
  )
}

export function PoolSplitPanel({ game, picks, players, me }: { game: WeekGame; picks: PickRow[]; players: Map<string, Player>; me: string }) {
  const started = new Date(game.kickoff_time).getTime() <= Date.now()
  if (!started) return <LockedReveal text={`Once ${game.away_team} @ ${game.home_team} starts, you'll see who picked each side.`} />
  const split = poolSplit(game.id, game.home_team, game.away_team, picks)
  const sides = [
    { team: game.away_team, ids: split.away, pct: split.awayPct },
    { team: game.home_team, ids: split.home, pct: split.homePct },
  ]
  return (
    <div style={{ padding: '10px 14px 14px', background: '#F4F4F6' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: theme.labelSecondary, letterSpacing: '0.04em', marginBottom: 6 }}>
        <span>{game.away_team} · {split.away.length}{split.total ? ` (${split.awayPct}%)` : ''}</span>
        <span style={{ textTransform: 'uppercase' }}>Pool · {split.total} total</span>
        <span>{split.total ? `(${split.homePct}%) ` : ''}{split.home.length} · {game.home_team}</span>
      </div>
      <div style={{ height: 8, borderRadius: 4, overflow: 'hidden', display: 'flex', background: theme.fillSecondary }}>
        {split.total > 0 && <>
          <div style={{ width: `${split.awayPct}%`, background: teamColors(game.away_team).primary }} />
          <div style={{ width: `${split.homePct}%`, background: teamColors(game.home_team).primary }} />
        </>}
      </div>
      {split.total === 0 ? (
        <div style={{ fontSize: 11, color: theme.labelSecondary, marginTop: 10 }}>Nobody in the pool took this game.</div>
      ) : sides.map(side => side.ids.length > 0 && (
        <div key={side.team} style={{ marginTop: 10 }}>
          <div style={{ fontSize: 11, color: theme.labelSecondary, marginBottom: 6 }}>On {side.team}:</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {side.ids.map(id => {
              const p = players.get(id)
              const isMe = id === me
              return (
                <span key={id} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 8px 3px 4px', borderRadius: 12, background: theme.bgSecondary, fontSize: 12, color: isMe ? theme.label : theme.labelSecondary, fontWeight: isMe ? 700 : 400 }}>
                  <Avatar name={playerName(p)} color={p?.avatar_color ?? theme.ash} size={18} />
                  {isMe ? 'You' : playerName(p)}
                </span>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
