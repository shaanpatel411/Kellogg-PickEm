import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ensureUser } from '@/lib/auth/ensureUser'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')

  if (code) {
    const supabase = await createClient()
    const { data } = await supabase.auth.exchangeCodeForSession(code)
    const user = data?.user
    if (user?.email) {
      try {
        await ensureUser(createAdminClient(), { id: user.id, email: user.email })
      } catch (err) {
        // Never block sign-in on profile/history setup.
        console.error('ensureUser failed:', err)
      }
    }
  }

  return NextResponse.redirect(`${origin}/picks`)
}
