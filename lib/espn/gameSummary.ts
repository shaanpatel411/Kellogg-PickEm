// Normalizes ESPN's game summary into what the game detail view needs:
// state, score, live situation, Super Bob's 8 team-stat rows, and drives
// (newest first) with their plays.

export interface StatRow { label: string; home: string; away: string; homeValue: number; awayValue: number }
export interface Drive { team: string; description: string; result: string | null; plays: { period: number | null; clock: string | null; downDistance: string | null; text: string }[] }
export interface GameSummary {
  state: 'pre' | 'in' | 'post'
  period: number | null
  clock: string | null
  homeTeam: string | null
  awayTeam: string | null
  homeScore: number | null
  awayScore: number | null
  possession: string | null
  ballAbs: number | null
  downDistanceText: string | null
  stats: StatRow[]
  drives: Drive[]
}

const STAT_ROWS: { label: string; name: string }[] = [
  { label: 'Total Yards', name: 'totalYards' },
  { label: 'First Downs', name: 'firstDowns' },
  { label: 'Passing Yards', name: 'netPassingYards' },
  { label: 'Rushing Yards', name: 'rushingYards' },
  { label: '3rd Down', name: 'thirdDownEff' },
  { label: 'Time of Poss.', name: 'possessionTime' },
  { label: 'Turnovers', name: 'turnovers' },
  { label: 'Penalties', name: 'totalPenaltiesYards' },
]

// "32:04" → minutes, "5-12" → made count, "7-83" → count; plain numbers as-is.
function numeric(display: string): number {
  if (/^\d+:\d{2}$/.test(display)) {
    const [m, s] = display.split(':').map(Number)
    return m + s / 60
  }
  const lead = parseFloat(display.split('-')[0])
  return Number.isFinite(lead) ? lead : 0
}

type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

export function parseGameSummary(json: unknown): GameSummary {
  const d = (json ?? {}) as Json
  const comp = d.header?.competitions?.[0] ?? {}
  const stateRaw = comp.status?.type?.state
  const state: GameSummary['state'] = stateRaw === 'in' ? 'in' : stateRaw === 'post' ? 'post' : 'pre'
  const home = (comp.competitors ?? []).find((c: Json) => c.homeAway === 'home')
  const away = (comp.competitors ?? []).find((c: Json) => c.homeAway === 'away')
  const scored = state !== 'pre'
  const homeTeam = home?.team?.abbreviation ?? null
  const awayTeam = away?.team?.abbreviation ?? null

  const situation = d.situation ?? comp.situation ?? null
  let possession: string | null = null
  let ballAbs: number | null = null
  if (state === 'in' && situation) {
    const posId = situation.possession
    possession = [home, away].find((c: Json) => c?.team?.id && c.team.id === posId)?.team?.abbreviation ?? null
    const m = /^([A-Z]+)\s+(\d+)$/.exec(situation.possessionText ?? '')
    if (m) {
      const side = m[1] === 'WSH' ? 'WAS' : m[1]
      const yd = Number(m[2])
      ballAbs = side === awayTeam ? yd : side === homeTeam ? 100 - yd : 50
    }
  }

  const teams: Json[] = d.boxscore?.teams ?? []
  const statsFor = (homeAway: 'home' | 'away') => {
    const t = teams.find(x => x.homeAway === homeAway) ?? (homeAway === 'away' ? teams[0] : teams[1])
    const map = new Map<string, string>()
    for (const s of t?.statistics ?? []) map.set(s.name, s.displayValue)
    return map
  }
  let stats: StatRow[] = []
  if (scored && teams.length === 2) {
    const hs = statsFor('home')
    const as = statsFor('away')
    stats = STAT_ROWS.filter(r => hs.has(r.name) && as.has(r.name)).map(r => ({
      label: r.label,
      home: hs.get(r.name)!,
      away: as.get(r.name)!,
      homeValue: numeric(hs.get(r.name)!),
      awayValue: numeric(as.get(r.name)!),
    }))
  }

  const rawDrives: Json[] = [...(d.drives?.previous ?? []), ...(d.drives?.current ? [d.drives.current] : [])]
  const drives: Drive[] = rawDrives.reverse().map(dr => ({
    team: dr.team?.abbreviation === 'WSH' ? 'WAS' : dr.team?.abbreviation ?? '',
    description: dr.description ?? '',
    result: dr.displayResult ?? null,
    plays: [...(dr.plays ?? [])].reverse().map((p: Json) => ({
      period: p.period?.number ?? null,
      clock: p.clock?.displayValue ?? null,
      downDistance: p.start?.downDistanceText ?? null,
      text: p.text ?? '',
    })),
  }))

  return {
    state,
    period: scored ? comp.status?.period ?? null : null,
    clock: state === 'in' ? comp.status?.displayClock ?? null : null,
    homeTeam: homeTeam === 'WSH' ? 'WAS' : homeTeam,
    awayTeam: awayTeam === 'WSH' ? 'WAS' : awayTeam,
    homeScore: scored && home ? Number(home.score ?? 0) : null,
    awayScore: scored && away ? Number(away.score ?? 0) : null,
    possession,
    ballAbs,
    downDistanceText: state === 'in' ? situation?.downDistanceText ?? null : null,
    stats,
    drives,
  }
}
