'use client'
// Bottom sheet with scrim (Super Bob's "Jump to week" sheet pattern).
import { useEffect, useState, type ReactNode } from 'react'
import { theme } from '@/lib/ui/theme'
import { CloseIcon } from './Icons'

export function Sheet({ open, onClose, title, children, maxHeight = '70vh' }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; maxHeight?: string
}) {
  const [closing, setClosing] = useState(false)
  useEffect(() => { if (open) setClosing(false) }, [open])
  if (!open) return null
  const close = () => {
    if (closing) return
    setClosing(true)
    window.setTimeout(onClose, 240)
  }
  return (
    <div onClick={close} style={{ position: 'fixed', inset: 0, zIndex: 140, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'flex-end' }}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}
        className={closing ? 'sheet-out' : 'sheet-in'}
        style={{ width: '100%', maxHeight, display: 'flex', flexDirection: 'column', background: theme.bgSecondary, borderTopLeftRadius: 18, borderTopRightRadius: 18 }}>
        <div style={{ flexShrink: 0, padding: '14px 16px 10px', borderBottom: `1px solid ${theme.separator}`, display: 'flex', alignItems: 'center' }}>
          <div style={{ flex: 1, fontSize: 16, fontWeight: 700, color: theme.label }}>{title}</div>
          <button onClick={close} aria-label="Close" style={{ width: 30, height: 30, borderRadius: 15, background: theme.fillSecondary, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CloseIcon size={16} strokeWidth={2.5} color={theme.labelSecondary} />
          </button>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', padding: '4px 8px calc(env(safe-area-inset-bottom) + 16px)' }}>
          {children}
        </div>
      </div>
    </div>
  )
}
