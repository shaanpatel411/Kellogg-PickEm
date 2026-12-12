import { describe, it, expect } from 'vitest'
import { nameFromEmail } from './ensureUser'

describe('nameFromEmail', () => {
  it('title-cases dotted local parts and strips digits', () => {
    expect(nameFromEmail('jane.doe2027@kellogg.northwestern.edu')).toBe('Jane Doe')
  })
  it('handles underscores and hyphens', () => {
    expect(nameFromEmail('mary-kate_o@x.com')).toBe('Mary Kate O')
  })
  it('keeps a short single token', () => {
    expect(nameFromEmail('sp@x.com')).toBe('Sp')
  })
  it('falls back to Player when nothing is left', () => {
    expect(nameFromEmail('2027@x.com')).toBe('Player')
  })
})
