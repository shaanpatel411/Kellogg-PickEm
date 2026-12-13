'use client'
// Super Bob's "Other games" row (`lg`): a gray tile before kickoff (teams,
// spreads, kickoff time); once live or final it floods with the covering
// team's color, shows scores, a corner FINAL tag and "XX COVERED/COVERING".
// Tap the chevron area to see the pool split; tap the teams to open details.
import { theme, FONT_DISPLAY } from '@/lib/ui/theme'
import { teamColors } from '@/lib/teams'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { kickoffLabel, spreadText, teamSpread } from '@/lib/league/format'
import type { Player } from '@/lib/league/LeagueContext'
import type { PickRow, WeekGame } from '@/lib/league/useWeek'
import { PoolSplitPanel } from './PoolSplitPanel'
import { LiveClock } from './PickTile'

function coverSide(g: WeekGame): 'home' | 'away' | 'push' | null {
  if (g.home_score === null || g.away_score === null || g.spread === null) return null
  const m = g.home_score - g.away_score + Number(g.spread)
  return m > 0 ? 'home' : m < 0 ? 'away' : 'push'
}

// Luminance check so a light team color (e.g. Saints gold) gets dark text.
function isLight(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6
}

export function OtherGameRow({ game, expanded, onToggle, onOpen, allPicks, players, me }: {
  game: WeekGame; expanded: boolean; onToggle: () => void; onOpen: () => void
  allPicks: PickRow[]; players: Map<string, Player>; me: string
}) {
  const started = game.status !== 'scheduled' && game.home_score !== null
  const side = coverSide(game)
  const coverTeam = side === 'home' ? game.home_team : side === 'away' ? game.away_team : null
  const flood = started ? (coverTeam ? teamColors(coverTeam).primary : '#3A3A3C') : null
  const light = flood ? isLight(flood) : false
  const text = flood ? (light ? 'rgba(0,0,0,0.82)' : '#FFF') : theme.label
  const sub = flood ? (light ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.74)') : theme.labelSecondary
  const final = game.status === 'final'
  const coverLabel = coverTeam ? `${coverTeam} ${final ? 'covered' : 'covering'}` : side === 'push' ? 'Push' : null

  const teamLine = (team: string, score: number | null, losing: boolean) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, opacity: started && losing ? 0.55 : 1 }}>
      <TeamLogo code={team} size={20} style={{ filter: flood ? 'drop-shadow(0 1px 2px rgba(0,0,0,0.3))' : 'none' }} />
      <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.01em', color: text }}>{team}</span>
      <span style={{ fontSize: 11, fontWeight: 500, color: sub }}>{spreadText(teamSpread(game, team))}</span>
      <span style={{ flex: 1 }} />
      {started && <span style={{ fontFamily: FONT_DISPLAY, fontSize: 17, letterSpacing: '0.01em', color: text, minWidth: 22, textAlign: 'right' }}>{score}</span>}
    </div>
  )

  const awayAhead = (game.away_score ?? 0) > (game.home_score ?? 0)

  // Before kickoff there are no sides to reveal: the whole card opens the Scouting Report.
  if (!started) {
    return (
      <button onClick={onOpen} aria-label={`Scouting report: ${game.away_team} at ${game.home_team}`} style={{
        width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', background: '#EFEFF0', borderRadius: 14,
        border: 'none', boxShadow: theme.tileShadow, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
      }}>
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {teamLine(game.away_team, game.away_score, false)}
          {teamLine(game.home_team, game.home_score, false)}
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5, whiteSpace: 'nowrap' }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: theme.labelSecondary }}>{kickoffLabel(game.kickoff_time)}</span>
          <span style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '0.06em', color: theme.accent, background: theme.accentSoft, padding: '3px 8px', borderRadius: 999 }}>SCOUT ›</span>
        </span>
      </button>
    )
  }

  return (
    <div style={{ background: flood ?? '#EFEFF0', borderRadius: 14, overflow: 'hidden', position: 'relative', transition: 'background-color 0.55s cubic-bezier(.4,0,.2,1)', boxShadow: flood ? 'none' : theme.tileShadow }}>
      {final && (
        <span style={{ position: 'absolute', top: 0, right: 0, background: theme.red, color: '#FFF', borderRadius: '0 14px 0 14px', padding: '3px 10px 4px', fontSize: 9.5, fontWeight: 800, letterSpacing: '0.07em', zIndex: 2 }}>FINAL</span>
      )}
      <div style={{ display: 'flex', alignItems: 'stretch' }}>
        <button onClick={onOpen} aria-label={`Open ${game.away_team} at ${game.home_team}`} style={{ flex: 1, minWidth: 0, padding: '9px 12px', display: 'flex', flexDirection: 'column', gap: 6, background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
          {teamLine(game.away_team, game.away_score, !awayAhead)}
          {teamLine(game.home_team, game.home_score, awayAhead)}
        </button>
        <button onClick={onToggle} aria-expanded={expanded} aria-label="Who picked this game" style={{ minWidth: 92, padding: final ? '9px 12px 10px 0' : '9px 12px 9px 0', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: final ? 'flex-end' : 'center', gap: 4, whiteSpace: 'nowrap', background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>
          {!started && <span style={{ fontSize: 12, fontWeight: 600, color: theme.labelSecondary, textAlign: 'right' }}>{kickoffLabel(game.kickoff_time)}</span>}
          {started && !final && <LiveClock game={game} compact color={sub} />}
          {coverLabel && <span style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '0.05em', color: flood ? text : theme.labelSecondary, textTransform: 'uppercase' }}>{coverLabel}</span>}
        </button>
      </div>
      {expanded && <div style={{ animation: 'fadeIn 0.28s ease-out' }}><PoolSplitPanel game={game} picks={allPicks} players={players} me={me} /></div>}
    </div>
  )
}
