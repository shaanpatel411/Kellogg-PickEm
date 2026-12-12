import { describe, it, expect } from 'vitest'
import { createRng } from './rng'
import { DEMO_PLAYERS, NEUTRAL_PLAYER, type DemoPlayer } from './players'
import { generateEntry, crowdLean, type GenGame, type GenEntry } from './generateEntry'
import { gradePick, pointsFor } from '@/lib/grading'

const TEAMS = ['ARI', 'ATL', 'BAL', 'BUF', 'CAR', 'CIN', 'CLE', 'DAL', 'DEN', 'DET', 'GB', 'HOU', 'IND', 'JAX',
  'KC', 'LV', 'LAC', 'LAR', 'MIA', 'MIN', 'NE', 'NO', 'NYG', 'NYJ', 'PHI', 'PIT', 'SF', 'SEA', 'TB', 'TEN', 'WAS']

interface SynthWeek { weekKey: string; linesPostedAt: string; games: GenGame[] }

// 13 final weeks of 14 games each. CHI plays every week (loyalist check).
function synthWeeks(): SynthWeek[] {
  const rng = createRng('synthetic-season')
  const weeks: SynthWeek[] = []
  for (let w = 1; w <= 13; w++) {
    const tuesday = Date.UTC(2026, 8, 8 + (w - 1) * 7, 18)
    const pool = [...TEAMS].sort(() => rng() - 0.5).slice(0, 27)
    const teams = ['CHI', ...pool]
    const games: GenGame[] = []
    for (let i = 0; i < 14; i++) {
      const slot = i === 0 ? 'thu_night' : i === 12 ? 'sun_night' : i === 13 ? 'mon_night' : i > 8 ? 'sun_late' : 'sun_early'
      const dayOffset = slot === 'thu_night' ? 2 : slot === 'mon_night' ? 6 : 5
      const hour = slot === 'thu_night' || slot === 'sun_night' || slot === 'mon_night' ? 24 + 1 : slot === 'sun_late' ? 21 : 18
      const half = Math.floor(rng() * 10) + 0.5
      games.push({
        id: `w${w}g${i}`,
        homeTeam: teams[i * 2],
        awayTeam: teams[i * 2 + 1],
        spread: rng() < 0.5 ? -half : half,
        overUnder: 38 + Math.floor(rng() * 14),
        kickoffTime: new Date(tuesday + dayOffset * 86400000 + (hour - 18) * 3600000).toISOString(),
        kickoffSlot: slot,
        homeScore: 10 + Math.floor(rng() * 28),
        awayScore: 10 + Math.floor(rng() * 28),
        final: true,
      })
    }
    weeks.push({ weekKey: `2026-${w}`, linesPostedAt: new Date(tuesday).toISOString(), games })
  }
  return weeks
}

function run(player: DemoPlayer, week: SynthWeek): GenEntry | null {
  return generateEntry(player, week.weekKey, week.games, week.linesPostedAt, crowdLean(week.weekKey, week.games))
}

const weeks = synthWeeks()
const sharp = DEMO_PLAYERS.find(p => p.persona === 'sharp')!

describe('generateEntry', () => {
  it('is deterministic for the same player and week', () => {
    expect(run(sharp, weeks[4])).toEqual(run(sharp, weeks[4]))
  })

  it('does not depend on the order the games arrive in', () => {
    const week = weeks[6]
    const reversed = [...week.games].reverse()
    expect(generateEntry(sharp, week.weekKey, reversed, week.linesPostedAt, crowdLean(week.weekKey, reversed)))
      .toEqual(run(sharp, week))
  })

  it('picks exactly 5 distinct games from the slate', () => {
    const entry = run(NEUTRAL_PLAYER('real-user', 'Real User'), weeks[0])!
    const ids = entry.picks.map(p => p.gameId)
    expect(new Set(ids).size).toBe(5)
    const slate = new Map(weeks[0].games.map(g => [g.id, g]))
    for (const pick of entry.picks) {
      const g = slate.get(pick.gameId)!
      expect([g.homeTeam, g.awayTeam]).toContain(pick.pickedTeam)
    }
  })

  it('never picks a game that has no line', () => {
    const noLine = weeks[1].games.map((g, i) => (i < 6 ? { ...g, spread: null } : g))
    for (const p of DEMO_PLAYERS) {
      const entry = generateEntry(p, 'no-line', noLine, weeks[1].linesPostedAt, crowdLean('no-line', noLine))
      if (!entry) continue
      for (const pick of entry.picks) expect(Number(pick.gameId.split('g')[1])).toBeGreaterThanOrEqual(6)
    }
  })

  it('returns null when fewer than 5 games have lines', () => {
    const thin = weeks[1].games.map((g, i) => (i < 10 ? { ...g, spread: null } : g))
    expect(generateEntry(NEUTRAL_PLAYER('x', 'X'), 'thin', thin, weeks[1].linesPostedAt, crowdLean('thin', thin))).toBeNull()
  })

  it('submits inside the window and the last submission is the final card', () => {
    for (const p of DEMO_PLAYERS) {
      for (const week of weeks) {
        const entry = run(p, week)
        if (!entry) continue
        expect(entry.submissions.length).toBeGreaterThan(0)
        expect(entry.submissions.at(-1)!.picks).toEqual(entry.picks)
        const kickoffById = new Map(week.games.map(g => [g.id, new Date(g.kickoffTime).getTime()]))
        const earliest = Math.min(...entry.picks.map(pk => kickoffById.get(pk.gameId)!))
        for (const s of entry.submissions) {
          const t = new Date(s.submittedAt).getTime()
          expect(t).toBeGreaterThanOrEqual(new Date(week.linesPostedAt).getTime())
          expect(t).toBeLessThanOrEqual(earliest - 30 * 60 * 1000)
        }
        const times = entry.submissions.map(s => new Date(s.submittedAt).getTime())
        expect([...times].sort((a, b) => a - b)).toEqual(times)
      }
    }
  })

  it('makes an integer tiebreaker guess between 20 and 80', () => {
    for (const p of DEMO_PLAYERS) {
      const entry = run(p, weeks[2])
      if (!entry) continue
      expect(Number.isInteger(entry.tiebreakerGuess)).toBe(true)
      expect(entry.tiebreakerGuess).toBeGreaterThanOrEqual(20)
      expect(entry.tiebreakerGuess).toBeLessThanOrEqual(80)
    }
  })

  it('has a loyalist backing their team in at least 80% of weeks it plays', () => {
    const bearsFan = DEMO_PLAYERS.find(p => p.persona === 'loyalist' && p.favoriteTeam === 'CHI')!
    let backed = 0
    let entered = 0
    for (const week of weeks) {
      const entry = run(bearsFan, week)
      if (!entry) continue
      entered++
      if (entry.picks.some(pk => pk.pickedTeam === 'CHI')) backed++
    }
    expect(backed / entered).toBeGreaterThanOrEqual(0.8)
  })
})

describe('league-wide distribution', () => {
  const seasonPoints = new Map<string, { wins: number; graded: number }>()
  const sideCounts = new Map<string, { home: number; total: number }>()
  for (const p of DEMO_PLAYERS) {
    const tally = { wins: 0, graded: 0 }
    for (const week of weeks) {
      const entry = run(p, week)
      if (!entry) continue
      const slate = new Map(week.games.map(g => [g.id, g]))
      for (const pick of entry.picks) {
        const g = slate.get(pick.gameId)!
        const result = gradePick({ pickedTeam: pick.pickedTeam, homeTeam: g.homeTeam, homeSpread: g.spread!, homeScore: g.homeScore!, awayScore: g.awayScore! })
        tally.wins += pointsFor(result) === 1 ? 1 : 0
        tally.graded++
        const side = sideCounts.get(g.id) ?? { home: 0, total: 0 }
        side.total++
        if (pick.pickedTeam === g.homeTeam) side.home++
        sideCounts.set(g.id, side)
      }
    }
    seasonPoints.set(p.key, tally)
  }

  it('has 60 players with unique keys', () => {
    expect(DEMO_PLAYERS).toHaveLength(60)
    expect(new Set(DEMO_PLAYERS.map(p => p.key)).size).toBe(60)
  })

  it('spreads season wins by at least 12 between best and worst', () => {
    const wins = [...seasonPoints.values()].map(t => t.wins)
    expect(Math.max(...wins) - Math.min(...wins)).toBeGreaterThanOrEqual(12)
  })

  it('has no player winning more than 75% of picks', () => {
    for (const t of seasonPoints.values()) expect(t.wins / t.graded).toBeLessThanOrEqual(0.75)
  })

  it('has at least one 85%+ hive-mind game with 12+ pickers every week', () => {
    for (const week of weeks) {
      const hive = week.games.some(g => {
        const s = sideCounts.get(g.id)
        if (!s || s.total < 12) return false
        const share = Math.max(s.home, s.total - s.home) / s.total
        return share >= 0.85
      })
      expect(hive, week.weekKey).toBe(true)
    }
  })
})
