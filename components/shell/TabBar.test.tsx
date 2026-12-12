import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('next/navigation', () => ({ usePathname: () => '/standings' }))
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>,
}))

import { TabBar } from './TabBar'

describe('TabBar', () => {
  it('renders the four Super Bob tabs', () => {
    render(<TabBar />)
    expect(screen.getAllByRole('link').map(a => a.textContent)).toEqual(['Picks', 'Standings', 'My Season', 'Stats'])
  })
  it('marks the current route as the active tab', () => {
    render(<TabBar />)
    expect(screen.getByRole('link', { name: 'Standings' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('link', { name: 'Picks' }).getAttribute('aria-current')).toBeNull()
  })
  it('colors inactive tabs iOS gray and the active tab Kellogg purple', () => {
    render(<TabBar />)
    expect(screen.getByRole('link', { name: 'Picks' }).style.color).toBe('rgb(142, 142, 147)')
    expect(screen.getByRole('link', { name: 'Standings' }).style.color).toBe('rgb(78, 42, 132)')
  })
})
