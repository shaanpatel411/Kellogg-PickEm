// Shared types for the Scouting Report pipeline:
//   investigate (agent) → verify (code) → write (small model + post-check).

export type Direction = 'toward_home' | 'toward_away' | 'priced_in'
/** 'result' = a recent game result; shown as LIKELY (timing + direction checked, not a confirmed cause). */
export type SignalKind = 'line_move' | 'injury' | 'news' | 'result'
export type Trigger = 'new_game' | 'line_move' | 'injury_change' | 'news' | 'stale' | 'manual'

/** What the investigator proposes. Nothing here is trusted until verify() passes it. */
export interface ProposedSignal {
  kind: SignalKind
  title: string
  detail: string
  direction: Direction
  evidence: string[]
  claims?: { moved_points?: number; event_time?: string; move_time?: string }
}

export interface Findings {
  status: 'explained' | 'no_explanation'
  signals: ProposedSignal[]
}

export type VerifiedSignal = ProposedSignal

/** Facts for section 01, all computed in code. */
export interface LineFacts {
  pool: number | null            // pool's locked home line (null until Tuesday's lock)
  market: number | null          // median home line across books (null if < 2 books)
  opened: { spread: number; at: string | null } | null   // ESPN gives no timestamp for its opener
  booksAgree: number             // books within ±0.5 of the median
  books: number
  crossed: number[]              // key numbers crossed between opener (or pool) and market
  biggestMover: { day: string; points: number; cause: string } | null
  venue?: string | null          // header context, carried with the facts
  watch?: WatchFacts             // context shown when nothing explains the line
  records?: { home: string | null; away: string | null }
}

/** Context, not causes: what a fan would want to know when the line is quiet. All from data, no model. */
export interface WatchFacts {
  steadySince: string | null     // first reading's time, only when the line hasn't moved since
  results: { team: string; opponent: string; home: boolean; score: number; oppScore: number; cover: number }[]
  injuries: { team: string; player: string; position: string | null; status: string; updated: string }[]
}

export interface Pull {
  home: number
  away: number
  pricedIn: number
  lean: number                   // (home − away) / max(1, home + away), in [−1, 1]
}

export interface ReportText {
  headline: string               // 02 headline
  lineHeadline: string           // 01 headline (template only)
  lineExplain: string            // 01 one-liner (template only)
  cards: { title: string; detail: string }[]
  read: string                   // 03 paragraph
}

/** What we compare against on the next tick to decide whether to re-run. */
export interface ReportInputs {
  market: number | null
  injuries: Record<string, string>   // "<TEAM>:<player>" → status
  newsIds: string[]
}

export interface ReportRow {
  game_id: string
  run_id: string | null
  updated_at: string
  status: 'ok' | 'no_explanation'
  line: LineFacts
  signals: VerifiedSignal[]
  pull: Pull
  text: ReportText
  sources_count: number
  inputs: ReportInputs
}
