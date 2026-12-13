import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { YourPicksCard } from './YourPicksCard'
import type { WeekGame, PickRow } from '@/lib/league/useWeek'

function game(id: string, home: string, away: string, spread: number, hs: number | null, as: number | null, status: WeekGame['status'], kickoff = '2026-12-06T18:00:00Z'): WeekGame {
  return { id, week_id: 'w', home_team: home, away_team: away, spread, over_under: 44, kickoff_time: kickoff, kickoff_slot: 'sun_early',
    broadcast_network: 'CBS', status, home_score: hs, away_score: as, period: status === 'final' ? 4 : null, clock: null }
}
const pick = (gameId: string, team: string): PickRow => ({ id: `p-${gameId}`, user_id: 'me', game_id: gameId, picked_team: team, spread_at_pick_time: 0, result: 'pending' })

// 3 covered, 2 lost
const finals = [
  game('g1', 'ATL', 'DET', 5.5, 12, 20, 'final'),   // DET -5.5 won by 8 → covered
  game('g2', 'NO', 'GB', 6.5, 20, 33, 'final'),     // GB -6.5 won by 13 → covered
  game('g3', 'NYG', 'SF', 6.5, 23, 33, 'final'),    // NYG +6.5 lost by 10 → lost
  game('g4', 'TB', 'LAC', -7, 20, 12, 'final'),     // LAC +7 lost by 8 → lost
  game('g5', 'MIN', 'CAR', -6.5, 30, 17, 'final'),  // MIN -6.5 won by 13 → covered
]
const finalPicks = [pick('g1', 'DET'), pick('g2', 'GB'), pick('g3', 'NYG'), pick('g4', 'LAC'), pick('g5', 'MIN')]

describe('YourPicksCard', () => {
  it('summarizes a finished 3-2 week', () => {
    render(<YourPicksCard games={finals} myPicks={finalPicks} allPicks={finalPicks} players={new Map()} me="me" tiebreaker={null} onEdit={undefined} onShare={undefined} onOpenGame={() => {}} missed={false} required={5} />)
    expect(screen.getByText('Solid Week')).toBeTruthy()
    expect(screen.getByLabelText('Weekly record 3–2')).toBeTruthy()
    expect(screen.getAllByText('COVERED')).toHaveLength(3)
    expect(screen.getAllByText('LOST')).toHaveLength(2)
  })

  it('shows Submitted with an Edit button before kickoff', () => {
    const future = finals.map(g => ({ ...g, status: 'scheduled' as const, home_score: null, away_score: null, kickoff_time: '2099-01-03T18:00:00Z' }))
    render(<YourPicksCard games={future} myPicks={finalPicks} allPicks={finalPicks} players={new Map()} me="me" tiebreaker={null} onEdit={() => {}} onShare={undefined} onOpenGame={() => {}} missed={false} required={5} />)
    expect(screen.getByText('Submitted')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy()
  })

  it('explains a missed week', () => {
    render(<YourPicksCard games={finals} myPicks={[]} allPicks={[]} players={new Map()} me="me" tiebreaker={null} onEdit={undefined} onShare={undefined} onOpenGame={() => {}} missed required={5} />)
    expect(screen.getByText('No picks submitted')).toBeTruthy()
    expect(screen.getByText(/recorded as automatic losses/)).toBeTruthy()
  })

  it('before kickoff, tapping anywhere on a pick row opens the scouting report — no dropdown', () => {
    const future = finals.map(g => ({ ...g, status: 'scheduled' as const, home_score: null, away_score: null, kickoff_time: '2099-01-03T18:00:00Z' }))
    const onOpenGame = vi.fn()
    render(<YourPicksCard games={future} myPicks={finalPicks} allPicks={finalPicks} players={new Map()} me="me" tiebreaker={null} onEdit={() => {}} onShare={undefined} onOpenGame={onOpenGame} missed={false} required={5} />)
    const row = screen.getByRole('button', { name: 'Scouting report: DET at ATL' })
    expect(row.textContent).toMatch(/DET/)
    expect(row.getAttribute('aria-expanded')).toBeNull()
    expect(document.querySelectorAll('[aria-expanded]')).toHaveLength(0)
    row.click()
    expect(onOpenGame).toHaveBeenCalledWith('g1')
  })

  it('after kickoff, the row still expands to show who picked each side', () => {
    render(<YourPicksCard games={finals} myPicks={finalPicks} allPicks={finalPicks} players={new Map()} me="me" tiebreaker={null} onEdit={undefined} onShare={undefined} onOpenGame={() => {}} missed={false} required={5} />)
    expect(document.querySelectorAll('[aria-expanded]').length).toBe(5)
    expect(screen.queryByRole('button', { name: /Scouting report/ })).toBeNull()
  })
})
