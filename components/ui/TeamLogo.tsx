/* eslint-disable @next/next/no-img-element */
import { teamLogoUrl, teamColors } from '@/lib/teams'
import type { CSSProperties } from 'react'

// ESPN team logo with a colored-initials fallback if the image fails.
export function TeamLogo({ code, size = 24, dim = false, style }: { code: string; size?: number; dim?: boolean; style?: CSSProperties }) {
  return (
    <img
      src={teamLogoUrl(code)} alt={code} width={size} height={size} loading="lazy"
      style={{ width: size, height: size, objectFit: 'contain', opacity: dim ? 0.5 : 1, flexShrink: 0, ...style }}
      onError={e => {
        const img = e.currentTarget
        img.style.display = 'none'
        const parent = img.parentElement
        if (parent && !parent.querySelector('.logo-fallback')) {
          const div = document.createElement('div')
          div.className = 'logo-fallback'
          div.textContent = code
          const c = teamColors(code).primary
          div.style.cssText = `width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;font-size:${Math.round(size * 0.4)}px;font-weight:700;color:${c};background:${c}22;border-radius:${size / 2}px;`
          parent.appendChild(div)
        }
      }}
    />
  )
}
