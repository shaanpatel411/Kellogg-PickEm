import { describe, it, expect } from 'vitest'
import { resultsFromGames, trackedSnapshots, TRACK_WINDOW_MS } from './data'

describe('resultsFromGames', () => {
  const row = { home_team: 'DET', away_team: 'GB', spread: -3, kickoff_time: '2026-12-07T18:00:00+00:00', final_home_score: 34, final_away_score: 14, weeks: { week_number: 14 } }

  it('scores each team against its own side of the pool line, with an end time 3.5h after kickoff', () => {
    expect(resultsFromGames([row], ['GB', 'DET'])).toEqual([
      { team: 'GB', opponent: 'DET', week: 14, home: false, score: 14, oppScore: 34, spread: 3, cover: -17, endedAt: '2026-12-07T21:30:00Z' },
      { team: 'DET', opponent: 'GB', week: 14, home: true, score: 34, oppScore: 14, spread: -3, cover: 17, endedAt: '2026-12-07T21:30:00Z' },
    ])
  })

  it('skips games without a final score and teams not asked for', () => {
    expect(resultsFromGames([{ ...row, final_home_score: null }], ['GB'])).toEqual([])
    expect(resultsFromGames([row], ['SF'])).toEqual([])
  })
})

describe('trackedSnapshots', () => {
  it('keeps only readings from the two weeks before kickoff', () => {
    const kickoff = '2026-12-18T01:15:00Z'
    const snap = (captured_at: string) => ({ captured_at, book: 'dk', home_spread: -3 })
    const kept = trackedSnapshots([snap('2026-12-03T12:00:00Z'), snap('2026-12-04T01:15:00Z'), snap('2026-12-13T15:00:00Z')], kickoff)
    expect(kept.map(s => s.captured_at)).toEqual(['2026-12-04T01:15:00Z', '2026-12-13T15:00:00Z'])
    expect(TRACK_WINDOW_MS).toBe(14 * 24 * 3600_000)
  })
})
