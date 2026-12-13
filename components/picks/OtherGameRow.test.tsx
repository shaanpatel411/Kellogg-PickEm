import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { OtherGameRow } from './OtherGameRow'
import type { WeekGame } from '@/lib/league/useWeek'

const base: WeekGame = {
  id: 'g', week_id: 'w', home_team: 'PIT', away_team: 'BAL', spread: -3, over_under: 44, kickoff_time: '2099-01-03T18:00:00Z',
  kickoff_slot: 'sun_early', broadcast_network: 'CBS', status: 'scheduled', home_score: null, away_score: null, period: null, clock: null,
}

describe('OtherGameRow', () => {
  it('before kickoff, the whole card opens the scouting report', () => {
    const onOpen = vi.fn()
    const onToggle = vi.fn()
    render(<OtherGameRow game={base} expanded={false} onToggle={onToggle} onOpen={onOpen} allPicks={[]} players={new Map()} me="me" />)
    expect(document.querySelectorAll('[aria-expanded]')).toHaveLength(0)
    screen.getByRole('button', { name: 'Scouting report: BAL at PIT' }).click()
    expect(onOpen).toHaveBeenCalledOnce()
    expect(onToggle).not.toHaveBeenCalled()
  })

  it('after kickoff, the right side still shows who picked', () => {
    const live = { ...base, status: 'in_progress' as const, home_score: 7, away_score: 3, period: 2, clock: '5:00' }
    render(<OtherGameRow game={live} expanded={false} onToggle={() => {}} onOpen={() => {}} allPicks={[]} players={new Map()} me="me" />)
    expect(screen.getByRole('button', { name: 'Who picked this game' })).toBeTruthy()
  })
})
