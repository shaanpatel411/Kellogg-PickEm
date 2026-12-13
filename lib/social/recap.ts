// Templated league-chat posts from Pick'Em Bot (Super Bob's lines-published,
// week-final and weekly-recap cards), written from the week's numbers.
import { spreadText } from '@/lib/league/format'

const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const word = (n: number) => (n < 10 ? NUM[n] : String(n))
const rec = (w: number, l: number, p: number) => `${w}-${l}${p ? `-${p}` : ''}`
const list = (names: string[]) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`)

export function linesPublishedPost(weekNumber: number, gameCount: number) {
  return { kind: 'lines_published' as const, body: `Lines are live for Week ${weekNumber} — ${gameCount} games are open for picks.` }
}

export function weekFinalPost(w: { weekNumber: number; poolW: number; poolL: number; poolP: number; perfects: number; winless: number }) {
  return {
    kind: 'week_final' as const,
    body: `Week ${w.weekNumber} is in the books.`,
    payload: { poolRecord: `${w.poolW}–${w.poolL}${w.poolP ? `–${w.poolP}` : ''}`, perfects: w.perfects, winless: w.winless },
  }
}

export interface RecapInput {
  weekNumber: number
  winners: { name: string; w: number; l: number; p: number; guess: number | null; off: number | null }[]
  perfects: number
  disasters: number
  mostBacked: { team: string; spread: number | null; takers: number; total: number; result: 'win' | 'loss' | 'push'; opponent: string; score: string } | null
  bestCall: { team: string; spread: number | null; takers: number; total: number; names: string[] } | null
}

export function weeklyRecapPost(r: RecapInput) {
  const mb = r.mostBacked
  const title = !mb ? `Week ${r.weekNumber}: in the books`
    : mb.result === 'loss' ? `Week ${r.weekNumber}: the ${mb.team} pile-on went nowhere`
    : mb.result === 'win' ? `Week ${r.weekNumber}: the chalk finally paid off`
    : `Week ${r.weekNumber}: a push nobody saw coming`

  const paras: string[] = []
  if (r.winners.length === 1) {
    const x = r.winners[0]
    const lead = r.perfects === 0 ? 'Nobody went 5-0 this week, so ' : ''
    const tb = x.off !== null ? `, closest on the tiebreaker after being off by ${x.off}` : ''
    const opener = `${lead}${x.name} takes it with a ${rec(x.w, x.l, x.p)} card${tb}.`
    paras.push(opener.charAt(0).toUpperCase() + opener.slice(1))
  } else if (r.winners.length > 1) {
    const x = r.winners[0]
    paras.push(`${list(r.winners.map(w => w.name))} split the week at ${rec(x.w, x.l, x.p)}.`)
  }
  const tally: string[] = []
  if (r.perfects > 0) tally.push(`${r.perfects} ${r.perfects === 1 ? 'card' : 'cards'} went 5-0.`)
  if (r.disasters > 0) tally.push(`${r.disasters} ${r.disasters === 1 ? 'card' : 'cards'} went 0-5.`)
  if (tally.length) paras[paras.length - 1] = `${paras[paras.length - 1] ?? ''} ${tally.join(' ')}`.trim()

  if (mb) {
    const verb = mb.result === 'win' ? 'it covered' : mb.result === 'loss' ? 'it lost' : 'it pushed'
    paras.push(`${mb.takers} of ${mb.total} of us took ${mb.team} ${spreadText(mb.spread)} against ${mb.opponent} and ${verb} ${mb.score}.`)
  }
  if (r.bestCall && r.bestCall.names.length > 0) {
    const b = r.bestCall
    const only = b.takers === 1 ? `the only one of ${b.total}` : `the only ${word(b.takers)} of ${b.total}`
    const extra = b.takers - b.names.length
    const who = extra > 0 ? list([...b.names, `${extra} ${extra === 1 ? 'other' : 'others'}`]) : list(b.names)
    paras.push(`${who} saw it coming. ${b.takers === 1 ? 'They were' : 'They were'} ${only} on ${b.team} ${spreadText(b.spread)}, and it covered.`)
  }
  return { kind: 'weekly_recap' as const, title, body: paras.join('\n\n') }
}
