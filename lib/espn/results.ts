// ESPN's free NFL API: per-week results (scores, status, clock) and each
// game's closing line. ESPN is the source of truth for results; the Odds API
// remains the source for upcoming weeks' lines.

export type EspnGameStatus = 'scheduled' | 'in_progress' | 'final'

export interface EspnGameResult {
  eventId: string
  homeTeam: string
  awayTeam: string
  kickoffTime: string
  status: EspnGameStatus
  homeScore: number | null
  awayScore: number | null
  period: number | null
  clock: string | null
  broadcastNetwork: string | null
}

export interface EspnClosingLine {
  homeSpread: number
  overUnder: number | null
}

const ESPN_TO_OURS: Record<string, string> = { WSH: 'WAS' }

export function normalizeEspnTeam(abbr: string): string {
  return ESPN_TO_OURS[abbr] ?? abbr
}

interface RawCompetitor { homeAway: 'home' | 'away'; score?: string; team: { abbreviation: string } }
interface RawEvent {
  id: string
  date: string
  competitions?: Array<{
    status?: { period?: number; displayClock?: string; type?: { state?: string } }
    competitors?: RawCompetitor[]
    broadcasts?: Array<{ names?: string[] }>
  }>
}

function mapState(state: string | undefined): EspnGameStatus {
  if (state === 'in') return 'in_progress'
  if (state === 'post') return 'final'
  return 'scheduled'
}

export function parseScoreboard(json: unknown): EspnGameResult[] {
  const events = ((json as { events?: RawEvent[] })?.events ?? [])
  const results: EspnGameResult[] = []
  for (const event of events) {
    const comp = event.competitions?.[0]
    const home = comp?.competitors?.find(c => c.homeAway === 'home')
    const away = comp?.competitors?.find(c => c.homeAway === 'away')
    if (!comp || !home || !away) continue
    const status = mapState(comp.status?.type?.state)
    const scored = status !== 'scheduled'
    results.push({
      eventId: event.id,
      homeTeam: normalizeEspnTeam(home.team.abbreviation),
      awayTeam: normalizeEspnTeam(away.team.abbreviation),
      kickoffTime: new Date(event.date).toISOString(),
      status,
      homeScore: scored ? Number(home.score ?? 0) : null,
      awayScore: scored ? Number(away.score ?? 0) : null,
      period: scored ? comp.status?.period ?? null : null,
      clock: status === 'in_progress' ? comp.status?.displayClock ?? null : null,
      broadcastNetwork: comp.broadcasts?.[0]?.names?.[0] ?? null,
    })
  }
  return results
}

export function parseClosingLine(json: unknown): EspnClosingLine | null {
  const first = (json as { pickcenter?: Array<{ spread?: number; overUnder?: number }> })?.pickcenter?.[0]
  if (!first || typeof first.spread !== 'number') return null
  return {
    homeSpread: first.spread,
    overUnder: typeof first.overUnder === 'number' ? first.overUnder : null,
  }
}

const ESPN_BASE = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl'

export async function fetchWeekResults(seasonYear: number, week: number): Promise<EspnGameResult[]> {
  const url = `${ESPN_BASE}/scoreboard?seasontype=2&week=${week}&dates=${seasonYear}&limit=100`
  const response = await fetch(url, { next: { revalidate: 0 } })
  if (!response.ok) throw new Error(`ESPN scoreboard error: ${response.status}`)
  return parseScoreboard(await response.json())
}

export async function fetchClosingLine(eventId: string): Promise<EspnClosingLine | null> {
  const response = await fetch(`${ESPN_BASE}/summary?event=${eventId}`, { next: { revalidate: 0 } })
  if (!response.ok) throw new Error(`ESPN summary error: ${response.status}`)
  return parseClosingLine(await response.json())
}
