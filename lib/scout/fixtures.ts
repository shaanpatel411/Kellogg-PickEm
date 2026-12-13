// A hand-built bundle used by the unit tests (and as the shape the evals record).
import type { ScoutBundle } from './data'

export function fixtureBundle(over: Partial<ScoutBundle> = {}): ScoutBundle {
  return {
    game: {
      id: 'g1', home: 'GB', away: 'SF', kickoff: '2026-12-14T01:20:00Z', venue: 'Lambeau Field',
      records: { home: '7-5', away: '9-3' }, pool: 3,
    },
    // Market for the home side (GB): +3 → +3 at 12:00, then +4 at 18:00 (GB getting more points = toward SF).
    snapshots: [
      { captured_at: '2026-12-12T12:00:00Z', book: 'draftkings', home_spread: 3 },
      { captured_at: '2026-12-12T12:00:00Z', book: 'fanduel', home_spread: 3 },
      { captured_at: '2026-12-12T12:00:00Z', book: 'betmgm', home_spread: 3.5 },
      { captured_at: '2026-12-12T18:00:00Z', book: 'draftkings', home_spread: 4 },
      { captured_at: '2026-12-12T18:00:00Z', book: 'fanduel', home_spread: 4 },
      { captured_at: '2026-12-12T18:00:00Z', book: 'betmgm', home_spread: 4.5 },
    ],
    opener: { spread: 2.5, at: null },
    injuries: [
      { team: 'GB', player: 'Jordan Love', position: 'QB', status: 'Questionable', prevStatus: null, updated: '2026-12-12T15:00:00Z' },
      { team: 'SF', player: 'Deebo Samuel Sr.', position: 'WR', status: 'Out', prevStatus: 'Questionable', updated: '2026-12-11T20:00:00Z' },
    ],
    news: [
      { id: '101', headline: 'Packers QB Love limited again', description: 'Love did not throw Friday.', published: '2026-12-12T16:00:00Z', teams: ['GB'] },
      { id: '102', headline: 'Rams QB Stafford dealing with UCL sprain', description: '', published: '2026-12-12T13:00:00Z', teams: ['LAR'] },
    ],
    ats: [
      { team: 'SF', week: 11, result: 'W', margin: 4 },
      { team: 'SF', week: 12, result: 'L', margin: -2.5 },
      { team: 'SF', week: 13, result: 'W', margin: 7 },
      { team: 'SF', week: 10, result: 'P', margin: 0 },
      { team: 'GB', week: 13, result: 'L', margin: -6 },
    ],
    ...over,
  }
}
