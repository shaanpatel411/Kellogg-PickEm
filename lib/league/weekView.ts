// Pure view logic for the Picks tab, ported from Super Bob Test so the card
// labels, colors and splits behave identically.
import { gradePick } from '@/lib/grading'

export type LiveStatus = 'pending' | 'covering' | 'losing' | 'push'

export interface ScoredGame {
  home_team: string
  away_team: string
  spread: number | null
  home_score: number | null
  away_score: number | null
  status: string
}

// Where a pick stands right now: graded against the live score once the game
// has one (so in-progress games read covering/losing), pending before that.
export function liveStatus(game: ScoredGame, pickedTeam: string): LiveStatus {
  if (game.home_score === null || game.away_score === null || game.spread === null || game.status === 'scheduled') {
    return 'pending'
  }
  const result = gradePick({
    pickedTeam,
    homeTeam: game.home_team,
    homeSpread: Number(game.spread),
    homeScore: game.home_score,
    awayScore: game.away_score,
  })
  return result === 'win' ? 'covering' : result === 'loss' ? 'losing' : 'push'
}

export function cardStatusLabel(c: {
  covering: number; losing: number; pushes: number; anyStarted: boolean; allFinal: boolean; missed: boolean
}): string {
  if (c.missed) return 'Missed week'
  if (!c.anyStarted) return 'Submitted'
  if (!c.allFinal) return 'In Progress'
  if (c.losing === 0 && c.pushes === 0 && c.covering > 0) return 'Perfect'
  if (c.covering === 0) return 'Disaster'
  const decided = c.covering + c.losing
  const rate = decided > 0 ? c.covering / decided : 0
  if (rate > 0.6) return 'Great Week'
  if (rate >= 0.5) return 'Solid Week'
  return 'Bad Week'
}

export interface HeroStyle {
  gradient: string
  shadow: string
  overlayTint: string
  vignetteColor: string
  pillBg: string
  pillColor: string
  pillDot: string
  pillDotRing: string
}

const hero = (from: string, to: string, shadow: string, vignette: string, pillBg: string, pillColor: string, pillDot: string, pillDotRing: string, tintAlpha = 0.55): HeroStyle => ({
  gradient: `linear-gradient(135deg, ${from}, ${to})`,
  shadow,
  overlayTint: `linear-gradient(135deg, ${hexA(from, tintAlpha)}, ${hexA(to, tintAlpha)})`,
  vignetteColor: vignette,
  pillBg, pillColor, pillDot, pillDotRing,
})

function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

const SOFT = '0 8px 24px rgba(0,0,0,0.14), 0 1px 2px rgba(0,0,0,0.06)'

// The "Your picks" felt card's look, keyed off the week's record
// (Super Bob's `ir`): green when ahead, amber when even, red when behind,
// gold foil for a perfect week.
export function heroStyle(wins: number, losses: number, pushes: number, perfect: boolean): HeroStyle {
  const diff = wins - losses
  if (wins + losses + pushes === 0) {
    return hero('#0F2E18', '#1B4A2A', '0 8px 24px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.06)', 'rgba(15,46,24,0.82)', 'rgba(52,199,89,0.22)', '#8FF0A6', '#34C759', 'rgba(52,199,89,0.25)')
  }
  if (diff === 0) {
    return hero('#3F2C0D', '#8A6220', SOFT, 'rgba(63,44,13,0.82)', 'rgba(245,194,107,0.25)', '#FFE0A3', '#F5C26B', 'rgba(245,194,107,0.28)')
  }
  if (diff > 0) {
    if (perfect && losses === 0 && pushes === 0) {
      return {
        gradient: 'linear-gradient(135deg, #5C4310 0%, #B8902F 26%, #F4DE93 50%, #C99A33 74%, #5C4310 100%)',
        shadow: '0 0 34px rgba(231,180,74,0.45), 0 8px 26px rgba(0,0,0,0.16)',
        overlayTint: 'linear-gradient(135deg, rgba(92,67,16,0.45), rgba(244,222,147,0.30))',
        vignetteColor: 'rgba(64,44,8,0.82)',
        pillBg: 'rgba(255,243,196,0.26)', pillColor: '#FFFFFF', pillDot: '#FFF1C4', pillDotRing: 'rgba(255,241,196,0.35)',
      }
    }
    if (diff >= 3) return hero('#1A7537', '#34C759', '0 8px 24px rgba(52,199,89,0.20), 0 1px 2px rgba(0,0,0,0.06)', 'rgba(26,117,55,0.80)', 'rgba(255,255,255,0.22)', '#FFFFFF', '#FFFFFF', 'rgba(255,255,255,0.35)', 0.5)
    if (diff >= 2) return hero('#14522A', '#2E8F49', SOFT, 'rgba(20,82,42,0.82)', 'rgba(52,199,89,0.25)', '#9EF3B5', '#34C759', 'rgba(52,199,89,0.30)')
    return hero('#0F2E18', '#266C3A', SOFT, 'rgba(15,46,24,0.82)', 'rgba(52,199,89,0.22)', '#8FF0A6', '#34C759', 'rgba(52,199,89,0.25)')
  }
  const down = -diff
  if (down >= 3) return hero('#7A2121', '#D94141', '0 8px 24px rgba(217,65,65,0.22), 0 1px 2px rgba(0,0,0,0.06)', 'rgba(122,33,33,0.80)', 'rgba(255,255,255,0.20)', '#FFDADA', '#FF7A7A', 'rgba(255,122,122,0.35)', 0.5)
  if (down >= 2) return hero('#5A1C1C', '#A43333', SOFT, 'rgba(90,28,28,0.82)', 'rgba(255,122,122,0.22)', '#FFB8B8', '#FF6B6B', 'rgba(255,107,107,0.30)')
  return hero('#3A1515', '#6B2626', SOFT, 'rgba(58,21,21,0.82)', 'rgba(255,107,107,0.22)', '#FFB8B8', '#FF6B6B', 'rgba(255,107,107,0.25)')
}

export interface PoolSplit { home: string[]; away: string[]; total: number; homePct: number; awayPct: number }

// Who in the pool took each side of a game (user ids), with whole-number
// percentages that are 0/0 when nobody picked it.
export function poolSplit(
  gameId: string,
  homeTeam: string,
  awayTeam: string,
  picks: { game_id: string; picked_team: string; user_id: string }[]
): PoolSplit {
  const home: string[] = []
  const away: string[] = []
  for (const p of picks) {
    if (p.game_id !== gameId) continue
    if (p.picked_team === homeTeam) home.push(p.user_id)
    else if (p.picked_team === awayTeam) away.push(p.user_id)
  }
  const total = home.length + away.length
  if (total === 0) return { home, away, total, homePct: 0, awayPct: 0 }
  const awayPct = Math.round((away.length / total) * 100)
  return { home, away, total, homePct: 100 - awayPct, awayPct }
}

export type WeekMode = 'future' | 'submitted' | 'missed' | 'open'

export function weekMode(a: { viewedWeek: number; currentWeek: number; hasEntry: boolean; allKickedOff: boolean }): WeekMode {
  if (a.viewedWeek > a.currentWeek) return 'future'
  if (a.hasEntry) return 'submitted'
  if (a.viewedWeek < a.currentWeek || a.allKickedOff) return 'missed'
  return 'open'
}
