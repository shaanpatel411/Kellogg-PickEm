import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ensureUser } from '@/lib/auth/ensureUser'
import { guestIdentity, guestAllowed, GUEST_DOMAIN } from '@/lib/auth/guest'

// POST /api/demo/login — "Try the demo". Creates a throwaway guest account,
// signs it in server-side (no email sent), gives it the usual preview-season
// history, and lands on /picks. Capped per hour so it can't be used to flood
// the database.
export const maxDuration = 60

export async function POST(request: Request) {
  const origin = new URL(request.url).origin
  const fail = (msg: string) => NextResponse.redirect(`${origin}/login?demo_error=${encodeURIComponent(msg)}`, 303)
  const admin = createAdminClient()

  const since = new Date(Date.now() - 3600_000).toISOString()
  const { count } = await admin.from('users').select('id', { count: 'exact', head: true })
    .like('email', `%@${GUEST_DOMAIN}`).gte('created_at', since)
  if (!guestAllowed(count ?? 0)) return fail('The demo is busy right now. Try again in a little while.')

  // Create the guest (retry on the rare tag collision).
  let guest = guestIdentity()
  for (let i = 0; i < 4; i++) {
    const { error } = await admin.auth.admin.createUser({ email: guest.email, email_confirm: true, user_metadata: { guest: true } })
    if (!error) break
    if (i === 3) return fail("Couldn't start the demo. Try again.")
    guest = guestIdentity()
  }

  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: 'magiclink', email: guest.email })
  if (linkError || !link.properties?.hashed_token) return fail("Couldn't start the demo. Try again.")
  const supabase = await createClient()
  const { data: session, error: verifyError } = await supabase.auth.verifyOtp({ type: 'magiclink', token_hash: link.properties.hashed_token })
  if (verifyError || !session.user) return fail("Couldn't start the demo. Try again.")

  try {
    await ensureUser(admin, { id: session.user.id, email: guest.email, name: guest.name })
  } catch (err) {
    console.error('demo ensureUser failed:', err)
  }
  return NextResponse.redirect(`${origin}/picks`, 303)
}
