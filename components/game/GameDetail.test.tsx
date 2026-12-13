import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { GameDetail } from './GameDetail'
import type { WeekGame } from '@/lib/league/useWeek'

const g = (id: string, home: string, away: string, status: WeekGame['status']): WeekGame => ({
  id, week_id: 'w', home_team: home, away_team: away, spread: -3, over_under: 44, kickoff_time: '2026-01-03T18:00:00Z',
  kickoff_slot: 'sun_early', broadcast_network: 'CBS', status, home_score: 20, away_score: 17, period: 4, clock: '0:00',
})
const games = [g('a', 'PHI', 'IND', 'final'), g('b', 'TB', 'NO', 'final'), g('c', 'DET', 'TEN', 'final')]

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404, json: async () => ({}) })))
})

describe('GameDetail overlay', () => {
  it('is a floating card over a blurred backdrop, and tapping the backdrop closes it', () => {
    const onClose = vi.fn()
    render(<GameDetail games={games} gameId="a" myPicks={[]} allPicks={[]} players={new Map()} me="u" onClose={onClose} />)
    const card = screen.getByRole('dialog')
    expect(card.style.borderRadius).toBe('26px')
    const backdrop = screen.getByTestId('game-detail-backdrop')
    expect(backdrop.style.backdropFilter).toMatch(/blur/)
    backdrop.click()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('never lets the game pills shrink into each other', () => {
    render(<GameDetail games={games} gameId="a" myPicks={[]} allPicks={[]} players={new Map()} me="u" onClose={() => {}} />)
    const chips = document.querySelectorAll<HTMLElement>('[data-chip]')
    expect(chips).toHaveLength(3)
    for (const c of chips) {
      expect(c.style.flexShrink).toBe('0')
      expect((c.parentElement as HTMLElement).style.flexShrink).toBe('0')
    }
  })
})
