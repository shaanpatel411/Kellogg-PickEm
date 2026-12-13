// A little made-up banter from the demo league so chat isn't empty.
// Deleted with the demo users (league_messages.user_id cascades).
import type { SupabaseClient } from '@supabase/supabase-js'
import { DEMO_EMAIL_DOMAIN } from './league'

const LINES: [player: string, week: number, hoursAfterFinal: number, text: string][] = [
  ['benjamin-lowe', 2, 2, 'Bears covered. I will be taking no questions.'],
  ['daniel-okafor', 3, 6, 'Faded the whole pool again. Somebody has to.'],
  ['priya-raman', 4, 3, 'Built a regression model for this. It said take the Lions. It was right.'],
  ['marcus-bell', 5, 1, 'Can we talk about how that MNF backdoor cover ruined my week'],
  ['connor-fitzgerald', 6, 4, 'Packers fan tax paid in full this week'],
  ['aisha-rahman', 7, 2, 'Section 47 is officially running the pool now'],
  ['kwame-boateng', 8, 5, 'Missed the TNF lock by two minutes. CIM week will do that to you.'],
  ['rachel-goldfarb', 9, 3, 'Chalk only from here on out. My heart can’t take the dogs.'],
  ['diego-castillo', 10, 2, 'Underdogs went 4-1 for me. Evanston Express stays undefeated in spirit.'],
  ['natalie-chen', 11, 6, 'Whoever keeps taking the Chargers — please stop'],
  ['samuel-adeyemi', 12, 2, 'Lions by a million. Respect the process.'],
  ['ethan-kowalski', 13, 4, 'Updated my pivot table. I’m still 26th.'],
]

export async function seedDemoChatter(admin: SupabaseClient): Promise<number> {
  const { data: users } = await admin.from('users').select('id, email').eq('is_demo', true)
  const ids = (users ?? []).map(u => u.id)
  if (ids.length === 0) return 0
  const { count } = await admin.from('league_messages').select('id', { count: 'exact', head: true }).in('user_id', ids)
  if ((count ?? 0) > 0) return 0
  const { data: weeks } = await admin.from('weeks').select('id, week_number, games(kickoff_time)').order('week_number')
  const rows = LINES.flatMap(([key, week, hours, body]) => {
    const u = users!.find(x => x.email === `${key}@${DEMO_EMAIL_DOMAIN}`)
    const w = weeks?.find(x => x.week_number === week)
    const kicks = (w?.games ?? []).map((g: { kickoff_time: string }) => new Date(g.kickoff_time).getTime())
    if (!u || kicks.length === 0) return []
    return [{ user_id: u.id, kind: 'user', body, created_at: new Date(Math.max(...kicks) + (5 + hours) * 3600_000).toISOString() }]
  })
  if (rows.length) {
    const { error } = await admin.from('league_messages').insert(rows)
    if (error) throw error
  }
  return rows.length
}
