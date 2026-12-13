import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Returns a 401/403 response, or null when the signed-in user is a commissioner.
export async function requireCommissioner(): Promise<NextResponse | null> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data } = await supabase.from('users').select('role').eq('id', user.id).single()
  if (data?.role !== 'commissioner') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  return null
}
