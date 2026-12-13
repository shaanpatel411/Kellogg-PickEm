import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PickTile } from './PickTile'
import type { WeekGame } from '@/lib/league/useWeek'

const game: WeekGame = {
  id: 'a', week_id: 'w', home_team: 'CLE', away_team: 'ATL', spread: -3, over_under: 44, kickoff_time: '2099-01-03T18:00:00Z',
  kickoff_slot: 'sun_early', broadcast_network: 'CBS', status: 'scheduled', home_score: null, away_score: null, period: null, clock: null,
}

describe('PickTile scout chip', () => {
  it('opens the scouting report without making a pick', () => {
    const onPick = vi.fn()
    const onScout = vi.fn()
    render(<PickTile game={game} picked={null} onPick={onPick} locked={false} onScout={onScout} />)
    screen.getByRole('button', { name: 'Scouting report: ATL at CLE' }).click()
    expect(onScout).toHaveBeenCalledOnce()
    expect(onPick).not.toHaveBeenCalled()
  })
  it('is absent when no handler is given', () => {
    render(<PickTile game={game} picked={null} onPick={() => {}} locked={false} />)
    expect(screen.queryByRole('button', { name: /Scouting report/ })).toBeNull()
  })
})
