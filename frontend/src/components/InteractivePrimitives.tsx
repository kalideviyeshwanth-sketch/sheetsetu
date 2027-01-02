import { memo, ReactNode, useEffect, useRef, useState } from 'react'
import { Chamber, Lot, MandiSummary } from '../types'

/**
 * Ambient cursor-tracking illumination & precision trailing ring (0% idle CPU!)
 */
export const CursorFX = memo(function CursorFX() {
  const ringRef = useRef<HTMLDivElement>(null)
  const dotRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    if (!window.matchMedia('(pointer: fine)').matches) return
    if (document.documentElement.classList.contains('lite-fx')) return

    let tx = window.innerWidth * 0.5
    let ty = window.innerHeight * 0.35
    let rx = tx
    let ry = ty
    let raf = 0

    const step = () => {
      const dx = tx - rx
      const dy = ty - ry
      rx += dx * 0.16
      ry += dy * 0.16
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${rx - 18}px, ${ry - 18}px, 0)`
      }
      if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25) {
        raf = requestAnimationFrame(step)
      } else {
        raf = 0
      }
    }

    const onMove = (e: MouseEvent) => {
      tx = e.clientX
      ty = e.clientY
      document.documentElement.style.setProperty('--cursor-x', `${tx}px`)
      document.documentElement.style.setProperty('--cursor-y', `${ty}px`)
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${tx - 3}px, ${ty - 3}px, 0)`
      }
      if (!raf) {
        raf = requestAnimationFrame(step)
      }
    }

    window.addEventListener('mousemove', onMove, { passive: true })
    return () => {
      window.removeEventListener('mousemove', onMove)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <>
      <div className="cursor-ambient" aria-hidden="true" />
      <div
        ref={ringRef}
        aria-hidden="true"
        className="hidden lg:block fixed top-0 left-0 w-9 h-9 rounded-full border border-[#b4ff39]/40 pointer-events-none z-50 mix-blend-difference transition-opacity duration-300"
      />
      <div
        ref={dotRef}
        aria-hidden="true"
        className="hidden lg:block fixed top-0 left-0 w-1.5 h-1.5 rounded-full bg-[#b4ff39] pointer-events-none z-50"
      />
    </>
  )
})
interface MagneticProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  strength?: number
  children: ReactNode
}

export function MagneticButton({ strength = 0.24, className = '', children, onMouseMove, onMouseLeave, ...rest }: MagneticProps) {
  const ref = useRef<HTMLButtonElement>(null)

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const el = ref.current
    if (el) {
      const r = el.getBoundingClientRect()
      const dx = (e.clientX - (r.left + r.width / 2)) * strength
      const dy = (e.clientY - (r.top + r.height / 2)) * strength
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`
    }
    onMouseMove?.(e)
  }

  const handleLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (ref.current) ref.current.style.transform = 'translate3d(0, 0, 0)'
    onMouseLeave?.(e)
  }

  return (
    <button
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`transition-transform duration-200 ease-out will-change-transform ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

/**
 * 3D perspective tilt + cursor radial spotlight card
 */
interface TiltCardProps {
  children: ReactNode
  className?: string
  spotColor?: string
  maxTilt?: number
  onClick?: () => void
}

export const TiltCard = memo(function TiltCard({ children, className = '', spotColor = 'rgba(180,255,57,0.13)', maxTilt = 5, onClick }: TiltCardProps) {
  const ref = useRef<HTMLDivElement>(null)

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width
    const py = (e.clientY - r.top) / r.height
    const rx = (0.5 - py) * maxTilt * 2
    const ry = (px - 0.5) * maxTilt * 2
    el.style.setProperty('--mx', `${px * 100}%`)
    el.style.setProperty('--my', `${py * 100}%`)
    el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateZ(2px)`
  }

  const handleLeave = () => {
    if (ref.current) {
      ref.current.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translateZ(0px)'
    }
  }

  return (
    <div
      ref={ref}
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ '--spot-color': spotColor } as React.CSSProperties}
      className={`tilt-card ${className}`}
    >
      {children}
    </div>
  )
})

/**
 * Scroll-triggered entrance wrapper using IntersectionObserver
 */
export function Reveal({ children, delayMs = 0, className = '' }: { children: ReactNode; delayMs?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          obs.disconnect()
        }
      },
      { threshold: 0.02, rootMargin: '120px 0px' },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`scroll-reveal ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </div>
  )
}

/**
 * Animated SVG circular telemetry ring
 */
export const RadialGauge = memo(function RadialGauge({
  value,
  max = 100,
  size = 86,
  stroke = 7,
  color = '#b4ff39',
  label,
  sublabel,
}: {
  value: number
  max?: number
  size?: number
  stroke?: number
  color?: string
  label: string
  sublabel?: string
}) {
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(1, value / max))
  const offset = circ * (1 - pct)

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 700ms cubic-bezier(0.16, 1, 0.3, 1), stroke 300ms ease', filter: `drop-shadow(0 0 8px ${color}66)` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono font-bold text-base leading-none text-white tabular-nums">{label}</span>
        {sublabel && <span className="font-mono text-[9px] uppercase tracking-wider text-slate-400 mt-1">{sublabel}</span>}
      </div>
    </div>
  )
})

/**
 * Hero 3D floating glassmorphic Cold-Storage Chamber Core driven by LIVE lot states
 */
export const HeroCryoCore = memo(function HeroCryoCore({
  chambers,
  lots,
  stressed,
  avgRsl,
}: {
  chambers: Chamber[]
  lots: Lot[]
  stressed: boolean
  avgRsl: number
}) {
  const [rot, setRot] = useState({ x: 56, z: -34 })

  useEffect(() => {
    if (typeof window.matchMedia !== 'function' || !window.matchMedia('(pointer: fine)').matches) return
    if (document.documentElement.classList.contains('lite-fx')) return
    let raf = 0
    let nx = 0
    let ny = 0
    const onMove = (e: MouseEvent) => {
      nx = e.clientX / window.innerWidth - 0.5
      ny = e.clientY / window.innerHeight - 0.5
      if (!raf) {
        raf = requestAnimationFrame(() => {
          setRot({ x: 56 - ny * 12, z: -34 + nx * 18 })
          raf = 0
        })
      }
    }
    window.addEventListener('mousemove', onMove, { passive: true })
    return () => {
      window.removeEventListener('mousemove', onMove)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  const slices = chambers.length > 0 ? chambers.slice(0, 4) : null

  return (
    <div className="cryo-stage relative w-full h-[320px] sm:h-[430px] flex items-center justify-center select-none overflow-hidden">
      {/* Orbiting dashed telemetry rings */}
      <div className="cryo-ring w-[290px] h-[290px] sm:w-[410px] sm:h-[410px]" style={{ borderColor: stressed ? 'rgba(255,59,48,0.34)' : 'rgba(56,249,215,0.28)' }} />
      <div className="cryo-ring w-[230px] h-[230px] sm:w-[320px] sm:h-[320px]" style={{ animationDirection: 'reverse', animationDuration: '19s', borderColor: stressed ? 'rgba(255,159,28,0.38)' : 'rgba(180,255,57,0.28)' }} />

      {/* Core ambient underglow */}
      <div
        className="absolute w-56 h-56 sm:w-64 sm:h-64 rounded-full blur-[60px] sm:blur-[90px] transition-colors duration-700"
        style={{ background: stressed ? 'rgba(255,59,48,0.42)' : 'rgba(56,249,215,0.32)' }}
      />

      {/* 3D Floating Chamber Stack */}
      <div
        className="cryo-stack relative w-[220px] h-[220px] sm:w-[300px] sm:h-[300px]"
        style={{ transform: `rotateX(${rot.x}deg) rotateZ(${rot.z}deg)` }}
      >
        {(slices ?? [0, 1, 2, 3]).map((item, idx) => {
          const z = (idx - 1.5) * 42
          if (typeof item === 'number') {
            return (
              <div
                key={item}
                className="absolute inset-0 rounded-lg border border-[#38f9d7]/30 backdrop-blur-md p-3 flex flex-col justify-between"
                style={{
                  transform: `translateZ(${z}px)`,
                  background: 'linear-gradient(135deg, rgba(56,249,215,0.08), rgba(5,8,12,0.82))',
                }}
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-white/50">
                  <span>CH-0{item + 1}</span>
                  <span className="animate-pulse">SYNCING</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5 flex-1 py-2">
                  {Array.from({ length: 10 }).map((_, j) => (
                    <div key={j} className="rounded-[3px] bg-white/10 animate-pulse" />
                  ))}
                </div>
              </div>
            )
          }
          const ch = item
          const chLots = lots.filter((l) => l.chamber_id === ch.chamber_id)
          const borderColor =
            ch.status === 'CRITICAL'
              ? 'rgba(255,59,48,0.75)'
              : ch.status === 'WATCH'
                ? 'rgba(255,159,28,0.7)'
                : 'rgba(56,249,215,0.58)'
          const bgGlow =
            ch.status === 'CRITICAL'
              ? 'rgba(255,59,48,0.14)'
              : ch.status === 'WATCH'
                ? 'rgba(255,159,28,0.10)'
                : 'rgba(56,249,215,0.09)'

          return (
            <div
              key={ch.chamber_id}
              className="absolute inset-0 rounded-lg border backdrop-blur-md p-3 flex flex-col justify-between transition-all duration-700"
              style={{
                transform: `translateZ(${z}px)`,
                borderColor,
                background: `linear-gradient(135deg, ${bgGlow}, rgba(5,8,12,0.82))`,
                boxShadow: `0 0 36px ${bgGlow}, inset 0 0 18px ${bgGlow}`,
              }}
            >
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className="font-bold text-white/90">{ch.chamber_id}</span>
                <span style={{ color: ch.status === 'CRITICAL' ? '#ff6961' : ch.status === 'WATCH' ? '#ffc15e' : '#38f9d7' }}>
                  {ch.live_temp_c.toFixed(1)}°C
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 flex-1 py-2">
                {chLots.map((l) => {
                  const fill =
                    l.status === 'CRITICAL'
                      ? 'bg-[#ff3b30]/80 shadow-[0_0_12px_rgba(255,59,48,0.65)]'
                      : l.status === 'WATCH'
                        ? 'bg-[#ff9f1c]/75 shadow-[0_0_10px_rgba(255,159,28,0.5)]'
                        : 'bg-[#b4ff39]/70 shadow-[0_0_10px_rgba(180,255,57,0.45)]'
                  return <div key={l.lot_id} className={`rounded-[3px] ${fill} transition-all duration-500`} />
                })}
              </div>
              <div className="flex items-center justify-between text-[9px] font-mono text-white/60">
                <span>{ch.zone.toUpperCase()}</span>
                <span>RSL {Math.round(ch.avg_rsl_days)}d</span>
              </div>
            </div>
          )
        })}
      </div>

      {/* Floating 2D telemetry callout tags */}
      <div className="hidden sm:flex flex-col gap-0.5 absolute top-10 right-2 lg:right-0 glass-panel px-3 py-2 rounded-md border-[#b4ff39]/30">
        <span className="font-mono text-[9px] uppercase tracking-widest text-slate-400">Thermal Engine</span>
        <span className="font-mono text-sm font-bold text-[#b4ff39] tabular-nums">R² 0.9916 · Q₁₀</span>
      </div>
      <div className="hidden sm:flex flex-col gap-0.5 absolute bottom-12 left-0 glass-panel px-3 py-2 rounded-md border-[#38f9d7]/30">
        <span className="font-mono text-[9px] uppercase tracking-widest text-slate-400">Mean Shelf-Life</span>
        <span className={`font-mono text-sm font-bold tabular-nums ${stressed ? 'text-[#ff5e54]' : 'text-[#38f9d7]'}`}>
          {avgRsl} DAYS
        </span>
      </div>
    </div>
  )
})

/**
 * Infinite kinetic ticker powered by real mandi & system metrics
 */
export const TelemetryTicker = memo(function TelemetryTicker({ mandis, stressed, scenarioLabel }: { mandis: MandiSummary[]; stressed: boolean; scenarioLabel: string }) {
  const items = [
    `STATUS // ${scenarioLabel.toUpperCase()}`,
    ...mandis.map((m) => `${m.market.replace('Delhi ', '').toUpperCase()} SPOT ₹${Math.round(m.spot_qtl)}/QTL`),
    'AGRA BELT // 450+ SHEETGRAHS · 75,000+ HA',
    'CALIBRATION // CQR 80% COVERAGE 82.6–98.6%',
    'MODE // BIOLOGICAL FEFO > BLIND FIFO',
  ]
  const loop = [...items, ...items]

  return (
    <div className={`w-full overflow-hidden border-y py-2.5 ${stressed ? 'border-[#ff3b30]/40 bg-[#ff3b30]/10' : 'border-white/10 bg-black/50'} backdrop-blur-md`}>
      <div className="marquee-track flex items-center gap-8">
        {loop.map((txt, i) => (
          <div key={i} className="flex items-center gap-8 whitespace-nowrap font-mono text-[11px] tracking-[0.14em] uppercase">
            <span className={i % 3 === 0 ? (stressed ? 'text-[#ff6961] font-semibold' : 'text-[#b4ff39] font-semibold') : 'text-slate-300'}>
              {txt}
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-white/25" />
          </div>
        ))}
      </div>
    </div>
  )
})
