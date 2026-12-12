import { describe, it, expect } from 'vitest'
import { matchEventToGame, type GameRow } from './syncScores'
import type { EspnGameResult } from '@/lib/espn/results'

function event(over: Partial<EspnGameResult>): EspnGameResult {
  return {
    eventId: 'e1', homeTeam: 'GB', awayTeam: 'CHI', kickoffTime: '2026-09-13T17:00:00.000Z',
    status: 'final', homeScore: 20, awayScore: 17, period: 4, clock: null, broadcastNetwork: null,
    ...over,
  }
}
function game(over: Partial<GameRow>): GameRow {
  return {
    id: 'g1', week_id: 'w1', home_team: 'GB', away_team: 'CHI',
    kickoff_time: '2026-09-13T17:00:00+00:00', espn_event_id: null,
    ...over,
  }
}

describe('matchEventToGame', () => {
  it('matches by espn_event_id even when the kickoff moved', () => {
    const g = game({ id: 'linked', espn_event_id: 'e1', kickoff_time: '2026-09-20T17:00:00+00:00' })
    expect(matchEventToGame(event({}), [g])?.id).toBe('linked')
  })

  it('rejects a same-pair game 60 days away', () => {
    const g = game({ kickoff_time: '2026-11-12T17:00:00+00:00' })
    expect(matchEventToGame(event({}), [g])).toBeNull()
  })

  it('picks the right game when a division pair meets twice', () => {
    const early = game({ id: 'early', kickoff_time: '2026-09-12T17:00:00+00:00' })
    const late = game({ id: 'late', kickoff_time: '2026-11-02T17:00:00+00:00' })
    expect(matchEventToGame(event({}), [late, early])?.id).toBe('early')
  })

  it('does not match a game whose home/away are reversed', () => {
    const reversed = game({ home_team: 'CHI', away_team: 'GB' })
    expect(matchEventToGame(event({}), [reversed])).toBeNull()
  })

  it('returns null when no pair matches', () => {
    expect(matchEventToGame(event({ homeTeam: 'DET' }), [game({})])).toBeNull()
  })
})
