import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireCronSecret } from '@/lib/auth/requireCronSecret'
import { seedDemoLeague, wipeDemoData, generateHistoryForUser } from '@/lib/demo/league'
import { postLeagueEvents } from '@/lib/social/events'
import { seedDemoChatter } from '@/lib/demo/chatter'

export const maxDuration = 300

// Admin-only: { action: 'seed' | 'wipe' | 'history' | 'events', userId?, name? }
export async function POST(request: Request) {
  const denied = requireCronSecret(request)
  if (denied) return denied

  const body = await request.json().catch(() => ({}))
  const admin = createAdminClient()
  try {
    switch (body.action) {
      case 'seed':
        return NextResponse.json(await seedDemoLeague(admin))
      case 'events':
        return NextResponse.json({ posts: await postLeagueEvents(admin), chatter: await seedDemoChatter(admin) })
      case 'wipe':
        return NextResponse.json(await wipeDemoData(admin))
      case 'history': {
        if (!body.userId || !body.name) {
          return NextResponse.json({ error: 'userId and name are required' }, { status: 400 })
        }
        return NextResponse.json({ weeks: await generateHistoryForUser(admin, body.userId, body.name) })
      }
      default:
        return NextResponse.json({ error: 'action must be seed, wipe or history' }, { status: 400 })
    }
  } catch (err) {
    console.error('Demo league error:', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
