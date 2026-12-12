import { NextResponse } from 'next/server'
import { syncLines } from '@/lib/sync/syncLines'
import { requireCronSecret } from '@/lib/auth/requireCronSecret'

// A full-season sync run does up to ~2×18 sequential Supabase round trips
// plus two upstream API calls — give it headroom above Vercel's default.
export const maxDuration = 60

// Vercel Cron invokes this route via GET, with an Authorization header
// containing CRON_SECRET — see vercel.json for the schedule.
export async function GET(request: Request) {
  const denied = requireCronSecret(request)
  if (denied) return denied

  try {
    const result = await syncLines()
    return NextResponse.json(result)
  } catch (err) {
    console.error('Cron sync error:', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
