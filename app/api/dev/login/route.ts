import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isDevLoginAllowed } from '@/lib/auth/devLogin'
import { ensureUser } from '@/lib/auth/ensureUser'

// Local QA only: signs in as any existing league member without sending an
// email (magic-link redirects to localhost aren't allowlisted in Supabase).
export async function GET(request: Request) {
  if (!isDevLoginAllowed(process.env.NODE_ENV, request.headers.get('host'))) {
    return new NextResponse('Not found', { status: 404 })
  }
  const url = new URL(request.url)
  const email = url.searchParams.get('email')
  if (!email) return NextResponse.json({ error: 'email required' }, { status: 400 })

  const admin = createAdminClient()
  const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  if (error || !data.properties?.hashed_token) {
    return NextResponse.json({ error: error?.message ?? 'no token' }, { status: 400 })
  }
  const supabase = await createClient()
  const { data: session, error: verifyError } = await supabase.auth.verifyOtp({
    type: 'magiclink',
    token_hash: data.properties.hashed_token,
  })
  if (verifyError || !session.user) {
    return NextResponse.json({ error: verifyError?.message ?? 'verify failed' }, { status: 400 })
  }
  await ensureUser(admin, { id: session.user.id, email: session.user.email ?? email })
  return NextResponse.redirect(new URL(url.searchParams.get('next') ?? '/picks', url.origin))
}
