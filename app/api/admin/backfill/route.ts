import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireCronSecret } from '@/lib/auth/requireCronSecret'
import { syncWeekScores, gradeFinalGames } from '@/lib/sync/syncScores'
import { tuesdayLinesPostedBefore } from '@/lib/sync/backfillHelpers'

export const maxDuration = 300

const SEASON_YEAR = 2026

// One-time (idempotent) backfill of real 2026 results + closing lines for
// weeks 1..through, run while the database was paused. Admin-only.
export async function POST(request: Request) {
  const denied = requireCronSecret(request)
  if (denied) return denied

  const through = Number(new URL(request.url).searchParams.get('through') ?? '14')
  const admin = createAdminClient()

  try {
    // Shaan's August preseason test picks — test data, superseded by the seed.
    const { error: delPicksError } = await admin.from('picks').delete().lt('created_at', '2026-09-01')
    if (delPicksError) throw delPicksError

    const weeks = []
    for (let week = 1; week <= through; week++) {
      const result = await syncWeekScores(admin, SEASON_YEAR, week, { withLines: true })

      const { data: weekRow, error: weekError } = await admin
        .from('weeks').select('id').eq('season_year', SEASON_YEAR).eq('week_number', week).single()
      if (weekError || !weekRow) throw weekError

      // Odds-API rows ESPN never confirmed (stale preseason duplicates) are
      // orphans once ESPN has re-homed the real games; drop them.
      const { data: orphans, error: orphanError } = await admin
        .from('games').delete().eq('week_id', weekRow.id).is('espn_event_id', null).select('id')
      if (orphanError) throw orphanError

      const { data: kickoffs, error: kickoffError } = await admin
        .from('games').select('kickoff_time').eq('week_id', weekRow.id)
        .order('kickoff_time', { ascending: true }).limit(1)
      if (kickoffError) throw kickoffError
      const lockTime = kickoffs?.[0]?.kickoff_time
      if (lockTime) {
        const { error: updError } = await admin.from('weeks').update({
          lock_time: lockTime,
          lines_snapshot_at: tuesdayLinesPostedBefore(lockTime),
        }).eq('id', weekRow.id)
        if (updError) throw updError
      }

      weeks.push({ week, ...result, orphansRemoved: orphans?.length ?? 0 })
    }

    const graded = await gradeFinalGames(admin)
    return NextResponse.json({ weeks, graded })
  } catch (err) {
    console.error('Backfill error:', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
