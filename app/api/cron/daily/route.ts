import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireCronSecret } from '@/lib/auth/requireCronSecret'
import { getSeasonInfo } from '@/lib/schedule'
import { syncWeekScores, gradeFinalGames } from '@/lib/sync/syncScores'
import { fillOpenWeeks } from '@/lib/demo/league'
import { postLeagueEvents } from '@/lib/social/events'

export const maxDuration = 60

// Daily (vercel.json): sync this + last week's scores, grade finals, let demo
// players enter newly lined weeks, and stamp sync_state. That write is also
// the keep-alive that stops Supabase's free tier from pausing the project.
export async function GET(request: Request) {
  const denied = requireCronSecret(request)
  if (denied) return denied

  const admin = createAdminClient()
  try {
    const { weekNumber, seasonYear } = getSeasonInfo(new Date())
    const synced = []
    for (const week of [weekNumber - 1, weekNumber].filter(w => w >= 1 && w <= 18)) {
      synced.push({ week, ...(await syncWeekScores(admin, seasonYear, week, { withLines: false })) })
    }
    const graded = await gradeFinalGames(admin)
    const demoEntries = await fillOpenWeeks(admin)
    const posts = await postLeagueEvents(admin)
    const { error } = await admin.from('sync_state').update({ last_scores_sync_at: new Date().toISOString() }).eq('id', 1)
    if (error) throw error
    return NextResponse.json({ synced, graded, demoEntries, posts })
  } catch (err) {
    console.error('Daily cron error:', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
