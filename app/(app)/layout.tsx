import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AppShell } from '@/components/shell/AppShell'
import { LeagueProvider } from '@/lib/league/LeagueContext'
import { SeasonProvider } from '@/lib/league/SeasonContext'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: profile }, { data: settings }] = await Promise.all([
    supabase.from('users').select('name, display_name, avatar_color').eq('id', user.id).maybeSingle(),
    supabase.from('league_settings').select('league_name, season_year').eq('id', 1).maybeSingle(),
  ])

  return (
    <LeagueProvider me={user.id}>
    <AppShell
      profile={{
        name: profile?.name ?? user.email ?? 'Player',
        displayName: profile?.display_name ?? profile?.name ?? 'Player',
        avatarColor: profile?.avatar_color ?? '#4E2A84',
        email: user.email ?? '',
      }}
      leagueLabel={`${settings?.league_name ?? "Kellogg Pick'Em"} ${settings?.season_year ?? ''}`.trim()}
    >
      <SeasonProvider>{children}</SeasonProvider>
    </AppShell>
    </LeagueProvider>
  )
}
