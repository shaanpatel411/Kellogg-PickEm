import { describe, it, expect, vi } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { useState } from 'react'
import { PickView, isLocked } from './PickView'
import type { WeekGame } from '@/lib/league/useWeek'

const g = (id: string, home: string, away: string, spread: number): WeekGame => ({
  id, week_id: 'w', home_team: home, away_team: away, spread, over_under: 44, kickoff_time: '2099-01-03T18:00:00Z',
  kickoff_slot: 'sun_early', broadcast_network: 'CBS', status: 'scheduled', home_score: null, away_score: null, period: null, clock: null,
})
const games = [g('a', 'CLE', 'ATL', -3), g('b', 'DET', 'TEN', -10), g('c', 'MIA', 'CHI', 16.5)]

function Harness({ onChange }: { onChange: (d: Map<string, string>) => void }) {
  const [draft, setDraft] = useState<Map<string, string>>(new Map())
  return (
    <PickView games={games} draft={draft} required={5} submitting={false} editing={false} onCancelEdit={() => {}}
      onSubmit={() => {}} costanza={null}
      onToggle={(id, team) => setDraft(prev => { const next = toggleDraft(prev, id, team, 5); onChange(next ?? prev); return next ?? prev })} />
  )
}
import { toggleDraft } from './PickView'

describe('PickView', () => {
  it('keeps every pick when several tiles are tapped before a re-render', () => {
    const seen = vi.fn()
    render(<Harness onChange={seen} />)
    act(() => {
      screen.getByRole('button', { name: 'ATL +3' }).click()
      screen.getByRole('button', { name: 'DET -10' }).click()
      screen.getByRole('button', { name: 'CHI -16.5' }).click()
    })
    expect(screen.getByRole('button', { name: 'Submit 3' })).toBeTruthy()
  })
})

describe('toggleDraft', () => {
  it('adds, switches sides, and removes', () => {
    const a = toggleDraft(new Map(), 'g', 'KC', 5)!
    expect([...a]).toEqual([['g', 'KC']])
    expect([...toggleDraft(a, 'g', 'LAR', 5)!]).toEqual([['g', 'LAR']])
    expect(toggleDraft(a, 'g', 'KC', 5)!.size).toBe(0)
  })
  it('refuses a new game once the card is full', () => {
    const full = new Map([['1', 'A'], ['2', 'B']])
    expect(toggleDraft(full, '3', 'C', 2)).toBeNull()
  })
})

describe('isLocked', () => {
  it('locks only games that have kicked off', () => {
    const noon = { ...g('n', 'CLE', 'ATL', -3), kickoff_time: '2026-12-13T18:00:00Z' }
    const late = { ...g('l', 'SF', 'LAR', -6.5), kickoff_time: '2026-12-13T21:25:00Z' }
    const now = new Date('2026-12-13T19:00:00Z').getTime()
    expect(isLocked([noon, late], 'n', now)).toBe(true)
    expect(isLocked([noon, late], 'l', now)).toBe(false)
  })
})
