import { describe, it, expect } from 'vitest'
import { templateText, numbersOk, write, allowedNumbers, NO_EXPLANATION, dropNoCauseClaims } from './write'
import type { LineFacts, ProposedSignal, Pull } from './types'

const teams = { home: 'SF', away: 'GB' }
const facts = (over: Partial<LineFacts> = {}): LineFacts => ({
  pool: -2.5, market: -3.5, opened: { spread: -2, at: null }, booksAgree: 7, books: 9, crossed: [3], biggestMover: null, ...over,
})
const sig = (direction: ProposedSignal['direction'], kind: ProposedSignal['kind'] = 'injury', title = 'Packers QB is questionable'): ProposedSignal =>
  ({ kind, title, detail: 'Limited all week.', direction, evidence: ['x'] })
const pull = (home: number, away: number, pricedIn = 0): Pull => ({ home, away, pricedIn, lean: (home - away) / Math.max(1, home + away) })

describe('templateText', () => {
  it('says which side is cheaper in the pool than in Vegas', () => {
    expect(templateText(facts(), [], pull(0, 0), teams).lineHeadline).toBe('SF is a point cheaper here than in Vegas')
    expect(templateText(facts({ pool: -5.5 }), [], pull(0, 0), teams).lineHeadline).toBe('GB is 2 points cheaper here than in Vegas')
    expect(templateText(facts({ pool: -3.5 }), [], pull(0, 0), teams).lineHeadline).toBe('The pool line matches Vegas')
  })

  it('compares to the opener when the pool line is not locked yet', () => {
    const t = templateText(facts({ pool: null }), [], pull(0, 0), teams)
    expect(t.lineHeadline).toBe('Vegas has moved 1.5 points toward SF since the open')
    expect(t.lineExplain).toMatch(/Pool line locks Tuesday/)
  })

  it('explains the gap and names the key number crossed', () => {
    expect(templateText(facts(), [], pull(0, 0), teams).lineExplain).toBe('You have SF −2.5. Vegas has SF −3.5, across the key number 3.')
  })

  it('headlines 02 by how the causes lean', () => {
    const kept = [sig('toward_home'), sig('toward_home'), sig('toward_away')]
    expect(templateText(facts(), kept, pull(2, 1), teams).headline).toBe('Two things tilt it toward SF. One pushes back.')
  })

  it('uses the no-explanation copy when nothing survived verification', () => {
    expect(templateText(facts(), [], pull(0, 0), teams).headline).toBe(NO_EXPLANATION)
  })

  it('lists several key numbers naturally', () => {
    expect(templateText(facts({ crossed: [3, 7, 10] }), [], pull(0, 0), teams).lineExplain).toMatch(/across the key numbers 3, 7 and 10\.$/)
  })

  it('says "onto" when the line lands on a key number rather than passing it', () => {
    const t = (over: Partial<LineFacts>) => templateText(facts({ pool: null, ...over }), [], pull(0, 0), teams).lineExplain
    expect(t({ market: 10, opened: { spread: 7.5, at: null }, crossed: [10] })).toBe('Pool line locks Tuesday. Vegas opened GB −7.5 and now has GB −10, onto the key number 10.')
    expect(t({ market: 3, opened: { spread: 3.25, at: null }, crossed: [3] })).toMatch(/now has GB −3, onto the key number 3\.$/)
    expect(t({ market: -10, opened: { spread: -6.5, at: null }, crossed: [7, 10] })).toMatch(/now has SF −10, across the key number 7 and onto 10\.$/)
    expect(t({ market: -7, opened: { spread: -10.5, at: null }, crossed: [7, 10] })).toMatch(/now has SF −7, across the key number 10 and onto 7\.$/)
  })

  it('does not ask for an explanation when nothing moved', () => {
    const t = templateText(facts({ pool: null, market: -2, opened: { spread: -2, at: null }, crossed: [] }), [], pull(0, 0), teams)
    expect(t.headline).toBe('Nothing is moving this line right now.')
  })

  it('a no-signal read still says where the line opened and sits now', () => {
    const t = templateText(facts(), [], pull(0, 0), teams)
    expect(t.read).toBe('SF is a point cheaper here than in Vegas. Vegas opened SF −2 and now has SF −3.5. No clear explanation for this move yet.')
  })

  it('says "likely" when recent results are the only causes', () => {
    const kept = [sig('toward_home', 'result', 'SF beat SEA 31-10')]
    const t = templateText(facts(), kept, pull(1, 0), teams)
    expect(t.headline).toBe('Recent results likely moved it toward SF.')
    expect(t.read).toBe('SF is a point cheaper here than in Vegas. Recent results likely moved it toward SF. Likely factor: SF beat SEA 31-10.')
  })

  it('keeps the counted headline when results mix with confirmed causes, and marks the likely ones', () => {
    const kept = [sig('toward_home'), sig('toward_home', 'result', 'SF beat SEA 31-10')]
    const t = templateText(facts(), kept, pull(2, 0), teams)
    expect(t.headline).toBe('Two things tilt it toward SF.')
    expect(t.read).toMatch(/The factors: Packers QB is questionable; SF beat SEA 31-10 \(likely\)\.$/)
  })

  it('handles a market with too few books', () => {
    expect(templateText(facts({ market: null }), [], pull(0, 0), teams).lineHeadline).toBe('Not enough books on this game yet')
  })

  it('does not talk about a move when there is no line yet', () => {
    const t = templateText(facts({ market: null, opened: null }), [], pull(0, 0), teams)
    expect(t.headline).toBe('No line to explain until the books post one.')
    expect(t.read).toBe('Not enough books on this game yet. No line to explain until the books post one.')
    expect(t.read).not.toMatch(/move/)
  })
})

describe('numbersOk', () => {
  it('accepts prose whose numbers all appear in the input', () => expect(numbersOk('down to 3.5', new Set(['3.5']))).toBe(true))
  it('rejects a number the input never had', () => expect(numbersOk('down to 3.5', new Set(['3']))).toBe(false))
  it('collects numbers from the writer input', () => expect(allowedNumbers({ a: -3.5, b: 'week 14' })).toEqual(new Set(['3.5', '14'])))
})

describe('write: headline', () => {
  it('ignores a model headline that disagrees with the verified counts', async () => {
    const lineOnly = [sig('toward_away', 'line_move', 'Line moved toward GB')]
    const out = await write(facts(), lineOnly, pull(0, 0), teams, { create: async () => ({
      content: [{ type: 'text', text: JSON.stringify({ headline: 'One thing tilts it toward GB.', cards: [{ title: 'Line moved', detail: 'x' }], read: 'The line moved.' }) }],
      stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 },
    }) as never })
    expect(out.text.headline).toBe('The line moved, but nothing in the news explains it yet.')
  })
})

describe('write', () => {
  const kept = [sig('toward_away')]
  const reply = (obj: unknown, stop_reason = 'end_turn') => ({
    content: [{ type: 'text', text: JSON.stringify(obj) }], stop_reason, usage: { input_tokens: 50, output_tokens: 30 },
  })
  const client = (r: unknown) => ({ create: async () => r as never })

  it('uses the model’s copy when it passes the post-check', async () => {
    const out = await write(facts(), kept, pull(0, 1), teams, client(reply({
      headline: 'One thing tilts it toward GB.', cards: [{ title: 'Love is questionable', detail: 'He was limited all week.' }],
      read: 'The market sits at 3.5 after crossing 3. The main factor is Green Bay’s quarterback.',
    })))
    expect(out.usedFallback).toBe(false)
    expect(out.text.read).toMatch(/Green Bay/)
    expect(out.text.headline).toBe('One thing tilts it toward GB.') // 02 headline is always template (matches The Pull)
    expect(out.text.lineHeadline).toBe('SF is a point cheaper here than in Vegas') // 01 is always template
  })

  it('falls back to templates when the prose invents a number', async () => {
    const out = await write(facts(), kept, pull(0, 1), teams, client(reply({
      headline: 'One thing tilts it toward GB.', cards: [{ title: 'Love is questionable', detail: 'x' }],
      read: 'Sharps bet 70 percent on GB.',
    })))
    expect(out.usedFallback).toBe(true)
    expect(out.fallbackReason).toMatch(/numbers/)
  })

  it('falls back when the prose leaks pipeline words like "verified causes" or "signals"', async () => {
    for (const read of [
      'The line moved toward GB. The verified causes lean neither way.',
      'Nothing in the signals gives a cause for the move.',
      'The section headline says it leans toward GB.',
    ]) {
      const out = await write(facts(), kept, pull(0, 1), teams, client(reply({
        headline: 'h', cards: [{ title: 'Love is questionable', detail: 'He was limited all week.' }], read,
      })))
      expect(out.usedFallback, read).toBe(true)
      expect(out.fallbackReason).toMatch(/jargon/)
    }
  })

  it('does not tell the writer to talk about "verified causes"', async () => {
    let system = ''
    await write(facts(), kept, pull(0, 1), teams, { create: async (req: { system: string }) => { system = req.system; return reply({}, 'refusal') as never } } as never)
    expect(system).not.toMatch(/verified causes/)
  })

  it('falls back when the card count does not match', async () => {
    const out = await write(facts(), kept, pull(0, 1), teams, client(reply({ headline: 'h', cards: [], read: 'r' })))
    expect(out.usedFallback).toBe(true)
  })

  it('falls back on a refusal or an API error', async () => {
    expect((await write(facts(), kept, pull(0, 1), teams, client(reply({}, 'refusal')))).usedFallback).toBe(true)
    const boom = { create: async () => { throw new Error('529') } }
    expect((await write(facts(), kept, pull(0, 1), teams, boom)).usedFallback).toBe(true)
  })
})

describe('dropNoCauseClaims (a likely result is on the card)', () => {
  it('cuts a trailing "nothing in the data explains it" clause from a line card', () => {
    expect(dropNoCauseClaims('The Giants’ line eased from -3 to -2.5, a half-point move toward the Browns, and nothing in the data explains it.'))
      .toBe('The Giants’ line eased from -3 to -2.5, a half-point move toward the Browns.')
    expect(dropNoCauseClaims('The line moved one point toward Miami, though nothing in the data explains this move.'))
      .toBe('The line moved one point toward Miami.')
  })
  it('drops a whole read sentence that says the move has no cause in the data', () => {
    expect(dropNoCauseClaims('Recent results likely moved it toward CLE. The move itself has no other explanation in the data. Six books agree.'))
      .toBe('Recent results likely moved it toward CLE. Six books agree.')
    expect(dropNoCauseClaims('The 0.25-point drift itself has no cause in the data beyond that timing. All books agree.')).toBe('All books agree.')
  })
  it('keeps the honest "nothing confirms it" wording', () => {
    const t = 'Recent results likely moved it, though nothing confirms that. Nothing in the data confirms what caused it.'
    expect(dropNoCauseClaims(t)).toBe(t)
  })
  it('leaves text alone if cutting would empty it', () => {
    expect(dropNoCauseClaims('Nothing in the data explains the move.')).toBe('Nothing in the data explains the move.')
  })
})

describe('write: likely results', () => {
  it('scrubs "nothing explains it" from the cards and read when a result is kept', async () => {
    const kept = [sig('toward_away', 'line_move', 'Line moved toward GB'), sig('toward_away', 'result', 'GB beat DET')]
    const out = await write(facts(), kept, pull(0, 1), teams, { create: async () => ({
      content: [{ type: 'text', text: JSON.stringify({ cards: [
        { title: 'Line moved toward GB', detail: 'The line moved toward GB, and nothing in the data explains it.' },
        { title: 'GB beat DET', detail: 'GB covered, which likely helped.' },
      ], read: 'The line moved toward GB. The move itself has no other explanation in the data.' }) }],
      stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 },
    }) as never })
    expect(out.usedFallback).toBe(false)
    expect(out.text.cards[0].detail).toBe('The line moved toward GB.')
    expect(out.text.read).toBe('The line moved toward GB.')
  })
  it('leaves "nothing explains it" alone when no result is kept', async () => {
    const kept = [sig('toward_away', 'line_move', 'Line moved toward GB')]
    const out = await write(facts(), kept, pull(0, 0), teams, { create: async () => ({
      content: [{ type: 'text', text: JSON.stringify({ cards: [{ title: 'Line moved toward GB', detail: 'The line moved toward GB, and nothing in the data explains it.' }], read: 'The line moved.' }) }],
      stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 },
    }) as never })
    expect(out.text.cards[0].detail).toBe('The line moved toward GB, and nothing in the data explains it.')
  })
})

describe('write: line formatting', () => {
  it('gives the writer each line from the favorite’s side, never raw home numbers', async () => {
    let sent: { system: string; messages: { content: string }[] } | undefined
    const client = { create: async (req: never) => { sent = req; return { content: [{ type: 'text', text: '{}' }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } } as never } }
    await write(facts({ market: 9.5, opened: { spread: 7.5, at: null }, pool: null }), [sig('toward_away', 'line_move', 'Line moved')], pull(0, 1), { home: 'PHI', away: 'SEA' }, client)
    const input = JSON.parse(sent!.messages[0].content)
    expect(input.market_line).toBe('SEA −9.5')
    expect(input.opening_line).toBe('SEA −7.5')
    expect(input.pool_line).toBeNull()
    expect(input).not.toHaveProperty('market_home_line')
    expect(sent!.system).toMatch(/exactly as given in market_line/)
  })

  it('tells the writer when the line landed on a key number instead of crossing it', async () => {
    let sent: { messages: { content: string }[] } | undefined
    const client = { create: async (req: never) => { sent = req; return { content: [{ type: 'text', text: '{}' }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } } as never } }
    await write(facts({ market: 10, opened: { spread: 7.5, at: null }, pool: null, crossed: [10] }), [sig('toward_away', 'line_move', 'Line moved')], pull(0, 1), { home: 'PHI', away: 'SEA' }, client)
    const input = JSON.parse(sent!.messages[0].content)
    expect(input.key_numbers).toBe('onto the key number 10')
    expect(input).not.toHaveProperty('key_numbers_crossed')
  })
})

describe('dropNoCauseClaims: never leaves a fragment', () => {
  it('drops the whole sentence when the claim is not a comma clause', () => {
    expect(dropNoCauseClaims('The early easing and partial reversal have no cause in the data. All books agree.')).toBe('All books agree.')
  })
  it('cuts "without a clear cause in the data" and "no stated cause"', () => {
    expect(dropNoCauseClaims('The line settled at LAR -6 without a clear cause in the data.')).toBe('The line settled at LAR -6.')
    expect(dropNoCauseClaims('The move itself has no stated cause in the data. Six books agree.')).toBe('Six books agree.')
  })
})

describe('write: a card that is only a no-cause claim', () => {
  it('is replaced by where the line opened and sits now', async () => {
    const kept = [sig('toward_away', 'line_move', 'Line moved'), sig('toward_away', 'result', 'GB beat DET')]
    const out = await write(facts(), kept, pull(0, 1), teams, { create: async () => ({
      content: [{ type: 'text', text: JSON.stringify({ cards: [
        { title: 'Line moved', detail: 'Nothing in the data explains this move, which took the line from SF −2 to SF −3.5.' },
        { title: 'GB beat DET', detail: 'GB covered, which likely helped.' },
      ], read: 'The line moved.' }) }],
      stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 },
    }) as never })
    expect(out.text.cards[0].detail).toBe('Vegas opened SF −2 and now has SF −3.5.')
  })
})
