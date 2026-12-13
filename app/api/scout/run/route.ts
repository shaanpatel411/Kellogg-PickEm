import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireCommissioner } from '@/lib/auth/requireCommissioner'
import { runScout, supabaseStore } from '@/lib/scout/pipeline'
import { clients } from '@/lib/scout/anthropic'

// POST /api/scout/run?game=<id> — commissioner re-runs one game on demand (demos).
export const maxDuration = 120

export async function POST(request: Request) {
  const denied = await requireCommissioner()
  if (denied) return denied
  const gameId = new URL(request.url).searchParams.get('game')
  if (!gameId) return NextResponse.json({ error: 'game is required' }, { status: 400 })
  try {
    return NextResponse.json(await runScout(supabaseStore(createAdminClient()), gameId, 'manual', clients()))
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
