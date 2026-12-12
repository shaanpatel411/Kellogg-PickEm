import type { SupabaseClient } from '@supabase/supabase-js'
import { DEMO_PLAYERS, NEUTRAL_PLAYER, type DemoPlayer } from './players'
import { generateEntry, crowdLean, type GenGame } from './generateEntry'
import { buildEntryRows, type EntryRows } from './buildEntryRows'
import { gradeFinalGames, selectAll } from '@/lib/sync/syncScores'

export const DEMO_EMAIL_DOMAIN = 'demo.kelloggpickem.test'
const SEASON_YEAR = 2026

export interface GenWeek {
  weekId: string
  weekKey: string
  linesPostedAt: string
  lastKickoff: string
  games: GenGame[]
}

interface WeekWithGames {
  id: string
  week_number: number
  lines_snapshot_at: string
  games: {
    id: string; home_team: string; away_team: string; spread: number | null; over_under: number | null
    kickoff_time: string; kickoff_slot: string | null; home_score: number | null; away_score: number | null; status: string
  }[]
}

// Every week whose lines are posted, shaped for the generator.
export async function loadGenWeeks(admin: SupabaseClient, seasonYear = SEASON_YEAR, throughWeek?: number): Promise<GenWeek[]> {
  let q = admin
    .from('weeks')
    .select('id, week_number, lines_snapshot_at, games(id, home_team, away_team, spread, over_under, kickoff_time, kickoff_slot, home_score, away_score, status)')
    .eq('season_year', seasonYear)
    .not('lines_snapshot_at', 'is', null)
    .order('week_number')
  if (throughWeek) q = q.lte('week_number', throughWeek)
  const { data, error } = await q
  if (error) throw error
  return (data as WeekWithGames[]).filter(w => w.games.length > 0).map(w => ({
    weekId: w.id,
    weekKey: `${seasonYear}-${w.week_number}`,
    linesPostedAt: w.lines_snapshot_at,
    lastKickoff: w.games.reduce((max, g) => (g.kickoff_time > max ? g.kickoff_time : max), w.games[0].kickoff_time),
    games: w.games.map(g => ({
      id: g.id,
      homeTeam: g.home_team,
      awayTeam: g.away_team,
      spread: g.spread === null ? null : Number(g.spread),
      overUnder: g.over_under === null ? null : Number(g.over_under),
      kickoffTime: g.kickoff_time,
      kickoffSlot: g.kickoff_slot,
      homeScore: g.home_score,
      awayScore: g.away_score,
      final: g.status === 'final',
    })),
  }))
}

async function insertInBatches(admin: SupabaseClient, table: string, rows: object[]) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await admin.from(table).insert(rows.slice(i, i + 500))
    if (error) throw error
  }
}

async function existingEntryKeys(admin: SupabaseClient, userIds?: string[]): Promise<Set<string>> {
  const rows = await selectAll<{ user_id: string; week_id: string }>((from, to) => {
    let q = admin.from('week_entries').select('id, user_id, week_id')
    if (userIds) q = q.in('user_id', userIds)
    return q.order('id').range(from, to)
  })
  return new Set(rows.map(r => `${r.user_id}:${r.week_id}`))
}

// Generates and inserts entries for (player, week) pairs that don't have one.
async function writeEntries(
  admin: SupabaseClient,
  players: { userId: string; player: DemoPlayer }[],
  weeks: GenWeek[],
  generated: boolean,
  now: Date
): Promise<{ entries: number; picks: number }> {
  const have = await existingEntryKeys(admin, players.map(p => p.userId))
  const all: EntryRows[] = []
  for (const week of weeks) {
    const crowd = crowdLean(week.weekKey, week.games)
    const gamesById = new Map(week.games.map(g => [g.id, g]))
    for (const { userId, player } of players) {
      if (have.has(`${userId}:${week.weekId}`)) continue
      const entry = generateEntry(player, week.weekKey, week.games, week.linesPostedAt, crowd)
      if (!entry) continue
      all.push(buildEntryRows({ userId, weekId: week.weekId, entry, gamesById, generated, now, windowStart: week.linesPostedAt, windowEnd: week.lastKickoff }))
    }
  }
  await insertInBatches(admin, 'week_entries', all.map(r => r.entry))
  await insertInBatches(admin, 'submission_history', all.flatMap(r => r.history))
  await insertInBatches(admin, 'picks', all.flatMap(r => r.picks))
  return { entries: all.length, picks: all.reduce((n, r) => n + r.picks.length, 0) }
}

async function listAllAuthUsers(admin: SupabaseClient) {
  const users: { id: string; email?: string }[] = []
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw error
    users.push(...data.users)
    if (data.users.length < 1000) return users
  }
}

const demoEmail = (p: DemoPlayer) => `${p.key}@${DEMO_EMAIL_DOMAIN}`

// Creates (or reuses) the 60 demo players, then fills every lined week.
export async function seedDemoLeague(admin: SupabaseClient, now = new Date()): Promise<{ players: number; entries: number; picks: number; graded: number }> {
  const authUsers = await listAllAuthUsers(admin)
  const idByEmail = new Map(authUsers.map(u => [u.email ?? '', u.id]))

  const roster: { userId: string; player: DemoPlayer }[] = []
  for (const player of DEMO_PLAYERS) {
    const email = demoEmail(player)
    let userId = idByEmail.get(email)
    if (!userId) {
      // email_confirm skips the confirmation email; no mail is ever sent.
      const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { demo: true } })
      if (error) throw error
      userId = data.user.id
    }
    roster.push({ userId, player })
  }

  const { error: upsertError } = await admin.from('users').upsert(roster.map(({ userId, player }) => ({
    id: userId,
    name: player.name,
    email: demoEmail(player),
    display_name: player.displayName,
    avatar_color: player.avatarColor,
    is_demo: true,
  })))
  if (upsertError) throw upsertError

  const weeks = await loadGenWeeks(admin)
  const { entries, picks } = await writeEntries(admin, roster, weeks, false, now)
  const graded = await gradeFinalGames(admin)
  return { players: roster.length, entries, picks, graded }
}

// Daily: demo players enter any lined week they haven't entered yet.
export async function fillOpenWeeks(admin: SupabaseClient, now = new Date()): Promise<number> {
  const { data, error } = await admin.from('users').select('id, email').eq('is_demo', true)
  if (error) throw error
  const byEmail = new Map(DEMO_PLAYERS.map(p => [demoEmail(p), p]))
  const roster = (data ?? []).flatMap(u => {
    const player = byEmail.get(u.email)
    return player ? [{ userId: u.id as string, player }] : []
  })
  if (roster.length === 0) return 0
  const weeks = (await loadGenWeeks(admin)).filter(w => new Date(w.lastKickoff) > now)
  const { entries } = await writeEntries(admin, roster, weeks, false, now)
  return entries
}

// A real user's preview history for every fully-kicked-off week. No-op if the
// user already has any entry (so a second sign-in never regenerates).
export async function generateHistoryForUser(admin: SupabaseClient, userId: string, name: string, now = new Date()): Promise<number> {
  const { count, error } = await admin.from('week_entries').select('id', { count: 'exact', head: true }).eq('user_id', userId)
  if (error) throw error
  if ((count ?? 0) > 0) return 0
  const weeks = (await loadGenWeeks(admin)).filter(w => new Date(w.lastKickoff) <= now)
  const { entries } = await writeEntries(admin, [{ userId, player: NEUTRAL_PLAYER(userId, name) }], weeks, true, now)
  await gradeFinalGames(admin, weeks.map(w => w.weekId))
  return entries
}

// Removes every demo player (cascading their picks/entries/history) and every
// generated row for real users. Run before the real season launches.
export async function wipeDemoData(admin: SupabaseClient): Promise<{ usersDeleted: number }> {
  const authUsers = await listAllAuthUsers(admin)
  const demo = authUsers.filter(u => u.email?.endsWith(`@${DEMO_EMAIL_DOMAIN}`))
  for (const u of demo) {
    const { error } = await admin.auth.admin.deleteUser(u.id)
    if (error) throw error
  }
  for (const table of ['picks', 'week_entries', 'submission_history']) {
    const { error } = await admin.from(table).delete().eq('generated', true)
    if (error) throw error
  }
  return { usersDeleted: demo.length }
}
