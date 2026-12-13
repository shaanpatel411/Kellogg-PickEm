'use client'
// The Scouting Report: what you see when you tap a game before kickoff.
// Reads the cached report row (written by the background agent pipeline);
// opening this screen never runs the agent.
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { isGameLocked } from '@/lib/schedule'
import { teamColors, TEAM_SHORT_NAMES } from '@/lib/teams'
import { kickoffLabel } from '@/lib/league/format'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { Toggle } from '@/components/ui/Toggle'
import { LockIcon } from '@/components/ui/Icons'
import { FONT_BODY, FONT_DISPLAY } from '@/lib/ui/theme'
import type { ReportRow, ProposedSignal, WatchFacts } from '@/lib/scout/types'

type GameLite = { id: string; home_team: string; away_team: string; kickoff_time: string; spread: number | null; status: string }

// Dark scouting palette. Type follows the app: SF Pro for text, Anton for big numbers.
export const SCOUT = {
  bg: '#0B0B10', card: '#16161D', cardEdge: 'rgba(255,255,255,0.06)', text: '#F5F5F7', dim: 'rgba(235,235,245,0.62)',
  faint: 'rgba(235,235,245,0.36)', accent: '#A585E6', accentDeep: '#4E2A84',
}

export function showsScouting(game: { kickoff_time: string; status: string }, now: Date = new Date()): boolean {
  return game.status === 'scheduled' && !isGameLocked(game.kickoff_time, now)
}

export function agoLabel(iso: string, now: Date = new Date()): string {
  const s = Math.max(0, (now.getTime() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}

const signed = (n: number) => (n === 0 ? 'PK' : n > 0 ? `+${n}` : `−${Math.abs(n)}`)
const timeLabel = (iso: string) => new Date(iso).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' })

/** Container: loads the report + your watch state, then renders the view. */
export function ScoutingReport({ game, me }: { game: GameLite; me: string }) {
  const [report, setReport] = useState<ReportRow | null | undefined>(undefined)
  const [watching, setWatching] = useState(false)

  useEffect(() => {
    let cancelled = false
    const supabase = createClient()
    setReport(undefined)
    Promise.all([
      supabase.from('scouting_reports').select('*').eq('game_id', game.id).maybeSingle(),
      supabase.from('scout_alerts').select('game_id').eq('game_id', game.id).eq('user_id', me).maybeSingle(),
    ]).then(([r, w]) => {
      if (cancelled) return
      setReport((r.data as ReportRow | null) ?? null)
      setWatching(!!w.data)
    })
    return () => { cancelled = true }
  }, [game.id, me])

  const toggleWatch = async (on: boolean) => {
    setWatching(on)
    const supabase = createClient()
    const { error } = on
      ? await supabase.from('scout_alerts').insert({ user_id: me, game_id: game.id })
      : await supabase.from('scout_alerts').delete().eq('user_id', me).eq('game_id', game.id)
    if (error) setWatching(!on)
  }

  if (report === undefined) return <div style={{ padding: 48, textAlign: 'center', color: SCOUT.faint, fontSize: 13, fontFamily: FONT_BODY }}>Loading the scouting report…</div>
  return <ScoutingReportView game={game} report={report} watching={watching} onToggleWatch={toggleWatch} />
}

export function ScoutingReportView({ game, report, watching, onToggleWatch, now = new Date() }: {
  game: GameLite; report: ReportRow | null; watching: boolean; onToggleWatch: (on: boolean) => void; now?: Date
}) {
  return (
    <div style={{ color: SCOUT.text, fontFamily: FONT_BODY, maxWidth: 560, margin: '0 auto', padding: '4px 18px 44px' }}>
      <Header game={game} report={report} now={now} />
      {!report ? (
        <Card style={{ marginTop: 22, padding: '26px 20px', textAlign: 'center' }}>
          <div style={{ fontSize: 19, fontWeight: 700, letterSpacing: '-0.01em' }}>Scouting this game — check back soon.</div>
          <div style={{ color: SCOUT.dim, fontSize: 13, marginTop: 6 }}>Reports refresh every few hours as the lines move.</div>
        </Card>
      ) : (
        <>
          <Pull game={game} report={report} />
          <LineSection game={game} report={report} watching={watching} onToggleWatch={onToggleWatch} />
          <MovingSection game={game} report={report} />
          <ReadSection report={report} />
        </>
      )}
    </div>
  )
}

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div style={{ background: SCOUT.card, border: `1px solid ${SCOUT.cardEdge}`, borderRadius: 20, ...style }}>{children}</div>
}

const Eyebrow = ({ children, color = SCOUT.faint, style }: { children: React.ReactNode; color?: string; style?: React.CSSProperties }) => (
  <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color, ...style }}>{children}</div>
)

function Header({ game, report, now }: { game: GameLite; report: ReportRow | null; now: Date }) {
  const pool = report ? report.line.pool : null
  const market = report?.line.market ?? null
  const shown = pool ?? market // the box shows your locked line; before Tuesday's lock, Vegas
  const side = (team: string, rec: string | null | undefined) => {
    const c = teamColors(team).primary
    return (
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ width: 76, height: 76, borderRadius: 38, display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 40%, ${c}55, ${c}22 70%)`, boxShadow: `inset 0 0 0 2px ${c}AA, 0 8px 24px ${c}33` }}>
          <TeamLogo code={team} size={52} />
        </div>
        <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.01em', marginTop: 10, lineHeight: 1.1 }}>{TEAM_SHORT_NAMES[team] ?? team}</div>
        <div style={{ fontSize: 12, color: SCOUT.faint, fontWeight: 600, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>{rec ?? ' '}</div>
      </div>
    )
  }
  const half = (team: string) => {
    const v = shown === null ? null : team === game.home_team ? shown : -shown
    return (
      <div style={{ flex: 1, textAlign: 'center', padding: '12px 0 10px' }}>
        <Eyebrow color={teamColors(team).primary === '#000000' ? SCOUT.dim : lighten(teamColors(team).primary)}>{team}</Eyebrow>
        <div style={{ fontFamily: FONT_DISPLAY, fontSize: 44, lineHeight: 1.05, marginTop: 4, letterSpacing: '0.01em', fontVariantNumeric: 'tabular-nums' }}>
          {v === null ? '—' : signed(v)}
        </div>
      </div>
    )
  }
  return (
    <div>
      <div style={{ textAlign: 'center', margin: '8px 0 18px' }}>
        <Eyebrow color={SCOUT.accent} style={{ fontSize: 11.5, letterSpacing: '0.18em' }}>Scouting Report</Eyebrow>
        {report && <div style={{ fontSize: 11.5, color: SCOUT.faint, marginTop: 4 }}>Updated {agoLabel(report.updated_at, now)}</div>}
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-start' }}>
        {side(game.away_team, report?.line.records?.away)}
        <div style={{ flexShrink: 0, width: 96, textAlign: 'center', paddingTop: 16 }}>
          <Eyebrow>at</Eyebrow>
          {kickoffLabel(game.kickoff_time, now).split(' · ').map((part, i) => (
            <div key={i} style={{ fontSize: 13, fontWeight: i === 0 ? 700 : 600, marginTop: i === 0 ? 6 : 1, whiteSpace: 'nowrap', color: i === 0 ? SCOUT.text : SCOUT.dim }}>{part}</div>
          ))}
          {report?.line.venue && <div style={{ fontSize: 11, color: SCOUT.faint, marginTop: 3, lineHeight: 1.3 }}>{report.line.venue}</div>}
        </div>
        {side(game.home_team, report?.line.records?.home)}
      </div>
      {report && (
        <>
          <Card style={{ marginTop: 18, display: 'flex', alignItems: 'stretch' }}>
            <div data-testid="spread-box" style={{ display: 'flex', flex: 1 }}>
              {half(game.away_team)}
              <div style={{ width: 1, margin: '14px 0', background: 'repeating-linear-gradient(to bottom, rgba(255,255,255,0.18) 0 4px, transparent 4px 8px)' }} />
              {half(game.home_team)}
            </div>
          </Card>
          <div style={{ textAlign: 'center', fontSize: 11.5, color: SCOUT.faint, marginTop: 8 }}>
            {pool !== null ? 'Your pool line, locked Tuesday' : 'Vegas line now · Pool line locks Tuesday'}
          </div>
        </>
      )}
    </div>
  )
}

/** Brighten dark team colors enough to read as text on the dark card. */
function lighten(hex: string): string {
  const n = parseInt(hex.slice(1), 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  const lum = (0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]) / 255
  if (lum > 0.45) return hex
  const k = 0.45 / Math.max(lum, 0.05)
  return `rgb(${ch.map(v => Math.min(255, Math.round(v * k + 40))).join(',')})`
}

function Pull({ game, report }: { game: GameLite; report: ReportRow }) {
  const { home, away, pricedIn, lean } = report.pull
  const awayC = teamColors(game.away_team).primary
  const homeC = teamColors(game.home_team).primary
  const plural = (n: number) => `${n} signal${n === 1 ? '' : 's'}`
  const leans = lean > 0 ? game.home_team : lean < 0 ? game.away_team : null
  return (
    <div style={{ marginTop: 22 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Eyebrow>The Pull</Eyebrow>
        <Eyebrow color={leans ? lighten(teamColors(leans).primary) : SCOUT.faint}>{leans ? `Leans ${leans}` : 'Even'}</Eyebrow>
      </div>
      <div style={{ position: 'relative', height: 28, marginTop: 8 }}>
        <div style={{ position: 'absolute', top: 12, left: 0, right: 0, height: 4, borderRadius: 2, background: `linear-gradient(90deg, ${lighten(awayC)}, rgba(255,255,255,0.10) 50%, ${lighten(homeC)})` }} />
        <div style={{ position: 'absolute', top: 7, left: '50%', width: 1.5, height: 14, background: 'rgba(255,255,255,0.3)' }} />
        <div aria-label={`lean ${lean.toFixed(2)}`} style={{
          position: 'absolute', top: 3, left: `calc(${50 + lean * 47}% - 11px)`, width: 22, height: 22, borderRadius: 11,
          background: '#FFF', boxShadow: `0 0 0 3px ${SCOUT.accentDeep}, 0 0 18px ${SCOUT.accent}AA`, transition: 'left 500ms cubic-bezier(.22,1,.36,1)',
        }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
        <Eyebrow style={{ fontSize: 9.5 }}>{game.away_team}</Eyebrow><Eyebrow style={{ fontSize: 9.5 }}>Even</Eyebrow><Eyebrow style={{ fontSize: 9.5 }}>{game.home_team}</Eyebrow>
      </div>
      <div style={{ fontSize: 12.5, color: SCOUT.dim, marginTop: 10, textAlign: 'center' }}>
        {`${plural(away)} for ${game.away_team} · ${home} for ${game.home_team} · ${pricedIn} already priced in`}
      </div>
    </div>
  )
}

function SectionTitle({ n, label }: { n: string; label: string }) {
  return <Eyebrow style={{ margin: '36px 0 8px' }}>{`${n} · ${label}`}</Eyebrow>
}

const Headline = ({ children }: { children: React.ReactNode }) => (
  <h2 style={{ fontFamily: FONT_BODY, fontWeight: 700, fontSize: 25, lineHeight: 1.16, letterSpacing: '-0.022em', margin: '0 0 14px' }}>{children}</h2>
)

/** Tick values from lo to hi, stepping 0.5 / 1 / 2 / 5 so there are at most 7. */
export function axisTicks(lo: number, hi: number): number[] {
  const step = [0.5, 1, 2, 5, 10].find(s => (hi - lo) / s <= 6) ?? 10
  const start = Math.ceil(lo / step) * step
  const out: number[] = []
  for (let v = start; v <= hi + 1e-9; v += step) out.push(Math.round(v * 2) / 2)
  return out
}

function LineSection({ game, report, watching, onToggleWatch }: { game: GameLite; report: ReportRow; watching: boolean; onToggleWatch: (on: boolean) => void }) {
  const f = report.line
  const fav = f.market === null || f.market <= 0 ? game.home_team : game.away_team
  const teamLine = (homeLine: number) => (fav === game.home_team ? homeLine : -homeLine)
  const bm = f.biggestMover
  return (
    <section>
      <SectionTitle n="01" label="The Line" />
      <Headline>{report.text.lineHeadline}</Headline>
      <Card style={{ padding: '18px 18px 6px' }}>
        {f.market !== null && (
          <GapLine fav={fav} market={teamLine(f.market)}
            mine={f.pool !== null ? teamLine(f.pool) : null}
            open={f.pool === null && f.opened ? teamLine(f.opened.spread) : null} />
        )}
        <p style={{ color: SCOUT.dim, fontSize: 14, lineHeight: 1.5, margin: f.market !== null ? '14px 0 0' : 0 }}>{report.text.lineExplain}</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, borderTop: `1px solid ${SCOUT.cardEdge}`, marginTop: 14, padding: '12px 0' }}>
          <Fact label="Opened" value={f.opened ? `${game.home_team} ${signed(f.opened.spread)}` : '—'} />
          <Fact label="Biggest move" value={bm ? `${bm.points} pt${bm.points === 1 ? '' : 's'}${bm.day ? `, ${bm.day}` : ''}` : 'None yet'} />
          <Fact label="Books" value={f.books ? `${f.booksAgree} of ${f.books} agree` : '—'} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, borderTop: `1px solid ${SCOUT.cardEdge}`, padding: '12px 0' }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14.5, fontWeight: 600 }}>Alert me if it moves</div>
            <div style={{ fontSize: 12, color: SCOUT.faint, marginTop: 2 }}>Half a point or more, until kickoff</div>
          </div>
          <Toggle value={watching} onChange={onToggleWatch} tone={SCOUT.accentDeep} label="Alert me if the line moves" />
        </div>
      </Card>
    </section>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 11, color: SCOUT.faint, fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 14, fontWeight: 700, marginTop: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontVariantNumeric: 'tabular-nums' }}>{value}</div>
    </div>
  )
}

/** YOU (locked) vs MARKET on the favorite's line, with the gap between them lit. */
function GapLine({ fav, market, mine, open }: { fav: string; market: number; mine: number | null; open: number | null }) {
  const other = mine ?? open
  const vals = [market, ...(other !== null ? [other] : [])]
  const span = Math.max(1, Math.max(...vals) - Math.min(...vals))
  const pad = Math.max(1, span * 0.6)
  const lo = Math.min(...vals) - pad
  const hi = Math.max(...vals) + pad
  const x = (v: number) => ((hi - v) / (hi - lo)) * 100 // fewer points laid on the left, like the mock
  const ticks = axisTicks(lo, hi)
  const same = other !== null && other === market
  const pin = (v: number, label: React.ReactNode, kind: 'you' | 'market' | 'open', anchor: 'left' | 'right' | 'center') => (
    <div style={{ position: 'absolute', top: 0, left: `${x(v)}%`, transform: anchor === 'center' ? 'translateX(-50%)' : anchor === 'left' ? 'translateX(calc(-100% + 14px))' : 'translateX(-14px)', display: 'flex', flexDirection: 'column', alignItems: anchor === 'center' ? 'center' : anchor === 'left' ? 'flex-end' : 'flex-start' }}>
      <span style={{
        display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap', padding: '6px 11px', borderRadius: 999, fontSize: 12, fontWeight: 800, letterSpacing: '0.02em',
        ...(kind === 'market'
          ? { background: SCOUT.accentDeep, color: '#FFF', boxShadow: `0 0 0 1px ${SCOUT.accent}88, 0 0 22px ${SCOUT.accent}77` }
          : kind === 'you' ? { background: '#FFF', color: '#111' } : { background: 'rgba(255,255,255,0.10)', color: SCOUT.dim }),
      }}>{label}</span>
      <span style={{ width: 2, height: 12, margin: anchor === 'center' ? 0 : '0 13px', background: kind === 'market' ? SCOUT.accent : kind === 'you' ? '#FFF' : SCOUT.faint }} />
    </div>
  )
  const lead = other !== null && x(other) < x(market) ? 'other' : 'market'
  return (
    <div>
      <div style={{ position: 'relative', height: 44 }}>
        {same ? pin(market, <><LockIcon size={11} strokeWidth={2.6} color="#111" /> YOU = MARKET {signed(market)}</>, 'you', 'center') : (
          <>
            {other !== null && pin(other, mine !== null ? <><LockIcon size={11} strokeWidth={2.6} color="#111" />{`YOU ${signed(other)}`}</> : `OPEN ${signed(other)}`, mine !== null ? 'you' : 'open', lead === 'other' ? 'left' : 'right')}
            {pin(market, `MARKET ${signed(market)}`, 'market', other === null ? 'center' : lead === 'market' ? 'left' : 'right')}
          </>
        )}
      </div>
      <div style={{ position: 'relative', height: 30 }}>
        <div style={{ position: 'absolute', top: 6, left: 0, right: 0, height: 2, background: 'rgba(255,255,255,0.12)', borderRadius: 1 }} />
        {other !== null && !same && (
          <div style={{ position: 'absolute', top: 4, height: 6, borderRadius: 3, left: `${Math.min(x(other), x(market))}%`, width: `${Math.abs(x(other) - x(market))}%`,
            background: `linear-gradient(90deg, ${mine !== null ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.2)'}, ${SCOUT.accent})`, boxShadow: `0 0 14px ${SCOUT.accent}66` }} />
        )}
        {ticks.map(t => (
          <div key={t} style={{ position: 'absolute', left: `${x(t)}%`, top: 2, transform: 'translateX(-50%)', textAlign: 'center' }}>
            <div style={{ width: 1, height: 10, background: 'rgba(255,255,255,0.22)', margin: '0 auto' }} />
            <div style={{ fontSize: 10, color: SCOUT.faint, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>{signed(t)}</div>
          </div>
        ))}
      </div>
      <div style={{ textAlign: 'center', fontSize: 10, color: SCOUT.faint, fontWeight: 600, letterSpacing: '0.1em', marginTop: 4 }}>{fav} LINE</div>
    </div>
  )
}

const KIND: Record<ProposedSignal['kind'], { glyph: string; label: string; color: string }> = {
  line_move: { glyph: '↗', label: 'Line', color: '#64D2FF' },
  injury: { glyph: '✚', label: 'Injury', color: '#FF6961' },
  news: { glyph: '❝', label: 'News', color: '#FFD60A' },
  result: { glyph: '±', label: 'Result', color: '#30D158' },
}

function MovingSection({ game, report }: { game: GameLite; report: ReportRow }) {
  return (
    <section>
      <SectionTitle n="02" label="What's moving it" />
      <Headline>{report.text.headline}</Headline>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {report.signals.map((s, i) => {
          const k = KIND[s.kind]
          const card = report.text.cards[i] ?? { title: s.title, detail: s.detail }
          const team = s.direction === 'toward_home' ? game.home_team : s.direction === 'toward_away' ? game.away_team : null
          const likely = s.kind === 'result'
          return (
            <Card key={i} style={{ display: 'flex', gap: 12, padding: '14px 14px 14px 12px', borderRadius: 18 }}>
              <div data-testid="signal-card" aria-label={k.label} style={{ width: 36, height: 36, borderRadius: 11, flexShrink: 0, display: 'grid', placeItems: 'center', background: `${k.color}1F`, color: k.color, fontSize: 16, fontWeight: 800 }}>{k.glyph}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.01em', flex: 1, minWidth: 0, lineHeight: 1.3 }}>{card.title}</div>
                  <span title={likely ? 'Timing and direction fit, but nothing confirms this caused the move' : undefined} style={{
                    fontSize: 10, fontWeight: 800, letterSpacing: '0.06em', padding: likely && team ? '3px 7px' : '4px 8px', borderRadius: 999, flexShrink: 0, marginTop: 1, whiteSpace: 'nowrap',
                    background: team ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.08)', color: team ? lighten(teamColors(team).primary) : SCOUT.dim,
                    // A likely cause gets a dashed outline: same spot, visibly less certain.
                    ...(likely && team
                      ? { border: `1px dashed ${lighten(teamColors(team).primary)}99` }
                      : { boxShadow: team ? `inset 0 0 0 1px ${lighten(teamColors(team).primary)}55` : 'none' }),
                  }}>{team ? `${likely ? 'LIKELY ' : ''}→ ${team}` : 'PRICED IN'}</span>
                </div>
                <div style={{ fontSize: 13.5, color: SCOUT.dim, marginTop: 4, lineHeight: 1.45 }}>{card.detail}</div>
              </div>
            </Card>
          )
        })}
        {!report.signals.some(s => s.kind !== 'line_move') && report.line.watch && <WatchPanel watch={report.line.watch} />}
      </div>
    </section>
  )
}

const WEEKDAY = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'America/Chicago' })

/** When nothing explains the line: context a fan can use, clearly not a cause. */
function WatchPanel({ watch }: { watch: WatchFacts }) {
  const teamTag = (team: string) => (
    <span style={{ width: 38, flexShrink: 0, fontSize: 12, fontWeight: 800, letterSpacing: '0.04em', color: lighten(teamColors(team).primary) }}>{team}</span>
  )
  const row = (key: string, team: string, main: string, sub: string) => (
    <div key={key} style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '9px 0', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
      {teamTag(team)}
      <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 650, fontVariantNumeric: 'tabular-nums' }}>{main}</span>
      <span style={{ fontSize: 12, color: SCOUT.dim, whiteSpace: 'nowrap' }}>{sub}</span>
    </div>
  )
  const spreadNote = (c: number) => (c > 0 ? `Beat the spread by ${c}` : c < 0 ? `Missed the spread by ${-c}` : 'Pushed the spread')
  const empty = !watch.steadySince && !watch.results.length && !watch.injuries.length
  if (empty) return null
  return (
    <Card style={{ padding: '14px 16px 12px' }}>
      <div data-testid="watch-panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
        <Eyebrow>What to watch</Eyebrow>
        {watch.steadySince && <span style={{ fontSize: 11.5, color: SCOUT.dim, fontWeight: 600 }}>{`Line steady since ${WEEKDAY.format(new Date(watch.steadySince))}`}</span>}
      </div>
      {watch.results.length > 0 && <Eyebrow style={{ margin: '8px 0 2px', fontSize: 9.5 }}>Last game</Eyebrow>}
      {watch.results.map(r => (
        <div key={`r-${r.team}`} style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '9px 0', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          {teamTag(r.team)}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 650, fontVariantNumeric: 'tabular-nums' }}>
              {`${r.score > r.oppScore ? 'W' : r.score < r.oppScore ? 'L' : 'T'} ${r.score}-${r.oppScore} ${r.home ? 'vs' : 'at'} ${r.opponent}`}
            </div>
            <div style={{ fontSize: 12, color: SCOUT.dim, marginTop: 2 }}>{spreadNote(r.cover)}</div>
          </div>
        </div>
      ))}
      {watch.injuries.length > 0 && <Eyebrow style={{ margin: '12px 0 2px', fontSize: 9.5 }}>Injury report</Eyebrow>}
      {watch.injuries.map(i => row(`i-${i.team}-${i.player}`, i.team, `${i.position ? `${i.position} ` : ''}${i.player}`, i.status))}
      <div style={{ fontSize: 11.5, color: SCOUT.faint, marginTop: 10, lineHeight: 1.4 }}>Context, not a cause. None of this has moved the line yet.</div>
    </Card>
  )
}

function ReadSection({ report }: { report: ReportRow }) {
  return (
    <section>
      <SectionTitle n="03" label="The Read" />
      <Card style={{ padding: '18px 18px 16px' }}>
        <p style={{ fontSize: 16, lineHeight: 1.6, letterSpacing: '-0.005em', margin: 0, color: SCOUT.text }}>{report.text.read}</p>
        <div style={{ fontSize: 11.5, color: SCOUT.faint, marginTop: 14 }}>
          {`Written from ${report.sources_count} reports at ${timeLabel(report.updated_at)}. Not a pick.`}
        </div>
      </Card>
    </section>
  )
}
