'use client'
// Super Bob's round "liquid glass" button: translucent white disc with a
// bright rim, soft shadow, specular highlight and a press-scale.
import { useState, type CSSProperties, type ReactNode } from 'react'

export function GlassButton(props: {
  onClick?: () => void
  ariaLabel: string
  size?: number
  disabled?: boolean
  background?: string
  style?: CSSProperties
  /** 'flow' sizes the button to its content (e.g. a text pill) instead of a fixed circle. */
  layout?: 'cover' | 'flow'
  children: ReactNode
}) {
  const { onClick, ariaLabel, size = 34, disabled = false, background = 'rgba(255,255,255,0.72)', style, layout = 'cover', children } = props
  const [pressed, setPressed] = useState(false)
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      disabled={disabled}
      onPointerDown={() => !disabled && setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      style={{
        position: 'relative', width: size, height: size, borderRadius: size / 2,
        background: 'transparent', border: 'none', padding: 0, flexShrink: 0,
        cursor: disabled ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
        WebkitTapHighlightColor: 'transparent',
        transform: pressed ? 'scale(0.94)' : 'scale(1)',
        transition: pressed ? 'transform 90ms cubic-bezier(.2,.7,.3,1)' : 'transform 420ms cubic-bezier(.3,1.28,.55,1)',
        ...style,
      }}
    >
      <span aria-hidden style={{
        position: 'absolute', inset: 0, borderRadius: size / 2, overflow: 'hidden', background,
        border: '1px solid rgba(255,255,255,0.5)',
        boxShadow: '0 0 0 1px rgba(0,0,0,0.09), 0 1px 3px rgba(0,0,0,0.08), 0 6px 16px rgba(0,0,0,0.07), inset 0 1px 0 rgba(255,255,255,0.7)',
        backdropFilter: 'blur(10px) saturate(160%)', WebkitBackdropFilter: 'blur(10px) saturate(160%)',
      }}>
        <span style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 32% 24%, rgba(255,255,255,0.38) 0px, rgba(255,255,255,0.10) 15px, rgba(255,255,255,0) 27px)' }} />
        <span style={{ position: 'absolute', inset: 0, background: 'linear-gradient(165deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.05) 52%, rgba(0,0,0,0.03) 100%)' }} />
      </span>
      <span style={layout === 'cover'
        ? { position: 'absolute', inset: 0, zIndex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }
        : { position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {children}
      </span>
    </button>
  )
}
