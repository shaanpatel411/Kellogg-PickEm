'use client'
// Super Bob's game detail: full-screen sheet with a team-colored hero
// (scores, status, field graphic, result line), a strip of the week's games,
// and Stats / Plays / Sides tabs. Polls ESPN while the game is live.
import { useEffect, useMemo, useState } from 'react'
import { theme, FONT_DISPLAY, FONT_BODY } from '@/lib/ui/theme'
import { teamColors, TEAM_SHORT_NAMES } from '@/lib/teams'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { Avatar } from '@/components/ui/Avatar'
import { GlassButton } from '@/components/ui/GlassButton'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { CloseIcon } from '@/components/ui/Icons'
import { kickoffLabel, spreadText, teamSpread, quarterLabel } from '@/lib/league/format'
import { poolSplit } from '@/lib/league/weekView'
import { playerName, type Player } from '@/lib/league/LeagueContext'
import type { GameSummary } from '@/lib/espn/gameSummary'
import type { PickRow, WeekGame } from '@/lib/league/useWeek'
import { LockedReveal } from '@/components/picks/PoolSplitPanel'
import { ScoutingReport, showsScouting, SCOUT } from '@/components/scout/ScoutingReport'

type Tab = 'stats' | 'plays' | 'sides'

export function GameDetail({ games, gameId, myPicks, allPicks, players, me, onClose }: {
  games: WeekGame[]; gameId: string; myPicks: PickRow[]; allPicks: PickRow[]; players: Map<string, Player>; me: string; onClose: () => void
}) {
  const [currentId, setCurrentId] = useState(gameId)
  const [tab, setTab] = useState<Tab>('stats')
  const game = games.find(g => g.id === currentId) ?? games[0]
  const scouting = showsScouting(game)
  const summary = useGameSummary(game, !scouting) // no ESPN polling behind the scouting report

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  const mine = new Set(myPicks.map(p => p.game_id))
  const strip = [...games].sort((a, b) => Number(mine.has(b.id)) - Number(mine.has(a.id)) || a.kickoff_time.localeCompare(b.kickoff_time))

  const pickedCount = strip.filter(g => mine.has(g.id)).length
  const topBar = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 10px 0' }}>
      <GlassButton ariaLabel="Close" onClick={onClose} background="rgba(255,255,255,0.18)">
        <CloseIcon size={16} strokeWidth={2.5} color="#FFF" />
      </GlassButton>
      <div className="scrollbar-hide" style={{
        flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, overflowX: 'auto', padding: '2px 26px 2px 10px',
        maskImage: 'linear-gradient(90deg, transparent 0, #000 12px, #000 calc(100% - 26px), transparent 100%)',
        WebkitMaskImage: 'linear-gradient(90deg, transparent 0, #000 12px, #000 calc(100% - 26px), transparent 100%)',
      }}>
        {strip.map((g, i) => {
          const current = g.id === game.id
          const picked = mine.has(g.id)
          return (
            <span key={g.id} style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
              {i === 0 && pickedCount > 0 && <YourGames />}
              {i === pickedCount && pickedCount > 0 && <span aria-hidden style={{ width: 3, height: 26, borderRadius: 2, background: 'rgba(255,255,255,0.38)', flexShrink: 0 }} />}
              <button data-chip={g.id} onClick={() => setCurrentId(g.id)} aria-current={current ? 'true' : undefined} style={{
                display: 'inline-flex', alignItems: 'center', gap: 7, flexShrink: 0, padding: '10px 15px', borderRadius: 22, border: 'none', cursor: 'pointer',
                background: current ? 'rgba(255,255,255,0.20)' : picked ? 'rgba(255,255,255,0.13)' : 'rgba(255,255,255,0.08)',
                boxShadow: current ? 'inset 0 0 0 1px rgba(255,255,255,0.25)' : 'none',
                opacity: current ? 1 : picked ? 0.85 : 0.7, color: '#FFF', fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit',
                whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', transition: 'background .3s ease, opacity .3s ease',
              }}>
                <TeamLogo code={g.away_team} size={18} />
                <span style={{ opacity: 0.85, fontWeight: g.status === 'final' ? 800 : 600, fontSize: g.status === 'final' ? 10.5 : 11.5 }}>
                  {g.status === 'final' ? 'FINAL' : g.status === 'in_progress' ? quarterLabel(g.status, g.period, g.clock).split(' · ')[0] : kickoffLabel(g.kickoff_time)}
                </span>
                <TeamLogo code={g.home_team} size={18} />
              </button>
            </span>
          )
        })}
      </div>
    </div>
  )

  // Before kickoff: the Scouting Report. After kickoff: the live game view.
  if (scouting) {
    return (
      <Frame onClose={onClose} label={`Scouting report: ${game.away_team} at ${game.home_team}`} background={SCOUT.bg} dark>
        <div style={{ flexShrink: 0, background: `linear-gradient(165deg, ${teamColors(game.away_team).primary}AA 0%, ${SCOUT.bg} 70%, ${teamColors(game.home_team).primary}AA 140%)`, paddingBottom: 8 }}>{topBar}</div>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          <ScoutingReport key={game.id} game={game} me={me} />
        </div>
      </Frame>
    )
  }

  return (
    <Frame onClose={onClose} label={`${game.away_team} at ${game.home_team}`} background="rgba(246,246,248,0.5)">
      <Hero game={game} summary={summary} myPick={myPicks.find(p => p.game_id === game.id)?.picked_team ?? null}>
        {topBar}
      </Hero>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        <div style={{ maxWidth: 680, margin: '0 auto', padding: '10px 12px 40px' }}>
          <SegmentedControl options={[{ id: 'stats', label: 'Stats' }, { id: 'plays', label: 'Plays' }, { id: 'sides', label: 'Sides' }]} value={tab} onChange={setTab} />
          <div style={{ marginTop: 12 }}>
            {tab === 'stats' && <StatsTab game={game} summary={summary} />}
            {tab === 'plays' && <PlaysTab game={game} summary={summary} />}
            {tab === 'sides' && <SidesTab game={game} allPicks={allPicks} players={players} me={me} />}
          </div>
        </div>
      </div>
    </Frame>
  )
}

function YourGames() {
  return (
    <span aria-hidden style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0, fontSize: 7.5, lineHeight: 1.15, letterSpacing: '0.09em', color: 'rgba(255,255,255,0.62)', fontFamily: FONT_DISPLAY }}>
      <span>YOUR</span><span>GAMES</span>
    </span>
  )
}

// Super Bob's game sheet: a floating glass card (inset from the safe areas,
// 26px corners) over a lightly dimmed, blurred page. Tapping outside closes.
function Frame({ onClose, label, background, dark = false, children }: {
  onClose: () => void; label: string; background: string; dark?: boolean; children: React.ReactNode
}) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 130, fontFamily: FONT_BODY }}>
      <div data-testid="game-detail-backdrop" onClick={onClose} aria-hidden style={{
        position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.18)',
        backdropFilter: 'blur(2px)', WebkitBackdropFilter: 'blur(2px)', animation: 'fadeIn 250ms ease',
      }} />
      <div role="dialog" aria-modal="true" aria-label={label} style={{
        position: 'absolute', top: 'calc(env(safe-area-inset-top) + 16px)', bottom: 'calc(env(safe-area-inset-bottom) + 28px)',
        left: '50%', transform: 'translateX(-50%)', width: 'min(560px, calc(100vw - 2 * max(10px, env(safe-area-inset-left))))',
        borderRadius: 26, overflow: 'hidden', display: 'flex', flexDirection: 'column', color: dark ? '#F4F4F6' : theme.label,
        backgroundColor: background, backdropFilter: 'blur(40px) saturate(180%)', WebkitBackdropFilter: 'blur(40px) saturate(180%)',
        boxShadow: dark
          ? '0 2px 8px rgba(0,0,0,0.5), 0 5px 18px rgba(0,0,0,0.55), inset 0 1px 1px rgba(255,255,255,0.14)'
          : '0 2px 8px rgba(0,0,0,0.12), 0 5px 18px rgba(0,0,0,0.16), inset 0 1px 1.5px rgba(255,255,255,0.72)',
        animation: 'gameSheetIn 320ms cubic-bezier(.22,1,.36,1)',
      }}>
        {children}
      </div>
    </div>
  )
}

// Poll cadence from Super Bob: 4s while live, backing off to 15s when
// nothing changes, 10s pre-game, stop when final.
function useGameSummary(game: WeekGame, enabled = true): GameSummary | null | 'error' {
  const [summary, setSummary] = useState<GameSummary | null | 'error'>(null)
  useEffect(() => {
    let cancelled = false
    let timer: number | undefined
    let unchanged = 0
    let last = ''
    setSummary(null)
    if (!enabled) return
    const tick = async () => {
      let state = 'live'
      try {
        const res = await fetch(`/api/game/${game.id}`, { cache: 'no-store' })
        if (!res.ok) throw new Error(String(res.status))
        const s = (await res.json()) as GameSummary
        if (cancelled) return
        const sig = `${s.state}|${s.period}|${s.clock}|${s.homeScore}|${s.awayScore}|${s.drives[0]?.plays.length ?? 0}`
        if (sig !== last) { last = sig; unchanged = 0; setSummary(s) } else unchanged++
        state = s.state
      } catch {
        if (!cancelled) setSummary(prev => prev ?? 'error')
        return
      }
      if (cancelled || state === 'post') return
      const delay = state === 'pre' ? 10_000 : unchanged >= 6 ? 15_000 : unchanged >= 3 ? 8_000 : 4_000
      timer = window.setTimeout(tick, delay)
    }
    tick()
    return () => { cancelled = true; if (timer) window.clearTimeout(timer) }
  }, [game.id, enabled])
  return summary
}

function Hero({ game, summary, myPick, children }: { game: WeekGame; summary: GameSummary | null | 'error'; myPick: string | null; children: React.ReactNode }) {
  const away = teamColors(game.away_team).primary
  const home = teamColors(game.home_team).primary
  const s = summary && summary !== 'error' ? summary : null
  const awayScore = s?.awayScore ?? game.away_score
  const homeScore = s?.homeScore ?? game.home_score
  const started = game.status !== 'scheduled' || (s?.state ?? 'pre') !== 'pre'
  const final = game.status === 'final' || s?.state === 'post'
  const status = final ? 'FINAL' : started ? quarterLabel('in_progress', s?.period ?? game.period, s?.clock ?? game.clock).toUpperCase() : kickoffLabel(game.kickoff_time)
  const result = resultLine(game, awayScore, homeScore, final)
  return (
    <div style={{ flexShrink: 0, color: '#FFF', background: `linear-gradient(165deg, ${away} 0%, #0B0B12 55%, ${home} 110%)`, paddingBottom: 14 }}>
      {children}
      <div style={{ maxWidth: 680, margin: '0 auto', padding: '18px 20px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <TeamScore team={game.away_team} score={started ? awayScore : null} spread={teamSpread(game, game.away_team)} mine={myPick === game.away_team} align="left" />
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '0.06em', textAlign: 'center' }}>{status}</div>
          <TeamScore team={game.home_team} score={started ? homeScore : null} spread={teamSpread(game, game.home_team)} mine={myPick === game.home_team} align="right" />
        </div>
        <Field away={game.away_team} home={game.home_team} ballAbs={s?.state === 'in' ? s.ballAbs : null} possession={s?.possession ?? null} />
        {s?.state === 'in' && s.downDistanceText && <div style={{ textAlign: 'center', fontSize: 11, fontWeight: 700, marginTop: 6, color: 'rgba(255,255,255,0.85)' }}>{s.downDistanceText}</div>}
        {result && <div style={{ textAlign: 'center', fontSize: 12, fontWeight: 600, marginTop: 10, color: 'rgba(255,255,255,0.9)' }}>{result}</div>}
      </div>
    </div>
  )
}

function resultLine(game: WeekGame, awayScore: number | null, homeScore: number | null, final: boolean): string | null {
  if (awayScore === null || homeScore === null || game.spread === null) return null
  const m = homeScore - awayScore + Number(game.spread)
  const cover = m > 0 ? game.home_team : m < 0 ? game.away_team : null
  const coverLine = cover ? `${cover} ${final ? 'covered' : 'covering'} ${spreadText(teamSpread(game, cover))}` : 'Push'
  if (!final) return coverLine
  const winner = homeScore > awayScore ? game.home_team : awayScore > homeScore ? game.away_team : null
  const hi = Math.max(homeScore, awayScore)
  const lo = Math.min(homeScore, awayScore)
  return `${winner ? `${winner} won ${hi}–${lo}` : `Tied ${hi}–${lo}`} · ${coverLine}`
}

function TeamScore({ team, score, spread, mine, align }: { team: string; score: number | null; spread: number | null; mine: boolean; align: 'left' | 'right' }) {
  const logo = (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
      <TeamLogo code={team} size={34} style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.4))' }} />
      <span style={{ fontSize: 11, fontWeight: 800 }}>{team}</span>
      <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.7)' }}>{spreadText(spread)}</span>
      {mine && <span style={{ fontSize: 8.5, fontWeight: 800, letterSpacing: '0.06em', background: 'rgba(255,255,255,0.22)', borderRadius: 4, padding: '1px 5px', marginTop: 2 }}>YOUR PICK</span>}
    </div>
  )
  const num = <span style={{ fontFamily: FONT_DISPLAY, fontSize: 34, lineHeight: 1, minWidth: 30, textAlign: 'center' }}>{score ?? ''}</span>
  return <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>{align === 'left' ? <>{logo}{num}</> : <>{num}{logo}</>}</div>
}

// A perspective-tilted field with team-colored end zones; shows the ball
// spot and possession while live.
function Field({ away, home, ballAbs, possession }: { away: string; home: string; ballAbs: number | null; possession: string | null }) {
  const ez = (team: string, side: 'left' | 'right') => (
    <div style={{ width: '9%', background: teamColors(team).primary, display: 'flex', alignItems: 'center', justifyContent: 'center', [side === 'left' ? 'borderRight' : 'borderLeft']: '2px solid rgba(255,255,255,0.8)' }}>
      <span style={{ fontSize: 9, fontWeight: 900, letterSpacing: '0.1em', color: '#FFF', transform: `rotate(${side === 'left' ? -90 : 90}deg)` }}>{team}</span>
    </div>
  )
  return (
    <div style={{ perspective: 420, margin: '16px auto 0', maxWidth: 360 }}>
      <div style={{ transform: 'rotateX(38deg)', transformOrigin: 'center bottom', display: 'flex', height: 84, borderRadius: 4, overflow: 'hidden', boxShadow: '0 10px 18px rgba(0,0,0,0.45)', border: '2px solid rgba(255,255,255,0.85)' }}>
        {ez(away, 'left')}
        <div style={{ flex: 1, position: 'relative', background: 'repeating-linear-gradient(90deg, #2E8B3A 0 10%, #348F40 10% 20%)' }}>
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} style={{ position: 'absolute', top: 0, bottom: 0, left: `${(i + 1) * 10}%`, width: 1, background: 'rgba(255,255,255,0.55)' }} />
          ))}
          {ballAbs !== null && (
            <div title={possession ? `${possession} ball` : undefined} style={{ position: 'absolute', top: '50%', left: `${ballAbs}%`, transform: 'translate(-50%,-50%)', width: 14, height: 9, borderRadius: '50%', background: 'linear-gradient(#8a5a2b,#6f4420)', border: '1px solid #FFF', boxShadow: '0 0 0 4px rgba(255,255,255,0.25)' }} />
          )}
        </div>
        {ez(home, 'right')}
      </div>
    </div>
  )
}

function Card({ children }: { children: React.ReactNode }) {
  return <div style={{ background: theme.bgSecondary, borderRadius: 14, padding: 12, marginBottom: 10 }}>{children}</div>
}

function Pending({ text }: { text: string }) {
  return <Card><div style={{ textAlign: 'center', padding: 20, fontSize: 13, color: theme.labelSecondary }}>{text}</div></Card>
}

function StatsTab({ game, summary }: { game: WeekGame; summary: GameSummary | null | 'error' }) {
  if (summary === null) return <Pending text="Loading stats…" />
  if (summary === 'error') return <Pending text="Stats aren't available for this game." />
  if (summary.stats.length === 0) return <Pending text={`Team stats show up once ${game.away_team} @ ${game.home_team} kicks off.`} />
  const awayC = teamColors(game.away_team).primary
  const homeC = teamColors(game.home_team).primary
  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700 }}><TeamLogo code={game.away_team} size={16} />{TEAM_SHORT_NAMES[game.away_team] ?? game.away_team}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700 }}>{TEAM_SHORT_NAMES[game.home_team] ?? game.home_team}<TeamLogo code={game.home_team} size={16} /></span>
      </div>
      {summary.stats.map(row => {
        const total = row.awayValue + row.homeValue
        const awayPct = total > 0 ? (row.awayValue / total) * 100 : 50
        return (
          <div key={row.label} style={{ padding: '6px 0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: 12, fontWeight: 700 }}>{row.away}</span>
              <span style={{ fontSize: 10, color: theme.labelSecondary }}>{row.label}</span>
              <span style={{ fontSize: 12, fontWeight: 700 }}>{row.home}</span>
            </div>
            <div style={{ display: 'flex', height: 4, borderRadius: 2, overflow: 'hidden', marginTop: 4, gap: 2 }}>
              <div style={{ width: `${awayPct}%`, background: awayC }} />
              <div style={{ flex: 1, background: homeC }} />
            </div>
          </div>
        )
      })}
    </Card>
  )
}

function PlaysTab({ game, summary }: { game: WeekGame; summary: GameSummary | null | 'error' }) {
  if (summary === null) return <Pending text="Loading plays…" />
  if (summary === 'error' || summary.drives.length === 0) return <Pending text={`Play-by-play starts when ${game.away_team} @ ${game.home_team} kicks off.`} />
  return (
    <>
      {summary.drives.map((drive, i) => (
        <Card key={i}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <TeamLogo code={drive.team} size={16} />
            <span style={{ fontSize: 13, fontWeight: 700, flex: 1 }}>{TEAM_SHORT_NAMES[drive.team] ?? drive.team} drive</span>
            <span style={{ fontSize: 10.5, color: theme.labelSecondary }}>{[drive.description, drive.result].filter(Boolean).join(' · ')}</span>
          </div>
          {drive.plays.map((p, j) => (
            <div key={j} style={{ display: 'flex', gap: 10, padding: '7px 0', borderTop: `1px solid ${theme.separator}` }}>
              <div style={{ width: 34, flexShrink: 0, fontSize: 10, color: theme.labelSecondary, lineHeight: 1.3 }}>
                {p.period ? (p.period > 4 ? 'OT' : `Q${p.period}`) : ''}<br />{p.clock}
              </div>
              <div style={{ minWidth: 0 }}>
                {p.downDistance && <div style={{ fontSize: 9.5, fontWeight: 700, color: theme.labelSecondary, textTransform: 'uppercase', letterSpacing: '0.03em', marginBottom: 2 }}>{p.downDistance}</div>}
                <div style={{ fontSize: 12, lineHeight: 1.35 }}>{p.text}</div>
              </div>
            </div>
          ))}
        </Card>
      ))}
    </>
  )
}

function SidesTab({ game, allPicks, players, me }: { game: WeekGame; allPicks: PickRow[]; players: Map<string, Player>; me: string }) {
  const started = new Date(game.kickoff_time).getTime() <= Date.now()
  const split = useMemo(() => poolSplit(game.id, game.home_team, game.away_team, allPicks), [game, allPicks])
  if (!started) return <Card><LockedReveal text={`Once ${game.away_team} @ ${game.home_team} starts, you'll see who picked each side.`} /></Card>
  const lean = split.total === 0 ? null : split.away.length >= split.home.length ? game.away_team : game.home_team
  const leanPct = lean === game.away_team ? split.awayPct : split.homePct
  const sides = [{ team: game.away_team, ids: split.away }, { team: game.home_team, ids: split.home }]
  return (
    <>
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: FONT_DISPLAY, fontSize: 20 }}><TeamLogo code={game.away_team} size={18} />{split.away.length}</span>
          <span style={{ fontSize: 10, fontWeight: 700, color: theme.labelSecondary, letterSpacing: '0.06em' }}>LEAGUE SPLIT</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: FONT_DISPLAY, fontSize: 20 }}>{split.home.length}<TeamLogo code={game.home_team} size={18} /></span>
        </div>
        <div style={{ display: 'flex', height: 6, borderRadius: 3, overflow: 'hidden', margin: '8px 0', background: theme.fillSecondary }}>
          {split.total > 0 && <><div style={{ width: `${split.awayPct}%`, background: teamColors(game.away_team).primary }} /><div style={{ flex: 1, background: teamColors(game.home_team).primary }} /></>}
        </div>
        <div style={{ fontSize: 11, color: theme.labelSecondary, textAlign: 'center' }}>
          {lean ? `Your pool is leaning ${TEAM_SHORT_NAMES[lean] ?? lean} — ${leanPct}% of the ${split.total} picks on this game.` : 'Nobody in the pool took this game.'}
        </div>
      </Card>
      {sides.map(side => (
        <Card key={side.team}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <TeamLogo code={side.team} size={20} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{TEAM_SHORT_NAMES[side.team] ?? side.team}</div>
              <div style={{ fontSize: 10.5, color: theme.labelSecondary }}>{spreadText(teamSpread(game, side.team))}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 20, lineHeight: 1 }}>{side.ids.length}</div>
              <div style={{ fontSize: 9, color: theme.labelSecondary, letterSpacing: '0.06em' }}>ENTRANTS</div>
            </div>
          </div>
          {side.ids.map(id => {
            const p = players.get(id)
            return (
              <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 0', borderTop: `1px solid ${theme.separator}` }}>
                <Avatar name={playerName(p)} color={p?.avatar_color ?? theme.ash} size={22} />
                <span style={{ fontSize: 13, fontWeight: id === me ? 700 : 400 }}>{id === me ? `${playerName(p)} (you)` : playerName(p)}</span>
              </div>
            )
          })}
        </Card>
      ))}
    </>
  )
}
