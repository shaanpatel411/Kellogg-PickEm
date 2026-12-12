import { describe, it, expect } from 'vitest'
import { buildEntryRows } from './buildEntryRows'
import type { GenEntry } from './generateEntry'

const games = new Map([
  ['g1', { id: 'g1', spread: -3.5 }],
  ['g2', { id: 'g2', spread: 7 }],
])

const entry: GenEntry = {
  picks: [{ gameId: 'g1', pickedTeam: 'KC' }, { gameId: 'g2', pickedTeam: 'BUF' }],
  tiebreakerGuess: 47,
  submissions: [
    { submittedAt: '2026-12-09T15:00:00.000Z', picks: [{ gameId: 'g1', pickedTeam: 'LV' }, { gameId: 'g2', pickedTeam: 'BUF' }] },
    { submittedAt: '2026-12-13T16:00:00.000Z', picks: [{ gameId: 'g1', pickedTeam: 'KC' }, { gameId: 'g2', pickedTeam: 'BUF' }] },
  ],
}

describe('buildEntryRows', () => {
  const now = new Date('2026-12-12T22:00:00Z')
  const rows = buildEntryRows({ userId: 'u1', weekId: 'w14', entry, gamesById: games, generated: true, now })

  it('copies each game\'s home spread onto its pick', () => {
    expect(rows.picks).toEqual([
      { user_id: 'u1', week_id: 'w14', game_id: 'g1', picked_team: 'KC', spread_at_pick_time: -3.5, generated: true },
      { user_id: 'u1', week_id: 'w14', game_id: 'g2', picked_team: 'BUF', spread_at_pick_time: 7, generated: true },
    ])
  })

  it('never stamps a submission in the future, and keeps order', () => {
    const times = rows.history.map(h => new Date(h.submitted_at).getTime())
    expect(Math.max(...times)).toBeLessThanOrEqual(now.getTime())
    expect(times[0]).toBeLessThan(times[1])
    expect(rows.history[0].submitted_at).toBe('2026-12-09T15:00:00.000Z')
  })

  it('records first/last submission times and the tiebreaker on the entry', () => {
    expect(rows.entry).toMatchObject({
      user_id: 'u1', week_id: 'w14', tiebreaker_guess: 47, generated: true,
      first_submitted_at: rows.history[0].submitted_at,
      last_submitted_at: rows.history[1].submitted_at,
    })
  })

  it('stores each submission snapshot as picks + tiebreaker', () => {
    expect(rows.history[0]).toMatchObject({ picks: entry.submissions[0].picks, tiebreaker_guess: 47 })
  })
})
