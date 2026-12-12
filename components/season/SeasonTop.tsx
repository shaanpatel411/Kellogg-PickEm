'use client'
// My Season, top half: season hero, last-5 strip, week by week, your teams,
// splits (Super Bob `ok`, `ow`, `oV`, `o3`, `oq`).
import { useState } from 'react'
import { theme } from '@/lib/ui/theme'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { ChevronDown } from '@/components/ui/Icons'
import { heroPill, seasonHeroStyle, type WLP } from '@/lib/league/mySeason'
import { spreadText, teamSpread } from '@/lib/league/format'
import type { WeekRec } from '@/lib/league/useMySeason'
import type { StandingRow } from '@/lib/league/season'
import { SectionHeader, Group, Tile, RecordChip, ShowAll, ordinal, fmt1, TILE_BG } from './kit'

const TS = '0 1px 6px rgba(0,0,0,0.5)'

export function SeasonHero({ me, entrants, weekRecs, trajectory, chase }: {
  me: StandingRow; entrants: number; weekRecs: WeekRec[]
  trajectory: { weekNumber: number; rank: number }[]
  chase: { kind: string; cushion: number; toMoney: number; toFirst: number } | null
}) {
  const style = seasonHeroStyle(me.wins, me.losses, weekRecs.length)
  const pill = heroPill(weekRecs.slice(-2).map(r => r.w))
  const rank = me.rank
  const delta = trajectory.length > 1 ? trajectory[trajectory.length - 2].rank - trajectory[trajectory.length - 1].rank : null
  const top = rank && entrants ? Math.round((rank / entrants) * 100) : null
  const decided = me.wins + me.losses
  const tiles = !chase ? [] : chase.kind === 'leading' ? [{ v: chase.cushion, l: 'Lead over 2nd' }]
    : chase.kind === 'inMoney' ? [{ v: chase.cushion, l: 'Above the cut' }, { v: chase.toFirst, l: 'To 1st' }]
    : [{ v: chase.toMoney, l: 'To the money' }, { v: chase.toFirst, l: 'To 1st' }]
  return (
    <div style={{ borderRadius: 16, overflow: 'hidden', boxShadow: theme.tileShadow, marginBottom: 8, position: 'relative', background: style.gradient, color: '#FFF', padding: '14px 14px 12px' }}>
      <div aria-hidden style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse at 26% 30%, transparent 30%, ${style.vignette} 96%)`, pointerEvents: 'none' }} />
      <div aria-hidden style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(circle at center, rgba(0,0,0,0.55) 0.7px, transparent 1.5px)', backgroundSize: '5px 5px', opacity: 0.18, mixBlendMode: 'multiply', pointerEvents: 'none' }} />
      <div style={{ position: 'relative' }}>
        <span style={{ display: 'inline-block', background: style.pillBg, color: style.pillColor, padding: '3px 10px', borderRadius: 999, fontSize: 10, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase' }}>{pill}</span>
        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.8)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700, marginTop: 12, textShadow: TS }}>Season rank</div>
        <div style={{ marginTop: 2, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 36, fontWeight: 800, letterSpacing: '-1px', lineHeight: 1, textShadow: '0 2px 12px rgba(0,0,0,0.55)' }}>{rank ? ordinal(rank) : '—'}</span>
              {delta !== null && delta !== 0 && (
                <span style={{ padding: '3px 9px', borderRadius: 999, fontSize: 11, fontWeight: 800, background: 'rgba(0,0,0,0.30)', color: delta > 0 ? '#4AE071' : '#FF7A7A', border: `1px solid ${delta > 0 ? 'rgba(48,209,88,0.5)' : 'rgba(255,69,58,0.5)'}` }}>
                  {delta > 0 ? '▲' : '▼'} {Math.abs(delta)}
                </span>
              )}
            </div>
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.8)', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', marginTop: 6, textShadow: TS }}>
              of {entrants}{top !== null ? ` · top ${top}%` : ''}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.5px', textShadow: '0 2px 12px rgba(0,0,0,0.55)' }}>
              <span style={{ color: me.wins > 0 ? '#4AE071' : '#FFF' }}>{me.wins}</span>
              <span style={{ color: 'rgba(255,255,255,0.4)' }}>–</span>
              <span style={{ color: me.losses > 0 ? '#FF7A7A' : '#FFF' }}>{me.losses}</span>
              <span style={{ color: 'rgba(255,255,255,0.4)' }}>–</span>
              <span style={{ color: '#F5C26B' }}>{me.pushes}</span>
            </div>
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.8)', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', marginTop: 4, textShadow: TS }}>
              {fmt1(me.points)} pts · {decided ? Math.round((me.wins / decided) * 100) : 0}% win
            </div>
          </div>
        </div>
        {tiles.length > 0 && (
          <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
            {tiles.map(t => (
              <div key={t.l} style={{ flex: 1, background: 'rgba(0,0,0,0.22)', borderRadius: 10, padding: '8px 10px' }}>
                <div style={{ fontSize: 15, fontWeight: 800 }}>{fmt1(t.v)}</div>
                <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.8)' }}>{t.l}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

const recColor = (w: number, l: number) => (w > l ? theme.green : l > w ? theme.red : theme.orange)

export function RecentStrip({ recs, required }: { recs: WeekRec[]; required: number }) {
  return (
    <>
      <div style={{ display: 'flex', gap: 6 }}>
        {recs.map(r => (
          <div key={r.weekId} style={{ flex: 1, minWidth: 0, background: TILE_BG, borderRadius: 12, boxShadow: theme.tileShadow, padding: '8px 4px 9px', textAlign: 'center' }}>
            <div style={{ fontSize: 9.5, fontWeight: 700, color: theme.labelSecondary, letterSpacing: '0.04em' }}>WK {r.weekNumber}</div>
            <div style={{ fontSize: 14, fontWeight: 800, color: recColor(r.w, r.l), marginTop: 2 }}>{r.w}-{r.l}{r.p ? `-${r.p}` : ''}</div>
            <div style={{ position: 'relative', display: 'flex', justifyContent: 'center', gap: 2, marginTop: 6 }}>
              {Array.from({ length: required }).map((_, i) => (
                <span key={i} style={{ width: 5, height: 5, borderRadius: 1.5, background: i < r.w ? theme.orange : i < r.w + r.p ? '#F5C26B' : theme.fillPrimary }} />
              ))}
              <span title="Pool average" style={{ position: 'absolute', top: -2, bottom: -2, width: 1.5, background: theme.accent, left: `calc(50% - ${required * 3.5}px + ${Math.min(required, r.poolAvg) * 7}px)` }} />
            </div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 10.5, color: theme.labelSecondary, marginTop: 8, display: 'flex', alignItems: 'center', gap: 6, paddingLeft: 4 }}>
        <span style={{ width: 1.5, height: 10, background: theme.accent, display: 'inline-block' }} /> Pool’s average that week
      </div>
    </>
  )
}

export function WeekByWeek({ recs }: { recs: WeekRec[] }) {
  const [open, setOpen] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  const list = [...recs].reverse()
  const shown = all ? list : list.slice(0, 3)
  return (
    <>
      <SectionHeader title="Week by week" meta={`${recs.length} graded`} />
      <Group>
        {shown.map(r => {
          const expanded = open === r.weekId
          return (
            <Tile key={r.weekId}>
              <button onClick={() => setOpen(expanded ? null : r.weekId)} aria-expanded={expanded} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '12px 12px', background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>
                <span style={{ flex: 1, textAlign: 'left', fontSize: 15, fontWeight: 700, color: theme.label }}>Week {r.weekNumber}</span>
                <RecordChip w={r.w} l={r.l} p={r.p} />
                <ChevronDown size={14} strokeWidth={2.5} color={theme.labelTertiary} style={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform .25s' }} />
              </button>
              {expanded && (
                <div style={{ padding: '0 12px 12px', animation: 'fadeIn .25s ease' }}>
                  <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                    {[[r.rank ? ordinal(r.rank) : '—', `of ${r.entrants}`], [`${fmt1(r.poolAvg)} pts`, 'avg entrant'], [r.tbOff !== null ? `Off by ${r.tbOff}` : '—', r.tbGuess !== null ? `TB guess ${r.tbGuess}` : 'No TB guess']].map(([a, b]) => (
                      <div key={b} style={{ flex: 1, background: theme.bgSecondary, borderRadius: 10, padding: '8px 10px' }}>
                        <div style={{ fontSize: 14, fontWeight: 800 }}>{a}</div>
                        <div style={{ fontSize: 10, color: theme.labelSecondary }}>{b}</div>
                      </div>
                    ))}
                  </div>
                  {r.picks.length === 0 && <div style={{ fontSize: 12, color: theme.labelSecondary, padding: '6px 2px' }}>No picks submitted — all counted as losses.</div>}
                  {r.picks.map(({ pick, game, sharePct }) => {
                    const res = pick.result
                    const tag = res === 'win' ? ['COVERED', theme.green] : res === 'loss' ? ['LOST', theme.red] : res === 'push' ? ['PUSH', theme.orange] : null
                    return (
                      <div key={pick.game_id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 2px', borderTop: `1px solid ${theme.separator}` }}>
                        <TeamLogo code={pick.picked_team} size={20} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 700 }}>{pick.picked_team} <span style={{ fontWeight: 500, color: theme.labelSecondary }}>{spreadText(teamSpread(game, pick.picked_team))} · {game.away_team} @ {game.home_team}</span></div>
                          <div style={{ fontSize: 10.5, color: theme.labelSecondary }}>{game.away_score}–{game.home_score} FINAL · {sharePct}% of the pool took {pick.picked_team}</div>
                        </div>
                        {tag && <span style={{ fontSize: 9.5, fontWeight: 800, color: tag[1], background: `${tag[1]}1F`, padding: '3px 7px', borderRadius: 6 }}>{tag[0]}</span>}
                      </div>
                    )
                  })}
                </div>
              )}
            </Tile>
          )
        })}
        {recs.length > 3 && <ShowAll label={all ? 'Show fewer' : `Show all ${recs.length} weeks`} onClick={() => setAll(v => !v)} />}
      </Group>
    </>
  )
}

type TeamRow = WLP & { team: string; count: number }

export function YourTeams({ backed, faded }: { backed: TeamRow[]; faded: TeamRow[] }) {
  const [mode, setMode] = useState<'backed' | 'faded'>('backed')
  const [sort, setSort] = useState<'most' | 'best' | 'worst'>('most')
  const [all, setAll] = useState(false)
  const base = mode === 'backed' ? backed : faded
  const rate = (t: TeamRow) => (t.w + t.l ? t.w / (t.w + t.l) : 0.5)
  const list = [...base].sort((a, b) => sort === 'most' ? b.count - a.count : sort === 'best' ? rate(b) - rate(a) || b.count - a.count : rate(a) - rate(b) || b.count - a.count)
  const max = Math.max(1, ...base.map(t => t.count))
  const shown = all ? list : list.slice(0, 3)
  return (
    <>
      <SectionHeader title="Your teams" right={
        <select value={sort} onChange={e => setSort(e.target.value as typeof sort)} aria-label="Sort teams" style={{ border: 'none', background: 'transparent', fontSize: 12.5, fontWeight: 600, color: theme.labelSecondary, fontFamily: 'inherit', cursor: 'pointer' }}>
          <option value="most">Most picked</option><option value="best">Best record</option><option value="worst">Worst record</option>
        </select>
      } />
      <Group>
        <div style={{ marginBottom: 8 }}>
          <SegmentedControl options={[{ id: 'backed', label: 'Backed' }, { id: 'faded', label: 'Faded' }]} value={mode} onChange={setMode} />
        </div>
        {shown.map(t => {
          const c = t.w > t.l ? theme.green : t.l > t.w ? theme.red : theme.orange
          return (
            <Tile key={t.team} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px' }}>
              <span style={{ width: 30, height: 30, borderRadius: 15, background: theme.bgSecondary, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><TeamLogo code={t.team} size={22} /></span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 800 }}>{t.team} <span style={{ fontSize: 11, fontWeight: 500, color: theme.labelSecondary }}>{t.count} {t.count === 1 ? 'pick' : 'picks'}</span></div>
                <div style={{ height: 4, borderRadius: 2, background: theme.fillSecondary, marginTop: 5, overflow: 'hidden' }}>
                  <div style={{ width: `${(t.count / max) * 100}%`, height: '100%', background: c, borderRadius: 2 }} />
                </div>
              </div>
              <RecordChip w={t.w} l={t.l} p={t.p} />
            </Tile>
          )
        })}
        {list.length > 3 && <ShowAll label={all ? 'Show fewer' : `Show all ${list.length} teams`} onClick={() => setAll(v => !v)} />}
      </Group>
    </>
  )
}

export function Splits({ splits, graded }: { splits: Record<'favorites' | 'underdogs' | 'home' | 'away' | 'primetime' | 'division', WLP>; graded: number }) {
  const groups: [string, WLP][][] = [
    [['Favorites', splits.favorites], ['Underdogs', splits.underdogs]],
    [['Home', splits.home], ['Away', splits.away]],
    [['Primetime', splits.primetime], ['Division', splits.division]],
  ]
  return (
    <>
      <SectionHeader title="Splits" meta={`${graded} graded picks`} />
      <Group>
        <Tile last style={{ padding: '8px 12px' }}>
          {groups.map((g, gi) => (
            <div key={gi} style={{ borderTop: gi ? `1px solid ${theme.separator}` : 'none', padding: '4px 0' }}>
              {g.map(([label, r]) => {
                const n = r.w + r.l + r.p
                const pct = n ? (r.w + 0.5 * r.p) / n : 0
                const c = r.w > r.l ? theme.green : r.l > r.w ? theme.red : theme.orange
                return (
                  <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0' }}>
                    <span style={{ width: 78, fontSize: 12.5, fontWeight: 700 }}>{label}</span>
                    <div style={{ flex: 1, height: 4, borderRadius: 2, background: theme.fillSecondary, overflow: 'hidden' }}>
                      <div style={{ width: `${pct * 100}%`, height: '100%', background: c }} />
                    </div>
                    <RecordChip w={r.w} l={r.l} p={r.p} />
                  </div>
                )
              })}
            </div>
          ))}
        </Tile>
      </Group>
    </>
  )
}
