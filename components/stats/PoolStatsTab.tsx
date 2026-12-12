'use client'
// Super Bob's Pool Stats tab, in Kellogg purple.
import { useEffect, useMemo, useState } from 'react'
import { theme } from '@/lib/ui/theme'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Avatar } from '@/components/ui/Avatar'
import { createClient } from '@/lib/supabase/client'
import { useLeague, playerName } from '@/lib/league/LeagueContext'
import { useSeason } from '@/lib/league/SeasonContext'
import { gradedWeekIds } from '@/lib/league/season'
import { splitRecords } from '@/lib/league/mySeason'
import {
  seasonPulse, coverLeaders, coldestWhenWrong, heatMap, teamPopularity, hiveMind, contrarianIndex,
  primetimePulse, divisionBreakdown, tiebreakerOracle, badBeat, pleaseStop, editVerdicts,
} from '@/lib/league/poolStats'
import { gradePick, pointsFor } from '@/lib/grading'
import { spreadText, teamSpread } from '@/lib/league/format'
import { TEAM_SHORT_NAMES, teamColors, DIVISIONS } from '@/lib/teams'
import { StatSection, StatCard, PlayerRow, YouRow, LeaderHeader, signed1, wl } from './statKit'

const FULL: Record<string, string> = {
  ARI: 'Arizona Cardinals', ATL: 'Atlanta Falcons', BAL: 'Baltimore Ravens', BUF: 'Buffalo Bills', CAR: 'Carolina Panthers', CHI: 'Chicago Bears',
  CIN: 'Cincinnati Bengals', CLE: 'Cleveland Browns', DAL: 'Dallas Cowboys', DEN: 'Denver Broncos', DET: 'Detroit Lions', GB: 'Green Bay Packers',
  HOU: 'Houston Texans', IND: 'Indianapolis Colts', JAX: 'Jacksonville Jaguars', KC: 'Kansas City Chiefs', LV: 'Las Vegas Raiders', LAC: 'LA Chargers',
  LAR: 'LA Rams', MIA: 'Miami Dolphins', MIN: 'Minnesota Vikings', NE: 'New England Patriots', NO: 'New Orleans Saints', NYG: 'New York Giants',
  NYJ: 'New York Jets', PHI: 'Philadelphia Eagles', PIT: 'Pittsburgh Steelers', SF: 'SF 49ers', SEA: 'Seattle Seahawks', TB: 'Tampa Bay Buccaneers',
  TEN: 'Tennessee Titans', WAS: 'Washington Commanders',
}

export function PoolStatsTab() {
  const { me, players, weeks, settings } = useLeague()
  const { games, picks, entries, loading } = useSeason()
  const [edits, setEdits] = useState<{ week_id: string; user_id: string; submitted_at: string; picks: { gameId: string; pickedTeam: string }[] }[]>([])
  const required = settings?.picks_per_week ?? 5

  const graded = useMemo(() => gradedWeekIds(weeks, games), [weeks, games])
  const gradedWeeks = useMemo(() => weeks.filter(w => graded.has(w.id)).sort((a, b) => a.week_number - b.week_number), [weeks, graded])
  const latest = gradedWeeks[gradedWeeks.length - 1]
  useEffect(() => {
    if (!latest) return
    createClient().from('submission_history').select('week_id, user_id, submitted_at, picks').eq('week_id', latest.id).order('submitted_at')
      .then(({ data }) => setEdits((data ?? []) as typeof edits))
  }, [latest?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const s = useMemo(() => {
    if (loading || !latest) return null
    const fp = picks.filter(p => graded.has(p.week_id))
    const gameById = new Map(games.map(g => [g.id, g]))
    const cardPts = (card: { gameId: string; pickedTeam: string }[]) => card.reduce((acc, c) => {
      const g = gameById.get(c.gameId)
      if (!g || g.status !== 'final' || g.spread === null || g.home_score === null || g.away_score === null) return acc
      return acc + pointsFor(gradePick({ pickedTeam: c.pickedTeam, homeTeam: g.home_team, homeSpread: Number(g.spread), homeScore: g.home_score, awayScore: g.away_score }))
    }, 0)
    const byUser = new Map<string, typeof edits>()
    for (const e of edits) byUser.set(e.user_id, [...(byUser.get(e.user_id) ?? []), e])
    const editList = [...byUser.entries()].filter(([, l]) => l.length > 1).map(([userId, l]) => ({ userId, first: cardPts(l[0].picks), final: cardPts(l[l.length - 1].picks), swapped: l[l.length - 1].picks.filter(c => !l[0].picks.some(o => o.gameId === c.gameId && o.pickedTeam === c.pickedTeam)).length }))
    return {
      pulse: seasonPulse(weeks, games, fp, me),
      smart: coverLeaders(games, fp), cold: coldestWhenWrong(games, fp),
      heat: heatMap(weeks, games, fp, required),
      teams: teamPopularity(fp),
      hive: hiveMind(weeks, games, fp, { minPicks: 12, share: 0.85 }),
      contra: contrarianIndex(fp),
      chalk: splitRecords(fp.filter(p => p.user_id === me), gameById),
      poolChalk: splitRecords(fp, gameById),
      prime: primetimePulse(games, fp),
      divs: divisionBreakdown(fp, games),
      oracle: tiebreakerOracle(weeks, games, fp, entries),
      beat: badBeat([latest], games, fp), seasonBeat: badBeat(gradedWeeks, games, fp),
      stop: pleaseStop(weeks, games, fp),
      verdicts: { ...editVerdicts(editList), list: editList },
    }
  }, [loading, latest, picks, graded, games, weeks, me, required, entries, edits, gradedWeeks])

  if (!s) return <div style={{ padding: 40, textAlign: 'center', color: theme.labelSecondary, fontSize: 13 }}>{loading ? 'Loading…' : 'Stats unlock after the first graded week.'}</div>
  const name = (id: string) => playerName(players.get(id))

  return (
    <div style={{ padding: '0 16px 48px' }}>
      <SeasonPulse pulse={s.pulse} />
      <Leaders title="Smartest Pickers" meta="Avg cover margin" caption="Average margin by which their picks beat the spread. Picking a −5 favorite that wins by 20 = +15."
        rows={s.smart.map(r => ({ userId: r.userId, value: r.avg, meta: `${wl(r.w, r.l)}${r.bestWin !== null ? ` · biggest win ${signed1(r.bestWin)} vs ${r.bestVs}` : ''}` }))}
        label="#1 overall" tint={theme.green} me={me} youMeta={r => `${s.smart.find(x => x.userId === r)?.w ?? 0}-${s.smart.find(x => x.userId === r)?.l ?? 0} ATS`} heroSub={r => `avg cover · ${wl(r.w, r.l)} ATS`} raw={s.smart} />
      <Leaders title="Coldest When Wrong" meta="Avg losing margin" caption="When their picks miss, how badly? Average margin of defeat against the spread, among entrants with three or more losses."
        rows={s.cold.map(r => ({ userId: r.userId, value: r.avg, meta: `${r.losses} losses · worst ${signed1(r.worst)} on ${r.worstTeam}` }))}
        label="#1 most wrong" tint={theme.red} me={me} youMeta={r => { const x = s.cold.find(c => c.userId === r); return x ? `${x.losses} losses · worst ${signed1(x.worst)} on ${x.worstTeam}` : '' }} heroSub={r => `avg losing margin · worst: ${r.worstTeam} ${signed1(r.worst)}`} raw={s.cold} />

      <StatSection title="Heat Map" meta="Season totals" caption="Most perfect cards and most disasters this season.">
        <StatCard>
          <div style={{ display: 'flex' }}>
            {([['🔥', 'Most 5-0 weeks', s.heat.perfects, theme.green, 'perfects'], ['💀', 'Most 0-5 weeks', s.heat.disasters, theme.red, 'disasters']] as const).map(([icon, label, map, color, noun], i) => {
              const max = Math.max(0, ...map.values())
              const leaders = [...map.entries()].filter(([, n]) => n === max && max > 0).map(([id]) => id)
              return (
                <div key={label} style={{ flex: 1, padding: 14, borderLeft: i ? `1px solid ${theme.separator}` : 'none' }}>
                  <div style={{ fontSize: 18 }}>{icon}</div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: theme.labelSecondary, letterSpacing: '0.05em', textTransform: 'uppercase', marginTop: 4 }}>{label}</div>
                  <div style={{ fontSize: 13, color: theme.labelSecondary, marginTop: 4 }}><span style={{ fontSize: 22, fontWeight: 800, color }}>{max}</span> {noun.toUpperCase()}</div>
                  {leaders.map(id => <div key={id} style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{name(id)}</div>)}
                  {noun === 'disasters' && leaders.length === 1 && <div style={{ fontSize: 10.5, color: theme.labelTertiary, marginTop: 2 }}>{(s.heat.disasterWeeks.get(leaders[0]) ?? []).map(w => `Wk ${w}`).join(' · ')}</div>}
                </div>
              )
            })}
          </div>
          <div style={{ borderTop: `1px solid ${theme.separator}`, padding: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>The pool is {s.heat.totalDisasters ? (s.heat.totalPerfects / s.heat.totalDisasters).toFixed(1) : '∞'}× more likely to go 5-0 than 0-5.</div>
            <div style={{ fontSize: 11, color: theme.labelTertiary, marginTop: 2 }}>{s.heat.totalDisasters} disasters · {s.heat.totalPerfects} perfect weeks across the pool</div>
          </div>
        </StatCard>
      </StatSection>

      <Darlings teams={s.teams} />
      <HiveMind hive={s.hive} />
      <Contrarian contra={s.contra} me={me} name={name} />

      <StatSection title="Your Chalk vs Dog" meta="Where you make money" caption="Your record picking favorites vs underdogs, plus the pool average.">
        <StatCard style={{ padding: 14 }}>
          {([['Favorites', s.chalk.favorites, s.poolChalk.favorites], ['Dogs', s.chalk.underdogs, s.poolChalk.underdogs]] as const).map(([label, mine, pool]) => {
            const n = mine.w + mine.l
            return (
              <div key={label} style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700 }}><span>{label}</span><span style={{ color: theme.labelSecondary, fontWeight: 500, fontSize: 11 }}>{n + mine.p} picks</span></div>
                <div style={{ display: 'flex', height: 22, borderRadius: 6, overflow: 'hidden', marginTop: 4, fontSize: 11, fontWeight: 700, color: '#FFF' }}>
                  <div style={{ width: `${n ? (mine.w / n) * 100 : 50}%`, background: theme.green, display: 'flex', alignItems: 'center', paddingLeft: 6 }}>{mine.w}W</div>
                  <div style={{ flex: 1, background: theme.red, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 6 }}>{mine.l}L</div>
                </div>
                <div style={{ fontSize: 10.5, color: theme.labelTertiary, marginTop: 3 }}>Pool avg {label.toLowerCase()} · {pool.w + pool.l ? Math.round((pool.w / (pool.w + pool.l)) * 100) : 0}%</div>
              </div>
            )
          })}
        </StatCard>
      </StatSection>

      <StatSection title="Primetime Pulse" meta="Pool-wide" caption="How the pool performs on standalone primetime games.">
        <StatCard>
          <div style={{ display: 'flex' }}>
            {s.prime.slots.map((sl, i) => (
              <div key={sl.slot} style={{ flex: 1, padding: '12px 10px', borderLeft: i ? `1px solid ${theme.separator}` : 'none', textAlign: 'center' }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: theme.labelSecondary, letterSpacing: '0.06em' }}>{sl.slot}</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: sl.pct >= 50 ? theme.green : theme.red }}>{sl.pct}%</div>
                <div style={{ fontSize: 10, color: theme.labelTertiary }}>{sl.w} / {sl.decided}</div>
                {sl.best && <div style={{ fontSize: 11, fontWeight: 600, marginTop: 6 }}>{name(sl.best.userId)}<div style={{ fontSize: 10, color: theme.labelSecondary, fontWeight: 500 }}>{wl(sl.best.w, sl.best.l, sl.best.p)}</div></div>}
              </div>
            ))}
          </div>
          {s.prime.king && (
            <div style={{ borderTop: `1px solid ${theme.separator}`, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10, background: `linear-gradient(90deg, ${theme.gold}1A, transparent)` }}>
              <span style={{ fontSize: 10, fontWeight: 800, color: theme.gold, letterSpacing: '0.06em' }}>👑 PRIMETIME KING</span>
              <span style={{ flex: 1, fontSize: 14, fontWeight: 700 }}>{name(s.prime.king.userId)}</span>
              <span style={{ fontSize: 14, fontWeight: 700 }}>{wl(s.prime.king.w, s.prime.king.l, s.prime.king.p)}</span>
            </div>
          )}
        </StatCard>
      </StatSection>

      <Divisions divs={s.divs} />

      <StatSection title="Tiebreaker Oracle" meta="SNF total accuracy" caption="Average points off the actual SNF total. “Weeks won via tiebreaker” only count when tied for the weekly lead AND closest to the SNF total.">
        <StatCard>
          {s.oracle[0] && <LeaderHeader label={`Most accurate · ${gradedWeeks.length} weeks`} userId={s.oracle[0].userId} stat={s.oracle[0].avgOff.toFixed(1)} statColor={theme.accent} sub={`avg points off${s.oracle[0].tbWins ? ` · 🏆 ${s.oracle[0].tbWins} won via tiebreaker` : ''}`} tint={theme.accent} />}
          {s.oracle.slice(1, 4).map((r, i) => <PlayerRow key={r.userId} rank={i + 2} userId={r.userId} meta={r.tbWins ? `won ${r.tbWins} tiebreaker${r.tbWins > 1 ? 's' : ''}` : `closest single guess: off by ${r.closest}`} stat={r.avgOff.toFixed(1)} highlight={r.userId === me} />)}
          {(() => { const i = s.oracle.findIndex(r => r.userId === me); return i > 3 ? <YouRow rank={i + 1} of={s.oracle.length} meta={`closest single guess: off by ${s.oracle[i].closest}`} stat={s.oracle[i].avgOff.toFixed(1)} /> : null })()}
        </StatCard>
      </StatSection>

      {s.beat && (
        <StatSection title="Bad Beats" meta="The week's cruelest flip" caption="The losing pick that missed the number by the least — and everyone who went down with it.">
          <StatCard style={{ padding: 14 }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: theme.labelSecondary, letterSpacing: '0.06em' }}>WEEK {s.beat.weekNumber}</div>
            <div style={{ fontSize: 12, color: theme.labelSecondary, marginTop: 2 }}>Final {s.beat.game.away_team} {s.beat.game.away_score}-{s.beat.game.home_score} {s.beat.game.home_team}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
              <TeamLogo code={s.beat.team} size={26} />
              <span style={{ fontSize: 20, fontWeight: 800 }}>{s.beat.team} {spreadText(teamSpread(s.beat.game, s.beat.team))}</span>
              <span style={{ fontSize: 9.5, fontWeight: 800, color: theme.red, background: `${theme.red}1F`, padding: '3px 7px', borderRadius: 6 }}>MISSED BY {s.beat.missedBy}</span>
            </div>
            <div style={{ fontSize: 12.5, marginTop: 8, lineHeight: 1.4 }}>Lost the cover by {s.beat.missedBy}. Took {s.beat.victims.length} of you down with it.</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 10 }}>
              {s.beat.victims.map(id => { const p = players.get(id); return <Avatar key={id} name={playerName(p)} color={p?.avatar_color ?? theme.ash} size={24} /> })}
            </div>
            {s.seasonBeat && s.seasonBeat.weekNumber !== s.beat.weekNumber && (
              <div style={{ fontSize: 11, color: theme.labelTertiary, marginTop: 10 }}>Season&apos;s worst: {s.seasonBeat.team} {spreadText(teamSpread(s.seasonBeat.game, s.seasonBeat.team))} (Wk {s.seasonBeat.weekNumber}) — took {s.seasonBeat.victims.length} people with it.</div>
            )}
          </StatCard>
        </StatSection>
      )}

      {s.stop.length > 0 && (
        <StatSection title="Please stop" meta="Same team, same result" caption="People who keep riding the same team, and keep losing.">
          <StatCard style={{ padding: 14 }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: theme.red, letterSpacing: '0.06em' }}>LOSING STREAK · {s.stop[0].streak} STRAIGHT</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 17, fontWeight: 700 }}>{name(s.stop[0].userId)}</div>
                <div style={{ fontSize: 12, color: theme.labelSecondary }}>keeps taking the {TEAM_SHORT_NAMES[s.stop[0].team] ?? s.stop[0].team}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: theme.red }}>0-{s.stop[0].streak}</div>
                <div style={{ fontSize: 10, color: theme.labelTertiary }}>SEASON {wl(s.stop[0].season.w, s.stop[0].season.l, s.stop[0].season.p)}</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
              {s.stop[0].recent.map(r => {
                const g = r.game
                return (
                  <div key={g.id} style={{ flex: 1, background: theme.bg, borderRadius: 8, padding: '6px 8px' }}>
                    <div style={{ fontSize: 9.5, fontWeight: 700, color: theme.labelSecondary }}>WK {r.week}</div>
                    <div style={{ fontSize: 12, fontWeight: 700 }}>{s.stop[0].team} {spreadText(teamSpread(g, s.stop[0].team))}</div>
                    <div style={{ fontSize: 10.5, color: theme.red, fontWeight: 600 }}>L {g.away_score}-{g.home_score}</div>
                  </div>
                )
              })}
            </div>
            {s.stop[1] && <div style={{ fontSize: 11, color: theme.labelTertiary, marginTop: 10 }}>ALSO 0-{s.stop[1].streak}: {name(s.stop[1].userId)} backing the {TEAM_SHORT_NAMES[s.stop[1].team] ?? s.stop[1].team}</div>}
          </StatCard>
        </StatSection>
      )}

      {s.verdicts.overthinker && (
        <StatSection title="The Overthinker" meta={`Week ${latest.week_number}`} caption="Edited their submitted picks — and made them worse. The original slate would have scored better.">
          <Verdict tag="OVERTHOUGHT IT" color={theme.red} name={name(s.verdicts.overthinker.userId)} delta={s.verdicts.overthinker.delta} first={s.verdicts.overthinker.first} final={s.verdicts.overthinker.final} />
        </StatSection>
      )}
      {s.verdicts.save && (
        <StatSection title="The Save" meta={`Week ${latest.week_number}`} caption="Edited their submitted picks — and got out just in time. The original slate would have scored worse.">
          <Verdict tag="DODGED IT" color={theme.green} name={name(s.verdicts.save.userId)} delta={s.verdicts.save.delta} first={s.verdicts.save.first} final={s.verdicts.save.final} />
        </StatSection>
      )}
      {s.verdicts.lateral.length > 0 && (
        <StatSection title="Rearranging deck chairs" meta={`Week ${latest.week_number}`} caption="Edited their picks and finished with exactly the record they started with.">
          <StatCard style={{ padding: 14 }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: theme.labelSecondary, letterSpacing: '0.06em' }}>CAPTAIN OF THE LATERAL MOVE</div>
            <div style={{ fontSize: 17, fontWeight: 700, marginTop: 4 }}>{s.verdicts.lateral.map(v => name(v.userId)).join(', ')}</div>
          </StatCard>
        </StatSection>
      )}
    </div>
  )
}

function Verdict({ tag, color, name, delta, first, final }: { tag: string; color: string; name: string; delta: number; first: number; final: number }) {
  return (
    <StatCard style={{ padding: 14 }}>
      <div style={{ fontSize: 10, fontWeight: 800, color, letterSpacing: '0.06em' }}>{tag}</div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 4 }}>
        <span style={{ fontSize: 17, fontWeight: 700 }}>{name}</span>
        <span style={{ fontSize: 18, fontWeight: 800, color }}>{delta > 0 ? '+' : '−'}{Math.abs(delta)} pts</span>
      </div>
      <div style={{ fontSize: 12, color: theme.labelSecondary, marginTop: 2 }}>{first} pts as submitted → {final} pts after edits</div>
    </StatCard>
  )
}

function SeasonPulse({ pulse }: { pulse: ReturnType<typeof seasonPulse> }) {
  const [all, setAll] = useState(false)
  const W = 320, H = 110, pad = 14
  const n = pulse.weeks.length
  const x = (i: number) => pad + (n > 1 ? (i / (n - 1)) * (W - pad * 2) : 0)
  const y = (v: number) => H - 18 - (Math.min(v, 80) / 80) * (H - 34)
  const line = (key: 'pct' | 'mine') => pulse.weeks.map((w, i) => (w[key] === null ? null : `${x(i).toFixed(1)},${y(w[key] as number).toFixed(1)}`)).filter(Boolean).join(' ')
  const shown = all ? pulse.weeks : pulse.weeks.slice(-5)
  return (
    <StatSection title="Season Pulse" meta={`${n} weeks graded`} caption="The pool's cover rate week to week, with your card tracking alongside.">
      <StatCard>
        <div style={{ display: 'flex', padding: '12px 14px', background: `linear-gradient(135deg, ${theme.accent}14, transparent)` }}>
          <div style={{ flex: 1 }}><div style={{ fontSize: 24, fontWeight: 800 }}>{pulse.overall}%</div><div style={{ fontSize: 9.5, color: theme.labelTertiary, fontWeight: 700, letterSpacing: '0.04em' }}>OVERALL · PUSHES EXCLUDED</div></div>
          <div style={{ flex: 1 }}><div style={{ fontSize: 16, fontWeight: 800, color: theme.green }}>Wk {pulse.best.weekNumber}</div><div style={{ fontSize: 9.5, color: theme.labelTertiary, fontWeight: 700 }}>BEST · {pulse.best.pct}%</div></div>
          <div style={{ flex: 1 }}><div style={{ fontSize: 16, fontWeight: 800, color: theme.red }}>Wk {pulse.worst.weekNumber}</div><div style={{ fontSize: 9.5, color: theme.labelTertiary, fontWeight: 700 }}>WORST · {pulse.worst.pct}%</div></div>
        </div>
        <div style={{ padding: '4px 10px 0', borderTop: `1px solid ${theme.separator}` }}>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Pool cover rate by week">
            <line x1={pad} x2={W - pad} y1={y(50)} y2={y(50)} stroke={theme.separator} strokeDasharray="2 3" />
            <text x={2} y={y(50) + 3} fontSize="7" fill={theme.labelTertiary}>50%</text>
            <polyline points={line('mine')} fill="none" stroke={theme.orange} strokeWidth="1.3" strokeDasharray="3 2" />
            <polyline points={line('pct')} fill="none" stroke={theme.accent} strokeWidth="1.8" />
            {pulse.weeks.map((w, i) => (
              <g key={w.weekNumber}>
                <circle cx={x(i)} cy={y(w.pct)} r="2.4" fill={w.weekNumber === pulse.best.weekNumber ? theme.green : w.weekNumber === pulse.worst.weekNumber ? theme.red : theme.accent} />
                <text x={x(i)} y={y(w.pct) - 5} fontSize="6.5" fontWeight="700" textAnchor="middle" fill={theme.label}>{w.pct}%</text>
                {w.mine !== null && <circle cx={x(i)} cy={y(w.mine)} r="2" fill={theme.orange} />}
                <text x={x(i)} y={H - 4} fontSize="6.5" textAnchor="middle" fill={theme.labelTertiary}>Wk {w.weekNumber}</text>
              </g>
            ))}
          </svg>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 14, fontSize: 10, color: theme.labelSecondary, paddingBottom: 8 }}>
            <span><span style={{ color: theme.accent }}>●</span> Pool</span><span><span style={{ color: theme.orange }}>●</span> You</span>
          </div>
        </div>
        {n > 5 && (
          <button onClick={() => setAll(v => !v)} style={{ width: '100%', border: 'none', borderTop: `1px solid ${theme.separator}`, background: 'transparent', padding: 8, fontSize: 12, fontWeight: 600, color: theme.labelSecondary, cursor: 'pointer', fontFamily: 'inherit' }}>
            {all ? 'Show fewer weeks' : `Show weeks 1–${n - 5}`}
          </button>
        )}
        {[...shown].reverse().map(w => (
          <div key={w.weekNumber} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 14px', borderTop: `1px solid ${theme.separator}` }}>
            <span style={{ width: 36, fontSize: 12, fontWeight: 700 }}>Wk {w.weekNumber}</span>
            <div style={{ flex: 1, height: 5, borderRadius: 3, background: theme.fillSecondary, overflow: 'hidden' }}>
              <div style={{ width: `${w.pct}%`, height: '100%', background: w.pct >= 55 ? theme.green : w.pct < 45 ? theme.red : theme.accent }} />
            </div>
            <span style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums' }}><span style={{ color: theme.green }}>{w.w}</span>−<span style={{ color: theme.red }}>{w.l}</span>{w.p ? <span style={{ color: theme.orange }}>−{w.p}</span> : null}</span>
            <span style={{ width: 30, textAlign: 'right', fontSize: 12, fontWeight: 700, color: w.pct >= 55 ? theme.green : w.pct < 45 ? theme.red : theme.label }}>{w.pct}%</span>
          </div>
        ))}
      </StatCard>
    </StatSection>
  )
}

function Leaders<T extends { userId: string }>({ title, meta, caption, rows, label, tint, me, youMeta, heroSub, raw }: {
  title: string; meta: string; caption: string; rows: { userId: string; value: number; meta: string }[]
  label: string; tint: string; me: string; youMeta: (id: string) => string; heroSub: (r: T) => string; raw: T[]
}) {
  if (rows.length === 0) return null
  const [top, ...rest] = rows
  const myIdx = rows.findIndex(r => r.userId === me)
  const color = (v: number) => (v >= 0 ? theme.green : theme.red)
  return (
    <StatSection title={title} meta={meta} caption={caption}>
      <StatCard>
        <LeaderHeader label={label} userId={top.userId} stat={signed1(top.value)} statColor={color(top.value)} sub={heroSub(raw[0])} tint={tint} />
        {rest.slice(0, 4).map((r, i) => <PlayerRow key={r.userId} rank={i + 2} userId={r.userId} meta={r.meta} stat={signed1(r.value)} statColor={color(r.value)} highlight={r.userId === me} />)}
        {myIdx > 4 && <YouRow rank={myIdx + 1} of={rows.length} meta={youMeta(me)} stat={signed1(rows[myIdx].value)} statColor={color(rows[myIdx].value)} />}
      </StatCard>
    </StatSection>
  )
}

function Darlings({ teams }: { teams: ReturnType<typeof teamPopularity> }) {
  const [mode, setMode] = useState<'most' | 'best' | 'worst'>('most')
  const pct = (t: (typeof teams)[number]) => (t.w + t.l ? t.w / (t.w + t.l) : 0)
  const list = [...teams].filter(t => mode === 'most' || t.count >= 10)
    .sort((a, b) => mode === 'most' ? b.count - a.count : mode === 'best' ? pct(b) - pct(a) : pct(a) - pct(b)).slice(0, 5)
  return (
    <StatSection title="Pool Darlings & Disasters" meta="Picks · ATS record" caption="Which teams the pool loves, fades, and bets on most.">
      <StatCard>
        <div style={{ padding: 10 }}><SegmentedControl options={[{ id: 'most', label: 'Most Picked' }, { id: 'best', label: 'Best ATS' }, { id: 'worst', label: 'Worst ATS' }]} value={mode} onChange={setMode} /></div>
        {list.map(t => {
          const p = Math.round(pct(t) * 100)
          const c = p >= 55 ? theme.green : p < 45 ? theme.red : theme.labelSecondary
          return (
            <div key={t.team} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 14px', borderTop: `1px solid ${theme.separator}` }}>
              <TeamLogo code={t.team} size={24} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>{FULL[t.team] ?? t.team}</div>
                <div style={{ fontSize: 11, color: theme.labelTertiary }}>Picked {t.count} times</div>
              </div>
              <span style={{ fontSize: 10.5, fontWeight: 700, color: c, background: `${c}1A`, padding: '3px 7px', borderRadius: 6 }}>{wl(t.w, t.l, t.p)} · {p}%</span>
            </div>
          )
        })}
      </StatCard>
    </StatSection>
  )
}

function HiveMind({ hive }: { hive: ReturnType<typeof hiveMind> }) {
  if (hive.games.length === 0) return null
  const byWeek = new Map<number, typeof hive.games>()
  for (const g of hive.games) byWeek.set(g.weekNumber, [...(byWeek.get(g.weekNumber) ?? []), g])
  const weeksShown = [...byWeek.entries()].sort((a, b) => b[0] - a[0]).slice(0, 4).reverse()
  const r = hive.record
  const quip = r.w + r.l === 0 ? '' : r.w / (r.w + r.l) > 0.6 ? 'When we agree, we’re usually right.' : r.w / (r.w + r.l) < 0.45 ? 'The hive mind is a coin flip with extra steps.' : 'Consensus, but not much of an edge.'
  return (
    <StatSection title="Hive mind" meta="85%+ agree" caption="How we do when we swarm one side of a game.">
      <StatCard style={{ padding: 14 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <span style={{ fontSize: 26, fontWeight: 800 }}>{wl(r.w, r.l, r.p)}</span>
          <span style={{ fontSize: 13, fontWeight: 600 }}>{quip}</span>
        </div>
        {weeksShown.map(([wk, gs]) => {
          const w = gs.filter(g => g.result === 'win').length, l = gs.filter(g => g.result === 'loss').length
          return (
            <div key={wk} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
              <span style={{ width: 40, fontSize: 10.5, fontWeight: 700, color: theme.labelSecondary }}>WK {wk}</span>
              <div style={{ flex: 1, display: 'flex', gap: 4 }}>
                {gs.map(g => (
                  <span key={g.team} style={{ width: 30, height: 30, clipPath: 'polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0 50%)', background: g.result === 'win' ? theme.green : g.result === 'loss' ? theme.red : theme.orange, color: '#FFF', fontSize: 8.5, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{g.team}</span>
                ))}
              </div>
              <span style={{ fontSize: 12, fontWeight: 700, color: w > l ? theme.green : l > w ? theme.red : theme.orange }}>{w}-{l}</span>
            </div>
          )
        })}
        <div style={{ fontSize: 10.5, color: theme.labelTertiary, marginTop: 12, fontStyle: 'italic' }}>Games with 12+ picks where 85% or more of us took the same side.</div>
      </StatCard>
    </StatSection>
  )
}

function Contrarian({ contra, me, name }: { contra: ReturnType<typeof contrarianIndex>; me: string; name: (id: string) => string }) {
  const W = 320, H = 200, pad = 22
  const agreements = contra.map(c => c.agreement).sort((a, b) => a - b)
  const median = agreements[Math.floor(agreements.length / 2)] ?? 0.5
  const minA = Math.min(...agreements, median - 0.1), maxA = Math.max(...agreements, median + 0.1)
  const wins = contra.map(c => c.winPct)
  const minW = Math.min(...wins, 0.4), maxW = Math.max(...wins, 0.6)
  const x = (a: number) => pad + ((a - minA) / (maxA - minA || 1)) * (W - pad * 2)
  const y = (w: number) => H - pad - ((w - minW) / (maxW - minW || 1)) * (H - pad * 2)
  const mine = contra.find(c => c.userId === me)
  const rankContrarian = mine ? [...contra].sort((a, b) => a.agreement - b.agreement).findIndex(c => c.userId === me) + 1 : null
  const winners = contra.filter(c => c.agreement < median && c.winPct > 0.5).sort((a, b) => b.winPct - a.winPct).slice(0, 3)
  return (
    <StatSection title="Contrarian Index" meta="Crowd vs accuracy" caption="Left of the line goes against the crowd more than most. Above it is winning.">
      <StatCard style={{ padding: 12 }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Crowd agreement versus win rate">
          <line x1={x(median)} x2={x(median)} y1={pad / 2} y2={H - pad} stroke={theme.separator} strokeDasharray="3 3" />
          <line x1={pad} x2={W - pad} y1={y(0.5)} y2={y(0.5)} stroke={theme.separator} strokeDasharray="3 3" />
          <text x={pad} y={14} fontSize="7" fontWeight="800" fill={theme.green}>PROFITABLE CONTRARIAN</text>
          <text x={W - pad} y={14} fontSize="7" fontWeight="800" fill={theme.accent} textAnchor="end">SHARP HERD</text>
          <text x={pad} y={H - pad - 4} fontSize="7" fontWeight="800" fill={theme.orange}>CONTRARIAN · COLD</text>
          <text x={W - pad} y={H - pad - 4} fontSize="7" fontWeight="800" fill={theme.red} textAnchor="end">PUBLIC FADE FODDER</text>
          {contra.map(c => <circle key={c.userId} cx={x(c.agreement)} cy={y(c.winPct)} r={c.userId === me ? 4.5 : 2.6} fill={c.userId === me ? theme.accent : `${theme.labelSecondary}`} opacity={c.userId === me ? 1 : 0.55} />)}
          <text x={pad} y={H - 6} fontSize="6.5" fill={theme.labelTertiary}>← AGAINST THE CROWD</text>
          <text x={x(median)} y={H - 6} fontSize="6.5" fill={theme.labelTertiary} textAnchor="middle">MEDIAN {Math.round(median * 100)}%</text>
          <text x={W - pad} y={H - 6} fontSize="6.5" fill={theme.labelTertiary} textAnchor="end">WITH THE CROWD →</text>
        </svg>
        {mine && rankContrarian && (
          <div style={{ fontSize: 11.5, marginTop: 6 }}>
            <b>You</b> · {wl(mine.w, mine.l)} · {(mine.agreement * 100).toFixed(1)}% crowd agreement · {rankContrarian}th most contrarian of {contra.length}
          </div>
        )}
        {winners.length > 0 && <div style={{ fontSize: 11, color: theme.labelSecondary, marginTop: 4 }}>{winners.map(w => name(w.userId)).join(', ')} · going against the crowd and winning</div>}
      </StatCard>
    </StatSection>
  )
}

function Divisions({ divs }: { divs: ReturnType<typeof divisionBreakdown> }) {
  const order = Object.keys(DIVISIONS)
  const sorted = [...divs.divisions].sort((a, b) => order.indexOf(a.division) - order.indexOf(b.division))
  const pairs = [0, 2, 4, 6].map(i => [sorted.find(d => d.division === order[i]), sorted.find(d => d.division === order[i + 4])])
  return (
    <StatSection title="Picking by division" meta="Season ATS" caption="The pool’s record backing each division’s teams.">
      <StatCard style={{ padding: 12 }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          {divs.conferences.map(c => (
            <div key={c.name} style={{ flex: 1, background: theme.bg, borderRadius: 10, padding: '8px 10px' }}>
              <div style={{ fontSize: 11, fontWeight: 800 }}>{c.name}</div>
              <div style={{ fontSize: 18, fontWeight: 800 }}>{c.pct}%</div>
              <div style={{ fontSize: 10, color: theme.labelTertiary }}>{c.w}-{c.l}</div>
            </div>
          ))}
        </div>
        {pairs.map((pair, i) => (
          <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            {pair.map((d, j) => d && (
              <div key={j} style={{ flex: 1, border: `1px solid ${theme.separator}`, borderRadius: 10, padding: '8px 10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700 }}>
                  <span>{d.division}</span><span style={{ color: d.pct >= 55 ? theme.green : d.pct < 45 ? theme.red : theme.label }}>{d.pct}%</span>
                </div>
                {d.teams.map(t => (
                  <div key={t.team} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10.5, marginTop: 4 }}>
                    <span style={{ width: 6, height: 6, borderRadius: 3, background: teamColors(t.team).primary }} />
                    <span style={{ flex: 1, fontWeight: 600 }}>{t.team}</span>
                    <span style={{ color: theme.labelSecondary, fontVariantNumeric: 'tabular-nums' }}>{t.w}-{t.l}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        ))}
        <div style={{ fontSize: 11, color: theme.labelSecondary, marginTop: 4 }}>When division rivals meet, the pool is {divs.rivals.w}-{divs.rivals.l} ({divs.rivals.pct}%). Every other game: {divs.other.pct}%.</div>
      </StatCard>
    </StatSection>
  )
}
