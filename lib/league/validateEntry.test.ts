import { describe, it, expect } from 'vitest'
import { validateEntry, type GameLite } from './validateEntry'

// Week shape: Thursday game (locked by "now"), five Sunday games.
const games: GameLite[] = [
  { id: 'thu', home_team: 'NE', away_team: 'MIN', spread: 4.5, kickoff_time: '2026-12-11T01:15:00Z' },
  { id: 's1', home_team: 'CLE', away_team: 'ATL', spread: -3.5, kickoff_time: '2026-12-13T18:00:00Z' },
  { id: 's2', home_team: 'DET', away_team: 'TEN', spread: -9.5, kickoff_time: '2026-12-13T18:00:00Z' },
  { id: 's3', home_team: 'MIA', away_team: 'CHI', spread: 16.5, kickoff_time: '2026-12-13T18:00:00Z' },
  { id: 's4', home_team: 'NYJ', away_team: 'DEN', spread: 2.5, kickoff_time: '2026-12-13T18:00:00Z' },
  { id: 's5', home_team: 'GB', away_team: 'BUF', spread: 2.5, kickoff_time: '2026-12-14T01:20:00Z' },
  { id: 'noline', home_team: 'JAX', away_team: 'PIT', spread: null, kickoff_time: '2026-12-15T01:15:00Z' },
]
const now = new Date('2026-12-12T22:00:00Z') // Saturday: Thursday locked, Sunday open
const base = { required: 5, games, existing: [], now, tiebreakerGameStarted: false, tiebreakerGuess: 47 }
const five = [
  { gameId: 's1', team: 'ATL' }, { gameId: 's2', team: 'DET' }, { gameId: 's3', team: 'CHI' },
  { gameId: 's4', team: 'DEN' }, { gameId: 's5', team: 'BUF' },
]

describe('validateEntry', () => {
  it('accepts a full card and upserts every pick', () => {
    const r = validateEntry({ ...base, picks: five })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.toUpsert).toHaveLength(5)
      expect(r.toDelete).toEqual([])
    }
  })

  it('requires exactly the required number of picks', () => {
    expect(validateEntry({ ...base, picks: five.slice(0, 4) })).toMatchObject({ ok: false, status: 422, error: 'Pick exactly 5 games' })
  })

  it('rejects duplicate games', () => {
    const dup = [...five.slice(0, 4), { gameId: 's1', team: 'CLE' }]
    expect(validateEntry({ ...base, picks: dup })).toMatchObject({ ok: false, status: 422 })
  })

  it('rejects a team that is not in the game', () => {
    const bad = [...five.slice(0, 4), { gameId: 's5', team: 'KC' }]
    expect(validateEntry({ ...base, picks: bad })).toMatchObject({ ok: false, status: 422 })
  })

  it('rejects a game without a posted line', () => {
    const bad = [...five.slice(0, 4), { gameId: 'noline', team: 'PIT' }]
    expect(validateEntry({ ...base, picks: bad })).toMatchObject({ ok: false, status: 422, error: "Lines aren't posted for that game yet" })
  })

  it('refuses a new or changed pick on a locked day', () => {
    const bad = [...five.slice(0, 4), { gameId: 'thu', team: 'NE' }]
    expect(validateEntry({ ...base, picks: bad })).toMatchObject({ ok: false, status: 423, error: 'That game is locked' })
  })

  it('keeps an existing pick on a locked day without rewriting it', () => {
    const existing = [{ game_id: 'thu', picked_team: 'NE' }, { game_id: 's1', picked_team: 'ATL' }]
    const card = [{ gameId: 'thu', team: 'NE' }, ...five.slice(0, 4)]
    const r = validateEntry({ ...base, existing, picks: card })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.toUpsert.map(p => p.gameId).sort()).toEqual(['s1', 's2', 's3', 's4'])
  })

  it('refuses to drop an existing pick on a locked day', () => {
    const existing = [{ game_id: 'thu', picked_team: 'NE' }]
    expect(validateEntry({ ...base, existing, picks: five })).toMatchObject({ ok: false, status: 423 })
  })

  it('deletes an unlocked pick that was removed from the card', () => {
    const existing = [{ game_id: 'noline', picked_team: 'PIT' }]
    const r = validateEntry({ ...base, existing, picks: five })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.toDelete).toEqual(['noline'])
  })

  it('requires a tiebreaker until the tiebreaker game starts', () => {
    expect(validateEntry({ ...base, picks: five, tiebreakerGuess: null })).toMatchObject({ ok: false, status: 422, error: 'Enter a tiebreaker guess' })
    expect(validateEntry({ ...base, picks: five, tiebreakerGuess: null, tiebreakerGameStarted: true }).ok).toBe(true)
  })

  it('rejects a negative or fractional tiebreaker', () => {
    expect(validateEntry({ ...base, picks: five, tiebreakerGuess: -3 })).toMatchObject({ ok: false, status: 422 })
    expect(validateEntry({ ...base, picks: five, tiebreakerGuess: 4.5 })).toMatchObject({ ok: false, status: 422 })
  })

  it('locks each game at its own kickoff, not the day’s first kickoff', () => {
    const late: GameLite = { id: 'late', home_team: 'SF', away_team: 'LAR', spread: -6.5, kickoff_time: '2026-12-13T21:25:00Z' }
    const sundayAfterNoon = new Date('2026-12-13T19:00:00Z') // noon games underway, 3:25 game not yet
    const existing = five.map(p => ({ game_id: p.gameId, picked_team: p.team }))
    // Swap the unstarted 3:25 game in for the SNF game: allowed.
    const swapLate = [...five.slice(0, 4), { gameId: 'late', team: 'LAR' }]
    expect(validateEntry({ ...base, games: [...games, late], existing, now: sundayAfterNoon, picks: swapLate }).ok).toBe(true)
    // Changing a noon game that has kicked off: refused.
    const changeNoon = [{ gameId: 's1', team: 'CLE' }, ...five.slice(1)]
    expect(validateEntry({ ...base, games: [...games, late], existing, now: sundayAfterNoon, picks: changeNoon })).toMatchObject({ ok: false, status: 423 })
  })
})
