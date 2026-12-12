import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { parseGameSummary } from '@/lib/espn/gameSummary'

// GET /api/game/:id — our game id → ESPN summary, normalized for the game
// detail view. Short cache while live, long once final.
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: game } = await supabase.from('games').select('espn_event_id').eq('id', id).maybeSingle()
  if (!game?.espn_event_id) return NextResponse.json({ error: 'No ESPN data for this game yet' }, { status: 404 })

  const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${game.espn_event_id}`, { cache: 'no-store' })
  if (!res.ok) return NextResponse.json({ error: `ESPN error ${res.status}` }, { status: 502 })
  const summary = parseGameSummary(await res.json())
  const maxAge = summary.state === 'post' ? 86400 : summary.state === 'in' ? 10 : 300
  return NextResponse.json(summary, { headers: { 'Cache-Control': `private, max-age=${maxAge}` } })
}
