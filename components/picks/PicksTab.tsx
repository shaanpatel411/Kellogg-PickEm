'use client'
// The Picks tab: week switcher plus the right view for the week —
// future (read-only list), open (pick sheet), submitted (felt card + other
// games), or missed.
import { useEffect, useMemo, useState } from 'react'
import { theme } from '@/lib/ui/theme'
import { createClient } from '@/lib/supabase/client'
import { useLeague } from '@/lib/league/LeagueContext'
import { useWeek } from '@/lib/league/useWeek'
import { weekMode } from '@/lib/league/weekView'
import { pickTiebreakerGame, pointsFor } from '@/lib/grading'
import { WeekNav, WeekJumpSheet } from './WeekNav'
import { PickView, isLocked, toggleDraft } from './PickView'
import { PickTile, SectionLabel } from './PickTile'
import { TiebreakerDialog } from './TiebreakerDialog'
import { CostanzaToggle, flipAll } from './CostanzaToggle'
import { SubmittedView } from './SubmittedView'
import { GameDetail } from '@/components/game/GameDetail'

export function PicksTab() {
  const league = useLeague()
  const { me, weeks, currentWeek, settings } = league
  const [viewed, setViewed] = useState<number | null>(null)
  const viewedWeek = viewed ?? currentWeek
  const week = weeks.find(w => w.week_number === viewedWeek) ?? null
  const data = useWeek(week?.id ?? null, me)
  const required = settings?.picks_per_week ?? 5

  const [jumpOpen, setJumpOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Map<string, string>>(new Map())
  const [beforeCostanza, setBeforeCostanza] = useState<Map<string, string> | null>(null)
  const [tbOpen, setTbOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [slump, setSlump] = useState(false)
  const [openGameId, setOpenGameId] = useState<string | null>(null)

  // Reset staged state whenever the viewed week changes.
  useEffect(() => { setEditing(false); setDraft(new Map()); setBeforeCostanza(null) }, [week?.id])

  // Costanza is offered when your last graded week was 1.5 points or worse.
  useEffect(() => {
    const prev = weeks.find(w => w.week_number === currentWeek - 1)
    if (!prev) return
    createClient().from('picks').select('result').eq('user_id', me).eq('week_id', prev.id).then(({ data: rows }) => {
      const graded = (rows ?? []).filter(r => r.result !== 'pending')
      setSlump(graded.length > 0 && graded.reduce((s, r) => s + pointsFor(r.result), 0) <= 1.5)
    })
  }, [weeks, currentWeek, me])

  const hasEntry = !!data.myEntry || data.myPicks.length > 0
  const allKickedOff = data.games.length > 0 && data.games.every(g => new Date(g.kickoff_time).getTime() <= Date.now())
  const mode = weekMode({ viewedWeek, currentWeek, hasEntry, allKickedOff })

  const tbGame = useMemo(() => pickTiebreakerGame(data.games), [data.games])
  const tbLabel = tbGame ? `${tbGame.kickoff_slot === 'sun_night' ? 'SNF · ' : ''}${tbGame.away_team} @ ${tbGame.home_team}` : 'Final game of the week'
  const tbStarted = !!tbGame && new Date(tbGame.kickoff_time).getTime() <= Date.now()

  const startEdit = () => {
    setDraft(new Map(data.myPicks.map(p => [p.game_id, p.picked_team])))
    setEditing(true)
  }

  const submit = async (guess: number | null) => {
    if (!week) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const res = await fetch('/api/entries', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ weekId: week.id, picks: [...draft].map(([gameId, team]) => ({ gameId, team })), tiebreakerGuess: guess }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) { setSubmitError(body.error ?? "Couldn't save your picks. Try again."); return }
      await data.reload()
      setTbOpen(false)
      setEditing(false)
      setDraft(new Map())
      setBeforeCostanza(null)
    } catch {
      setSubmitError("Couldn't reach the server. Try again.")
    } finally {
      setSubmitting(false)
    }
  }

  const openGames = data.games.filter(g => !isLocked(data.games, g.id) && g.spread !== null)
  const costanzaEligible = slump && draft.size === required && [...draft.keys()].every(id => openGames.some(g => g.id === id))
  const costanza = costanzaEligible || beforeCostanza ? (
    <CostanzaToggle on={!!beforeCostanza} onToggle={() => {
      if (beforeCostanza) { setDraft(beforeCostanza); setBeforeCostanza(null) }
      else { setBeforeCostanza(draft); setDraft(flipAll(draft, data.games)) }
    }} />
  ) : null

  if (league.loading || !week) return <div style={{ padding: 40, textAlign: 'center', color: theme.labelSecondary, fontSize: 13 }}>Loading…</div>

  const totalWeeks = weeks.length || 18
  return (
    <div style={{ position: 'relative' }}>
      <WeekNav week={viewedWeek} totalWeeks={totalWeeks} gameCount={week.gameCount}
        onPrev={() => setViewed(Math.max(1, viewedWeek - 1))} onNext={() => setViewed(Math.min(totalWeeks, viewedWeek + 1))}
        onPick={() => setJumpOpen(true)} />
      <WeekJumpSheet open={jumpOpen} onClose={() => setJumpOpen(false)} viewedWeek={viewedWeek} currentWeek={currentWeek}
        weeks={weeks} onSelect={setViewed} />

      {data.loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: theme.labelSecondary, fontSize: 13 }}>Loading…</div>
      ) : mode === 'future' ? (
        <div className="load-stagger" style={{ padding: '14px 16px 96px' }}>
          <SectionLabel>Available · sorted by kickoff</SectionLabel>
          {[...data.games].sort((a, b) => a.kickoff_time.localeCompare(b.kickoff_time)).map(g => (
            <PickTile key={g.id} game={g} picked={null} onPick={() => {}} locked={false} onScout={() => setOpenGameId(g.id)} />
          ))}
        </div>
      ) : mode === 'open' || editing ? (
        <PickView games={data.games} draft={draft} required={required}
          onToggle={(id, team) => { setDraft(prev => toggleDraft(prev, id, team, required) ?? prev); setBeforeCostanza(null) }}
          submitting={submitting} editing={editing} onCancelEdit={() => { setEditing(false); setDraft(new Map()) }}
          onSubmit={() => { setSubmitError(null); setTbOpen(true) }} costanza={costanza} onOpenGame={setOpenGameId} />
      ) : (
        <SubmittedView week={week} data={data} missed={mode === 'missed'} onEdit={
          data.games.some(g => !isLocked(data.games, g.id)) && mode === 'submitted' ? startEdit : undefined
        } tiebreakerGame={tbGame} onOpenGame={setOpenGameId} />
      )}

      {openGameId && data.games.length > 0 && (
        <GameDetail games={data.games} gameId={openGameId} myPicks={data.myPicks} allPicks={data.allPicks}
          players={league.players} me={me} onClose={() => setOpenGameId(null)} />
      )}

      {tbOpen && (
        <TiebreakerDialog gameLabel={tbLabel} started={tbStarted} initial={data.myEntry?.tiebreaker_guess ?? null}
          submitting={submitting} error={submitError} onBack={() => setTbOpen(false)} onSubmit={submit} />
      )}
    </div>
  )
}
