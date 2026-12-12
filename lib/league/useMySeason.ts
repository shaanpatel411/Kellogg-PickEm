'use client'
// Assembles everything My Season shows for one player from the shared
// season data (plus their own submission history for the edits stat).
import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useLeague } from './LeagueContext'
import { useSeason } from './SeasonContext'
import { standings, gradedWeekIds, weeklyBoard, liveResult, type SeasonPick } from './season'
import { teamRecords, splitRecords, skillLuck, streaks, bestCall, people, chase, simulateFinish, ptsOf, type WLP } from './mySeason'
import { pickTiebreakerGame, gradePick, pointsFor } from '@/lib/grading'
import type { WeekGame } from './useWeek'

export interface WeekRec {
  weekId: string; weekNumber: number; w: number; l: number; p: number; points: number
  rank: number | null; entrants: number; poolAvg: number; tbGuess: number | null; tbOff: number | null
  picks: { pick: SeasonPick; game: WeekGame; sharePct: number }[]
}

export function useMySeason(userId: string) {
  const { players, weeks, settings } = useLeague()
  const { games, picks, entries, loading } = useSeason()
  const [history, setHistory] = useState<{ week_id: string; submitted_at: string; picks: { gameId: string; pickedTeam: string }[] }[]>([])

  useEffect(() => {
    createClient().from('submission_history').select('week_id, submitted_at, picks').eq('user_id', userId).order('submitted_at')
      .then(({ data }) => setHistory((data ?? []) as typeof history))
  }, [userId])

  return useMemo(() => {
    if (loading) return null
    const required = settings?.picks_per_week ?? 5
    const paidPlaces = settings?.place_prizes?.length ?? 5
    const playerList = [...players.values()]
    const gamesMap = new Map(games.map(g => [g.id, g]))
    const graded = gradedWeekIds(weeks, games)
    const gradedWeeks = weeks.filter(w => graded.has(w.id)).sort((a, b) => a.week_number - b.week_number)
    const rows = standings({ players: playerList, weeks, games, picks, required, mode: 'official' })
    const me = rows.find(r => r.userId === userId) ?? null
    const entrants = rows.filter(r => r.graded > 0)

    const trajectory = gradedWeeks.map(w => {
      const r = standings({ players: playerList, weeks, games, picks, required, mode: 'official', throughWeek: w.week_number })
      return { weekNumber: w.week_number, rank: r.find(x => x.userId === userId)?.rank ?? null }
    }).filter(t => t.rank !== null) as { weekNumber: number; rank: number }[]

    // Share of the pool on each side of each game.
    const sideCount = new Map<string, number>(), gameCount = new Map<string, number>()
    for (const p of picks) {
      sideCount.set(`${p.game_id}:${p.picked_team}`, (sideCount.get(`${p.game_id}:${p.picked_team}`) ?? 0) + 1)
      gameCount.set(p.game_id, (gameCount.get(p.game_id) ?? 0) + 1)
    }

    const myPicks = picks.filter(p => p.user_id === userId)
    const myGraded = myPicks.filter(p => graded.has(p.week_id) && ['win', 'loss', 'push'].includes(p.result))
    const weekRecs: WeekRec[] = gradedWeeks.map(w => {
      const board = weeklyBoard({ weekId: w.id, games, picks, entries, players: playerList })
      const mineRow = board.ranked.find(r => r.userId === userId)
      let rank: number | null = null
      if (mineRow) rank = 1 + board.ranked.filter(r => r.points > mineRow.points || (r.points === mineRow.points && r.losses < mineRow.losses)).length
      const poolAvg = board.ranked.length ? board.ranked.reduce((s, r) => s + r.points, 0) / board.ranked.length : 0
      const tb = pickTiebreakerGame(games.filter(g => g.week_id === w.id))
      const total = tb && tb.home_score !== null && tb.away_score !== null ? tb.home_score + tb.away_score : null
      const guess = entries.find(e => e.user_id === userId && e.week_id === w.id)?.tiebreaker_guess ?? null
      const wp = myPicks.filter(p => p.week_id === w.id).flatMap(pick => {
        const game = gamesMap.get(pick.game_id)
        return game ? [{ pick, game, sharePct: Math.round(((sideCount.get(`${pick.game_id}:${pick.picked_team}`) ?? 0) / (gameCount.get(pick.game_id) || 1)) * 100) }] : []
      }).sort((a, b) => a.game.kickoff_time.localeCompare(b.game.kickoff_time))
      const rec: WLP = { w: mineRow?.wins ?? 0, l: mineRow?.losses ?? 0, p: mineRow?.pushes ?? 0 }
      if (!mineRow) rec.l = required // missed week
      return { weekId: w.id, weekNumber: w.week_number, ...rec, points: ptsOf(rec), rank, entrants: board.ranked.length, poolAvg, tbGuess: guess, tbOff: guess !== null && total !== null ? Math.abs(guess - total) : null, picks: wp }
    })

    // Edits: first vs final card, graded with final scores.
    const byWeek = new Map<string, typeof history>()
    for (const h of history) byWeek.set(h.week_id, [...(byWeek.get(h.week_id) ?? []), h])
    const cardPoints = (card: { gameId: string; pickedTeam: string }[]) => card.reduce((s, c) => {
      const g = gamesMap.get(c.gameId)
      if (!g || g.status !== 'final' || g.spread === null || g.home_score === null || g.away_score === null) return s
      return s + pointsFor(gradePick({ pickedTeam: c.pickedTeam, homeTeam: g.home_team, homeSpread: Number(g.spread), homeScore: g.home_score, awayScore: g.away_score }))
    }, 0)
    const editsPoints = [...byWeek.entries()].filter(([wid, hs]) => hs.length > 1 && graded.has(wid))
      .map(([, hs]) => ({ first: cardPoints(hs[0].picks), final: cardPoints(hs[hs.length - 1].picks) }))

    const kickoffOrder = [...myGraded].sort((a, b) => (gamesMap.get(a.game_id)?.kickoff_time ?? '').localeCompare(gamesMap.get(b.game_id)?.kickoff_time ?? ''))
    const coverRates = new Map(rows.map(r => [r.userId, r.wins + r.losses ? r.wins / (r.wins + r.losses) : 0.5]))
    const totalWeeks = weeks.length || 18
    const chaseInfo = me ? chase({ rows, me: userId, paidPlaces, weeksGraded: gradedWeeks.length, totalWeeks, picksPerWeek: required }) : null
    const sim = me ? simulateFinish({ rows, coverRates, me: userId, weeksLeft: Math.max(0, totalWeeks - gradedWeeks.length), picksPerWeek: required, paidPlaces }) : null

    return {
      me, rows, entrants: entrants.length, paidPlaces, totalWeeks, trajectory, weekRecs,
      backed: teamRecords(myGraded, gamesMap, 'backed'), faded: teamRecords(myGraded, gamesMap, 'faded'),
      splits: splitRecords(myGraded, gamesMap),
      luck: skillLuck({ me: userId, allPicks: picks.filter(p => graded.has(p.week_id)), games: gamesMap, editsPoints }),
      streak: streaks(kickoffOrder.map(p => p.result)),
      bestCall: bestCall(userId, picks.filter(p => graded.has(p.week_id)), gamesMap),
      people: people(userId, picks.filter(p => graded.has(p.week_id))),
      chase: chaseInfo, sim, gradedCount: myGraded.length,
      weekNumberOf: (weekId: string) => weeks.find(w => w.id === weekId)?.week_number ?? 0,
      liveResult,
    }
  }, [loading, settings, players, games, weeks, picks, entries, userId, history])
}
