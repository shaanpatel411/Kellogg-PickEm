import { createRng, normal } from './rng'
import type { DemoPlayer } from './players'
import { pickTiebreakerGame } from '@/lib/grading'

export interface GenGame {
  id: string
  homeTeam: string
  awayTeam: string
  spread: number | null // home line; null = no line, never pickable
  overUnder: number | null
  kickoffTime: string
  kickoffSlot: string | null
  homeScore: number | null
  awayScore: number | null
  final: boolean
}

export interface GenPick { gameId: string; pickedTeam: string }

export interface GenEntry {
  picks: GenPick[]
  tiebreakerGuess: number
  submissions: { submittedAt: string; picks: GenPick[] }[]
}

const PICKS_PER_WEEK = 5
const HOUR = 3600 * 1000
const PRIMETIME = new Set(['thu_night', 'sun_night', 'mon_night'])

const isHive = (lean: number) => lean >= 0.85 || lean <= 0.15
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

// The pool's appetite for the HOME side of each game this week. Most games are
// near a coin flip with a mild lean toward the favorite; two games per week are
// "hive mind" games where the pool piles onto the favorite.
export function crowdLean(weekKey: string, games: GenGame[]): Map<string, number> {
  const rng = createRng(`crowd:${weekKey}`)
  const lean = new Map<string, number>()
  const sorted = [...games].sort((a, b) => a.id.localeCompare(b.id))
  for (const g of sorted) {
    const favTilt = g.spread === null ? 0 : g.spread < 0 ? 0.06 : g.spread > 0 ? -0.06 : 0
    lean.set(g.id, clamp(0.5 + favTilt + (rng() - 0.5) * 0.24, 0.35, 0.65))
  }
  const lined = sorted.filter(g => g.spread !== null && g.spread !== 0)
  const hiveCount = Math.min(2, lined.length)
  for (let i = 0; i < hiveCount; i++) {
    const idx = Math.floor(rng() * lined.length)
    const g = lined.splice(idx, 1)[0]
    const strength = 0.93 + rng() * 0.04
    lean.set(g.id, g.spread! < 0 ? strength : 1 - strength)
  }
  return lean
}

function weightedSample<T>(items: T[], weight: (t: T) => number, n: number, rng: () => number): T[] {
  const pool = [...items]
  const chosen: T[] = []
  while (chosen.length < n && pool.length > 0) {
    const total = pool.reduce((s, t) => s + weight(t), 0)
    let r = rng() * total
    let idx = 0
    for (; idx < pool.length - 1; idx++) {
      r -= weight(pool[idx])
      if (r <= 0) break
    }
    chosen.push(pool.splice(idx, 1)[0])
  }
  return chosen
}

function probHome(player: DemoPlayer, g: GenGame, lean: number): number {
  if (player.persona === 'loyalist' && player.favoriteTeam &&
      (g.homeTeam === player.favoriteTeam || g.awayTeam === player.favoriteTeam)) {
    return g.homeTeam === player.favoriteTeam ? 0.95 : 0.05
  }
  // Hive games: nearly everyone follows the pile, contrarians included.
  if (isHive(lean)) return lean

  const homeFav = (g.spread ?? 0) < 0
  switch (player.persona) {
    case 'chalk': return lean + (homeFav ? 0.25 : -0.25)
    case 'dog': return lean + (homeFav ? -0.25 : 0.25)
    case 'home': return lean + 0.2
    case 'contrarian': return 1 - lean
    case 'coinflip': return 0.5
    case 'sharp': {
      if (!g.final || g.homeScore === null || g.awayScore === null || g.spread === null) return lean
      const margin = g.homeScore - g.awayScore + g.spread
      if (margin === 0) return 0.5
      return margin > 0 ? 0.6 : 0.4
    }
    default: return lean
  }
}

export function generateEntry(
  player: DemoPlayer,
  weekKey: string,
  games: GenGame[],
  linesPostedAt: string,
  crowd: Map<string, number>
): GenEntry | null {
  const rng = createRng(`${player.key}:${weekKey}`)
  if (rng() < player.missRate) return null

  // Sorted by id so the draw is independent of the order the DB returns rows.
  const eligible = games.filter(g => g.spread !== null).sort((a, b) => a.id.localeCompare(b.id))
  if (eligible.length < PICKS_PER_WEEK) return null

  const weightOf = (g: GenGame) => {
    let w = 1
    if (g.kickoffSlot && PRIMETIME.has(g.kickoffSlot)) w *= 1.3
    if (isHive(crowd.get(g.id) ?? 0.5)) w *= 2
    if (player.favoriteTeam && (g.homeTeam === player.favoriteTeam || g.awayTeam === player.favoriteTeam)) w *= 40
    return w
  }
  const chosen = weightedSample(eligible, weightOf, PICKS_PER_WEEK, rng)

  const picks: GenPick[] = chosen.map(g => {
    const p = clamp(probHome(player, g, crowd.get(g.id) ?? 0.5), 0.02, 0.98)
    return { gameId: g.id, pickedTeam: rng() < p ? g.homeTeam : g.awayTeam }
  })

  // Submission window: lines posted → 30 min before the earliest picked kickoff.
  const start = new Date(linesPostedAt).getTime()
  const earliest = Math.min(...chosen.map(g => new Date(g.kickoffTime).getTime()))
  const end = Math.max(start, earliest - 30 * 60 * 1000)
  const span = end - start
  let finalAt: number
  if (player.timing === 'early') finalAt = start + rng() * Math.min(24 * HOUR, span)
  else if (player.timing === 'late') finalAt = end - rng() * Math.min(6 * HOUR, span)
  else finalAt = start + span * (0.3 + rng() * 0.4)
  finalAt = Math.round(clamp(finalAt, start, end))

  const submissions: GenEntry['submissions'] = []
  if (rng() < player.editRate && finalAt - start > 10 * 60 * 1000) {
    const original = picks.map(pk => ({ ...pk }))
    const flips = 1 + (rng() < 0.4 ? 1 : 0)
    for (let i = 0; i < flips; i++) {
      const idx = Math.floor(rng() * original.length)
      const g = chosen[idx]
      original[idx].pickedTeam = original[idx].pickedTeam === g.homeTeam ? g.awayTeam : g.homeTeam
    }
    const earlierAt = Math.round(start + (finalAt - start) * (0.1 + rng() * 0.5))
    submissions.push({ submittedAt: new Date(earlierAt).toISOString(), picks: original })
  }
  submissions.push({ submittedAt: new Date(finalAt).toISOString(), picks })

  const tbGame = pickTiebreakerGame(games.map(g => ({ ...g, kickoff_slot: g.kickoffSlot, kickoff_time: g.kickoffTime })))
  const center = tbGame?.overUnder ?? 45
  const tiebreakerGuess = clamp(Math.round(center + normal(rng) * 7), 20, 80)

  return { picks, tiebreakerGuess, submissions }
}
