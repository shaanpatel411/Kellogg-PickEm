// The made-up Kellogg Pick'Em preview league. Every name here is invented —
// never copy real Super Bob Test players into this list.

export type Persona = 'chalk' | 'dog' | 'home' | 'loyalist' | 'contrarian' | 'coinflip' | 'sharp'

export interface DemoPlayer {
  key: string
  name: string
  displayName: string
  avatarColor: string
  persona: Persona
  favoriteTeam?: string
  missRate: number
  editRate: number
  timing: 'early' | 'mid' | 'late'
}

export const AVATAR_COLORS = [
  '#4E2A84', '#836EAA', '#B6ACD1', '#E4002B', '#F2A900', '#2E7D32',
  '#1565C0', '#00838F', '#D84315', '#6D4C41', '#AD1457', '#37474F',
]

type Row = [name: string, nickname: string | null, persona: Persona, timing: DemoPlayer['timing'], editRate: number, missRate?: number, favoriteTeam?: string]

const ROWS: Row[] = [
  ['Priya Raman', 'Purple Reign', 'sharp', 'mid', 0.1],
  ['Marcus Bell', 'Lakefill Lounger', 'coinflip', 'late', 0.25],
  ['Elena Ortiz', 'Bid Points Baron', 'chalk', 'early', 0.05],
  ['Daniel Okafor', 'TG Legend', 'contrarian', 'late', 0.3],
  ['Hannah Whitfield', null, 'chalk', 'early', 0.1],
  ['Arjun Mehta', 'KWEST Warrior', 'dog', 'mid', 0.15],
  ['Caroline Asante', 'Case Comp Queen', 'sharp', 'early', 0.05],
  ['Benjamin Lowe', 'Bears Over Everything', 'loyalist', 'late', 0.2, 0, 'CHI'],
  ['Sofia Lindqvist', null, 'home', 'mid', 0.1],
  ['Kwame Boateng', 'Global Hub Hustler', 'coinflip', 'late', 0.2, 0.08],
  ['Rachel Goldfarb', 'Section 47', 'chalk', 'mid', 0.1],
  ['Diego Castillo', 'Evanston Express', 'dog', 'late', 0.2],
  ['Mei Tanaka', null, 'sharp', 'mid', 0.05],
  ['Connor Fitzgerald', 'Cheesehead Consultant', 'loyalist', 'early', 0.1, 0, 'GB'],
  ['Aisha Rahman', 'Dean\'s List Degen', 'contrarian', 'mid', 0.2],
  ['Lucas Moreau', null, 'coinflip', 'mid', 0.1],
  ['Grace Whitaker', 'Coffee Chat Capper', 'chalk', 'early', 0.05],
  ['Omar Haddad', 'CIM Week Survivor', 'home', 'late', 0.15],
  ['Natalie Chen', null, 'sharp', 'late', 0.1],
  ['Patrick Doyle', 'Sheridan Road Rager', 'coinflip', 'late', 0.3, 0.08],
  ['Isabel Ferreira', 'Allen Center Ace', 'dog', 'mid', 0.1],
  ['Samuel Adeyemi', 'Motor City MBA', 'loyalist', 'mid', 0.15, 0, 'DET'],
  ['Laura Benedetti', null, 'chalk', 'mid', 0.1],
  ['Ethan Kowalski', 'Pivot Table Pete', 'contrarian', 'early', 0.1],
  ['Nadia Petrov', 'Spread Sheet Pro', 'sharp', 'early', 0.05],
  ['James Whitmore', null, 'home', 'early', 0.05],
  ['Fatima Al-Sayed', 'Two-Year Takes', 'coinflip', 'mid', 0.15],
  ['Henry Calloway', 'Net Present Value', 'chalk', 'late', 0.2],
  ['Chloe Nakamura', null, 'dog', 'early', 0.1],
  ['Victor Alvarez', 'Skol Strategist', 'loyalist', 'late', 0.25, 0.08, 'MIN'],
  ['Emma Sorensen', 'Synergy Sam', 'coinflip', 'early', 0.05],
  ['Tobias Grant', 'Moneyline Manager', 'sharp', 'mid', 0.15],
  ['Leila Karimi', null, 'contrarian', 'mid', 0.15],
  ['Andrew McAllister', 'Harris Hall Hammer', 'chalk', 'early', 0.1],
  ['Yuki Hoshino', 'Noyes Street Nostradamus', 'home', 'mid', 0.2],
  ['Michael Brennan', 'Bears Bandwagon', 'loyalist', 'early', 0.1, 0, 'CHI'],
  ['Olivia Hartmann', null, 'coinflip', 'late', 0.25],
  ['Rohit Kapoor', 'Fade the Cohort', 'contrarian', 'late', 0.25],
  ['Stephanie Lowry', 'Chalk Talk', 'chalk', 'mid', 0.05],
  ['Gabriel Santos', null, 'dog', 'late', 0.2, 0.08],
  ['Ingrid Halvorsen', 'Frosty Evanston', 'sharp', 'early', 0.1],
  ['Nathaniel Brooks', 'Kellogg Cover Kid', 'home', 'late', 0.15],
  ['Zara Mitchell', null, 'chalk', 'early', 0.1],
  ['Kofi Mensah', 'Pack Attack', 'loyalist', 'mid', 0.15, 0, 'GB'],
  ['Amelia Strand', 'TAM Ranger', 'coinflip', 'mid', 0.1],
  ['Raj Venkataraman', null, 'contrarian', 'early', 0.05],
  ['Julia Kessler', 'Wildcat Wager', 'dog', 'mid', 0.15],
  ['Christopher Vance', 'Ryan Field Regular', 'chalk', 'late', 0.2],
  ['Ana Lucia Reyes', null, 'home', 'early', 0.1],
  ['Brendan Okoro', 'Grind Week', 'coinflip', 'late', 0.3, 0.08],
  ['Megan Thorsby', 'Lake Michigan Line', 'sharp', 'mid', 0.1],
  ['Wei Zhang', null, 'chalk', 'mid', 0.05],
  ['Felix Dumont', 'Honolulu Blue MBA', 'loyalist', 'late', 0.2, 0, 'DET'],
  ['Charlotte Ainsley', 'Davis Street Dog', 'dog', 'early', 0.1],
  ['Hassan Jaber', null, 'coinflip', 'early', 0.15],
  ['Lauren Pierce', 'Purple Pick Six', 'chalk', 'late', 0.15],
  ['Mateo Rossi', 'Case Interview Closer', 'contrarian', 'mid', 0.1],
  ['Sienna Clarke', null, 'coinflip', 'mid', 0.2],
  ['Dev Malhotra', 'Bears Believer', 'loyalist', 'mid', 0.1, 0, 'CHI'],
  ['Eleanor Voss', 'The 1Y Hustle', 'home', 'mid', 0.1],
]

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

export const DEMO_PLAYERS: DemoPlayer[] = ROWS.map(([name, nickname, persona, timing, editRate, missRate, favoriteTeam], i) => ({
  key: slug(name),
  name,
  displayName: nickname ?? name,
  avatarColor: AVATAR_COLORS[i % AVATAR_COLORS.length],
  persona,
  timing,
  editRate,
  missRate: missRate ?? 0,
  ...(favoriteTeam ? { favoriteTeam } : {}),
}))

// Real users get a believable but unremarkable generated history.
export function NEUTRAL_PLAYER(key: string, name: string): DemoPlayer {
  return {
    key,
    name,
    displayName: name,
    avatarColor: AVATAR_COLORS[0],
    persona: 'coinflip',
    timing: 'mid',
    editRate: 0.15,
    missRate: 0,
  }
}
