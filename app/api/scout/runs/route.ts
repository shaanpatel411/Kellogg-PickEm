import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireCommissioner } from '@/lib/auth/requireCommissioner'

// GET /api/scout/runs — the last 30 agent runs with full traces (commissioner only).
export async function GET() {
  const denied = await requireCommissioner()
  if (denied) return denied
  const { data, error } = await createAdminClient()
    .from('scout_runs')
    .select('*, games(home_team, away_team, kickoff_time)')
    .order('started_at', { ascending: false })
    .limit(30)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
