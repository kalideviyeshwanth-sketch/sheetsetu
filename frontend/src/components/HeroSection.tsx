import { ArrowDownRight, ArrowUpRight, Camera, Zap } from 'lucide-react'
import { Chamber, KPIs, Lot, MandiSummary, ScenarioState } from '../types'
import { HeroCryoCore, MagneticButton, TelemetryTicker } from './InteractivePrimitives'

interface Props {
  kpis: KPIs
  chambers: Chamber[]
  lots: Lot[]
  mandis: MandiSummary[]
  scenario: ScenarioState
  busySim: boolean
  onEnterTwin: () => void
  onOpenScanner: () => void
  onSimulateOutage: () => void
}

function formatINR(n: number): string {
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)}Cr`
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)}L`
  return `₹${Math.round(n).toLocaleString('en-IN')}`
}

export function HeroSection({
  kpis,
  chambers,
  lots,
  mandis,
  scenario,
  busySim,
  onEnterTwin,
  onOpenScanner,
  onSimulateOutage,
}: Props) {
  const stressed = scenario.outage_hours > 0 || scenario.mandi_crash_pct > 0

  return (
    <section className="relative min-h-[calc(100vh-4.5rem)] flex flex-col justify-between pt-4 lg:pt-6">
      {/* Main Asymmetrical Hero Composition */}
      <div className="max-w-[1440px] w-full mx-auto px-5 lg:px-10 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-4 items-center pb-6">
        {/* Left Monumental Typography Column */}
        <div className="lg:col-span-7 space-y-5 relative z-10 min-w-0">
          {/* Eyebrow */}
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] uppercase px-3 py-1 rounded-full border border-[#b4ff39]/35 bg-[#b4ff39]/10 text-[#b4ff39]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#b4ff39] animate-pulse" />
              Hack Uttar Pradesh 2026 · Arena 03
            </span>
            <span className="font-mono text-[10px] tracking-[0.2em] uppercase text-slate-400">
              Agra · Farrukhabad · Kanpur
            </span>
          </div>

          {/* Monumental Staggered Headline — guaranteed 3 unbroken lines */}
          <h1 className="font-display font-extrabold uppercase tracking-[-0.03em] leading-[0.94] text-[clamp(1.95rem,3.95vw,4.3rem)]">
            <span className="reveal-line whitespace-nowrap">
              <span style={{ animationDelay: '180ms' }}>Sub-Zero</span>
            </span>
            <span className="reveal-line whitespace-nowrap pl-[3%] sm:pl-[5%]">
              <span
                className={stressed ? 'text-thermal-gradient' : 'text-cryo-gradient'}
                style={{ animationDelay: '300ms' }}
              >
                Intelligence
              </span>
            </span>
            <span className="reveal-line whitespace-nowrap">
              <span className="font-grotesk stroke-title tracking-[-0.02em]" style={{ animationDelay: '420ms' }}>
                For Bharat.
              </span>
            </span>
          </h1>

          {/* Subtitle */}
          <p className="font-grotesk text-[15px] sm:text-base text-slate-300/90 max-w-lg leading-relaxed">
            Every November, millions of potato sacks are abandoned inside UP cold storages.{' '}
            <strong className="text-white font-semibold">SheetSetu</strong> fuses{' '}
            <span className="text-[#38f9d7]">Q₁₀ thermodynamics</span>,{' '}
            <span className="text-[#b4ff39]">OpenCV defect vision</span>, and{' '}
            <span className="text-[#ff9f1c]">conformalized LP dispatch</span> to rescue value 90 days before rot.
          </p>

          {/* Magnetic CTA Cluster */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <MagneticButton
              onClick={onEnterTwin}
              className="group relative inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-sm tracking-tight shadow-[0_0_40px_rgba(180,255,57,0.38)] hover:shadow-[0_0_55px_rgba(180,255,57,0.62)]"
            >
              <span>Enter Live Digital Twin</span>
              <ArrowDownRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
            </MagneticButton>

            <MagneticButton
              disabled={busySim}
              onClick={onSimulateOutage}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-[#ff9f1c]/45 bg-[#ff9f1c]/10 hover:bg-[#ff9f1c]/20 text-[#ffd28a] font-grotesk font-semibold text-sm disabled:opacity-50"
            >
              <Zap className="w-4 h-4 text-[#ff9f1c]" />
              <span>{stressed ? 'Outage Active · View' : 'Simulate 8h Outage'}</span>
            </MagneticButton>

            <MagneticButton
              onClick={onOpenScanner}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-full text-slate-300 hover:text-white font-mono text-xs uppercase tracking-wider"
            >
              <Camera className="w-3.5 h-3.5 text-[#38f9d7]" />
              <span>Scan Crate</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </MagneticButton>
          </div>

          {/* Asymmetrical Editorial Stat Hairline */}
          <div className="grid grid-cols-3 gap-4 pt-5 border-t border-white/10 max-w-lg">
            <div>
              <div className="font-display font-bold text-2xl sm:text-3xl text-[#b4ff39] tabular-nums leading-none">
                {formatINR(kpis.total_saved_vs_fifo_inr)}
              </div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-slate-400 mt-1.5">
                FEFO Gain vs FIFO
              </div>
            </div>
            <div className="border-l border-white/10 pl-4">
              <div className="font-display font-bold text-2xl sm:text-3xl text-white tabular-nums leading-none">
                {kpis.total_mt}
                <span className="text-sm font-mono font-normal text-slate-400 ml-1">MT</span>
              </div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-slate-400 mt-1.5">
                Monitored Stock
              </div>
            </div>
            <div className="border-l border-white/10 pl-4">
              <div className={`font-display font-bold text-2xl sm:text-3xl tabular-nums leading-none ${kpis.critical_lots > 12 ? 'text-[#ff3b30]' : 'text-[#ff9f1c]'}`}>
                {kpis.critical_lots}
                <span className="text-sm font-mono font-normal text-slate-400 ml-1">/ {kpis.total_lots}</span>
              </div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-slate-400 mt-1.5">
                Critical ARI Lots
              </div>
            </div>
          </div>
        </div>

        {/* Right 3D Floating Cryo-Storage Centerpiece */}
        <div className="lg:col-span-5 relative flex items-center justify-center">
          <HeroCryoCore chambers={chambers} lots={lots} stressed={stressed} avgRsl={kpis.avg_rsl_days} />
        </div>
      </div>

      {/* Bottom Kinetic Telemetry Marquee */}
      <TelemetryTicker mandis={mandis} stressed={stressed} scenarioLabel={scenario.active_scenario} />
    </section>
  )
}
