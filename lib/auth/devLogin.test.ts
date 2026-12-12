import { describe, it, expect } from 'vitest'
import { isDevLoginAllowed } from './devLogin'

describe('isDevLoginAllowed', () => {
  it('is never allowed in production, even on localhost', () => {
    expect(isDevLoginAllowed('production', 'localhost:3000')).toBe(false)
  })
  it('is not allowed on a real host even in development', () => {
    expect(isDevLoginAllowed('development', 'kellogg-pick-em1y2026.vercel.app')).toBe(false)
  })
  it('is allowed on localhost in development', () => {
    expect(isDevLoginAllowed('development', 'localhost:3000')).toBe(true)
    expect(isDevLoginAllowed('development', '127.0.0.1:3001')).toBe(true)
  })
  it('is not allowed in test or with no host', () => {
    expect(isDevLoginAllowed('test', 'localhost')).toBe(false)
    expect(isDevLoginAllowed('development', null)).toBe(false)
  })
})
