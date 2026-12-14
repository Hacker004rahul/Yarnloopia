import { LockKeyhole, Plus } from 'lucide-react'
import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react'

export function YarnBall({ color, size = 'md' }: { color: string; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span className={`yarn-ball yarn-${size}`} style={{ '--yarn': color } as CSSProperties}>
      <i />
      <b />
    </span>
  )
}

export function CoinIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="10.5" fill="#D18916" />
      <circle cx="12" cy="11.4" r="9.5" fill="url(#yfCoinRim)" stroke="#FFF7D6" strokeWidth="1.2" />
      <circle cx="12" cy="11.4" r="6.8" fill="url(#yfCoinCore)" stroke="#E09419" strokeWidth="1" />
      <path
        d="M12 7.2L13.15 9.85L15.9 10.2L13.8 12.1L14.35 14.9L12 13.5L9.65 14.9L10.2 12.1L8.1 10.2L10.85 9.85L12 7.2Z"
        fill="#FFF8D4"
        stroke="#C47D0E"
        strokeWidth="0.7"
        strokeLinejoin="round"
      />
      <ellipse cx="8.8" cy="7.2" rx="2.4" ry="1.1" transform="rotate(-32 8.8 7.2)" fill="#FFFFFF" opacity="0.58" />
      <defs>
        <linearGradient id="yfCoinRim" x1="5" y1="3" x2="19" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE98A" />
          <stop offset="55%" stopColor="#FFC247" />
          <stop offset="100%" stopColor="#DF9216" />
        </linearGradient>
        <linearGradient id="yfCoinCore" x1="7" y1="6" x2="17" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD262" />
          <stop offset="100%" stopColor="#F0A520" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export type ButtonVariant = 'mint' | 'coral' | 'honey' | 'lavender' | 'cream'
export type ButtonSize = 'sm' | 'md' | 'lg'

export function Button({
  variant = 'mint',
  size = 'md',
  fullWidth = false,
  leftIcon,
  rightIcon,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  fullWidth?: boolean
  leftIcon?: ReactNode
  rightIcon?: ReactNode
}) {
  return (
    <button
      type={type}
      className={`ui-btn ui-btn--${variant} ui-btn--${size} ${fullWidth ? 'ui-btn--full' : ''} ${className}`.trim()}
      {...rest}
    >
      {leftIcon}
      <span>{children}</span>
      {rightIcon}
    </button>
  )
}

export function IconButton({
  variant = 'cream',
  size = 'md',
  shape = 'circle',
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'honey' | 'cream' | 'sky'
  size?: 'md' | 'lg'
  shape?: 'circle' | 'squircle'
}) {
  return (
    <button
      type={type}
      className={`ui-icon-btn ui-icon-btn--${variant} ui-icon-btn--${size} ui-icon-btn--${shape} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  )
}

export function CurrencyPill({
  amount,
  onAdd,
  addLabel = 'Add coins',
  tone = 'cocoa',
  pulse = false,
  className = '',
}: {
  amount: number
  onAdd?: () => void
  addLabel?: string
  tone?: 'cocoa' | 'studio'
  pulse?: boolean
  className?: string
}) {
  return (
    <div className={`ui-currency ui-currency--${tone} ${pulse ? 'ui-currency--arrived' : ''} ${className}`.trim()}>
      <span className="ui-currency-coin yf-coin-icon" aria-hidden="true">
        <CoinIcon size={26} />
      </span>
      <strong key={amount} className="ui-currency-value coin-amount">
        {amount.toLocaleString()}
      </strong>
      {onAdd && (
        <button type="button" className="ui-currency-add" onClick={onAdd} aria-label={addLabel}>
          <span className="ui-currency-add-cap" aria-hidden="true">
            <Plus size={14} />
          </span>
        </button>
      )}
    </div>
  )
}

export function Panel({
  as: Tag = 'div',
  surface = 'cream',
  padding = 'md',
  stitched = false,
  className = '',
  children,
  ...rest
}: {
  as?: 'div' | 'section' | 'aside' | 'header' | 'footer'
  surface?: 'cream' | 'wood' | 'sky'
  padding?: 'none' | 'sm' | 'md' | 'lg'
  stitched?: boolean
  className?: string
  children: ReactNode
  [key: string]: unknown
}) {
  return (
    <Tag
      className={`ui-panel ui-panel--${surface} ${padding !== 'none' ? `ui-panel--pad-${padding}` : ''} ${stitched ? 'ui-panel--stitched' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </Tag>
  )
}

export function Ribbon({
  variant = 'coral',
  floating = false,
  className = '',
  children,
}: {
  variant?: 'coral' | 'mint' | 'honey' | 'lavender'
  floating?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <div className={`ui-ribbon ui-ribbon--${variant} ${floating ? 'ui-ribbon--floating' : ''} ${className}`.trim()}>
      {children}
    </div>
  )
}

export function Modal({
  open,
  ribbonText,
  ribbonVariant = 'coral',
  ariaLabelledBy,
  ariaDescribedBy,
  className = '',
  children,
}: {
  open: boolean
  ribbonText: string
  ribbonVariant?: 'coral' | 'mint' | 'honey' | 'lavender'
  ariaLabelledBy?: string
  ariaDescribedBy?: string
  className?: string
  children: ReactNode
}) {
  if (!open) return null
  return (
    <div className="ui-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby={ariaLabelledBy} aria-describedby={ariaDescribedBy}>
      <Panel stitched padding="none" className={`ui-modal-card ${className}`.trim()}>
        <Ribbon floating variant={ribbonVariant}>{ribbonText}</Ribbon>
        {children}
      </Panel>
    </div>
  )
}

export function Badge({
  variant = 'coral',
  className = '',
  children,
}: {
  variant?: 'coral' | 'mint' | 'honey' | 'lavender' | 'cocoa'
  className?: string
  children: ReactNode
}) {
  return <span className={`ui-badge ui-badge--${variant} ${className}`.trim()}>{children}</span>
}

export function ProgressBar({
  value,
  max,
  label,
  icon,
  variant = 'coral',
  className = '',
}: {
  value: number
  max: number
  label?: string
  icon?: ReactNode
  variant?: 'coral' | 'mint'
  className?: string
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  return (
    <div
      className={`ui-progress ${className}`.trim()}
      role="progressbar"
      aria-label={label ?? 'Progress'}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={`${value} of ${max}`}
    >
      <div className="ui-progress-head">
        {icon && <span className="ui-progress-icon">{icon}</span>}
        <span className="ui-progress-meta">
          {label && <span className="ui-progress-label">{label}</span>}
          <span className="ui-progress-count">
            <strong>{value}</strong>
            <small> / {max}</small>
          </span>
        </span>
      </div>
      <div className="ui-progress-track" aria-hidden="true">
        <span className={`ui-progress-fill ${variant === 'mint' ? 'ui-progress-fill--mint' : ''}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function ToolButton({
  icon,
  label,
  variant,
  count,
  locked = false,
  animating = false,
  onClick,
}: {
  icon: ReactNode
  label: string
  variant: 'lavender' | 'coral' | 'mint' | 'honey' | 'sky'
  count?: number
  locked?: boolean
  animating?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={`ui-tool-btn ${locked ? 'ui-tool-btn--locked' : ''} ${animating ? 'ui-tool-btn--animating' : ''}`.trim()}
      disabled={locked}
      onClick={onClick}
      aria-label={`${label}${count !== undefined ? `, ${count} left` : ''}${locked ? ', unavailable' : ''}`}
      title={locked ? `${label} · Out of charges` : label}
    >
      <span className={`ui-tool-cap ui-tool-cap--${variant}`}>{icon}</span>
      {locked && (
        <Badge variant="honey" className="ui-tool-lock">
          <LockKeyhole size={10} />
        </Badge>
      )}
      {count !== undefined && !locked && (
        <Badge variant="coral" className="ui-tool-count">
          {count}
        </Badge>
      )}
    </button>
  )
}

export function Basket({
  id,
  color,
  target,
  filled,
  coils,
  status,
  bonus,
  ready,
  previewTarget,
  dropState,
  index,
  onClick,
}: {
  id: string
  color: string
  target: number
  filled: number
  coils: Array<{ id: string; color: string } | undefined>
  status: string
  bonus?: boolean
  ready: boolean
  previewTarget: boolean
  dropState: 'none' | 'valid' | 'invalid'
  index: number
  onClick: () => void
}) {
  const holes = 3
  return (
    <button
      type="button"
      data-collection-box={id}
      style={{ '--basket-color': color } as CSSProperties}
      className={[
        'ui-basket',
        bonus ? 'ui-basket--bonus' : '',
        ready ? 'ui-basket--ready' : '',
        status === 'completed' ? 'ui-basket--completed' : '',
        previewTarget ? 'ui-basket--preview' : '',
        dropState === 'valid' ? 'ui-basket--drop-valid' : '',
        dropState === 'invalid' ? 'ui-basket--drop-invalid' : '',
      ].filter(Boolean).join(' ')}
      onClick={onClick}
      aria-label={`Colour basket ${index + 1}, ${filled} of ${target} yarns`}
    >
      <span className="ui-basket-handle" aria-hidden="true" />
      <div className="ui-basket-well" aria-hidden="true">
        {Array.from({ length: holes }, (_, i) => {
          const coil = coils[i]
          return (
            <span
              key={i}
              data-spool-index={i}
              className={`ui-basket-pocket ${i < target ? '' : 'ui-basket-pocket--inactive'} ${coil ? 'ui-basket-pocket--filled' : ''}`}
            >
              {coil ? (
                <span key={coil.id} className="ui-basket-coil">
                  <YarnBall color={coil.color} size="sm" />
                </span>
              ) : (
                <span className="ui-basket-empty" />
              )}
            </span>
          )
        })}
      </div>
      <div className="ui-basket-collar" aria-hidden="true" />
      <div className="ui-basket-body">
        <span className="ui-basket-plaque">
          <span className="ui-basket-count">
            {filled}
            <small>/{target}</small>
          </span>
        </span>
      </div>
    </button>
  )
}

export function Slot({
  index,
  occupied,
  capacity,
  selected,
  reserved,
  sticky,
  picked,
  nearlyFull,
  specialLabel,
  dropState,
  label,
  onClick,
}: {
  index: number
  occupied: number
  capacity: number
  selected: boolean
  reserved: boolean
  sticky: boolean
  picked: boolean
  nearlyFull: boolean
  specialLabel: string | null
  dropState: 'none' | 'valid' | 'invalid'
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      data-temporary-slot={index}
      data-slot-occupancy={occupied}
      data-slot-capacity={capacity}
      className={[
        'ui-slot',
        occupied > 0 ? 'ui-slot--filled' : '',
        selected ? 'ui-slot--selected' : '',
        reserved ? 'ui-slot--reserved temp-slot-reserved' : '',
        sticky ? 'ui-slot--sticky' : '',
        nearlyFull ? 'ui-slot--warn' : '',
        dropState === 'valid' ? 'ui-slot--drop-valid' : '',
        dropState === 'invalid' ? 'ui-slot--drop-invalid' : '',
      ].filter(Boolean).join(' ')}
      onClick={onClick}
      aria-label={label}
      aria-pressed={selected}
      title={label}
    >
      <span className="ui-slot-well" aria-hidden="true" />
      <span className={`ui-slot-cap ${nearlyFull ? 'ui-slot-cap--warn' : ''}`} aria-hidden="true">
        {occupied}
        <small>/{capacity}</small>
      </span>
      {picked && <span className="slot-check">✓</span>}
      {specialLabel && <span className="slot-special-badge">{specialLabel}</span>}
    </button>
  )
}

export function TangledKittenArt() {
  return (
    <svg className="ui-rescue-kitten" viewBox="0 0 180 128" aria-hidden="true">
      {/* Tangled yarn tail to yarn ball */}
      <path d="M52 108c-10-4-15-16-6-26 11-12 52-6 58-24 5-15-2-36-20-41" fill="none" stroke="#F0737C" strokeWidth="4.2" strokeLinecap="round" />
      {/* Tail */}
      <path d="M120 96c16-2 22-18 15-31-3-5 3-8 6-3 9 16 1 39-19 42z" fill="#FFB86B" stroke="#8C4F20" strokeWidth="2.2" />
      {/* Body */}
      <ellipse cx="92" cy="86" rx="30" ry="26" fill="#FFB86B" stroke="#8C4F20" strokeWidth="2.2" />
      <ellipse cx="92" cy="89" rx="18" ry="17" fill="#FFF2DC" />
      {/* Ears */}
      <path d="M62 44l-4-26 22 14z" fill="#FFB86B" stroke="#8C4F20" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M66 40l-2-15 12 8z" fill="#FF9CAE" />
      <path d="M122 44l4-26-22 14z" fill="#FFB86B" stroke="#8C4F20" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M118 40l2-15-12 8z" fill="#FF9CAE" />
      {/* Head */}
      <ellipse cx="92" cy="52" rx="31" ry="25" fill="#FFB86B" stroke="#8C4F20" strokeWidth="2.2" />
      {/* Forehead stripes */}
      <path d="M84 31v7M92 29v9M100 31v7" stroke="#D97B30" strokeWidth="3" strokeLinecap="round" />
      {/* Muzzle & Sad eyes */}
      <ellipse cx="92" cy="60" rx="14" ry="10" fill="#FFF2DC" />
      <circle cx="77" cy="49" r="5.5" fill="#3B2316" />
      <circle cx="75.3" cy="47.2" r="2" fill="#FFFFFF" />
      <circle cx="78.8" cy="51" r="1" fill="#FFFFFF" />
      <circle cx="107" cy="49" r="5.5" fill="#3B2316" />
      <circle cx="105.3" cy="47.2" r="2" fill="#FFFFFF" />
      <circle cx="108.8" cy="51" r="1" fill="#FFFFFF" />
      <path d="M70 40c4-3 9-3 12-1M102 39c3-2 8-2 12 1" stroke="#7A441C" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d="M89 56h6l-3 4z" fill="#FF7C92" />
      <path d="M85 64c3-3 5-3 7 0 2-3 4-3 7 0" fill="none" stroke="#6E3B1B" strokeWidth="2.2" strokeLinecap="round" />
      {/* Whiskers */}
      <path d="M64 56l-16-4M64 60l-17 1M120 56l16-4M120 60l17 1" stroke="#7A441C" strokeWidth="1.8" strokeLinecap="round" />
      {/* Wrapped yarn strands */}
      <path d="M62 78c18 11 45 10 59-3M64 90c19 7 44 1 56-10M75 18c8-2 22 0 32 7" fill="none" stroke="#F0737C" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M62 78c18 11 45 10 59-3" fill="none" stroke="#FFAEB5" strokeWidth="1.2" strokeLinecap="round" />
      {/* Paws */}
      <ellipse cx="77" cy="108" rx="10" ry="7" fill="#FFD199" stroke="#8C4F20" strokeWidth="2" />
      <ellipse cx="107" cy="108" rx="10" ry="7" fill="#FFD199" stroke="#8C4F20" strokeWidth="2" />
      {/* Tangled yarn ball bottom-left */}
      <circle cx="38" cy="106" r="14" fill="#F0737C" stroke="#8C4F20" strokeWidth="2.2" />
      <path d="M27 101c7-5 17-3 22 4M28 111c8-2 16-7 19-14M32 95c6 6 9 13 8 22" fill="none" stroke="#FFB8BF" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

export function KnittedGiftArt() {
  return (
    <svg viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">
      <rect x="11" y="25" width="42" height="29" rx="7" fill="#E84F6E" stroke="#9C2342" strokeWidth="2.2" />
      <rect x="8" y="19" width="48" height="10" rx="5" fill="#F56683" stroke="#9C2342" strokeWidth="2.2" />
      <rect x="27" y="19" width="10" height="35" fill="#FFE8B6" stroke="#C59852" strokeWidth="1.4" />
      <path d="M32 19c-9-9-19-5-16 2 2 5 11 2 16-2zM32 19c9-9 19-5 16 2-2 5-11 2-16-2z" fill="#FFE8B6" stroke="#C59852" strokeWidth="1.8" />
      <circle cx="32" cy="19" r="3.6" fill="#F7C76E" stroke="#9A602C" strokeWidth="1.4" />
    </svg>
  )
}

export function KnittedHammerArt() {
  return (
    <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
      <g transform="rotate(-32 32 32)">
        <rect x="27" y="26" width="10" height="28" rx="5" fill="#FFE19C" stroke="#9B662A" strokeWidth="2" />
        <path d="M27 34l10 3M27 41l10 3M27 48l10 3" stroke="#D19A4A" strokeWidth="2" />
        <rect x="12" y="12" width="40" height="18" rx="9" fill="#E94F71" stroke="#92223F" strokeWidth="2.2" />
        <path d="M21 12v18M32 12v18M43 12v18" stroke="#F88DA4" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </svg>
  )
}

export function KnittedScissorsArt() {
  return (
    <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
      <g transform="rotate(-14 32 32)">
        <path d="M28 29l24-8c3-1 4 3 1 5l-22 9z" fill="#F4EFE6" stroke="#8C6747" strokeWidth="2" />
        <path d="M28 35l24 8c3 1 4-3 1-5l-22-9z" fill="#E5DEC9" stroke="#8C6747" strokeWidth="2" />
        <circle cx="17" cy="22" r="8.5" fill="none" stroke="#8E56DB" strokeWidth="5.5" />
        <circle cx="17" cy="42" r="8.5" fill="none" stroke="#8E56DB" strokeWidth="5.5" />
        <circle cx="29" cy="32" r="4.6" fill="#F2BE73" stroke="#8C5322" strokeWidth="1.8" />
        <circle cx="29" cy="32" r="1.3" fill="#6D3D1C" />
      </g>
    </svg>
  )
}

export function KnittedBroomArt() {
  return (
    <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
      <g transform="rotate(34 32 32)">
        <rect x="28" y="7" width="8" height="24" rx="4" fill="#8E56DB" stroke="#532B93" strokeWidth="2" />
        <path d="M21 31h22l6 22c0 3-34 3-34 0z" fill="#FFC43D" stroke="#9F6516" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M26 35l-2 17M32 35v18M38 35l2 17" stroke="#D98B1E" strokeWidth="2" strokeLinecap="round" />
        <rect x="20" y="29" width="24" height="6" rx="3" fill="#A066E8" stroke="#532B93" strokeWidth="1.8" />
      </g>
    </svg>
  )
}

export function WoolFlowerArt({ color = '#FFC342', size = 28 }: { color?: string; size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
      <circle cx="20" cy="9" r="6" fill={color} stroke="#7A441C" strokeWidth="1.6" />
      <circle cx="30" cy="17" r="6" fill={color} stroke="#7A441C" strokeWidth="1.6" />
      <circle cx="26" cy="29" r="6" fill={color} stroke="#7A441C" strokeWidth="1.6" />
      <circle cx="14" cy="29" r="6" fill={color} stroke="#7A441C" strokeWidth="1.6" />
      <circle cx="10" cy="17" r="6" fill={color} stroke="#7A441C" strokeWidth="1.6" />
      <circle cx="20" cy="20" r="5.5" fill="#FFF2CE" stroke="#7A441C" strokeWidth="1.6" />
    </svg>
  )
}

export function WoundWoolBall({
  light = '#B99CF6',
  mid = '#8C67DC',
  dark = '#5B37AA',
  size = 86,
  flip = false,
}: {
  light?: string
  mid?: string
  dark?: string
  size?: number
  flip?: boolean
}) {
  const id = `wb-${light.replace('#', '')}-${flip ? 'f' : 'n'}`
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={flip ? { transform: 'scaleX(-1)' } : undefined} aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-g`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor={light} />
          <stop offset="55%" stopColor={mid} />
          <stop offset="100%" stopColor={dark} />
        </radialGradient>
        <clipPath id={`${id}-c`}>
          <circle cx="50" cy="50" r="39" />
        </clipPath>
      </defs>
      {/* Trailing yarn tail */}
      <path d="M16 42C5 26 11 10 26 9" fill="none" stroke={dark} strokeWidth="6.5" strokeLinecap="round" />
      <path d="M16 42C5 26 11 10 26 9" fill="none" stroke={mid} strokeWidth="4.2" strokeLinecap="round" />
      {/* Ambient wool ball body */}
      <circle cx="50" cy="50" r="39" fill={`url(#${id}-g)`} stroke={dark} strokeWidth="2.4" />
      <g clipPath={`url(#${id}-c)`}>
        {/* Back/bottom wound wraps */}
        <path d="M8 58c24-22 60-20 84 4" fill="none" stroke={dark} strokeWidth="9" strokeLinecap="round" opacity="0.72" />
        <path d="M8 58c24-22 60-20 84 4" fill="none" stroke={mid} strokeWidth="5.8" strokeLinecap="round" />
        <path d="M10 42c24-18 58-16 80 8" fill="none" stroke={dark} strokeWidth="9" strokeLinecap="round" opacity="0.65" />
        <path d="M10 42c24-18 58-16 80 8" fill="none" stroke={light} strokeWidth="5.5" strokeLinecap="round" opacity="0.88" />
        {/* Diagonal cross-wound wraps */}
        <path d="M24 10c28 20 40 50 30 82" fill="none" stroke={dark} strokeWidth="9.5" strokeLinecap="round" opacity="0.7" />
        <path d="M24 10c28 20 40 50 30 82" fill="none" stroke={mid} strokeWidth="6.2" strokeLinecap="round" />
        <path d="M24 10c28 20 40 50 30 82" fill="none" stroke={light} strokeWidth="2" strokeDasharray="3 5" strokeLinecap="round" opacity="0.6" />
        <path d="M40 8c26 22 36 52 24 84" fill="none" stroke={dark} strokeWidth="9.5" strokeLinecap="round" opacity="0.62" />
        <path d="M40 8c26 22 36 52 24 84" fill="none" stroke={light} strokeWidth="5.8" strokeLinecap="round" opacity="0.9" />
        {/* Opposite angle wraps */}
        <path d="M74 12C48 26 28 54 32 90" fill="none" stroke={dark} strokeWidth="9.5" strokeLinecap="round" opacity="0.68" />
        <path d="M74 12C48 26 28 54 32 90" fill="none" stroke={mid} strokeWidth="6.2" strokeLinecap="round" />
        <path d="M74 12C48 26 28 54 32 90" fill="none" stroke={light} strokeWidth="2" strokeDasharray="3 5" strokeLinecap="round" opacity="0.58" />
        <path d="M86 24C56 38 36 62 46 92" fill="none" stroke={dark} strokeWidth="9" strokeLinecap="round" opacity="0.6" />
        <path d="M86 24C56 38 36 62 46 92" fill="none" stroke={light} strokeWidth="5.4" strokeLinecap="round" opacity="0.88" />
        {/* Soft highlight band & subtle fuzz rim */}
        <ellipse cx="38" cy="32" rx="16" ry="11" fill="#FFFFFF" opacity="0.16" transform="rotate(-22 38 32)" />
        <circle cx="50" cy="50" r="38" fill="none" stroke="#FFF9EE" strokeWidth="1.5" opacity="0.22" strokeDasharray="2 4" />
      </g>
    </svg>
  )
}
