// Display formatting shared by every tab (Super Bob's `lS`, `id`, `iG`, `a4`).

export const DISPLAY_TZ = 'America/Chicago'

function dayIndex(d: Date, tz: string): number {
  const [y, m, day] = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(d).split('-').map(Number)
  return Date.UTC(y, m - 1, day) / 86_400_000
}

// "Sun · 12:00 PM" within the coming week, "Sun, Dec 20 · 12:00 PM" beyond it.
export function kickoffLabel(iso: string, now = new Date(), tz = DISPLAY_TZ): string {
  const t = new Date(iso)
  const time = t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: tz })
  const days = dayIndex(t, tz) - dayIndex(now, tz)
  if (days >= 0 && days <= 6) {
    return `${t.toLocaleDateString('en-US', { weekday: 'short', timeZone: tz })} · ${time}`
  }
  return `${t.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: tz })} · ${time}`
}

export function spreadText(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  const v = Number(n)
  if (v === 0) return 'PK'
  return v > 0 ? `+${v}` : `${v}`
}

// A team's own line from the stored home line.
export function teamSpread(game: { home_team: string; spread: number | null }, team: string): number | null {
  if (game.spread === null) return null
  const home = Number(game.spread)
  return team === game.home_team ? home : -home
}

export function quarterLabel(status: string, period: number | null, clock: string | null): string {
  if (status === 'final') return 'Final'
  if (status === 'scheduled' || !period) return 'Kicking off'
  if (period === 2 && (clock === '0:00' || clock === null)) return 'Halftime'
  const q = period > 4 ? 'OT' : `Q${period}`
  return clock ? `${q} · ${clock}` : q
}

const NETWORK_TAGS: Record<string, { label: string; color: string }> = {
  NBC: { label: 'SNF', color: '#AF52DE' },
  ESPN: { label: 'MNF', color: '#FF3B30' },
  ABC: { label: 'MNF', color: '#FF3B30' },
  PRIME: { label: 'TNF', color: '#FF9500' },
  NETFLIX: { label: 'NETFLIX', color: '#E50914' },
  PEACOCK: { label: 'PEACOCK', color: '#00B7E0' },
  NFLN: { label: 'NFL NET', color: '#013369' },
  CBS: { label: 'CBS', color: '#0072CE' },
  FOX: { label: 'FOX', color: '#1B1464' },
  YOUTUBE: { label: 'YOUTUBE', color: '#FF0000' },
}

export function networkTag(network: string | null | undefined): { label: string; color: string } | null {
  if (!network) return null
  const key = network.toUpperCase().replace(/\s+/g, ' ').trim()
  const norm = key.startsWith('PRIME') ? 'PRIME' : key.startsWith('NFL N') ? 'NFLN' : key.split(' ')[0]
  return NETWORK_TAGS[norm] ?? { label: key, color: '#8E8E93' }
}
