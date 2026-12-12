import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { useState } from 'react'
import { teamColors } from '@/lib/teams'
import { Avatar, initialsFor } from './Avatar'
import { Toggle } from './Toggle'
import { SegmentedControl } from './SegmentedControl'

describe('teamColors', () => {
  it('returns Super Bob team colors', () => {
    expect(teamColors('KC')).toEqual({ primary: '#E31837', secondary: '#FFB81C' })
    expect(teamColors('WAS').primary).toBe('#5A1414')
  })
  it('falls back to gray for unknown teams', () => {
    expect(teamColors('ZZZ').primary).toBe('#666666')
  })
})

describe('Avatar', () => {
  it('uses the first letters of the first two words', () => {
    expect(initialsFor('Jane Doe')).toBe('JD')
    expect(initialsFor('Sp')).toBe('S')
    expect(initialsFor('  priya  raman  kumar ')).toBe('PR')
  })
  it('renders initials on the given color', () => {
    render(<Avatar name="Jane Doe" color="#4E2A84" size={28} />)
    const el = screen.getByText('JD')
    expect((el.closest('[data-avatar]') as HTMLElement).style.background).toBe('rgb(78, 42, 132)')
  })
})

describe('Toggle', () => {
  function Harness() {
    const [on, setOn] = useState(false)
    return <Toggle value={on} onChange={setOn} label="Costanza" />
  }
  it('flips aria-checked when clicked', () => {
    render(<Harness />)
    const sw = screen.getByRole('switch', { name: 'Costanza' })
    expect(sw.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(sw)
    expect(sw.getAttribute('aria-checked')).toBe('true')
  })
})

describe('SegmentedControl', () => {
  it('marks the selected option and reports changes', () => {
    let picked = 'stats'
    const { rerender } = render(
      <SegmentedControl
        options={[{ id: 'stats', label: 'Stats' }, { id: 'plays', label: 'Plays' }]}
        value={picked}
        onChange={id => { picked = id }}
      />
    )
    expect(screen.getByRole('tab', { name: 'Stats' }).getAttribute('aria-selected')).toBe('true')
    fireEvent.click(screen.getByRole('tab', { name: 'Plays' }))
    expect(picked).toBe('plays')
    rerender(
      <SegmentedControl
        options={[{ id: 'stats', label: 'Stats' }, { id: 'plays', label: 'Plays' }]}
        value={picked}
        onChange={() => {}}
      />
    )
    expect(screen.getByRole('tab', { name: 'Plays' }).getAttribute('aria-selected')).toBe('true')
  })
})
