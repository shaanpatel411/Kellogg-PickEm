// My Season analytics (Super Bob's `ok`, `oV`, `o3`, `oq`, `oS`, `oR`, `oM`,
// `oD`, `oP`), all from final picks.
import { divisionOf } from '@/lib/teams'
import { createRng } from '@/lib/demo/rng'
import { teamSpread } from './format'
import type { SeasonPick, StandingRow } from './season'
import type { WeekGame } from './useWeek'

export interface WLP { w: number; l: number; p: number }
const empty = (): WLP => ({ w: 0, l: 0, p: 0 })
const add = (r: WLP, res: string) => { if (res === 'win') r.w++; else if (res === 'loss') r.l++; else if (res === 'push') r.p++ }
const graded = (p: SeasonPick) => p.result === 'win' || p.result === 'loss' || p.result === 'push'
export const ptsOf = (r: WLP) => r.w + 0.5 * r.p

export function coverMargin(pick: SeasonPick, game: WeekGame): number {
  const mine = pick.picked_team === game.home_team ? game.home_score! : game.away_score!
  const theirs = pick.picked_team === game.home_team ? game.away_score! : game.home_score!
  return mine - theirs + (teamSpread(game, pick.picked_team) ?? 0)
}

export function teamRecords(myPicks: SeasonPick[], games: Map<string, WeekGame>, mode: 'backed' | 'faded') {
  const by = new Map<string, WLP & { team: string; count: number }>()
  for (const pick of myPicks) {
    if (!graded(pick)) continue
    const g = games.get(pick.game_id)
    if (!g) continue
    const team = mode === 'backed' ? pick.picked_team : pick.picked_team === g.home_team ? g.away_team : g.home_team
    const row = by.get(team) ?? { team, count: 0, ...empty() }
    row.count++
    add(row, pick.result)
    by.set(team, row)
  }
  return [...by.values()].sort((a, b) => b.count - a.count || b.w - a.w || a.team.localeCompare(b.team))
}

const PRIME = new Set(['thu_night', 'sun_night', 'mon_night'])

export function splitRecords(myPicks: SeasonPick[], games: Map<string, WeekGame>) {
  const s = { favorites: empty(), underdogs: empty(), home: empty(), away: empty(), primetime: empty(), division: empty() }
  for (const pick of myPicks) {
    if (!graded(pick)) continue
    const g = games.get(pick.game_id)
    if (!g) continue
    const sp = teamSpread(g, pick.picked_team) ?? 0
    if (sp < 0) add(s.favorites, pick.result)
    else if (sp > 0) add(s.underdogs, pick.result)
    add(pick.picked_team === g.home_team ? s.home : s.away, pick.result)
    if (g.kickoff_slot && PRIME.has(g.kickoff_slot)) add(s.primetime, pick.result)
    if (divisionOf(g.home_team) && divisionOf(g.home_team) === divisionOf(g.away_team)) add(s.division, pick.result)
  }
  return s
}

// Majority side per game across the pool.
function majority(allPicks: SeasonPick[]): Map<string, string | null> {
  const counts = new Map<string, Map<string, number>>()
  for (const p of allPicks) {
    const m = counts.get(p.game_id) ?? new Map<string, number>()
    m.set(p.picked_team, (m.get(p.picked_team) ?? 0) + 1)
    counts.set(p.game_id, m)
  }
  const out = new Map<string, string | null>()
  for (const [gameId, m] of counts) {
    const sides = [...m.entries()].sort((a, b) => b[1] - a[1])
    out.set(gameId, sides.length > 1 && sides[0][1] === sides[1][1] ? null : sides[0][0])
  }
  return out
}

export function skillLuck(args: { me: string; allPicks: SeasonPick[]; games: Map<string, WeekGame>; editsPoints: { first: number; final: number }[] }) {
  const { me, allPicks, games, editsPoints } = args
  const mine = allPicks.filter(p => p.user_id === me && graded(p))
  const crowd = majority(allPicks)
  let hookWon = 0, hookLost = 0, coverSum = 0, coverN = 0
  const withCrowd = empty(), againstCrowd = empty()
  for (const pick of mine) {
    const g = games.get(pick.game_id)
    if (!g || g.home_score === null) continue
    const m = coverMargin(pick, g)
    coverSum += m; coverN++
    if (pick.result !== 'push' && Math.abs(m) <= 1) { if (m > 0) hookWon++; else hookLost++ }
    add(crowd.get(pick.game_id) === pick.picked_team ? withCrowd : againstCrowd, pick.result)
  }
  const delta = editsPoints.reduce((s, e) => s + (e.final - e.first), 0)
  return { hookWon, hookLost, avgCover: coverN ? coverSum / coverN : 0, withCrowd, againstCrowd, edits: { weeks: editsPoints.length, delta } }
}

// Results in kickoff order → current and best runs of covers (pushes skipped).
export function streaks(results: readonly string[]): { current: number; best: number } {
  let best = 0, run = 0
  for (const r of results) {
    if (r === 'push') continue
    run = r === 'win' ? run + 1 : 0
    best = Math.max(best, run)
  }
  return { current: run, best }
}

export function bestCall(me: string, allPicks: SeasonPick[], games: Map<string, WeekGame>) {
  const takers = new Map<string, number>()
  for (const p of allPicks) takers.set(`${p.game_id}:${p.picked_team}`, (takers.get(`${p.game_id}:${p.picked_team}`) ?? 0) + 1)
  let best: { team: string; spread: number | null; weekId: string; takers: number; margin: number } | null = null
  for (const p of allPicks) {
    if (p.user_id !== me || p.result !== 'win') continue
    const g = games.get(p.game_id)
    if (!g) continue
    const t = takers.get(`${p.game_id}:${p.picked_team}`) ?? 1
    const margin = coverMargin(p, g)
    if (!best || t < best.takers || (t === best.takers && margin > best.margin)) {
      best = { team: p.picked_team, spread: teamSpread(g, p.picked_team), weekId: p.week_id, takers: t, margin }
    }
  }
  return best
}

export function people(me: string, allPicks: SeasonPick[]) {
  const mine = new Map(allPicks.filter(p => p.user_id === me).map(p => [p.game_id, p]))
  const same = new Map<string, number>(), opp = new Map<string, number>(), oppWon = new Map<string, number>()
  for (const p of allPicks) {
    if (p.user_id === me) continue
    const m = mine.get(p.game_id)
    if (!m) continue
    if (m.picked_team === p.picked_team) same.set(p.user_id, (same.get(p.user_id) ?? 0) + 1)
    else {
      opp.set(p.user_id, (opp.get(p.user_id) ?? 0) + 1)
      if (m.result === 'win') oppWon.set(p.user_id, (oppWon.get(p.user_id) ?? 0) + 1)
    }
  }
  const top = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]
  const t = top(same), n = top(opp)
  return {
    twin: t ? { userId: t[0], same: t[1] } : null,
    nemesis: n ? { userId: n[0], opposite: n[1], youWon: oppWon.get(n[0]) ?? 0 } : null,
  }
}

export function headToHead(me: string, them: string, allPicks: SeasonPick[]) {
  const theirs = new Map(allPicks.filter(p => p.user_id === them).map(p => [p.game_id, p]))
  let same = 0, split = 0, splitWonByMe = 0, splitWonByThem = 0
  const sameRec = empty()
  for (const p of allPicks) {
    if (p.user_id !== me) continue
    const t = theirs.get(p.game_id)
    if (!t) continue
    if (t.picked_team === p.picked_team) { same++; add(sameRec, p.result) }
    else { split++; if (p.result === 'win') splitWonByMe++; else if (t.result === 'win') splitWonByThem++ }
  }
  return { same, sameRec, split, splitWonByMe, splitWonByThem }
}

export function chase(args: { rows: StandingRow[]; me: string; paidPlaces: number; weeksGraded: number; totalWeeks: number; picksPerWeek: number }) {
  const { rows, me, paidPlaces, weeksGraded, totalWeeks } = args
  const ranked = rows.filter(r => r.rank !== null).sort((a, b) => a.rank! - b.rank!)
  const mine = ranked.find(r => r.userId === me)
  if (!mine || ranked.length < 2) return null
  const weeksLeft = Math.max(0, totalWeeks - weeksGraded)
  const leader = ranked[0]
  const paidLine = ranked[Math.min(paidPlaces, ranked.length) - 1]
  const median = ranked[Math.floor((ranked.length - 1) / 2)]
  const perWeek = (r: StandingRow) => (weeksGraded ? r.points / weeksGraded : 0)
  const project = (r: StandingRow) => r.points + perWeek(r) * weeksLeft
  const need = (target: StandingRow) => (weeksLeft ? Math.max(0, (project(target) - mine.points) / weeksLeft) : 0)
  const base = { me: mine, leader, paidLine, weeksLeft, toFirst: leader.points - mine.points, toMoney: paidLine.points - mine.points }
  if (mine.rank === 1) return { ...base, kind: 'leading' as const, cushion: mine.points - ranked[1].points, neededPerWeek: 0, spoiler: false, topHalfPerWeek: 0 }
  if (mine.rank! <= paidPlaces) {
    const firstOut = ranked[paidPlaces] ?? ranked[ranked.length - 1]
    return { ...base, kind: 'inMoney' as const, cushion: mine.points - firstOut.points, neededPerWeek: need(leader), spoiler: false, topHalfPerWeek: 0 }
  }
  const neededPerWeek = need(paidLine)
  const spoiler = neededPerWeek > args.picksPerWeek
  return { ...base, kind: 'chasing' as const, cushion: 0, neededPerWeek, spoiler, topHalfPerWeek: spoiler ? need(median) : 0 }
}

// Seeded Monte Carlo: each entrant's remaining picks cover at their season
// rate shrunk halfway to 50%.
export function simulateFinish(args: {
  rows: StandingRow[]; coverRates: Map<string, number>; me: string; weeksLeft: number; picksPerWeek: number; paidPlaces: number; runs?: number
}): { cashPct: number; likelyFinish: number | null } {
  const { rows, coverRates, me, weeksLeft, picksPerWeek, paidPlaces, runs = 2000 } = args
  const field = rows.filter(r => r.rank !== null)
  if (!field.some(r => r.userId === me)) return { cashPct: 0, likelyFinish: null }
  const rng = createRng(`chase:${me}:${weeksLeft}:${field.length}`)
  const n = weeksLeft * picksPerWeek
  let cashed = 0
  const finishes: number[] = []
  for (let run = 0; run < runs; run++) {
    const totals = field.map(r => {
      const rate = 0.5 + ((coverRates.get(r.userId) ?? 0.5) - 0.5) / 2
      let wins = 0
      for (let i = 0; i < n; i++) if (rng() < rate) wins++
      return { userId: r.userId, pts: r.points + wins, tie: rng() }
    })
    totals.sort((a, b) => b.pts - a.pts || a.tie - b.tie)
    const place = totals.findIndex(t => t.userId === me) + 1
    if (place <= paidPlaces) cashed++
    finishes.push(place)
  }
  finishes.sort((a, b) => a - b)
  return { cashPct: (cashed / runs) * 100, likelyFinish: finishes[Math.floor(finishes.length / 2)] }
}

export function heroPill(recentWins: number[]): string {
  const avg = recentWins.length ? recentWins.reduce((s, x) => s + x, 0) / recentWins.length : 0
  return avg >= 4 ? 'On a heater' : avg >= 3 ? 'Rolling' : avg >= 2 ? 'Steady' : 'Grinding'
}

export function seasonHeroStyle(w: number, l: number, weeks: number) {
  const i = weeks > 0 ? Math.round((w - l) / weeks) : 0
  const S = (gradient: string, vignette: string, pillBg: string, pillColor: string) => ({ gradient, vignette, pillBg, pillColor })
  if (i >= 3) return S('linear-gradient(135deg, #1A7537, #34C759)', 'rgba(26,117,55,0.80)', 'rgba(255,255,255,0.22)', '#FFFFFF')
  if (i === 2) return S('linear-gradient(135deg, #14522A, #2E8F49)', 'rgba(20,82,42,0.82)', 'rgba(52,199,89,0.25)', '#9EF3B5')
  if (i === 1) return S('linear-gradient(135deg, #0F2E18, #266C3A)', 'rgba(15,46,24,0.82)', 'rgba(52,199,89,0.22)', '#8FF0A6')
  if (i === 0) return S('linear-gradient(135deg, #3F2C0D, #8A6220)', 'rgba(63,44,13,0.82)', 'rgba(245,194,107,0.25)', '#FFE0A3')
  if (i === -1) return S('linear-gradient(135deg, #3A1515, #6B2626)', 'rgba(58,21,21,0.82)', 'rgba(255,107,107,0.22)', '#FFB8B8')
  if (i === -2) return S('linear-gradient(135deg, #5A1C1C, #A43333)', 'rgba(90,28,28,0.82)', 'rgba(255,122,122,0.22)', '#FFB8B8')
  return S('linear-gradient(135deg, #7A2121, #D94141)', 'rgba(122,33,33,0.80)', 'rgba(255,255,255,0.20)', '#FFDADA')
}
