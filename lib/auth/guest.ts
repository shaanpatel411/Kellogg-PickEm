// "Try the demo": throwaway guest accounts so a visitor can see the league
// (and the Scouting Report) without an email round-trip.
export const GUEST_DOMAIN = 'guest.kelloggpickem.test'
export const GUEST_CAP_PER_HOUR = 40

export function guestIdentity(rand: number = Math.random()): { email: string; name: string } {
  const tag = String(Math.floor(rand * 10000) % 10000).padStart(4, '0')
  return { email: `guest-${tag}@${GUEST_DOMAIN}`, name: `Guest ${tag}` }
}

/** Simple abuse guard: at most GUEST_CAP_PER_HOUR new guests in any hour. */
export function guestAllowed(createdLastHour: number, cap = GUEST_CAP_PER_HOUR): boolean {
  return createdLastHour < cap
}
