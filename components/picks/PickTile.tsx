'use client'
// Super Bob's game card on the pick sheet (`lc`): kickoff line with network
// tag, then two big team tiles separated by "@". A picked tile fills with
// the team color and gets a secondary-color corner flag. Locked/started games
// collapse to a compact "AWY 0 @ HOM 0" row; games without lines show gray
// tiles with "—".
import { theme } from '@/lib/ui/theme'
import { teamColors } from '@/lib/teams'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { kickoffLabel, spreadText, teamSpread, quarterLabel, networkTag } from '@/lib/league/format'
import type { WeekGame } from '@/lib/league/useWeek'

export function Tag({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span style={{ fontSize: 9, fontWeight: 700, color, padding: '2px 5px', borderRadius: 3, background: `${color}1A`, letterSpacing: '0.02em', textTransform: 'uppercase' }}>
      {children}
    </span>
  )
}

export function LiveClock({ game, compact = false, color }: { game: WeekGame; compact?: boolean; color?: string }) {
  const d = compact ? 6 : 7
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: compact ? 10 : 11, fontWeight: 600, color: color ?? theme.labelSecondary, letterSpacing: '0.02em' }}>
      <span style={{ display: 'inline-block', width: d, height: d, borderRadius: '50%', background: theme.accent, animation: 'livePing 1.9s cubic-bezier(0, 0, 0.2, 1) infinite' }} />
      <span style={{ textTransform: 'uppercase' }}>{quarterLabel(game.status, game.period, game.clock)}</span>
    </span>
  )
}

export function PickTile({ game, picked, onPick, locked, onScout }: {
  game: WeekGame
  picked: string | null
  onPick: (team: string) => void
  locked: boolean
  onScout?: () => void   // opens the pre-kickoff Scouting Report
}) {
  const started = new Date(game.kickoff_time).getTime() <= Date.now()
  const noLines = !locked && game.spread === null
  const net = networkTag(game.broadcast_network)
  return (
    <div data-game-tile={game.id} style={{
      background: theme.bgSecondary, borderRadius: 12, marginBottom: 8, overflow: 'hidden', opacity: locked ? 0.55 : 1,
      border: `1px solid ${picked ? `${theme.accent}40` : 'transparent'}`,
    }}>
      <div style={{ padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 6, minHeight: 16 }}>
        <span style={{ fontSize: 11, color: theme.labelTertiary, lineHeight: '16px' }}>{kickoffLabel(game.kickoff_time)}</span>
        {net && <Tag color={net.color}>{net.label}</Tag>}
        {started && game.status !== 'final' && <LiveClock game={game} />}
        {game.status === 'final' && <Tag color={theme.labelTertiary}>Final</Tag>}
        {onScout && !started && (
          <button type="button" onClick={onScout} aria-label={`Scouting report: ${game.away_team} at ${game.home_team}`} style={{
            marginLeft: 'auto', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 10, fontWeight: 800, letterSpacing: '0.06em',
            color: theme.accent, background: theme.accentSoft, padding: '3px 8px', borderRadius: 999,
          }}>SCOUT ›</button>
        )}
      </div>
      {locked ? (
        <div style={{ padding: '6px 14px 14px', display: 'flex', alignItems: 'center', gap: 6, fontSize: 15 }}>
          <TeamLogo code={game.away_team} size={22} />
          <span style={{ fontWeight: 600, color: theme.label }}>{game.away_team}</span>
          {game.away_score !== null && <span style={{ color: theme.label }}>{game.away_score}</span>}
          <span style={{ color: theme.labelTertiary, margin: '0 6px' }}>@</span>
          <TeamLogo code={game.home_team} size={22} />
          <span style={{ fontWeight: 600, color: theme.label }}>{game.home_team}</span>
          {game.home_score !== null && <span style={{ color: theme.label }}>{game.home_score}</span>}
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 14px 14px' }}>
          <TeamButton team={game.away_team} spread={teamSpread(game, game.away_team)} selected={picked === game.away_team} disabled={noLines} onPick={onPick} />
          <span style={{ fontSize: 12, fontWeight: 600, color: theme.labelTertiary, flexShrink: 0 }}>@</span>
          <TeamButton team={game.home_team} spread={teamSpread(game, game.home_team)} selected={picked === game.home_team} disabled={noLines} onPick={onPick} />
        </div>
      )}
    </div>
  )
}

function TeamButton({ team, spread, selected, disabled, onPick }: {
  team: string; spread: number | null; selected: boolean; disabled: boolean; onPick: (team: string) => void
}) {
  const c = teamColors(team)
  return (
    <button type="button" onClick={() => !disabled && onPick(team)} disabled={disabled} aria-pressed={selected}
      aria-label={`${team} ${spreadText(spread)}`}
      style={{
        flex: 1, padding: '14px 8px', borderRadius: 12, border: `2px solid ${selected ? c.primary : theme.separator}`,
        background: selected ? `linear-gradient(135deg, ${c.primary}, ${c.primary}DD)` : theme.fillTertiary,
        cursor: disabled ? 'not-allowed' : 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
        boxShadow: selected ? `0 4px 14px ${c.primary}55` : 'none', transition: 'all 0.15s', position: 'relative', overflow: 'hidden',
        opacity: disabled ? 0.55 : 1, fontFamily: 'inherit',
      }}>
      {selected && <div style={{ position: 'absolute', top: 0, right: 0, width: 0, height: 0, borderLeft: '24px solid transparent', borderTop: `24px solid ${c.secondary}` }} />}
      <span style={{ display: 'inline-block', position: 'relative', zIndex: 2, animation: selected ? 'pickPop 0.45s cubic-bezier(.2,1.4,.4,1)' : undefined }}>
        <TeamLogo code={team} size={36} style={{ filter: selected ? 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))' : 'none', opacity: disabled ? 0.5 : 1 }} />
      </span>
      <div style={{ position: 'relative', zIndex: 2, fontSize: 16, fontWeight: 800, lineHeight: '20px', color: selected ? '#FFF' : disabled ? theme.labelTertiary : theme.label, textShadow: selected ? '0 1px 2px rgba(0,0,0,0.3)' : 'none' }}>{team}</div>
      <div style={{ position: 'relative', zIndex: 2, fontSize: 13, fontWeight: 600, lineHeight: '16px', color: selected ? '#FFFFFFDD' : theme.labelSecondary }}>
        {disabled ? '—' : spreadText(spread)}
      </div>
    </button>
  )
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ fontSize: 13, color: theme.labelSecondary, textTransform: 'uppercase', letterSpacing: '0.04em', lineHeight: '16px', padding: '0 4px 8px' }}>
      {children}
    </div>
  )
}
