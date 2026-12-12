// Super Bob Test's iOS-style light theme, with its accent blue swapped for
// Kellogg (Northwestern) purple. Every screen reads colors from here.
export const theme = {
  bg: '#F2F2F7',
  bgSecondary: '#FFFFFF',
  bgTertiary: '#F2F2F7',
  glassBase: 'rgba(255,255,255,0.82)',
  glassBorder: 'rgba(0,0,0,0.08)',
  glassShadow: '0 8px 32px rgba(0,0,0,0.10), 0 2px 8px rgba(0,0,0,0.06)',
  label: '#000000',
  labelSecondary: 'rgba(60,60,67,0.6)',
  labelTertiary: 'rgba(60,60,67,0.3)',
  fillPrimary: 'rgba(120,120,128,0.20)',
  fillSecondary: 'rgba(120,120,128,0.16)',
  fillTertiary: 'rgba(118,118,128,0.12)',
  separator: 'rgba(60,60,67,0.29)',
  tile: '#EFEFF0',
  tileShadow: '0 1px 2px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.10), inset 0 1px 0 rgba(255,255,255,0.85)',
  sunk: 'rgba(120,120,128,0.10)',
  sunkShadow: 'inset 0 1px 2px rgba(0,0,0,0.07)',
  accent: '#4E2A84',
  accentSoft: '#4E2A8414',
  green: '#34C759',
  red: '#FF3B30',
  orange: '#FF9500',
  purple: '#AF52DE',
  yellow: '#FFCC00',
  teal: '#32ADE6',
  indigo: '#5856D6',
  gold: '#C8901F',
  ash: '#8E8E93',
} as const

export type Theme = typeof theme

export const FONT_BODY = '-apple-system, "SF Pro Display", "Helvetica Neue", sans-serif'
export const FONT_DISPLAY = 'var(--font-anton), -apple-system, sans-serif'
