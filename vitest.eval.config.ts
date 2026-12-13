import { defineConfig } from 'vitest/config'
import path from 'path'

// Scenario evals for the Scouting Report agent. These call the real model,
// so they're kept out of `npm test` and run with `npm run eval:scout`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['evals/**/*.eval.ts'],
    testTimeout: 180_000,
    fileParallelism: false,
  },
  resolve: { alias: { '@': path.resolve(__dirname, '.') } },
})
