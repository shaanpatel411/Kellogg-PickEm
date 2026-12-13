import { describe, it, expect } from 'vitest'
import { median, marketOf, crossedKeys, detectTriggers, bookSpreads } from './market'
import type { OddsApiEvent } from '@/lib/odds-api/types'

describe('median', () => {
  it('takes the middle value', () => expect(median([-3, -3.5, -2.5])).toBe(-3))
  it('averages the two middle values', () => expect(median([-3, -3, -3.5, -4.5])).toBe(-3.25))
  it('is null for no data', () => expect(median([])).toBeNull())
})

describe('marketOf', () => {
  it('reports the median and how many books sit within half a point of it', () => {
    expect(marketOf([-3, -3, -3.5, -4.5])).toEqual({ market: -3.25, booksAgree: 3, books: 4 })
  })
  it('needs at least two books to call it a market', () => {
    expect(marketOf([-3])).toEqual({ market: null, booksAgree: 0, books: 1 })
  })
})

describe('crossedKeys', () => {
  it('flags crossing 3', () => expect(crossedKeys(-2.5, -3.5)).toEqual([3]))
  it('flags landing on 7', () => expect(crossedKeys(-6.5, -7)).toEqual([7]))
  it('ignores moves that stay on one side', () => expect(crossedKeys(-3, -3.25)).toEqual([]))
  it('works through zero to the other side', () => expect(crossedKeys(2.5, -3.5)).toEqual([3]))
  it('lists every key number passed', () => expect(crossedKeys(-2.5, -10.5)).toEqual([3, 7, 10]))
})

describe('detectTriggers', () => {
  const now = new Date('2026-12-13T18:00:00Z')
  const base = {
    updated_at: '2026-12-13T12:00:00Z',
    inputs: { market: -3, injuries: { 'SF:Deebo Samuel Sr.': 'Questionable' }, newsIds: ['n1'] },
  }
  const same = { now, report: base, market: -3, injuries: { 'SF:Deebo Samuel Sr.': 'Questionable' }, newsIds: ['n1'] }

  it('runs a game that has never been scouted', () => {
    expect(detectTriggers({ ...same, report: null })).toEqual(['new_game'])
  })
  it('does nothing when nothing changed', () => expect(detectTriggers(same)).toEqual([]))
  it('fires on a half-point move', () => expect(detectTriggers({ ...same, market: -3.5 })).toContain('line_move'))
  it('ignores a quarter-point wobble', () => expect(detectTriggers({ ...same, market: -3.25 })).toEqual([]))
  it('fires on a key-number crossing even under half a point', () => {
    const r = { ...base, inputs: { ...base.inputs, market: -2.75 } }
    expect(detectTriggers({ ...same, report: r, market: -3.25 })).toContain('line_move')
  })
  it('fires when an injury status changes', () => {
    expect(detectTriggers({ ...same, injuries: { 'SF:Deebo Samuel Sr.': 'Out' } })).toContain('injury_change')
  })
  it('fires on a new headline', () => expect(detectTriggers({ ...same, newsIds: ['n1', 'n2'] })).toContain('news'))
  it('refreshes a report older than 24 hours', () => {
    expect(detectTriggers({ ...same, report: { ...base, updated_at: '2026-12-12T17:00:00Z' } })).toEqual(['stale'])
  })
})

describe('bookSpreads', () => {
  it('pulls each book’s home spread', () => {
    const ev: OddsApiEvent = {
      id: 'x', sport_key: 'nfl', commence_time: '2026-12-18T01:15:00Z', home_team: 'Los Angeles Chargers', away_team: 'San Francisco 49ers',
      bookmakers: [
        { key: 'draftkings', markets: [{ key: 'spreads', outcomes: [{ name: 'San Francisco 49ers', price: -110, point: -6.5 }, { name: 'Los Angeles Chargers', price: -110, point: 6.5 }] }] },
        { key: 'fanduel', markets: [{ key: 'h2h', outcomes: [] }] },
      ],
    }
    expect(bookSpreads(ev)).toEqual([{ book: 'draftkings', home_spread: 6.5 }])
  })
})
