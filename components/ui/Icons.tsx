// Lucide-style stroke icons (24×24 viewBox) used across the app, plus the four
// tab icons from Super Bob Test (target, bars, clipboard-check, trend line).
import type { CSSProperties, ReactNode } from 'react'

interface IconProps { size?: number; strokeWidth?: number; color?: string; style?: CSSProperties }

function Svg({ size = 22, strokeWidth = 2, color = 'currentColor', style, children }: IconProps & { children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden style={style}>
      {children}
    </svg>
  )
}

export const PicksIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></Svg>
)
export const StandingsIcon = (p: IconProps) => (
  <Svg {...p}><path d="M3 3v18h18" /><path d="M8 17v-3" /><path d="M13 17V5" /><path d="M18 17V9" /></Svg>
)
export const SeasonIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
    <path d="m9 14 2 2 4-4" />
  </Svg>
)
export const StatsIcon = (p: IconProps) => (
  <Svg {...p}><path d="M2 17l6.5-6.5 5 5L22 7" /><path d="M16 7h6v6" /></Svg>
)
export const MegaphoneIcon = (p: IconProps) => (
  <Svg {...p}><path d="m3 11 18-5v12L3 14v-3z" /><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" /></Svg>
)
export const ChatIcon = (p: IconProps) => (
  <Svg {...p}><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /></Svg>
)
export const ChevronLeft = (p: IconProps) => <Svg {...p}><path d="m15 18-6-6 6-6" /></Svg>
export const ChevronRight = (p: IconProps) => <Svg {...p}><path d="m9 18 6-6-6-6" /></Svg>
export const ChevronDown = (p: IconProps) => <Svg {...p}><path d="m6 9 6 6 6-6" /></Svg>
export const CloseIcon = (p: IconProps) => <Svg {...p}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></Svg>
export const ShareIcon = (p: IconProps) => (
  <Svg {...p}><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><path d="m16 6-4-4-4 4" /><path d="M12 2v13" /></Svg>
)
export const LockIcon = (p: IconProps) => (
  <Svg {...p}><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></Svg>
)
export const AlertIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" /></Svg>
)
