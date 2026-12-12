import { describe, it, expect, afterEach } from 'vitest'
import { tuesdayLinesPostedBefore } from './backfillHelpers'
import { requireCronSecret } from '@/lib/auth/requireCronSecret'

describe('tuesdayLinesPostedBefore', () => {
  it('returns 18:00 UTC on the Tuesday before a Thursday-night lock', () => {
    // TNF Thu Dec 10 7:15pm CT = Fri Dec 11 01:15 UTC
    expect(tuesdayLinesPostedBefore('2026-12-11T01:15:00+00:00')).toBe('2026-12-08T18:00:00.000Z')
  })
  it('handles a Sunday-afternoon first kickoff', () => {
    expect(tuesdayLinesPostedBefore('2026-09-13T17:00:00+00:00')).toBe('2026-09-08T18:00:00.000Z')
  })
  it('goes back a full week when the lock is itself on a Tuesday before 18:00', () => {
    expect(tuesdayLinesPostedBefore('2026-12-08T10:00:00+00:00')).toBe('2026-12-01T18:00:00.000Z')
  })
})

describe('requireCronSecret', () => {
  const original = process.env.CRON_SECRET
  afterEach(() => { process.env.CRON_SECRET = original })

  const req = (auth?: string) =>
    new Request('http://localhost/x', { headers: auth ? { authorization: auth } : {} })

  it('rejects when CRON_SECRET is unset, even with a matching-looking header', () => {
    delete process.env.CRON_SECRET
    expect(requireCronSecret(req('Bearer undefined'))?.status).toBe(401)
  })
  it('rejects a wrong secret', () => {
    process.env.CRON_SECRET = 's3cret'
    expect(requireCronSecret(req('Bearer nope'))?.status).toBe(401)
  })
  it('allows the right secret', () => {
    process.env.CRON_SECRET = 's3cret'
    expect(requireCronSecret(req('Bearer s3cret'))).toBeNull()
  })
})
