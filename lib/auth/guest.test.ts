import { describe, it, expect } from 'vitest'
import { guestIdentity, guestAllowed, GUEST_DOMAIN, GUEST_CAP_PER_HOUR } from './guest'

describe('guestIdentity', () => {
  it('makes a throwaway guest address and a friendly name from the same 4-digit tag', () => {
    expect(guestIdentity(0.4821)).toEqual({ email: `guest-4821@${GUEST_DOMAIN}`, name: 'Guest 4821' })
  })
  it('always uses 4 digits', () => {
    expect(guestIdentity(0.0007).name).toBe('Guest 0007')
  })
})

describe('guestAllowed', () => {
  it('lets guests in until the hourly cap', () => {
    expect(guestAllowed(0)).toBe(true)
    expect(guestAllowed(GUEST_CAP_PER_HOUR - 1)).toBe(true)
    expect(guestAllowed(GUEST_CAP_PER_HOUR)).toBe(false)
  })
})
