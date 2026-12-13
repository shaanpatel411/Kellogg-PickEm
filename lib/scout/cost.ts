// Per-million-token list prices (USD) used for the trace's cost estimate.
// Input is billed at the full rate here (cache reads are cheaper), so this
// slightly overstates cost — a safe direction for a budget number.
const PRICES: Record<string, { input: number; output: number }> = {
  'claude-sonnet-5-5': { input: 2, output: 10 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5 },
}

export function costUsd(model: string, usage: { input: number; output: number }): number {
  const p = PRICES[model]
  if (!p) return 0
  return Math.round(((usage.input * p.input + usage.output * p.output) / 1_000_000) * 100_000) / 100_000
}
