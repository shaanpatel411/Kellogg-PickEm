// Pool Stats analytics (Super Bob's stats tab), from final picks.
import { divisionOf } from '@/lib/teams'
import { pickTiebreakerGame } from '@/lib/grading'
import { gradedWeekIds, type SeasonPick, type SeasonWeek } from './season'
import { coverMargin } from './mySeason'
import type { WeekGame } from './useWeek'

const decidedResult = (p: SeasonPick) => p.result === 'win' || p.result === 'loss' || p.result === 'push'
const pct = (w: number, l: number) => (w + l ? Math.round((w / (w + l)) * 100) : 0)
type R = { w: number; l: number; p: number }
const bump = (r: R, res: string) => { if (res === 'win') r.w++; else if (res === 'loss') r.l++; else if (res === 'push') r.p++ }

export function seasonPulse(weeks: SeasonWeek[], games: WeekGame[], picks: SeasonPick[], me: string) {
  const graded = gradedWeekIds(weeks, games)
  const rows = [...weeks].filter(w => graded.has(w.id)).sort((a, b) => a.week_number - b.week_number).map(w => {
    const pool: R = { w: 0, l: 0, p: 0 }, mine: R = { w: 0, l: 0, p: 0 }
    for (const p of picks) {
      if (p.week_id !== w.id || !decidedResult(p)) continue
      bump(pool, p.result)
      if (p.user_id === me) bump(mine, p.result)
    }
    return { weekNumber: w.week_number, ...pool, pct: pct(pool.w, pool.l), mine: mine.w + mine.l ? pct(mine.w, mine.l) : null }
  })
  const tot = rows.reduce((t, r) => ({ w: t.w + r.w, l: t.l + r.l }), { w: 0, l: 0 })
  const byPct = [...rows].sort((a, b) => b.pct - a.pct || a.weekNumber - b.weekNumber)
  return { weeks: rows, overall: pct(tot.w, tot.l), best: byPct[0], worst: byPct[byPct.length - 1] }
}

function gradedPicksWithGames(games: WeekGame[], picks: SeasonPick[]) {
  const byId = new Map(games.map(g => [g.id, g]))
  return picks.flatMap(p => {
    const g = byId.get(p.game_id)
    return g && decidedResult(p) && g.home_score !== null && g.away_score !== null ? [{ p, g, m: coverMargin(p, g) }] : []
  })
}

export function coverLeaders(games: WeekGame[], picks: SeasonPick[]) {
  const by = new Map<string, { userId: string; sum: number; n: number; w: number; l: number; bestWin: number; bestVs: string }>()
  for (const { p, g, m } of gradedPicksWithGames(games, picks)) {
    const r = by.get(p.user_id) ?? { userId: p.user_id, sum: 0, n: 0, w: 0, l: 0, bestWin: -Infinity, bestVs: '' }
    r.sum += m; r.n++
    if (p.result === 'win') { r.w++; if (m > r.bestWin) { r.bestWin = m; r.bestVs = p.picked_team === g.home_team ? g.away_team : g.home_team } }
    if (p.result === 'loss') r.l++
    by.set(p.user_id, r)
  }
  return [...by.values()].map(r => ({ userId: r.userId, avg: r.sum / r.n, w: r.w, l: r.l, bestWin: r.bestWin === -Infinity ? null : r.bestWin, bestVs: r.bestVs }))
    .sort((a, b) => b.avg - a.avg)
}

export function coldestWhenWrong(games: WeekGame[], picks: SeasonPick[]) {
  const by = new Map<string, { userId: string; sum: number; n: number; worst: number; worstTeam: string }>()
  for (const { p, m } of gradedPicksWithGames(games, picks)) {
    if (p.result !== 'loss') continue
    const r = by.get(p.user_id) ?? { userId: p.user_id, sum: 0, n: 0, worst: 0, worstTeam: '' }
    r.sum += m; r.n++
    if (m < r.worst) { r.worst = m; r.worstTeam = p.picked_team }
    by.set(p.user_id, r)
  }
  return [...by.values()].filter(r => r.n >= 3).map(r => ({ userId: r.userId, avg: r.sum / r.n, losses: r.n, worst: r.worst, worstTeam: r.worstTeam }))
    .sort((a, b) => a.avg - b.avg)
}

export function heatMap(weeks: SeasonWeek[], games: WeekGame[], picks: SeasonPick[], required: number) {
  const graded = gradedWeekIds(weeks, games)
  const card = new Map<string, R>()
  for (const p of picks) {
    if (!graded.has(p.week_id) || !decidedResult(p)) continue
    const k = `${p.user_id}:${p.week_id}`
    const r = card.get(k) ?? { w: 0, l: 0, p: 0 }
    bump(r, p.result)
    card.set(k, r)
  }
  const perfects = new Map<string, number>(), disasters = new Map<string, number>()
  const disasterWeeks = new Map<string, number[]>()
  const weekNum = new Map(weeks.map(w => [w.id, w.week_number]))
  let totalPerfects = 0, totalDisasters = 0
  for (const [k, r] of card) {
    const [user, week] = k.split(':')
    if (r.w === required && r.l === 0 && r.p === 0) { perfects.set(user, (perfects.get(user) ?? 0) + 1); totalPerfects++ }
    if (r.l === required) {
      disasters.set(user, (disasters.get(user) ?? 0) + 1); totalDisasters++
      disasterWeeks.set(user, [...(disasterWeeks.get(user) ?? []), weekNum.get(week) ?? 0].sort((a, b) => a - b))
    }
  }
  return { perfects, disasters, disasterWeeks, totalPerfects, totalDisasters }
}

export function teamPopularity(picks: SeasonPick[]) {
  const by = new Map<string, { team: string; count: number } & R>()
  for (const p of picks) {
    if (!decidedResult(p)) continue
    const r = by.get(p.picked_team) ?? { team: p.picked_team, count: 0, w: 0, l: 0, p: 0 }
    r.count++; bump(r, p.result)
    by.set(p.picked_team, r)
  }
  return [...by.values()]
}

export function hiveMind(weeks: SeasonWeek[], games: WeekGame[], picks: SeasonPick[], opts: { minPicks: number; share: number }) {
  const weekNum = new Map(weeks.map(w => [w.id, w.week_number]))
  const out: { weekNumber: number; team: string; result: string; share: number }[] = []
  for (const g of games) {
    if (g.status !== 'final') continue
    const onGame = picks.filter(p => p.game_id === g.id && decidedResult(p))
    if (onGame.length < opts.minPicks) continue
    const home = onGame.filter(p => p.picked_team === g.home_team)
    const side = home.length * 2 >= onGame.length ? home : onGame.filter(p => p.picked_team !== g.home_team)
    const share = side.length / onGame.length
    if (share < opts.share || side.length === 0) continue
    out.push({ weekNumber: weekNum.get(g.week_id) ?? 0, team: side[0].picked_team, result: side[0].result, share })
  }
  out.sort((a, b) => a.weekNumber - b.weekNumber)
  const record: R = { w: 0, l: 0, p: 0 }
  for (const x of out) bump(record, x.result)
  return { games: out, record }
}

export function contrarianIndex(picks: SeasonPick[]) {
  const counts = new Map<string, Map<string, number>>()
  for (const p of picks) {
    const m = counts.get(p.game_id) ?? new Map<string, number>()
    m.set(p.picked_team, (m.get(p.picked_team) ?? 0) + 1)
    counts.set(p.game_id, m)
  }
  const majority = new Map<string, string | null>()
  for (const [gid, m] of counts) {
    const s = [...m.entries()].sort((a, b) => b[1] - a[1])
    majority.set(gid, s.length > 1 && s[0][1] === s[1][1] ? null : s[0][0])
  }
  const by = new Map<string, { userId: string; agree: number; n: number; w: number; l: number }>()
  for (const p of picks) {
    if (!decidedResult(p)) continue
    const r = by.get(p.user_id) ?? { userId: p.user_id, agree: 0, n: 0, w: 0, l: 0 }
    r.n++
    if (majority.get(p.game_id) === p.picked_team) r.agree++
    if (p.result === 'win') r.w++; else if (p.result === 'loss') r.l++
    by.set(p.user_id, r)
  }
  return [...by.values()].map(r => ({ userId: r.userId, agreement: r.n ? r.agree / r.n : 0, winPct: r.w + r.l ? r.w / (r.w + r.l) : 0, w: r.w, l: r.l }))
}

const SLOTS = [{ slot: 'TNF', key: 'thu_night' }, { slot: 'SNF', key: 'sun_night' }, { slot: 'MNF', key: 'mon_night' }] as const

export function primetimePulse(games: WeekGame[], picks: SeasonPick[]) {
  const slotOf = new Map(games.map(g => [g.id, SLOTS.find(s => s.key === g.kickoff_slot)?.slot ?? null]))
  const pool = new Map<string, R>(), users = new Map<string, Map<string, R>>(), combined = new Map<string, R>()
  for (const p of picks) {
    const slot = slotOf.get(p.game_id)
    if (!slot || !decidedResult(p)) continue
    const pr = pool.get(slot) ?? { w: 0, l: 0, p: 0 }; bump(pr, p.result); pool.set(slot, pr)
    const um = users.get(slot) ?? new Map<string, R>()
    const ur = um.get(p.user_id) ?? { w: 0, l: 0, p: 0 }; bump(ur, p.result); um.set(p.user_id, ur); users.set(slot, um)
    const cr = combined.get(p.user_id) ?? { w: 0, l: 0, p: 0 }; bump(cr, p.result); combined.set(p.user_id, cr)
  }
  const best = (m: Map<string, R> | undefined) => m ? [...m.entries()].sort((a, b) => (b[1].w - b[1].l) - (a[1].w - a[1].l) || b[1].w - a[1].w || a[0].localeCompare(b[0]))[0] : undefined
  const slots = SLOTS.map(({ slot }) => {
    const r = pool.get(slot) ?? { w: 0, l: 0, p: 0 }
    const b = best(users.get(slot))
    return { slot, w: r.w, decided: r.w + r.l, pct: pct(r.w, r.l), best: b ? { userId: b[0], ...b[1] } : null }
  })
  const k = best(combined)
  return { slots, king: k ? { userId: k[0], ...k[1] } : null }
}

export function divisionBreakdown(picks: SeasonPick[], games: WeekGame[]) {
  const byId = new Map(games.map(g => [g.id, g]))
  const div = new Map<string, R & { teams: Map<string, R> }>()
  const conf = new Map<string, R>()
  const rivals: R = { w: 0, l: 0, p: 0 }, other: R = { w: 0, l: 0, p: 0 }
  for (const p of picks) {
    if (!decidedResult(p)) continue
    const d = divisionOf(p.picked_team)
    const g = byId.get(p.game_id)
    if (!d || !g) continue
    const row = div.get(d) ?? { w: 0, l: 0, p: 0, teams: new Map() }
    bump(row, p.result)
    const t = row.teams.get(p.picked_team) ?? { w: 0, l: 0, p: 0 }; bump(t, p.result); row.teams.set(p.picked_team, t)
    div.set(d, row)
    const c = conf.get(d.slice(0, 3)) ?? { w: 0, l: 0, p: 0 }; bump(c, p.result); conf.set(d.slice(0, 3), c)
    bump(divisionOf(g.home_team) === divisionOf(g.away_team) ? rivals : other, p.result)
  }
  return {
    divisions: [...div.entries()].map(([division, r]) => ({ division, w: r.w, l: r.l, p: r.p, pct: pct(r.w, r.l), teams: [...r.teams.entries()].map(([team, t]) => ({ team, ...t })).sort((a, b) => (b.w + b.l) - (a.w + a.l)) }))
      .sort((a, b) => b.pct - a.pct),
    conferences: [...conf.entries()].map(([name, r]) => ({ name, ...r, pct: pct(r.w, r.l) })).sort((a, b) => a.name.localeCompare(b.name)),
    rivals: { ...rivals, pct: pct(rivals.w, rivals.l) },
    other: { ...other, pct: pct(other.w, other.l) },
  }
}

export function tiebreakerOracle(weeks: SeasonWeek[], games: WeekGame[], picks: SeasonPick[], entries: { user_id: string; week_id: string; tiebreaker_guess: number | null }[]) {
  const graded = gradedWeekIds(weeks, games)
  const totals = new Map<string, number>()
  for (const w of weeks) {
    if (!graded.has(w.id)) continue
    const tb = pickTiebreakerGame(games.filter(g => g.week_id === w.id))
    if (tb && tb.home_score !== null && tb.away_score !== null) totals.set(w.id, tb.home_score + tb.away_score)
  }
  // Weekly leaders by points, for "won via tiebreaker".
  const pts = new Map<string, number>()
  for (const p of picks) if (graded.has(p.week_id) && (p.result === 'win' || p.result === 'push')) pts.set(`${p.user_id}:${p.week_id}`, (pts.get(`${p.user_id}:${p.week_id}`) ?? 0) + (p.result === 'win' ? 1 : 0.5))
  const by = new Map<string, { userId: string; sum: number; n: number; closest: number; tbWins: number }>()
  for (const e of entries) {
    const total = totals.get(e.week_id)
    if (total === undefined || e.tiebreaker_guess === null) continue
    const off = Math.abs(e.tiebreaker_guess - total)
    const r = by.get(e.user_id) ?? { userId: e.user_id, sum: 0, n: 0, closest: Infinity, tbWins: 0 }
    r.sum += off; r.n++; r.closest = Math.min(r.closest, off)
    by.set(e.user_id, r)
  }
  for (const [weekId, total] of totals) {
    const weekEntries = entries.filter(e => e.week_id === weekId && e.tiebreaker_guess !== null)
    const top = Math.max(0, ...weekEntries.map(e => pts.get(`${e.user_id}:${weekId}`) ?? 0))
    const leaders = weekEntries.filter(e => (pts.get(`${e.user_id}:${weekId}`) ?? 0) === top)
    if (leaders.length < 2) continue
    const bestOff = Math.min(...leaders.map(e => Math.abs(e.tiebreaker_guess! - total)))
    const winners = leaders.filter(e => Math.abs(e.tiebreaker_guess! - total) === bestOff)
    for (const w of winners) { const r = by.get(w.user_id); if (r) r.tbWins++ }
  }
  return [...by.values()].map(r => ({ userId: r.userId, avgOff: r.sum / r.n, closest: r.closest, weeks: r.n, tbWins: r.tbWins }))
    .sort((a, b) => a.avgOff - b.avgOff || a.closest - b.closest)
}

export function badBeat(weeks: SeasonWeek[], games: WeekGame[], picks: SeasonPick[]) {
  let best: { weekNumber: number; game: WeekGame; team: string; missedBy: number; victims: string[] } | null = null
  for (const w of weeks) {
    for (const g of games.filter(x => x.week_id === w.id && x.status === 'final' && x.spread !== null && x.home_score !== null)) {
      const homeMargin = g.home_score! - g.away_score! + Number(g.spread)
      if (homeMargin === 0) continue
      const loser = homeMargin > 0 ? g.away_team : g.home_team
      const victims = picks.filter(p => p.game_id === g.id && p.picked_team === loser).map(p => p.user_id)
      if (victims.length === 0) continue
      const missedBy = Math.abs(homeMargin)
      if (!best || missedBy < best.missedBy || (missedBy === best.missedBy && victims.length > best.victims.length)) {
        best = { weekNumber: w.week_number, game: g, team: loser, missedBy, victims }
      }
    }
  }
  return best
}

export function pleaseStop(weeks: SeasonWeek[], games: WeekGame[], picks: SeasonPick[]) {
  const weekNum = new Map(weeks.map(w => [w.id, w.week_number]))
  const byKey = new Map<string, { week: number; result: string; game: WeekGame }[]>()
  const gameById = new Map(games.map(g => [g.id, g]))
  for (const p of picks) {
    const g = gameById.get(p.game_id)
    if (!g || !decidedResult(p)) continue
    const k = `${p.user_id}|${p.picked_team}`
    byKey.set(k, [...(byKey.get(k) ?? []), { week: weekNum.get(p.week_id) ?? 0, result: p.result, game: g }])
  }
  const out: { userId: string; team: string; streak: number; season: R; recent: { week: number; result: string; game: WeekGame }[] }[] = []
  for (const [k, list] of byKey) {
    list.sort((a, b) => a.week - b.week)
    let streak = 0
    for (let i = list.length - 1; i >= 0 && list[i].result === 'loss'; i--) streak++
    if (streak < 3) continue
    const [userId, team] = k.split('|')
    const season: R = { w: 0, l: 0, p: 0 }
    for (const x of list) bump(season, x.result)
    out.push({ userId, team, streak, season, recent: list.slice(-streak) })
  }
  return out.sort((a, b) => b.streak - a.streak || (b.season.l - b.season.w) - (a.season.l - a.season.w))
}

export function editVerdicts(edits: { userId: string; first: number; final: number }[]) {
  const withDelta = edits.map(e => ({ ...e, delta: e.final - e.first }))
  const worst = [...withDelta].filter(e => e.delta < 0).sort((a, b) => a.delta - b.delta)[0] ?? null
  const bestSave = [...withDelta].filter(e => e.delta > 0).sort((a, b) => b.delta - a.delta)[0] ?? null
  return { overthinker: worst, save: bestSave, lateral: withDelta.filter(e => e.delta === 0) }
}
