'use client'
// Super Bob's "Your picks" felt card (fulltray variant): record-tinted felt
// with vignette + dot texture, status title with underline, Anton weekly
// record, logo chips ringed by result, a translucent row per pick (tap to
// see the pool split), and the tiebreaker row.
import { useState } from 'react'
import { theme, FONT_DISPLAY } from '@/lib/ui/theme'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { GlassButton } from '@/components/ui/GlassButton'
import { ShareIcon, ChevronDown, ChevronRight } from '@/components/ui/Icons'
import { liveStatus, cardStatusLabel, heroStyle, type LiveStatus } from '@/lib/league/weekView'
import { kickoffLabel, spreadText, teamSpread, quarterLabel } from '@/lib/league/format'
import type { Player } from '@/lib/league/LeagueContext'
import type { PickRow, WeekGame } from '@/lib/league/useWeek'
import { PoolSplitPanel } from './PoolSplitPanel'

const ROW_BG = 'rgba(28,28,30,0.46)'

export function YourPicksCard({ games, myPicks, allPicks, players, me, tiebreaker, onEdit, onShare, onOpenGame, missed, required }: {
  games: WeekGame[]
  myPicks: PickRow[]
  allPicks: PickRow[]
  players: Map<string, Player>
  me: string
  tiebreaker: { game: WeekGame; guess: number } | null
  onEdit?: () => void
  onShare?: () => void
  onOpenGame: (gameId: string) => void
  missed: boolean
  required: number
}) {
  const [expanded, setExpanded] = useState<string | null>(null)
  const picked = myPicks
    .map(p => ({ pick: p, game: games.find(g => g.id === p.game_id)! }))
    .filter(x => x.game)
    .sort((a, b) => a.game.kickoff_time.localeCompare(b.game.kickoff_time))
  const statuses = picked.map(x => liveStatus(x.game, x.pick.picked_team))
  const covering = missed ? 0 : statuses.filter(s => s === 'covering').length
  const losing = missed ? required : statuses.filter(s => s === 'losing').length
  const pushes = missed ? 0 : statuses.filter(s => s === 'push').length
  const now = Date.now()
  const anyStarted = picked.some(x => new Date(x.game.kickoff_time).getTime() <= now)
  const allFinal = picked.length > 0 && picked.every(x => x.game.status === 'final')
  const label = cardStatusLabel({ covering, losing, pushes, anyStarted, allFinal, missed })
  const style = heroStyle(covering, losing, pushes, label === 'Perfect')

  return (
    <div style={{ marginBottom: 20, padding: 8, background: style.gradient, borderRadius: 22, position: 'relative', overflow: 'hidden', isolation: 'isolate', boxShadow: label === 'Perfect' ? '0 0 30px rgba(231,180,74,0.40), 0 10px 30px rgba(0,0,0,0.16)' : style.shadow }}>
      <div aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', background: `radial-gradient(ellipse at 26% 22%, transparent 34%, ${style.vignetteColor} 98%)`, pointerEvents: 'none', zIndex: 0 }} />
      <div aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', backgroundImage: 'radial-gradient(circle at center, rgba(0,0,0,0.55) 0.7px, transparent 1.5px)', backgroundSize: '5px 5px', opacity: 0.16, mixBlendMode: 'multiply', pointerEvents: 'none', zIndex: 0 }} />
      <div style={{ position: 'relative', zIndex: 1 }}>
        <div style={{ padding: '2px 2px 10px' }}>
          <div style={{ color: '#FFF', padding: '13px 16px 15px', position: 'relative', minHeight: 124 }}>
            {onEdit && (
              <GlassButton ariaLabel="Edit" onClick={onEdit} background="rgba(255,255,255,0.18)" size={34} layout="flow"
                style={{ position: 'absolute', top: 13, right: onShare ? 58 : 16, zIndex: 5, width: 'auto', padding: '0 14px', borderRadius: 17 }}>
                <span style={{ color: '#FFF', fontSize: 10, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', textShadow: '0 1px 3px rgba(0,0,0,0.4)' }}>Edit</span>
              </GlassButton>
            )}
            {onShare && picked.length > 0 && (
              <GlassButton ariaLabel="Share your picks" onClick={onShare} background="rgba(255,255,255,0.18)" style={{ position: 'absolute', top: 13, right: 16, zIndex: 5 }}>
                <ShareIcon size={15} strokeWidth={2.5} color="#FFF" style={{ marginTop: -1, filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.4))' }} />
              </GlassButton>
            )}
            <div style={{ position: 'relative', zIndex: 3, display: 'inline-block' }}>
              <span style={{ fontSize: 17, fontWeight: 800, letterSpacing: '-0.01em', color: '#FFF', textShadow: '0 1px 6px rgba(0,0,0,0.5)', whiteSpace: 'nowrap', display: 'inline-block', animation: 'verdictIn .5s cubic-bezier(.22,1,.36,1)' }}>{label}</span>
              <div style={{ height: 3, width: '70%', background: style.pillDot, borderRadius: 2, marginTop: 5 }} />
            </div>
            <div style={{ position: 'relative', zIndex: 3, fontSize: 11, color: 'rgba(255,255,255,0.75)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700, marginTop: 9, textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}>Weekly Record</div>
            <div style={{ position: 'relative', zIndex: 3, marginTop: 2, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
              <RecordDigits covering={covering} losing={losing} pushes={pushes} />
              <div style={{ display: 'flex', flexShrink: 0 }}>
                {picked.slice(0, 5).map((x, i) => (
                  <ResultChip key={x.pick.id} team={x.pick.picked_team} status={x.game.status === 'final' ? statuses[i] : 'pending'} index={i} />
                ))}
              </div>
            </div>
          </div>
        </div>

        {missed && picked.length === 0 ? (
          <div style={{ padding: '22px 18px', textAlign: 'center', background: ROW_BG, borderRadius: 14, color: '#FFF' }}>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 6 }}>No picks submitted</div>
            <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.74)', lineHeight: 1.5, maxWidth: 280, margin: '0 auto' }}>
              You didn’t submit picks for this week, so all {required} required picks are recorded as automatic losses.
            </div>
          </div>
        ) : (
          <div className="load-stagger" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {picked.map((x, i) => (
              <MyPickRow key={x.pick.id} game={x.game} team={x.pick.picked_team} status={statuses[i]}
                expanded={expanded === x.game.id} onToggle={() => setExpanded(expanded === x.game.id ? null : x.game.id)}
                onOpen={() => onOpenGame(x.game.id)} allPicks={allPicks} players={players} me={me} />
            ))}
            {tiebreaker && <TiebreakerRow game={tiebreaker.game} guess={tiebreaker.guess} onOpen={() => onOpenGame(tiebreaker.game.id)} />}
          </div>
        )}
      </div>
    </div>
  )
}

export function RecordDigits({ covering, losing, pushes, size = 32 }: { covering: number; losing: number; pushes: number; size?: number }) {
  const h = Math.round(size * 1.04)
  const dash = <span style={{ display: 'inline-block', height: h, lineHeight: `${h}px`, color: 'rgba(255,255,255,0.28)', margin: '0 5px' }}>–</span>
  const digit = (v: number, color: string) => <span style={{ display: 'inline-block', height: h, lineHeight: `${h}px`, color }}>{v}</span>
  return (
    <div aria-label={`Weekly record ${covering}–${losing}${pushes ? `–${pushes}` : ''}`} style={{
      display: 'flex', alignItems: 'center', gap: 2, fontSize: size, fontWeight: 400, fontFamily: FONT_DISPLAY, letterSpacing: '0.01em',
      fontVariantNumeric: 'tabular-nums', filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.5)) drop-shadow(0 1px 2px rgba(0,0,0,0.4))',
    }}>
      {digit(covering, covering > 0 ? '#4AE071' : '#FFF')}{dash}{digit(losing, losing > 0 ? '#FF7A7A' : '#FFF')}
      {pushes > 0 && <>{dash}{digit(pushes, '#F5C26B')}</>}
    </div>
  )
}

const CHIP_RING: Record<LiveStatus, { bg: string; bd: string; bw: number; glow: string | null }> = {
  covering: { bg: 'rgba(0,0,0,0.34)', bd: 'rgba(48,209,88,0.95)', bw: 1.5, glow: 'rgba(48,209,88,0.28)' },
  losing: { bg: 'rgba(0,0,0,0.34)', bd: 'rgba(255,69,58,0.95)', bw: 1.5, glow: 'rgba(255,69,58,0.30)' },
  push: { bg: 'rgba(0,0,0,0.34)', bd: 'rgba(245,194,107,0.98)', bw: 1.5, glow: 'rgba(245,194,107,0.30)' },
  pending: { bg: 'rgba(255,255,255,0.11)', bd: 'rgba(255,255,255,0.24)', bw: 1, glow: null },
}

function ResultChip({ team, status, index }: { team: string; status: LiveStatus; index: number }) {
  const m = CHIP_RING[status]
  return (
    <div style={{
      width: 46, height: 46, borderRadius: 23, boxSizing: 'border-box', background: m.bg, backdropFilter: 'blur(11px)', WebkitBackdropFilter: 'blur(11px)',
      border: `${m.bw}px solid ${m.bd}`, boxShadow: `0 2px 6px rgba(0,0,0,0.22)${m.glow ? `, inset 0 0 8px ${m.glow}` : ''}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: index === 0 ? 0 : -16, zIndex: 50 - index, position: 'relative',
      animation: 'chipIn .42s cubic-bezier(.22,1,.36,1) both', animationDelay: `${0.05 * index}s`,
    }}>
      <TeamLogo code={team} size={28} />
    </div>
  )
}

const STATUS_CHIP: Record<Exclude<LiveStatus, 'pending'>, { color: string; final: string; live: string }> = {
  covering: { color: theme.green, final: 'COVERED', live: 'COVERING' },
  losing: { color: theme.red, final: 'LOST', live: 'LOSING' },
  push: { color: theme.orange, final: 'PUSH', live: 'PUSH' },
}

function MyPickRow({ game, team, status, expanded, onToggle, onOpen, allPicks, players, me }: {
  game: WeekGame; team: string; status: LiveStatus; expanded: boolean; onToggle: () => void; onOpen: () => void
  allPicks: PickRow[]; players: Map<string, Player>; me: string
}) {
  const isAway = team === game.away_team
  const opp = isAway ? game.home_team : game.away_team
  const started = new Date(game.kickoff_time).getTime() <= Date.now()
  const myScore = isAway ? game.away_score : game.home_score
  const oppScore = isAway ? game.home_score : game.away_score
  const chip = status !== 'pending' ? STATUS_CHIP[status] : null
  const label = (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: '#FFF', letterSpacing: '-0.01em' }}>{team}</span>
        <span style={{ fontSize: 13, fontWeight: 500, color: 'rgba(255,255,255,0.74)' }}>{spreadText(teamSpread(game, team))}</span>
        <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.55)' }}>·</span>
        <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.74)' }}>{isAway ? `@ ${opp}` : `vs ${opp}`}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
        {started && myScore !== null ? (
          <>
            <span style={{ fontSize: 12.5, fontFamily: FONT_DISPLAY, letterSpacing: '0.02em', color: '#FFF' }}>{myScore}-{oppScore}</span>
            <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.74)', fontWeight: 600, letterSpacing: '0.02em', textTransform: 'uppercase' }}>
              {game.status === 'final' ? 'FINAL' : quarterLabel(game.status, game.period, game.clock)}
            </span>
          </>
        ) : (
          <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.74)' }}>{kickoffLabel(game.kickoff_time)}</span>
        )}
      </div>
    </>
  )
  const logo = (
    <span style={{ width: 32, height: 32, borderRadius: 16, background: 'rgba(255,255,255,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <TeamLogo code={team} size={22} />
    </span>
  )

  // Before kickoff the whole row opens the Scouting Report (sides are hidden
  // until kickoff anyway). After kickoff: logo opens the game, row shows sides.
  if (!started) {
    return (
      <button onClick={onOpen} aria-label={`Scouting report: ${game.away_team} at ${game.home_team}`} style={{
        display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '10px 14px', background: ROW_BG, borderRadius: 14,
        border: 'none', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit',
      }}>
        {logo}
        <span style={{ flex: 1, minWidth: 0 }}>{label}</span>
        <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.06em', color: 'rgba(255,255,255,0.85)', background: 'rgba(255,255,255,0.12)', padding: '4px 8px', borderRadius: 999, flexShrink: 0 }}>SCOUT</span>
        <ChevronRight size={14} strokeWidth={2.5} color="rgba(255,255,255,0.55)" style={{ flexShrink: 0 }} />
      </button>
    )
  }

  return (
    <div style={{ background: ROW_BG, borderRadius: 14, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px' }}>
        <button onClick={onOpen} aria-label={`Open ${game.away_team} at ${game.home_team}`} style={{ border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', borderRadius: 16 }}>
          {logo}
        </button>
        <button onClick={onToggle} aria-expanded={expanded} style={{ flex: 1, minWidth: 0, background: 'transparent', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' }}>
          {label}
        </button>
        {chip && (
          <span style={{ fontSize: 10, fontWeight: 800, color: chip.color, background: `${chip.color}1F`, padding: '4px 8px', borderRadius: 6, letterSpacing: '0.05em' }}>
            {game.status === 'final' ? chip.final : chip.live}
          </span>
        )}
        <ChevronDown size={14} strokeWidth={2.5} color="rgba(255,255,255,0.55)" style={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.25s', flexShrink: 0 }} />
      </div>
      {expanded && (
        <div style={{ animation: 'fadeIn 0.28s ease-out' }}>
          <PoolSplitPanel game={game} picks={allPicks} players={players} me={me} />
        </div>
      )}
    </div>
  )
}

export function TiebreakerRow({ game, guess, onOpen }: { game: WeekGame; guess: number; onOpen: () => void }) {
  const started = game.status !== 'scheduled' && game.home_score !== null
  const total = (game.home_score ?? 0) + (game.away_score ?? 0)
  const final = game.status === 'final'
  const max = Math.max(guess, total, 10) * 1.15
  return (
    <button onClick={onOpen} style={{ background: ROW_BG, borderRadius: 14, padding: '12px 14px', border: 'none', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit', color: '#FFF' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase' }}>Tiebreaker guess</div>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.74)', marginTop: 2 }}>
            {started
              ? `${game.away_team} ${game.away_score} @ ${game.home_team} ${game.home_score} · ${final ? 'Final' : quarterLabel(game.status, game.period, game.clock)}`
              : `${game.away_team} @ ${game.home_team} total points · ${kickoffLabel(game.kickoff_time)}`}
          </div>
        </div>
        <div style={{ fontFamily: FONT_DISPLAY, fontSize: 26, lineHeight: 1 }}>{guess}</div>
      </div>
      {started && (
        <>
          <div style={{ position: 'relative', height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.18)', margin: '18px 0 8px' }}>
            <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${(total / max) * 100}%`, background: '#FFF', borderRadius: 2 }} />
            <div style={{ position: 'absolute', left: `${(total / max) * 100}%`, top: '50%', transform: 'translate(-50%,-50%)', background: '#FFF', color: '#000', fontSize: 9, fontWeight: 800, borderRadius: 8, padding: '2px 5px' }}>{total}</div>
            <div style={{ position: 'absolute', left: `${(guess / max) * 100}%`, top: -4, width: 1.5, height: 12, background: 'rgba(255,255,255,0.85)' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'rgba(255,255,255,0.74)' }}>
            <span>{final ? 'Final total' : 'Total so far'}</span>
            <span style={{ fontWeight: 700, color: '#FFF' }}>{final ? `Off by ${Math.abs(total - guess)}` : `${Math.max(0, guess - total)} to go`}</span>
          </div>
        </>
      )}
    </button>
  )
}
