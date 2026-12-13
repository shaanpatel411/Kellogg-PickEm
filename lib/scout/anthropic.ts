// The only file that talks to the Anthropic API. The agent and writer depend
// on the tiny ModelClient / WriterClient interfaces, so tests and evals can
// swap in scripted fakes or recorded runs.
import Anthropic from '@anthropic-ai/sdk'
import type { ModelClient } from './agent'
import type { WriterClient } from './write'

let sdk: Anthropic | null = null
const client = () => (sdk ??= new Anthropic({ maxRetries: 1 }))

export function investigatorClient(): ModelClient {
  return {
    create: params => client().beta.messages.create(
      {
        ...params,
        // On a safety decline, the API re-runs the same request on a fallback
        // model inside the same call instead of failing the run.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      },
      { timeout: 30_000 },
    ),
  }
}

export function writerClient(): WriterClient {
  return { create: params => client().messages.create(params, { timeout: 20_000 }) }
}

export function clients() {
  return { investigator: investigatorClient(), writer: writerClient() }
}
