import { NextResponse } from 'next/server'

// Fail closed: if CRON_SECRET itself is unset, never authorize — otherwise the
// check degrades to comparing against the literal "Bearer undefined".
export function requireCronSecret(request: Request): NextResponse | null {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  return null
}
