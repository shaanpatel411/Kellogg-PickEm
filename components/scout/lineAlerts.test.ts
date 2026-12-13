import { describe, it, expect } from 'vitest'
import { visibleAlerts, hasUnseen } from './lineAlerts'

const watches = [{ game_id: 'g1', created_at: '2026-12-13T10:00:00Z' }]
const events = [
  { id: 'a', game_id: 'g1', created_at: '2026-12-13T09:00:00Z', message: 'before watching' },
  { id: 'b', game_id: 'g1', created_at: '2026-12-13T12:00:00Z', message: 'SF moved to −3 (crossed 3)' },
  { id: 'c', game_id: 'g2', created_at: '2026-12-13T12:00:00Z', message: 'not watched' },
]

describe('visibleAlerts', () => {
  it('shows only alerts for watched games since you started watching, newest first', () => {
    expect(visibleAlerts(watches, events).map(e => e.id)).toEqual(['b'])
  })
})

describe('hasUnseen', () => {
  const alerts = visibleAlerts(watches, events)
  it('lights the dot for an alert newer than the last time you looked', () => {
    expect(hasUnseen(alerts, null)).toBe(true)
    expect(hasUnseen(alerts, '2026-12-13T11:00:00Z')).toBe(true)
    expect(hasUnseen(alerts, '2026-12-13T12:00:00Z')).toBe(false)
    expect(hasUnseen([], null)).toBe(false)
  })
})
