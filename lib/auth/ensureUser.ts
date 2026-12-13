import type { SupabaseClient } from '@supabase/supabase-js'
import { AVATAR_COLORS } from '@/lib/demo/players'
import { generateHistoryForUser } from '@/lib/demo/league'

// "jane.doe2027@kellogg.northwestern.edu" → "Jane Doe". Players can rename
// themselves later in Account; this is just a friendly default.
export function nameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? ''
  const words = local
    .replace(/[0-9]+/g, ' ')
    .split(/[._\-\s]+/)
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
  return words.length ? words.join(' ') : 'Player'
}

export function profileName(email: string, name?: string): string {
  return name?.trim() || nameFromEmail(email)
}

function colorFor(id: string): string {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

// First sign-in: create the league profile row, then give the player a
// preview-season history so every screen has their data. Safe to call on
// every sign-in — both steps are no-ops once done.
export async function ensureUser(admin: SupabaseClient, authUser: { id: string; email: string; name?: string }): Promise<{ created: boolean }> {
  const { data: existing, error: selectError } = await admin
    .from('users').select('id, name').eq('id', authUser.id).maybeSingle()
  if (selectError) throw selectError

  let name = existing?.name as string | undefined
  let created = false
  if (!existing) {
    name = profileName(authUser.email, authUser.name)
    const { error } = await admin.from('users').insert({
      id: authUser.id,
      name,
      email: authUser.email,
      display_name: name,
      avatar_color: colorFor(authUser.id),
    })
    if (error) throw error
    created = true
  }

  await generateHistoryForUser(admin, authUser.id, name!)
  return { created }
}
