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
import type { ReportRow, ProposedSignal } from '@/lib/scout/types'

type GameLite = { id: string; home_team: string; away_team: string; kickoff_time: string; spread: number | null; status: string }

export const SCOUT = {
  bg: '#0B0B12', card: '#15151F', cardEdge: 'rgba(255,255,255,0.07)', text: '#F4F4F6', dim: 'rgba(244,244,246,0.62)',
  faint: 'rgba(244,244,246,0.38)', accent: '#8F6BD8', accentDeep: '#4E2A84',
  serif: '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif',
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

  if (report === undefined) return <div style={{ padding: 48, textAlign: 'center', color: SCOUT.faint, fontSize: 13 }}>Loading the scouting report…</div>
  return <ScoutingReportView game={game} report={report} watching={watching} onToggleWatch={toggleWatch} />
}

export function ScoutingReportView({ game, report, watching, onToggleWatch, now = new Date() }: {
  game: GameLite; report: ReportRow | null; watching: boolean; onToggleWatch: (on: boolean) => void; now?: Date
}) {
  return (
    <div style={{ color: SCOUT.text, maxWidth: 680, margin: '0 auto', padding: '6px 16px 48px' }}>
      <Header game={game} report={report} now={now} />
      {!report ? (
        <div style={{ marginTop: 28, padding: '28px 20px', borderRadius: 18, background: SCOUT.card, border: `1px solid ${SCOUT.cardEdge}`, textAlign: 'center' }}>
          <div style={{ fontFamily: SCOUT.serif, fontSize: 22, lineHeight: 1.25 }}>Scouting this game — check back soon.</div>
          <div style={{ color: SCOUT.dim, fontSize: 13, marginTop: 8 }}>Reports refresh every few hours as the lines move.</div>
        </div>
      ) : (
        <>
          <LineSection game={game} report={report} watching={watching} onToggleWatch={onToggleWatch} />
          <MovingSection game={game} report={report} />
          <ReadSection report={report} />
        </>
      )}
    </div>
  )
}

function Header({ game, report, now }: { game: GameLite; report: ReportRow | null; now: Date }) {
  const pool = report ? report.line.pool : game.spread
  const side = (team: string, rec: string | null | undefined, align: 'left' | 'right') => {
    const line = pool === null || pool === undefined ? null : team === game.home_team ? Number(pool) : -Number(pool)
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: align === 'left' ? 'flex-start' : 'flex-end', gap: 6, flex: 1, minWidth: 0 }}>
        <TeamLogo code={team} size={46} />
        <div style={{ fontWeight: 800, fontSize: 17, letterSpacing: '-0.01em' }}>{TEAM_SHORT_NAMES[team] ?? team}</div>
        <div style={{ color: SCOUT.faint, fontSize: 12, fontWeight: 600 }}>{rec ?? ' '}</div>
        <div style={{ fontSize: 12, fontWeight: 800, color: line === null ? SCOUT.faint : SCOUT.text, background: 'rgba(255,255,255,0.08)', padding: '3px 9px', borderRadius: 999, whiteSpace: 'nowrap' }}>
          {line === null ? 'Pool line locks Tue' : `Pool ${signed(line)}`}
        </div>
      </div>
    )
  }
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '10px 0 14px' }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.16em', color: SCOUT.accent, textTransform: 'uppercase' }}>Scouting Report</div>
        {report && <div style={{ fontSize: 11, color: SCOUT.faint, fontWeight: 600 }}>Updated {agoLabel(report.updated_at, now)}</div>}
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        {side(game.away_team, report?.line.records?.away, 'left')}
        <div style={{ textAlign: 'center', paddingTop: 12, flexShrink: 0 }}>
          <div style={{ fontFamily: SCOUT.serif, fontSize: 20, color: SCOUT.dim }}>at</div>
          <div style={{ fontSize: 11, fontWeight: 700, marginTop: 6, whiteSpace: 'nowrap' }}>{kickoffLabel(game.kickoff_time, now)}</div>
          {report?.line.venue && <div style={{ fontSize: 10, color: SCOUT.faint, marginTop: 3, maxWidth: 110 }}>{report.line.venue}</div>}
        </div>
        {side(game.home_team, report?.line.records?.home, 'right')}
      </div>
      {report && <Pull game={game} report={report} />}
    </div>
  )
}

function Pull({ game, report }: { game: GameLite; report: ReportRow }) {
  const { home, away, pricedIn, lean } = report.pull
  const awayC = teamColors(game.away_team).primary
  const homeC = teamColors(game.home_team).primary
  const plural = (n: number) => `${n} signal${n === 1 ? '' : 's'}`
  return (
    <div style={{ marginTop: 20, padding: '14px 16px', borderRadius: 18, background: SCOUT.card, border: `1px solid ${SCOUT.cardEdge}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', color: SCOUT.dim }}>THE PULL</div>
        <div style={{ fontSize: 11, color: SCOUT.faint }}>which way the evidence leans</div>
      </div>
      <div style={{ position: 'relative', height: 26, marginTop: 12 }}>
        <div style={{ position: 'absolute', top: 10, left: 0, right: 0, height: 6, borderRadius: 3, background: `linear-gradient(90deg, ${awayC}, rgba(255,255,255,0.12) 50%, ${homeC})` }} />
        <div style={{ position: 'absolute', top: 4, left: '50%', width: 2, height: 18, background: 'rgba(255,255,255,0.25)' }} />
        <div aria-label={`lean ${lean.toFixed(2)}`} style={{
          position: 'absolute', top: 2, left: `calc(${50 + lean * 46}% - 11px)`, width: 22, height: 22, borderRadius: 11,
          background: '#FFF', boxShadow: `0 0 0 4px ${SCOUT.accentDeep}, 0 4px 12px rgba(0,0,0,0.5)`, transition: 'left 400ms ease',
        }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 800, marginTop: 4, color: SCOUT.dim }}>
        <span>{game.away_team}</span><span>EVEN</span><span>{game.home_team}</span>
      </div>
      <div style={{ fontSize: 13, marginTop: 10, color: SCOUT.text }}>
        {`${plural(away)} for ${game.away_team} · ${home} for ${game.home_team} · ${pricedIn} already priced in`}
      </div>
    </div>
  )
}

function SectionTitle({ n, label }: { n: string; label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, margin: '34px 0 8px' }}>
      <span style={{ fontSize: 12, fontWeight: 800, color: SCOUT.accent, fontVariantNumeric: 'tabular-nums' }}>{n}</span>
      <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.16em', color: SCOUT.dim, textTransform: 'uppercase' }}>{label}</span>
      <span style={{ flex: 1, height: 1, background: SCOUT.cardEdge }} />
    </div>
  )
}

const Headline = ({ children }: { children: React.ReactNode }) => (
  <h2 style={{ fontFamily: SCOUT.serif, fontWeight: 500, fontSize: 27, lineHeight: 1.18, letterSpacing: '-0.01em', margin: '6px 0 10px' }}>{children}</h2>
)

function LineSection({ game, report, watching, onToggleWatch }: { game: GameLite; report: ReportRow; watching: boolean; onToggleWatch: (on: boolean) => void }) {
  const f = report.line
  return (
    <section>
      <SectionTitle n="01" label="The Line" />
      <Headline>{report.text.lineHeadline}</Headline>
      {f.market !== null && <NumberLine game={game} pool={f.pool} market={f.market} opened={f.opened?.spread ?? null} />}
      <p style={{ color: SCOUT.dim, fontSize: 14, lineHeight: 1.5, margin: '12px 0 0' }}>{report.text.lineExplain}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 14 }}>
        <Stat label="Opened" value={f.opened ? `${game.home_team} ${signed(f.opened.spread)}` : '—'} sub={f.opened?.at ? timeLabel(f.opened.at) : 'DraftKings open'} />
        <Stat label="Biggest mover" value={f.biggestMover ? `${f.biggestMover.points} pt${f.biggestMover.points === 1 ? '' : 's'}` : '—'} sub={f.biggestMover ? `${f.biggestMover.day ? `${f.biggestMover.day} · ` : ''}${f.biggestMover.cause}` : 'No verified move yet'} />
        <Stat label="Books" value={f.books ? `${f.booksAgree} of ${f.books}` : '—'} sub="agree within ½ pt" />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, padding: '12px 14px', borderRadius: 14, background: SCOUT.card, border: `1px solid ${SCOUT.cardEdge}` }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700 }}>Alert me if it moves</div>
          <div style={{ fontSize: 12, color: SCOUT.faint, marginTop: 2 }}>Half a point, or across 3, 7 or 10</div>
        </div>
        <Toggle value={watching} onChange={onToggleWatch} tone={SCOUT.accentDeep} label="Alert me if the line moves" />
      </div>
    </section>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div style={{ padding: '10px 10px 11px', borderRadius: 14, background: SCOUT.card, border: `1px solid ${SCOUT.cardEdge}`, minWidth: 0 }}>
      <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.1em', color: SCOUT.faint, textTransform: 'uppercase' }}>{label}</div>
      <div style={{ fontSize: 15, fontWeight: 800, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</div>
      <div style={{ fontSize: 11, color: SCOUT.dim, marginTop: 3, lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{sub}</div>
    </div>
  )
}

/** YOU vs MARKET on the favorite's number line, key numbers marked. */
function NumberLine({ game, pool, market, opened }: { game: GameLite; pool: number | null; market: number; opened: number | null }) {
  const homeFav = market <= 0
  const fav = homeFav ? game.home_team : game.away_team
  const laid = (homeLine: number) => (homeFav ? -homeLine : homeLine) // points the favorite lays
  const pts = [laid(market), ...(pool !== null ? [laid(pool)] : []), ...(opened !== null ? [laid(opened)] : [])]
  const lo = Math.floor(Math.min(...pts) - 1.5)
  const hi = Math.ceil(Math.max(...pts) + 1.5)
  const x = (v: number) => `${((v - lo) / Math.max(1, hi - lo)) * 100}%`
  const keys = [3, 7, 10].filter(k => k > lo && k < hi)
  const marker = (v: number, label: string, color: string, top: boolean) => (
    <div style={{ position: 'absolute', left: x(v), top: top ? 0 : 38, transform: 'translateX(-50%)', textAlign: 'center' }}>
      {top && <div style={{ fontSize: 10, fontWeight: 800, color, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>{label}</div>}
      <div style={{ width: 14, height: 14, borderRadius: 7, background: color, margin: top ? '4px auto 0' : '0 auto 4px', boxShadow: '0 0 0 3px #0B0B12' }} />
      {!top && <div style={{ fontSize: 10, fontWeight: 800, color, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>{label}</div>}
    </div>
  )
  return (
    <div style={{ padding: '14px 18px 10px', borderRadius: 18, background: SCOUT.card, border: `1px solid ${SCOUT.cardEdge}` }}>
      <div style={{ fontSize: 11, color: SCOUT.faint, marginBottom: 6 }}>Points {fav} gives</div>
      <div style={{ position: 'relative', height: 74 }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 30, height: 2, background: 'rgba(255,255,255,0.16)' }} />
        {keys.map(k => (
          <div key={k} style={{ position: 'absolute', left: x(k), top: 22, transform: 'translateX(-50%)', textAlign: 'center' }}>
            <div style={{ width: 2, height: 18, background: 'rgba(255,255,255,0.35)', margin: '0 auto' }} />
            <div style={{ fontSize: 10, color: SCOUT.faint, fontWeight: 800, marginTop: 30 }}>KEY {k}</div>
          </div>
        ))}
        {pool !== null && marker(laid(pool), `YOU ${signed(-laid(pool))}`, SCOUT.accent, true)}
        {pool === null && opened !== null && opened !== market && marker(laid(opened), `OPEN ${signed(-laid(opened))}`, SCOUT.faint, false)}
        {marker(laid(market), `MARKET ${signed(-laid(market))}`, '#FFFFFF', pool === null)}
      </div>
    </div>
  )
}

const KIND: Record<ProposedSignal['kind'], { glyph: string; label: string; color: string }> = {
  line_move: { glyph: '↗', label: 'Line', color: '#5AC8FA' },
  injury: { glyph: '✚', label: 'Injury', color: '#FF6B6B' },
  news: { glyph: '❝', label: 'News', color: '#FFD166' },
  trend: { glyph: '≋', label: 'Trend', color: '#7BE0AD' },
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
          return (
            <div key={i} data-testid="signal-card" style={{ display: 'flex', gap: 12, padding: '13px 14px', borderRadius: 16, background: SCOUT.card, border: `1px solid ${SCOUT.cardEdge}` }}>
              <div aria-label={k.label} style={{ width: 34, height: 34, borderRadius: 10, flexShrink: 0, display: 'grid', placeItems: 'center', background: `${k.color}22`, color: k.color, fontSize: 16, fontWeight: 800 }}>{k.glyph}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, flex: 1, minWidth: 0 }}>{card.title}</div>
                  <span style={{
                    fontSize: 10, fontWeight: 800, letterSpacing: '0.06em', padding: '3px 8px', borderRadius: 999, flexShrink: 0,
                    background: team ? `${teamColors(team).primary}55` : 'rgba(255,255,255,0.08)', color: team ? '#FFF' : SCOUT.dim,
                  }}>{team ? `→ ${team}` : 'PRICED IN'}</span>
                </div>
                <div style={{ fontSize: 13, color: SCOUT.dim, marginTop: 3, lineHeight: 1.45 }}>{card.detail}</div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function ReadSection({ report }: { report: ReportRow }) {
  return (
    <section>
      <SectionTitle n="03" label="The Read" />
      <p style={{ fontFamily: SCOUT.serif, fontSize: 18, lineHeight: 1.6, margin: '8px 0 0', color: SCOUT.text }}>{report.text.read}</p>
      <div style={{ fontSize: 12, color: SCOUT.faint, marginTop: 14 }}>
        {`Written from ${report.sources_count} reports at ${timeLabel(report.updated_at)}. Not a pick.`}
      </div>
    </section>
  )
}
