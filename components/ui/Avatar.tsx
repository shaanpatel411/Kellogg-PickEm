// Initials avatar on the player's color.
export function initialsFor(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return words.slice(0, 2).map(w => w[0]!.toUpperCase()).join('')
}

export function Avatar({ name, color, size = 28, ring }: { name: string; color: string; size?: number; ring?: string }) {
  return (
    <span data-avatar style={{
      width: size, height: size, borderRadius: size / 2, background: color, color: '#FFF',
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      fontSize: Math.round(size * 0.38), fontWeight: 700, letterSpacing: '-0.02em',
      boxShadow: ring ? `0 0 0 2px ${ring}` : undefined,
    }}>
      {initialsFor(name)}
    </span>
  )
}
