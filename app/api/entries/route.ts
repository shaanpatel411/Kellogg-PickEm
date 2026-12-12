import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { validateEntry, type CardPick } from '@/lib/league/validateEntry'
import { pickTiebreakerGame } from '@/lib/grading'

// POST /api/entries — submit (or resubmit) a whole weekly card:
// { weekId, picks: [{ gameId, team }], tiebreakerGuess }
export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => null) as { weekId?: string; picks?: CardPick[]; tiebreakerGuess?: number | null } | null
  if (!body?.weekId || !Array.isArray(body.picks)) {
    return NextResponse.json({ error: 'weekId and picks are required' }, { status: 400 })
  }

  const admin = createAdminClient()
  const [gamesRes, settingsRes, existingRes, entryRes] = await Promise.all([
    admin.from('games').select('id, home_team, away_team, spread, kickoff_time, kickoff_slot').eq('week_id', body.weekId),
    admin.from('league_settings').select('picks_per_week').eq('id', 1).single(),
    admin.from('picks').select('game_id, picked_team').eq('user_id', user.id).eq('week_id', body.weekId),
    admin.from('week_entries').select('tiebreaker_guess, first_submitted_at').eq('user_id', user.id).eq('week_id', body.weekId).maybeSingle(),
  ])
  if (gamesRes.error || !gamesRes.data?.length) return NextResponse.json({ error: 'Unknown week' }, { status: 404 })

  const games = gamesRes.data.map(g => ({ ...g, spread: g.spread === null ? null : Number(g.spread) }))
  const now = new Date()
  const tbGame = pickTiebreakerGame(games)
  const tiebreakerGameStarted = !!tbGame && new Date(tbGame.kickoff_time) <= now
  const guess = typeof body.tiebreakerGuess === 'number' ? body.tiebreakerGuess : null

  const result = validateEntry({
    picks: body.picks,
    tiebreakerGuess: guess,
    required: settingsRes.data?.picks_per_week ?? 5,
    games,
    existing: existingRes.data ?? [],
    now,
    tiebreakerGameStarted,
  })
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })

  const spreadOf = new Map(games.map(g => [g.id, g.spread]))
  const stamp = now.toISOString()
  try {
    if (result.toDelete.length) {
      const { error } = await admin.from('picks').delete().eq('user_id', user.id).in('game_id', result.toDelete)
      if (error) throw error
    }
    if (result.toUpsert.length) {
      const { error } = await admin.from('picks').upsert(result.toUpsert.map(p => ({
        user_id: user.id, week_id: body.weekId, game_id: p.gameId, picked_team: p.team,
        spread_at_pick_time: spreadOf.get(p.gameId), result: 'pending', generated: false, updated_at: stamp,
      })), { onConflict: 'user_id,game_id' })
      if (error) throw error
    }
    const tiebreaker = guess ?? entryRes.data?.tiebreaker_guess ?? null
    const { error: entryError } = await admin.from('week_entries').upsert({
      user_id: user.id, week_id: body.weekId, tiebreaker_guess: tiebreaker,
      first_submitted_at: entryRes.data?.first_submitted_at ?? stamp, last_submitted_at: stamp, generated: false,
    }, { onConflict: 'user_id,week_id' })
    if (entryError) throw entryError
    const { error: historyError } = await admin.from('submission_history').insert({
      user_id: user.id, week_id: body.weekId, submitted_at: stamp,
      picks: body.picks.map(p => ({ gameId: p.gameId, pickedTeam: p.team })), tiebreaker_guess: tiebreaker, generated: false,
    })
    if (historyError) throw historyError
  } catch (err) {
    console.error('Submit entry failed:', err)
    return NextResponse.json({ error: "Couldn't save your picks. Try again." }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
