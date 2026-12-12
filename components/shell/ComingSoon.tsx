import { theme } from '@/lib/ui/theme'

export function ComingSoon({ what }: { what: string }) {
  return (
    <div style={{ padding: '48px 24px', textAlign: 'center' }}>
      <div style={{ fontSize: 15, fontWeight: 700, color: theme.label }}>{what} is on its way</div>
      <div style={{ fontSize: 13, color: theme.labelSecondary, marginTop: 6 }}>This tab lands in an upcoming build.</div>
    </div>
  )
}
