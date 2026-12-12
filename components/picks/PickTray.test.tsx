import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PickTray } from './PickTray'

const games = [
  { id: 'a', home_team: 'CLE', away_team: 'ATL', spread: -3.5 },
  { id: 'b', home_team: 'DET', away_team: 'TEN', spread: -9.5 },
  { id: 'c', home_team: 'MIA', away_team: 'CHI', spread: 16.5 },
]

describe('PickTray', () => {
  it('prompts for picks and disables Submit when empty', () => {
    render(<PickTray games={games} draft={new Map()} required={5} linesPending={false} submitting={false} shakeNonce={0} onRemove={() => {}} onSubmit={() => {}} />)
    expect(screen.getByText('Tap to select 5 picks')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Submit' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('explains when lines are not posted yet', () => {
    render(<PickTray games={games} draft={new Map()} required={5} linesPending submitting={false} shakeNonce={0} onRemove={() => {}} onSubmit={() => {}} />)
    expect(screen.getByText('Picks open once lines are posted')).toBeTruthy()
  })

  it('shows a chip per pick, dashed slots for the rest, and the count on Submit', () => {
    const draft = new Map([['a', 'ATL'], ['b', 'DET'], ['c', 'CHI']])
    const { container } = render(<PickTray games={games} draft={draft} required={5} linesPending={false} submitting={false} shakeNonce={0} onRemove={() => {}} onSubmit={() => {}} />)
    expect(screen.getByLabelText('ATL +3.5 — tap to remove')).toBeTruthy()
    expect(screen.getByLabelText('DET -9.5 — tap to remove')).toBeTruthy()
    expect(screen.getByLabelText('CHI -16.5 — tap to remove')).toBeTruthy()
    expect(container.querySelectorAll('[data-empty-slot]')).toHaveLength(2)
    expect((screen.getByRole('button', { name: 'Submit 3' }) as HTMLButtonElement).disabled).toBe(false)
  })
})
