import { describe, it, expect } from 'vitest'
import { gradePick, pointsFor, weeklyWinners, pickTiebreakerGame } from './grading'

describe('gradePick', () => {
  const kcAtLar = { homeTeam: 'LAR', homeSpread: 1.5, homeScore: 10, awayScore: 17 }

  it('away favorite KC -1.5 winning by 7 covers', () => {
    expect(gradePick({ ...kcAtLar, pickedTeam: 'KC' })).toBe('win')
  })
  it('home underdog LAR +1.5 loses by 7: LAR pick loses', () => {
    expect(gradePick({ ...kcAtLar, pickedTeam: 'LAR' })).toBe('loss')
  })
  it('home favorite -5.5 winning by 7 covers', () => {
    expect(gradePick({ pickedTeam: 'DET', homeTeam: 'DET', homeSpread: -5.5, homeScore: 27, awayScore: 20 })).toBe('win')
  })
  it('home favorite -7.5 winning by 7 loses by the hook', () => {
    expect(gradePick({ pickedTeam: 'DET', homeTeam: 'DET', homeSpread: -7.5, homeScore: 27, awayScore: 20 })).toBe('loss')
  })
  it('a margin equal to the line is a push for both sides', () => {
    const game = { homeTeam: 'DET', homeSpread: -3, homeScore: 23, awayScore: 20 }
    expect(gradePick({ ...game, pickedTeam: 'DET' })).toBe('push')
    expect(gradePick({ ...game, pickedTeam: 'CHI' })).toBe('push')
  })
})

describe('pointsFor', () => {
  it('scores win 1, push 0.5, loss 0, pending 0', () => {
    expect(pointsFor('win')).toBe(1)
    expect(pointsFor('push')).toBe(0.5)
    expect(pointsFor('loss')).toBe(0)
    expect(pointsFor('pending')).toBe(0)
  })
})

describe('weeklyWinners', () => {
  it('top points wins; closest tiebreaker breaks the tie', () => {
    expect(weeklyWinners([
      { userId: 'a', points: 4, tiebreakerGuess: 40 },
      { userId: 'b', points: 4, tiebreakerGuess: 50 },
      { userId: 'c', points: 3, tiebreakerGuess: 45 },
    ], 46)).toEqual(['b'])
  })
  it('equal tiebreaker distance splits the win', () => {
    expect(weeklyWinners([
      { userId: 'a', points: 4, tiebreakerGuess: 42 },
      { userId: 'b', points: 4, tiebreakerGuess: 50 },
    ], 46)).toEqual(['a', 'b'])
  })
  it('without an actual total, every top scorer wins', () => {
    expect(weeklyWinners([
      { userId: 'a', points: 4, tiebreakerGuess: 42 },
      { userId: 'b', points: 4, tiebreakerGuess: 50 },
      { userId: 'c', points: 2, tiebreakerGuess: 46 },
    ], null)).toEqual(['a', 'b'])
  })
  it('a missing guess ranks behind any real guess', () => {
    expect(weeklyWinners([
      { userId: 'a', points: 4, tiebreakerGuess: null },
      { userId: 'b', points: 4, tiebreakerGuess: 90 },
    ], 46)).toEqual(['b'])
  })
  it('no entries means no winners', () => {
    expect(weeklyWinners([], 46)).toEqual([])
  })
})

describe('pickTiebreakerGame', () => {
  const g = (id: string, slot: string | null, t: string) => ({ id, kickoff_slot: slot, kickoff_time: t })
  it('picks the Sunday night game when there is one', () => {
    const games = [g('a', 'sun_early', '2026-12-13T18:00:00Z'), g('snf', 'sun_night', '2026-12-14T01:20:00Z'), g('mnf', 'mon_night', '2026-12-15T01:15:00Z')]
    expect(pickTiebreakerGame(games)?.id).toBe('snf')
  })
  it('falls back to the latest kickoff when no Sunday night game exists', () => {
    const games = [g('a', 'sun_early', '2027-01-03T18:00:00Z'), g('late', 'sun_late', '2027-01-03T21:25:00Z')]
    expect(pickTiebreakerGame(games)?.id).toBe('late')
  })
  it('returns null for an empty week', () => {
    expect(pickTiebreakerGame([])).toBeNull()
  })
})
