// Cheap, deterministic change detection. This is the layer that decides
// WHETHER the agent runs; the agent only explains WHY. Swapping this layer
// for a real-time odds feed would not change the agent at all.
import type { OddsApiEvent } from '@/lib/odds-api/types'
import type { ReportInputs, Trigger } from './types'

export const KEY_NUMBERS = [3, 7, 10]
export const MOVE_THRESHOLD = 0.5
export const AGREE_WINDOW = 0.5
export const STALE_MS = 24 * 3600_000

export function median(xs: number[]): number | null {
  if (xs.length === 0) return null
  const s = [...xs].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

export function marketOf(spreads: number[]): { market: number | null; booksAgree: number; books: number } {
  if (spreads.length < 2) return { market: null, booksAgree: 0, books: spreads.length }
  const market = median(spreads)!
  return { market, booksAgree: spreads.filter(s => Math.abs(s - market) <= AGREE_WINDOW).length, books: spreads.length }
}

/** Key numbers (by absolute value) the line passed through or landed on going from → to. */
export function crossedKeys(from: number, to: number): number[] {
  return KEY_NUMBERS.filter(k =>
    [k, -k].some(p => (from - p) * (to - p) < 0 || (to === p && from !== p)),
  )
}

export function bookSpreads(event: OddsApiEvent): { book: string; home_spread: number }[] {
  const out: { book: string; home_spread: number }[] = []
  for (const b of event.bookmakers) {
    const home = b.markets.find(m => m.key === 'spreads')?.outcomes.find(o => o.name === event.home_team)
    if (typeof home?.point === 'number') out.push({ book: b.key, home_spread: home.point })
  }
  return out
}

export function detectTriggers(a: {
  now: Date
  report: { updated_at: string; inputs: ReportInputs } | null
  market: number | null
  injuries: Record<string, string>
  newsIds: string[]
}): Trigger[] {
  if (!a.report) return ['new_game']
  const prev = a.report.inputs
  const out: Trigger[] = []

  if (a.market !== null) {
    if (prev.market === null) out.push('line_move')
    else if (Math.abs(a.market - prev.market) >= MOVE_THRESHOLD || crossedKeys(prev.market, a.market).length > 0) out.push('line_move')
  }
  const prevInj = prev.injuries ?? {}
  const keys = new Set([...Object.keys(prevInj), ...Object.keys(a.injuries)])
  if ([...keys].some(k => prevInj[k] !== a.injuries[k])) out.push('injury_change')
  const seen = new Set(prev.newsIds ?? [])
  if (a.newsIds.some(id => !seen.has(id))) out.push('news')

  if (out.length === 0 && a.now.getTime() - new Date(a.report.updated_at).getTime() > STALE_MS) out.push('stale')
  return out
}
