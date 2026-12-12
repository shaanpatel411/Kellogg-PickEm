// The four Super Bob tabs. `title` renders in Anton in the header; when
// `accentWord` is set, that second word is drawn in the accent color
// ("MY SEASON", "POOL STATS").
export interface TabDef { href: string; label: string; title: string; accentWord?: string }

export const TABS: TabDef[] = [
  { href: '/picks', label: 'Picks', title: 'Picks' },
  { href: '/standings', label: 'Standings', title: 'Standings' },
  { href: '/season', label: 'My Season', title: 'My', accentWord: 'Season' },
  { href: '/stats', label: 'Stats', title: 'Pool', accentWord: 'Stats' },
]

export function tabForPath(pathname: string): TabDef {
  return TABS.find(t => pathname === t.href || pathname.startsWith(`${t.href}/`)) ?? TABS[0]
}
