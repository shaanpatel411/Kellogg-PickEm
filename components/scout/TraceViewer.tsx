'use client'
// The agent's trace, for the commissioner (and for anyone reviewing how the
// agent works): trigger → each model turn and tool call → verifier decisions
// → writer outcome, with tokens and cost per run.
import { useEffect, useState } from 'react'
import { theme } from '@/lib/ui/theme'
import { relLabel } from '@/components/social/socialKit'

interface Step { turn: number; kind: string; name?: string; input?: unknown; result?: string; text?: string; stop_reason?: string | null; ms: number }
interface Decision { title: string; kind: string; direction: string; kept: boolean; reason: string }
interface Run {
  id: string; started_at: string; finished_at: string | null; trigger: string; model: string; status: string; error: string | null
  steps: Step[]; verifier: Decision[]; input_tokens: number; output_tokens: number; cost_usd: number
  games: { home_team: string; away_team: string; kickoff_time: string } | null
}

const STATUS_COLOR: Record<string, string> = { ok: theme.green, no_explanation: theme.orange, failed: theme.red, running: theme.ash }
const mono = { fontFamily: 'var(--font-plex-mono), ui-monospace, monospace', fontSize: 11 } as const

export function TraceViewer() {
  const [runs, setRuns] = useState<Run[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/scout/runs', { cache: 'no-store' })
      .then(async r => (r.ok ? setRuns(await r.json()) : setError(r.status === 403 ? 'Commissioners only.' : `Error ${r.status}`)))
      .catch(() => setError("Couldn't load runs."))
  }, [])

  return (
    <div style={{ padding: '14px 16px 40px' }}>
      <div style={{ fontSize: 20, fontWeight: 800 }}>Scout agent runs</div>
      <div style={{ fontSize: 13, color: theme.labelSecondary, margin: '4px 0 14px', lineHeight: 1.4 }}>
        Investigate (Sonnet, tool loop) → Verify (code) → Write (Haiku + number check). Newest first.
      </div>
      {error && <div style={{ color: theme.red, fontSize: 14 }}>{error}</div>}
      {!runs && !error && <div style={{ color: theme.labelSecondary, fontSize: 13 }}>Loading…</div>}
      {runs?.length === 0 && <div style={{ color: theme.labelSecondary, fontSize: 13 }}>No runs yet.</div>}
      {runs?.map(r => {
        const secs = r.finished_at ? ((Date.parse(r.finished_at) - Date.parse(r.started_at)) / 1000).toFixed(1) : '…'
        const isOpen = open === r.id
        return (
          <div key={r.id} style={{ background: theme.bgSecondary, borderRadius: 14, marginBottom: 10, overflow: 'hidden' }}>
            <button onClick={() => setOpen(isOpen ? null : r.id)} style={{ width: '100%', textAlign: 'left', border: 'none', background: 'transparent', padding: '12px 14px', cursor: 'pointer', fontFamily: 'inherit' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 8, height: 8, borderRadius: 4, background: STATUS_COLOR[r.status] ?? theme.ash }} />
                <b style={{ fontSize: 15 }}>{r.games ? `${r.games.away_team} @ ${r.games.home_team}` : 'Game'}</b>
                <span style={{ fontSize: 12, color: theme.labelSecondary }}>{r.status}{r.error ? ` · ${r.error}` : ''}</span>
                <span style={{ marginLeft: 'auto', fontSize: 11, color: theme.labelTertiary }}>{relLabel(r.started_at)}</span>
              </div>
              <div style={{ fontSize: 12, color: theme.labelSecondary, marginTop: 4 }}>
                trigger <b>{r.trigger}</b> · {r.steps.filter(s => s.kind === 'model').length} model turns · {r.steps.filter(s => s.kind === 'tool').length} tool calls · {secs}s · {(r.input_tokens + r.output_tokens).toLocaleString()} tokens · ${Number(r.cost_usd).toFixed(4)}
              </div>
            </button>
            {isOpen && (
              <div style={{ borderTop: `1px solid ${theme.separator}`, padding: '10px 14px 14px' }}>
                <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.1em', color: theme.accent, marginBottom: 6 }}>STEPS</div>
                {r.steps.map((s, i) => (
                  <div key={i} style={{ padding: '6px 0', borderBottom: `1px solid ${theme.separator}` }}>
                    <div style={{ fontSize: 12 }}>
                      <b>{s.turn ? `Turn ${s.turn}` : 'Writer'}</b> · {s.kind}{s.name ? ` · ${s.name}` : ''}{s.stop_reason ? ` · ${s.stop_reason}` : ''} <span style={{ color: theme.labelTertiary }}>{s.ms}ms</span>
                    </div>
                    {s.text && <div style={{ fontSize: 12, color: theme.labelSecondary, marginTop: 2, whiteSpace: 'pre-wrap' }}>{s.text}</div>}
                    {s.input !== undefined && <pre style={{ ...mono, margin: '4px 0 0', whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: theme.indigo }}>{JSON.stringify(s.input)}</pre>}
                    {s.result && <pre style={{ ...mono, margin: '4px 0 0', whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: s.kind === 'error' ? theme.red : theme.labelSecondary, maxHeight: 160, overflow: 'auto' }}>{s.result}</pre>}
                  </div>
                ))}
                <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.1em', color: theme.accent, margin: '12px 0 6px' }}>VERIFIER</div>
                {r.verifier.length === 0 && <div style={{ fontSize: 12, color: theme.labelTertiary }}>Not reached.</div>}
                {r.verifier.map((d, i) => (
                  <div key={i} style={{ fontSize: 12, padding: '4px 0', display: 'flex', gap: 6 }}>
                    <span style={{ color: d.kept ? theme.green : theme.red, fontWeight: 800 }}>{d.kept ? 'KEPT' : 'DROPPED'}</span>
                    <span><b>{d.title}</b> <span style={{ color: theme.labelTertiary }}>({d.kind}, {d.direction})</span> — {d.reason}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
