'use client'
// My Season, bottom half: rank trajectory, the chase, how you got here,
// superlatives, your people, head to head (Super Bob `oC`, `oS`, `oR`, `oM`,
// `oD`, `oP`).
import { useMemo, useState } from 'react'
import { theme } from '@/lib/ui/theme'
import { Avatar } from '@/components/ui/Avatar'
import { Sheet } from '@/components/ui/Sheet'
import { useLeague, playerName } from '@/lib/league/LeagueContext'
import { headToHead, type WLP } from '@/lib/league/mySeason'
import { spreadText } from '@/lib/league/format'
import type { SeasonPick, StandingRow } from '@/lib/league/season'
import type { WeekRec } from '@/lib/league/useMySeason'
import { SectionHeader, Group, Tile, StatTile, ordinal, fmt1, signed } from './kit'

export function RankChart({ points, entrants, paidPlaces }: { points: { weekNumber: number; rank: number }[]; entrants: number; paidPlaces: number }) {
  const W = 320, H = 120, padL = 22, padR = 26, padT = 10, padB = 18
  const x = (i: number) => padL + (points.length > 1 ? (i / (points.length - 1)) * (W - padL - padR) : 0)
  const y = (rank: number) => padT + ((rank - 1) / Math.max(1, entrants - 1)) * (H - padT - padB)
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.rank).toFixed(1)}`).join(' ')
  const area = `${path} L${x(points.length - 1)},${H - padB} L${x(0)},${H - padB} Z`
  const last = points[points.length - 1]
  const best = points.reduce((b, p) => (p.rank < b.rank ? p : b), points[0])
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Rank by week, now ${ordinal(last.rank)}`}>
        <rect x={padL} y={padT - 4} width={W - padL - padR} height={y(paidPlaces) - padT + 4} fill={`${theme.green}1F`} />
        <text x={padL + 4} y={padT + 4} fontSize="7" fontWeight="800" fill={theme.green}>PAID · TOP {paidPlaces}</text>
        <line x1={padL} x2={W - padR} y1={y(paidPlaces)} y2={y(paidPlaces)} stroke={theme.green} strokeDasharray="3 3" strokeWidth="0.8" />
        <text x={2} y={y(paidPlaces) + 3} fontSize="7" fill={theme.labelSecondary}>{paidPlaces}</text>
        <text x={2} y={H - padB + 3} fontSize="7" fill={theme.labelSecondary}>{entrants}</text>
        <path d={area} fill={`${theme.accent}14`} />
        <path d={path} fill="none" stroke={theme.accent} strokeWidth="1.6" strokeLinejoin="round" />
        {points.map((p, i) => <circle key={p.weekNumber} cx={x(i)} cy={y(p.rank)} r={i === points.length - 1 ? 3.2 : 2} fill={i === points.length - 1 ? theme.accent : '#FFF'} stroke={theme.accent} strokeWidth="1" />)}
        <text x={x(points.length - 1)} y={y(last.rank) - 6} fontSize="8" fontWeight="800" fill={theme.accent} textAnchor="middle">{ordinal(last.rank)}</text>
        {[0, Math.floor((points.length - 1) / 2), points.length - 1].filter((v, i, a) => a.indexOf(v) === i).map(i => (
          <text key={i} x={x(i)} y={H - 4} fontSize="7" fill={theme.labelSecondary} textAnchor="middle">Wk {points[i].weekNumber}</text>
        ))}
      </svg>
      <div style={{ fontSize: 10.5, color: theme.labelSecondary, marginTop: 4 }}>
        Best {ordinal(best.rank)} (Wk {best.weekNumber}) · {last.rank <= paidPlaces ? 'in the paid band' : `${last.rank - paidPlaces} spots from the paid band`}
      </div>
    </>
  )
}

type ChaseInfo = NonNullable<ReturnType<typeof import('@/lib/league/mySeason').chase>>

export function Chase({ chase, sim }: { chase: ChaseInfo; sim: { cashPct: number; likelyFinish: number | null } | null }) {
  const max = Math.max(chase.leader.points, 1)
  const pos = (v: number) => `${Math.min(100, (v / max) * 100)}%`
  const cash = sim ? (sim.cashPct < 1 ? '<1%' : sim.cashPct > 99 ? '>99%' : `${Math.round(sim.cashPct)}%`) : '—'
  return (
    <>
      <SectionHeader title="The chase" meta={`${chase.weeksLeft} weeks left`} />
      <Group>
        <Tile style={{ padding: 12 }}>
          <div style={{ position: 'relative', height: 6, borderRadius: 3, background: theme.fillSecondary, margin: '8px 0 14px' }}>
            <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: pos(chase.me.points), borderRadius: 3, background: theme.red }} />
            <div style={{ position: 'absolute', left: pos(chase.me.points), top: '50%', width: 12, height: 12, borderRadius: 6, background: theme.red, border: '2px solid #FFF', transform: 'translate(-50%,-50%)' }} />
            <div style={{ position: 'absolute', left: pos(chase.paidLine.points), top: -4, width: 2, height: 14, background: theme.green }} />
            <div style={{ position: 'absolute', right: 0, top: -4, width: 2, height: 14, background: theme.yellow }} />
          </div>
          <div style={{ display: 'flex' }}>
            {[['You', theme.red, chase.me.points, chase.me.rank], ['Paid line', theme.green, chase.paidLine.points, chase.paidLine.rank], ['1st place', theme.yellow, chase.leader.points, null]].map(([l, c, v, r], i) => (
              <div key={l as string} style={{ flex: 1, paddingLeft: i ? 10 : 0, borderLeft: i ? `1px solid ${theme.separator}` : 'none' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10.5, color: theme.labelSecondary }}><span style={{ width: 6, height: 6, borderRadius: 3, background: c as string }} />{l}</div>
                <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>{fmt1(v as number)}</div>
                {r ? <div style={{ fontSize: 10, color: theme.labelSecondary }}>{ordinal(r as number)}</div> : null}
              </div>
            ))}
          </div>
        </Tile>
        {chase.kind === 'chasing' && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <div style={{ flex: 1 }}>
              <StatTile chip="Needed from here" chipColor={theme.red} value={<>{fmt1(Math.round(chase.neededPerWeek * 10) / 10)}<span style={{ fontSize: 12, color: theme.labelSecondary }}> /wk</span></>}
                caption={chase.spoiler ? 'Spoiler season. Ruin someone’s week.' : 'to catch the paid line'} />
            </div>
            {chase.spoiler && (
              <div style={{ flex: 1 }}>
                <StatTile chip="New goal" chipColor={theme.purple} value="Top half" caption={`${fmt1(Math.round(chase.topHalfPerWeek * 10) / 10)} /wk gets you there`} />
              </div>
            )}
          </div>
        )}
        <Tile last style={{ display: 'flex', padding: '10px 12px' }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 9.5, fontWeight: 700, color: theme.labelSecondary, letterSpacing: '0.05em' }}>CHANCE TO CASH</div>
            <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>{cash}</div>
          </div>
          <div style={{ flex: 1, borderLeft: `1px solid ${theme.separator}`, paddingLeft: 12 }}>
            <div style={{ fontSize: 9.5, fontWeight: 700, color: theme.labelSecondary, letterSpacing: '0.05em' }}>LIKELY FINISH</div>
            <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>{sim?.likelyFinish ? ordinal(sim.likelyFinish) : '—'}</div>
          </div>
        </Tile>
      </Group>
    </>
  )
}

const rec = (r: WLP) => `${r.w}-${r.l}${r.p ? `-${r.p}` : ''}`

export function SkillLuck({ luck }: { luck: { hookWon: number; hookLost: number; avgCover: number; withCrowd: WLP; againstCrowd: WLP; edits: { weeks: number; delta: number } } }) {
  const net = luck.hookWon - luck.hookLost
  return (
    <>
      <SectionHeader title="How you got here" meta="skill vs luck" />
      <Group style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <StatTile chip="Hook luck" chipColor={theme.orange} value={signed(net)} caption={`${luck.hookWon} won · ${luck.hookLost} lost by a point or less`} />
        <StatTile chip="Cover margin" chipColor={theme.green} value={signed(Math.round(luck.avgCover * 10) / 10)} caption="avg pts past the number" />
        <StatTile chip="With crowd" chipColor={theme.teal} value={rec(luck.withCrowd)} caption={`Against it: ${rec(luck.againstCrowd)}`} />
        <StatTile chip="Your edits" chipColor={theme.purple} value={luck.edits.weeks === 0 ? 'None' : luck.edits.delta === 0 ? 'Even' : signed(luck.edits.delta)}
          caption={luck.edits.weeks === 0 ? 'never changed a card' : `${luck.edits.weeks} ${luck.edits.weeks === 1 ? 'week' : 'weeks'} edited · ${luck.edits.delta === 0 ? 'same points' : luck.edits.delta > 0 ? 'edits helped' : 'edits cost you'}`} />
      </Group>
    </>
  )
}

export function Superlatives({ recs, streak, bestCall, weekNumberOf }: {
  recs: WeekRec[]; streak: { current: number; best: number }
  bestCall: { team: string; spread: number | null; weekId: string; takers: number } | null
  weekNumberOf: (weekId: string) => number
}) {
  const best = [...recs].sort((a, b) => b.points - a.points || (a.rank ?? 999) - (b.rank ?? 999))[0]
  const worst = [...recs].sort((a, b) => a.points - b.points || (b.rank ?? 0) - (a.rank ?? 0))[0]
  const tb = recs.filter(r => r.tbOff !== null)
  const tbAvg = tb.length ? Math.round(tb.reduce((s, r) => s + r.tbOff!, 0) / tb.length) : null
  const tbBest = tb.length ? tb.reduce((b, r) => (r.tbOff! < b.tbOff! ? r : b)) : null
  return (
    <>
      <SectionHeader title="Superlatives" meta="your season" />
      <Group style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <StatTile chip="Best week" chipColor={theme.green} value={best ? `${best.w}-${best.l}${best.p ? `-${best.p}` : ''}` : '—'} caption={best ? `Week ${best.weekNumber}${best.rank ? ` · ${ordinal(best.rank)} that week` : ''}` : ''} />
        <StatTile chip="Worst week" chipColor={theme.red} value={worst ? `${worst.w}-${worst.l}${worst.p ? `-${worst.p}` : ''}` : '—'} caption={worst ? `Week ${worst.weekNumber}${worst.rank ? ` · ${ordinal(worst.rank)} that week` : ''}` : ''} />
        <StatTile chip="Pick streak" chipColor={theme.teal} value={streak.current} caption={streak.current === 1 ? 'straight cover' : 'straight covers'} />
        <StatTile chip="Best streak" chipColor={theme.purple} value={streak.best} caption="covers in a row" />
        <StatTile chip="TB miss" chipColor={theme.orange} value={tbAvg ?? '—'} caption={tbBest ? `avg · best ±${tbBest.tbOff} (Wk ${tbBest.weekNumber})` : 'no tiebreakers yet'} />
        <StatTile chip="Best call" chipColor={theme.gold} value={bestCall ? `${bestCall.team} ${spreadText(bestCall.spread)}` : '—'} caption={bestCall ? `Wk ${weekNumberOf(bestCall.weekId)} · only ${bestCall.takers} took it` : 'no winners yet'} />
      </Group>
    </>
  )
}

export function YourPeople({ people, rows, me, gradedPicks }: {
  people: { twin: { userId: string; same: number } | null; nemesis: { userId: string; opposite: number; youWon: number } | null }
  rows: StandingRow[]; me: string; gradedPicks: SeasonPick[]
}) {
  const { players } = useLeague()
  const recOf = (id: string) => { const r = rows.find(x => x.userId === id); return r ? `${r.wins}-${r.losses}${r.pushes ? `-${r.pushes}` : ''}` : '' }
  // Your record on the picks you did NOT share with your twin.
  const otherRec = (() => {
    if (!people.twin) return ''
    const twinSide = new Set(gradedPicks.filter(p => p.user_id === people.twin!.userId).map(p => `${p.game_id}:${p.picked_team}`))
    const r = { w: 0, l: 0, p: 0 }
    for (const p of gradedPicks) {
      if (p.user_id !== me || twinSide.has(`${p.game_id}:${p.picked_team}`)) continue
      if (p.result === 'win') r.w++; else if (p.result === 'loss') r.l++; else if (p.result === 'push') r.p++
    }
    return `${r.w}-${r.l}${r.p ? `-${r.p}` : ''}`
  })()
  const item = (id: string, tag: string, tagColor: string, line1: string, line2: string) => {
    const p = players.get(id)
    return (
      <Tile key={tag} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px' }}>
        <Avatar name={playerName(p)} color={p?.avatar_color ?? theme.ash} size={36} />
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 14, fontWeight: 700 }}>{playerName(p)}</span>
            <span style={{ fontSize: 9.5, fontWeight: 800, color: tagColor, background: `${tagColor}1F`, padding: '2px 6px', borderRadius: 5, letterSpacing: '0.05em' }}>{tag}</span>
          </div>
          <div style={{ fontSize: 11, color: theme.labelSecondary, marginTop: 1 }}>{line1}</div>
          <div style={{ fontSize: 11.5, fontWeight: 600, marginTop: 1 }}>{line2}</div>
        </div>
      </Tile>
    )
  }
  if (!people.twin && !people.nemesis) return null
  return (
    <>
      <SectionHeader title="Your people" meta="found from your picks" />
      <Group>
        {people.twin && item(people.twin.userId, 'YOUR TWIN', theme.accent, `Same pick ${people.twin.same} times · they’re ${recOf(people.twin.userId)}`, `You went ${otherRec} on your other picks`)}
        {people.nemesis && item(people.nemesis.userId, 'YOUR NEMESIS', theme.red, `Opposite sides ${people.nemesis.opposite} times · they’re ${recOf(people.nemesis.userId)}`, `You won ${people.nemesis.youWon} of those ${people.nemesis.opposite}`)}
      </Group>
    </>
  )
}

export function HeadToHead({ me, rows, picks }: { me: string; rows: StandingRow[]; picks: SeasonPick[] }) {
  const { players } = useLeague()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [them, setThem] = useState<string | null>(null)
  const mine = players.get(me)
  const opp = them ? players.get(them) : null
  const h = useMemo(() => (them ? headToHead(me, them, picks.filter(p => ['win', 'loss', 'push'].includes(p.result))) : null), [me, them, picks])
  const row = (id: string) => rows.find(r => r.userId === id)
  const others = [...players.values()].filter(p => p.id !== me).sort((a, b) => playerName(a).localeCompare(playerName(b)))
  return (
    <>
      <SectionHeader title="Head to head" meta="anyone in the pool" />
      <Group>
        <Tile last style={{ padding: 16, textAlign: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Avatar name={playerName(mine)} color={mine?.avatar_color ?? theme.accent} size={30} />
            <span style={{ fontSize: 11, color: theme.labelSecondary, fontWeight: 700 }}>VS</span>
            {opp ? <Avatar name={playerName(opp)} color={opp.avatar_color ?? theme.ash} size={30} />
              : <span style={{ width: 30, height: 30, borderRadius: 15, border: `1.5px dashed ${theme.labelTertiary}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: theme.labelTertiary }}>+</span>}
          </div>
          {!them || !h ? (
            <>
              <div style={{ fontSize: 15, fontWeight: 700, marginTop: 10 }}>Stack your season against anyone</div>
              <div style={{ fontSize: 12, color: theme.labelSecondary, marginTop: 4, lineHeight: 1.4 }}>Record, luck, the crowd and every pick you split — side by side.</div>
            </>
          ) : (
            <div style={{ marginTop: 12, textAlign: 'left' }}>
              {[['Record', `${row(me)?.wins ?? 0}-${row(me)?.losses ?? 0}-${row(me)?.pushes ?? 0}`, `${row(them)?.wins ?? 0}-${row(them)?.losses ?? 0}-${row(them)?.pushes ?? 0}`],
                ['Points', fmt1(row(me)?.points ?? 0), fmt1(row(them)?.points ?? 0)],
                ['Rank', row(me)?.rank ? ordinal(row(me)!.rank!) : '—', row(them)?.rank ? ordinal(row(them)!.rank!) : '—'],
              ].map(([label, a, b]) => (
                <div key={label} style={{ display: 'flex', alignItems: 'center', padding: '7px 0', borderTop: `1px solid ${theme.separator}` }}>
                  <span style={{ flex: 1, fontSize: 14, fontWeight: 700 }}>{a}</span>
                  <span style={{ fontSize: 10.5, color: theme.labelSecondary }}>{label}</span>
                  <span style={{ flex: 1, fontSize: 14, fontWeight: 700, textAlign: 'right' }}>{b}</span>
                </div>
              ))}
              <div style={{ fontSize: 12, color: theme.labelSecondary, marginTop: 8, lineHeight: 1.5 }}>
                Same side {h.same} times ({h.sameRec.w}-{h.sameRec.l}{h.sameRec.p ? `-${h.sameRec.p}` : ''} together). Opposite sides {h.split} times — you won {h.splitWonByMe}, {playerName(opp ?? undefined)} won {h.splitWonByThem}.
              </div>
            </div>
          )}
          <button onClick={() => setPickerOpen(true)} style={{ marginTop: 12, padding: '9px 16px', borderRadius: 10, border: 'none', background: `${theme.accent}1A`, color: theme.accent, fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            {them ? 'Choose someone else' : 'Choose a player'}
          </button>
        </Tile>
      </Group>
      <Sheet open={pickerOpen} onClose={() => setPickerOpen(false)} title="Choose a player">
        {others.map(p => (
          <button key={p.id} onClick={() => { setThem(p.id); setPickerOpen(false) }} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', border: 'none', background: them === p.id ? theme.accentSoft : 'transparent', borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
            <Avatar name={playerName(p)} color={p.avatar_color ?? theme.ash} size={26} />
            <span style={{ fontSize: 14 }}>{playerName(p)}</span>
          </button>
        ))}
      </Sheet>
    </>
  )
}
