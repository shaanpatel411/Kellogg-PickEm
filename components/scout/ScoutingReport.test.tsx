import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ScoutingReportView, showsScouting, agoLabel } from './ScoutingReport'
import type { ReportRow } from '@/lib/scout/types'

const game = { id: 'g1', home_team: 'GB', away_team: 'SF', kickoff_time: '2026-12-14T01:20:00Z', spread: 3, status: 'scheduled' }
const now = new Date('2026-12-13T14:00:00Z')

const row = (over: Partial<ReportRow> = {}): ReportRow => ({
  game_id: 'g1', run_id: 'r1', updated_at: '2026-12-13T12:00:00Z', status: 'ok',
  line: { pool: 3, market: 4, opened: { spread: 2.5, at: null }, booksAgree: 7, books: 9, crossed: [], venue: 'Lambeau Field', records: { home: '7-5', away: '9-3' },
    biggestMover: { day: 'Sat', points: 1, cause: 'Packers QB is questionable' } },
  signals: [
    { kind: 'line_move', title: 'Line moved toward SF', detail: 'GB went from +3 to +4.', direction: 'toward_away', evidence: ['x'] },
    { kind: 'injury', title: 'Packers QB is questionable', detail: 'Limited all week.', direction: 'toward_away', evidence: ['y'] },
  ],
  pull: { home: 0, away: 1, pricedIn: 0, lean: -1 },
  text: { headline: 'One thing tilts it toward SF.', lineHeadline: 'SF is a point cheaper here than in Vegas', lineExplain: 'You have SF −3. Vegas has SF −4.',
    cards: [{ title: 'Line moved toward SF', detail: 'GB went from +3 to +4.' }, { title: 'Love is questionable', detail: 'Limited all week.' }],
    read: 'The market has drifted toward SF.' },
  sources_count: 6,
  inputs: { market: 4, injuries: {}, newsIds: [] },
  ...over,
})

describe('ScoutingReportView', () => {
  it('shows a waiting state before the first report', () => {
    render(<ScoutingReportView game={game} report={null} watching={false} onToggleWatch={() => {}} now={now} />)
    expect(screen.getByText('Scouting this game — check back soon.')).toBeTruthy()
  })

  it('renders all three sections, one card per verified signal, and the disclaimer', () => {
    render(<ScoutingReportView game={game} report={row()} watching={false} onToggleWatch={() => {}} now={now} />)
    expect(screen.getByText('SF is a point cheaper here than in Vegas')).toBeTruthy()
    expect(screen.getByText('One thing tilts it toward SF.')).toBeTruthy()
    expect(screen.getAllByTestId('signal-card')).toHaveLength(2)
    expect(screen.getByText('Love is questionable')).toBeTruthy()
    expect(screen.getByText(/Written from 6 reports at .*\. Not a pick\./)).toBeTruthy()
    expect(screen.getByText('Updated 2h ago')).toBeTruthy()
    expect(screen.getByText('1 signal for SF · 0 for GB · 0 already priced in')).toBeTruthy()
  })

  it('says the pool line is not locked yet', () => {
    const r = row()
    r.line.pool = null
    render(<ScoutingReportView game={{ ...game, spread: null }} report={r} watching={false} onToggleWatch={() => {}} now={now} />)
    expect(screen.getAllByText('Pool line locks Tue').length).toBeGreaterThan(0)
  })

  it('shows the no-explanation copy when nothing was verified', () => {
    const r = row({ status: 'no_explanation', signals: [], text: { ...row().text, headline: 'No clear explanation for this move yet.', cards: [] } })
    render(<ScoutingReportView game={game} report={r} watching={false} onToggleWatch={() => {}} now={now} />)
    expect(screen.getByText('No clear explanation for this move yet.')).toBeTruthy()
    expect(screen.queryAllByTestId('signal-card')).toHaveLength(0)
  })
})

describe('showsScouting', () => {
  it('is the scouting report before kickoff and the game view after', () => {
    expect(showsScouting(game, now)).toBe(true)
    expect(showsScouting(game, new Date('2026-12-14T01:20:00Z'))).toBe(false)
    expect(showsScouting({ ...game, status: 'in_progress' }, now)).toBe(false)
  })
})

describe('agoLabel', () => {
  it('reads naturally', () => {
    expect(agoLabel('2026-12-13T13:59:30Z', now)).toBe('just now')
    expect(agoLabel('2026-12-13T13:40:00Z', now)).toBe('20m ago')
    expect(agoLabel('2026-12-13T12:00:00Z', now)).toBe('2h ago')
    expect(agoLabel('2026-12-11T12:00:00Z', now)).toBe('2d ago')
  })
})
