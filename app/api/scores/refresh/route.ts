import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getSeasonInfo } from '@/lib/schedule'
import { syncWeekScores, gradeFinalGames } from '@/lib/sync/syncScores'
import { shouldRefresh } from '@/lib/sync/liveWindow'

// Any signed-in client may nudge a live score refresh; the server throttles
// it to one ESPN sync per minute, and only while games are live.
export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const admin = createAdminClient()
  try {
    const now = new Date()
    const { weekNumber, seasonYear } = getSeasonInfo(now)
    const [{ data: state }, { data: weekRow }] = await Promise.all([
      admin.from('sync_state').select('last_scores_sync_at').eq('id', 1).single(),
      admin.from('weeks').select('id, games(kickoff_time, status)')
        .eq('season_year', seasonYear).eq('week_number', weekNumber).maybeSingle(),
    ])
    const games = (weekRow?.games ?? []) as { kickoff_time: string; status: string }[]
    const last = state?.last_scores_sync_at ? new Date(state.last_scores_sync_at) : null
    if (!shouldRefresh(now, last, games.map(g => new Date(g.kickoff_time)), games.map(g => g.status))) {
      return NextResponse.json({ refreshed: false })
    }

    // Claim the slot first so concurrent clients don't all hit ESPN.
    await admin.from('sync_state').update({ last_scores_sync_at: now.toISOString() }).eq('id', 1)
    await syncWeekScores(admin, seasonYear, weekNumber, { withLines: false })
    await gradeFinalGames(admin, weekRow ? [weekRow.id] : undefined)
    return NextResponse.json({ refreshed: true })
  } catch (err) {
    console.error('Score refresh error:', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
