import { describe, it, expect } from 'vitest'
import { shouldRefresh } from './liveWindow'

const now = new Date('2026-12-13T19:00:00Z')
const minsAgo = (m: number) => new Date(now.getTime() - m * 60 * 1000)

describe('shouldRefresh', () => {
  it('waits when the last sync was under 60s ago', () => {
    expect(shouldRefresh(now, new Date(now.getTime() - 30 * 1000), [minsAgo(60)], ['in_progress'])).toBe(false)
  })
  it('refreshes after 60s when a game is live', () => {
    expect(shouldRefresh(now, new Date(now.getTime() - 90 * 1000), [minsAgo(60)], ['in_progress'])).toBe(true)
  })
  it('does nothing when every recent game is final', () => {
    expect(shouldRefresh(now, new Date(now.getTime() - 90 * 1000), [minsAgo(200)], ['final'])).toBe(false)
  })
  it('refreshes on first sync when a game kicks off within 10 minutes', () => {
    expect(shouldRefresh(now, null, [new Date(now.getTime() + 5 * 60 * 1000)], ['scheduled'])).toBe(true)
  })
  it('ignores games that kicked off more than 5 hours ago', () => {
    expect(shouldRefresh(now, null, [minsAgo(6 * 60)], ['in_progress'])).toBe(false)
  })
  it('ignores games more than 10 minutes away', () => {
    expect(shouldRefresh(now, null, [new Date(now.getTime() + 60 * 60 * 1000)], ['scheduled'])).toBe(false)
  })
})
