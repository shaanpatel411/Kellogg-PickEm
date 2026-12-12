// The local QA sign-in exists only for `next dev` on this machine. Production
// builds set NODE_ENV=production, and a real host never qualifies.
export function isDevLoginAllowed(nodeEnv: string | undefined, host: string | null): boolean {
  if (nodeEnv !== 'development' || !host) return false
  const hostname = host.split(':')[0]
  return hostname === 'localhost' || hostname === '127.0.0.1'
}
