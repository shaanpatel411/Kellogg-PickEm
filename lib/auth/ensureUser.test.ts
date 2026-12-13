import { describe, it, expect } from 'vitest'
import { nameFromEmail, profileName } from './ensureUser'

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

describe('profileName', () => {
  it('uses an explicit name when given (e.g. guests)', () => expect(profileName('guest-4821@x.test', 'Guest 4821')).toBe('Guest 4821'))
  it('otherwise derives it from the email', () => expect(profileName('jane.doe@x.com')).toBe('Jane Doe'))
})
