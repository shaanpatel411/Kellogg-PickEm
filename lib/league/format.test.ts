import { describe, it, expect } from 'vitest'
import { kickoffLabel, spreadText, teamSpread, quarterLabel, networkTag } from './format'

describe('kickoffLabel', () => {
  const now = new Date('2026-12-12T16:00:00Z') // Sat 10am Central
  it('uses the weekday within the next 6 days', () => {
    expect(kickoffLabel('2026-12-13T18:00:00Z', now, 'America/Chicago')).toBe('Sun · 12:00 PM')
  })
  it('adds the date further out', () => {
    expect(kickoffLabel('2026-12-20T18:00:00Z', now, 'America/Chicago')).toBe('Sun, Dec 20 · 12:00 PM')
  })
})

describe('spreadText / teamSpread', () => {
  it('formats favorites, dogs and pick-em', () => {
    expect(spreadText(-2.5)).toBe('-2.5')
    expect(spreadText(7)).toBe('+7')
    expect(spreadText(0)).toBe('PK')
    expect(spreadText(null)).toBe('—')
  })
  it('flips the home line for the away team', () => {
    expect(teamSpread({ home_team: 'LAR', spread: 1.5 }, 'LAR')).toBe(1.5)
    expect(teamSpread({ home_team: 'LAR', spread: 1.5 }, 'KC')).toBe(-1.5)
    expect(teamSpread({ home_team: 'LAR', spread: null }, 'KC')).toBeNull()
  })
})

describe('quarterLabel', () => {
  it('labels quarters, OT, halftime and final', () => {
    expect(quarterLabel('in_progress', 3, '7:42')).toBe('Q3 · 7:42')
    expect(quarterLabel('in_progress', 5, '2:00')).toBe('OT · 2:00')
    expect(quarterLabel('in_progress', 2, '0:00')).toBe('Halftime')
    expect(quarterLabel('final', 4, null)).toBe('Final')
    expect(quarterLabel('scheduled', null, null)).toBe('Kicking off')
  })
})

describe('networkTag', () => {
  it('maps broadcast networks to Super Bob tags', () => {
    expect(networkTag('NBC')).toEqual({ label: 'SNF', color: '#AF52DE' })
    expect(networkTag('Prime Video')).toEqual({ label: 'TNF', color: '#FF9500' })
    expect(networkTag('ESPN')).toEqual({ label: 'MNF', color: '#FF3B30' })
    expect(networkTag('CBS')).toEqual({ label: 'CBS', color: '#0072CE' })
    expect(networkTag(null)).toBeNull()
  })
})
