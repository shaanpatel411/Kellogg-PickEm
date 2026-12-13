import { describe, it, expect } from 'vitest'
import { linesPublishedPost, weekFinalPost, weeklyRecapPost } from './recap'

describe('linesPublishedPost', () => {
  it('announces the open slate', () => {
    expect(linesPublishedPost(13, 14).body).toBe('Lines are live for Week 13 — 14 games are open for picks.')
  })
})

describe('weekFinalPost', () => {
  it('summarizes the pool record, perfect cards and winless cards', () => {
    const p = weekFinalPost({ weekNumber: 13, poolW: 276, poolL: 249, poolP: 0, perfects: 4, winless: 5 })
    expect(p.payload).toEqual({ poolRecord: '276–249', perfects: 4, winless: 5 })
    expect(p.body).toBe('Week 13 is in the books.')
  })
})

describe('weeklyRecapPost', () => {
  const base = {
    weekNumber: 12,
    winners: [{ name: 'Purple Reign', w: 4, l: 0, p: 1, guess: 33, off: 4 }],
    perfects: 0, disasters: 5,
    mostBacked: { team: 'DEN', spread: -2.5, takers: 40, total: 60, result: 'loss' as const, opponent: 'PIT', score: '5–27' },
    bestCall: { team: 'PIT', spread: 2.5, takers: 2, total: 60, names: ['Max', 'Sam'] },
  }
  it('writes a headline from the crowd’s biggest bet', () => {
    expect(weeklyRecapPost(base).title).toBe('Week 12: the DEN pile-on went nowhere')
    expect(weeklyRecapPost({ ...base, mostBacked: { ...base.mostBacked, result: 'win' } }).title).toBe('Week 12: the chalk finally paid off')
  })
  it('names the winner with the tiebreaker detail', () => {
    expect(weeklyRecapPost(base).body).toContain('Nobody went 5-0 this week, so Purple Reign takes it with a 4-0-1 card, closest on the tiebreaker after being off by 4.')
  })
  it('describes the crowd and the best contrarian call', () => {
    const body = weeklyRecapPost(base).body
    expect(body).toContain('40 of 60 of us took DEN -2.5 against PIT and it lost 5–27.')
    expect(body).toContain('Max and Sam saw it coming. They were the only two of 60 on PIT +2.5, and it covered.')
    expect(body).toContain('5 cards went 0-5.')
  })
  it('mentions takers beyond the named ones', () => {
    const body = weeklyRecapPost({ ...base, bestCall: { ...base.bestCall, takers: 4, names: ['A', 'B', 'C'] } }).body
    expect(body).toContain('A, B, C and 1 other saw it coming. They were the only four of 60')
  })
  it('splits a shared week', () => {
    const shared = weeklyRecapPost({ ...base, perfects: 2, winners: [{ name: 'A', w: 5, l: 0, p: 0, guess: 40, off: 3 }, { name: 'B', w: 5, l: 0, p: 0, guess: 46, off: 3 }] })
    expect(shared.body).toContain('A and B split the week at 5-0')
  })
})
