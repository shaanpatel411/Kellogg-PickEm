import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireCronSecret } from '@/lib/auth/requireCronSecret'
import { tick } from '@/lib/scout/pipeline'
import { clients } from '@/lib/scout/anthropic'

// Called every 2 hours by .github/workflows/scout-tick.yml.
// Record lines → detect changes → run the agent where something changed → alert.
export const maxDuration = 300

export async function POST(request: Request) {
  const denied = requireCronSecret(request)
  if (denied) return denied
  try {
    return NextResponse.json(await tick(createAdminClient(), clients()))
  } catch (err) {
    console.error('scout tick failed:', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
