import { describe, it, expect } from 'vitest'
import { liveStatus, cardStatusLabel, heroStyle, poolSplit, weekMode } from './weekView'

const kcAtLar = { home_team: 'LAR', away_team: 'KC', spread: 1.5, home_score: 10, away_score: 17, status: 'final' }

describe('liveStatus', () => {
  it('is pending before the game has a score', () => {
    expect(liveStatus({ ...kcAtLar, home_score: null, away_score: null, status: 'scheduled' }, 'KC')).toBe('pending')
  })
  it('reports covering / losing from the current score', () => {
    expect(liveStatus(kcAtLar, 'KC')).toBe('covering')
    expect(liveStatus(kcAtLar, 'LAR')).toBe('losing')
  })
  it('reports a push when the margin equals the line', () => {
    expect(liveStatus({ ...kcAtLar, spread: -3, home_score: 23, away_score: 20 }, 'LAR')).toBe('push')
  })
  it('grades in-progress games too', () => {
    expect(liveStatus({ ...kcAtLar, status: 'in_progress', home_score: 14, away_score: 3 }, 'LAR')).toBe('covering')
  })
})

describe('cardStatusLabel', () => {
  const base = { covering: 0, losing: 0, pushes: 0, anyStarted: true, allFinal: true, missed: false }
  it.each([
    [{ covering: 5 }, 'Perfect'],
    [{ losing: 5 }, 'Disaster'],
    [{ covering: 4, losing: 1 }, 'Great Week'],
    [{ covering: 3, losing: 2 }, 'Solid Week'],
    [{ covering: 2, losing: 3 }, 'Bad Week'],
    [{ covering: 2, losing: 1, allFinal: false }, 'In Progress'],
    [{ anyStarted: false, allFinal: false }, 'Submitted'],
    [{ missed: true }, 'Missed week'],
  ])('%o → %s', (over, label) => {
    expect(cardStatusLabel({ ...base, ...over })).toBe(label)
  })
})

describe('heroStyle', () => {
  it('is felt green with no results yet', () => {
    expect(heroStyle(0, 0, 0, false).gradient).toContain('#0F2E18')
  })
  it('is gold for a perfect week', () => {
    expect(heroStyle(5, 0, 0, true).gradient).toContain('#F4DE93')
  })
  it('is red when three or more under', () => {
    expect(heroStyle(0, 3, 0, false).gradient).toContain('#D94141')
  })
  it('is amber when even', () => {
    expect(heroStyle(2, 2, 1, false).gradient).toContain('#8A6220')
  })
})

describe('poolSplit', () => {
  it('handles a game nobody picked', () => {
    expect(poolSplit('g', 'NE', 'MIN', [])).toMatchObject({ total: 0, homePct: 0, awayPct: 0, home: [], away: [] })
  })
  it('splits pickers by side with rounded percentages', () => {
    const picks = [
      ...Array.from({ length: 11 }, (_, i) => ({ game_id: 'g', picked_team: 'MIN', user_id: `m${i}` })),
      ...Array.from({ length: 5 }, (_, i) => ({ game_id: 'g', picked_team: 'NE', user_id: `n${i}` })),
      { game_id: 'other', picked_team: 'NE', user_id: 'x' },
    ]
    const split = poolSplit('g', 'NE', 'MIN', picks)
    expect(split.total).toBe(16)
    expect(split.away).toHaveLength(11)
    expect(split.awayPct).toBe(69)
    expect(split.homePct).toBe(31)
  })
})

describe('weekMode', () => {
  it('is future for a week beyond the current one', () => {
    expect(weekMode({ viewedWeek: 16, currentWeek: 14, hasEntry: false, allKickedOff: false })).toBe('future')
  })
  it('is submitted whenever there is an entry', () => {
    expect(weekMode({ viewedWeek: 14, currentWeek: 14, hasEntry: true, allKickedOff: false })).toBe('submitted')
    expect(weekMode({ viewedWeek: 3, currentWeek: 14, hasEntry: true, allKickedOff: true })).toBe('submitted')
  })
  it('is missed for a past week without an entry, or when every game kicked off', () => {
    expect(weekMode({ viewedWeek: 3, currentWeek: 14, hasEntry: false, allKickedOff: true })).toBe('missed')
    expect(weekMode({ viewedWeek: 14, currentWeek: 14, hasEntry: false, allKickedOff: true })).toBe('missed')
  })
  it('is open for the current week without an entry', () => {
    expect(weekMode({ viewedWeek: 15, currentWeek: 15, hasEntry: false, allKickedOff: false })).toBe('open')
  })
})
