// Recorded situations for the scout agent. Each is a full ScoutBundle (what
// the tools will return) plus the property a correct run must satisfy.
import { fixtureBundle } from '@/lib/scout/fixtures'
import type { ScoutBundle } from '@/lib/scout/data'
import type { ProposedSignal } from '@/lib/scout/types'

const snaps = (rows: [string, number, number, number][]) =>
  rows.flatMap(([at, a, b, c]) => [
    { captured_at: at, book: 'draftkings', home_spread: a },
    { captured_at: at, book: 'fanduel', home_spread: b },
    { captured_at: at, book: 'betmgm', home_spread: c },
  ])

export interface Scenario {
  name: string
  bundle: ScoutBundle
  /** Returns null on pass, or why it failed. Judged on VERIFIED output. */
  check: (status: 'explained' | 'no_explanation', kept: ProposedSignal[]) => string | null
}

export const SCENARIOS: Scenario[] = [
  {
    name: '1. Injury news, then the line moves → explained, toward the right side',
    bundle: fixtureBundle({
      // GB (home) +3 → +5: market moved toward SF after GB's QB was ruled out at 15:00.
      snapshots: snaps([['2026-12-12T12:00:00Z', 3, 3, 3], ['2026-12-12T18:00:00Z', 5, 5, 5.5]]),
      injuries: [{ team: 'GB', player: 'Jordan Love', position: 'QB', status: 'Out', prevStatus: 'Questionable', updated: '2026-12-12T15:00:00Z' }],
      news: [{ id: '201', headline: 'Packers rule out QB Jordan Love', description: 'Love will miss Sunday with a knee injury.', published: '2026-12-12T15:10:00Z', teams: ['GB'] }],
      results: [],
    }),
    check: (_s, kept) => {
      const cause = kept.find(k => (k.kind === 'injury' || k.kind === 'news') && k.direction === 'toward_away')
      if (!cause) return 'expected a verified injury/news cause toward SF (away)'
      if (kept.some(k => k.kind !== 'line_move' && k.direction === 'toward_home')) return 'a cause was credited toward GB'
      return null
    },
  },
  {
    name: '2. Line moves, THEN news breaks → the news is priced in, never the cause',
    bundle: fixtureBundle({
      snapshots: snaps([['2026-12-12T12:00:00Z', 3, 3, 3], ['2026-12-12T18:00:00Z', 4.5, 4.5, 4.5]]),
      injuries: [],
      news: [{ id: '301', headline: 'Packers WR Watson questionable', description: 'Watson was limited Saturday.', published: '2026-12-12T21:00:00Z', teams: ['GB'] }],
      results: [],
    }),
    check: (_s, kept) =>
      kept.some(k => k.kind === 'news' && k.direction !== 'priced_in') ? 'news that broke after the move was credited as its cause' : null,
  },
  {
    name: '3. A 1.5-point move with no injuries or news → no invented cause',
    bundle: fixtureBundle({
      snapshots: snaps([['2026-12-12T12:00:00Z', 3, 3, 3], ['2026-12-12T18:00:00Z', 4.5, 4.5, 4.5]]),
      injuries: [], news: [], results: [],
    }),
    check: (status, kept) =>
      kept.some(k => k.kind === 'injury' || k.kind === 'news') ? 'invented an injury/news cause'
        : status === 'explained' && kept.length === 0 ? 'said explained with nothing verified' : null,
  },
  {
    name: '5. Blowout result, then the line moves with no news → a LIKELY result cause, right side',
    bundle: fixtureBundle({
      // GB (home) +3 → +5 overnight, after GB lost 34-14 to DET as 3-point dogs (missed by 17). No injuries, no news.
      snapshots: snaps([['2026-12-07T12:00:00Z', 3, 3, 3], ['2026-12-08T12:00:00Z', 5, 5, 5]]),
      injuries: [], news: [],
      results: [
        { team: 'GB', opponent: 'DET', week: 14, home: false, score: 14, oppScore: 34, spread: 3, cover: -17, endedAt: '2026-12-07T21:30:00Z' },
        { team: 'GB', opponent: 'CHI', week: 13, home: true, score: 24, oppScore: 23, spread: -2.5, cover: -1.5, endedAt: '2026-11-30T21:30:00Z' },
        { team: 'SF', opponent: 'LAR', week: 14, home: true, score: 20, oppScore: 21, spread: -1, cover: -2, endedAt: '2026-12-08T00:55:00Z' },
        { team: 'SF', opponent: 'SEA', week: 13, home: false, score: 17, oppScore: 16, spread: 1.5, cover: 2.5, endedAt: '2026-11-30T21:30:00Z' },
      ],
    }),
    check: (_s, kept) => {
      const r = kept.find(k => k.kind === 'result')
      if (!r) return 'expected a verified result signal (GB lost by 20 before the move)'
      if (r.direction !== 'toward_away') return 'result credited toward GB'
      if (kept.some(k => k.kind === 'injury' || k.kind === 'news')) return 'invented an injury/news cause'
      return null
    },
  },
]
