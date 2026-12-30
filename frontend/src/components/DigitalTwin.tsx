import { AlertTriangle, Droplets, Flame, Thermometer, Wind } from 'lucide-react'
import { Chamber, KPIs, Lot, TelemetryTick } from '../types'
import { RadialGauge, Reveal, TiltCard } from './InteractivePrimitives'

interface Props {
  kpis: KPIs
  chambers: Chamber[]
  lots: Lot[]
  selectedLotId: string | null
  liveTick: TelemetryTick | null
  onSelectLot: (lot: Lot) => void
  onOpenQueue: () => void
}

function formatINR(n: number): string {
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)}Cr`
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)}L`
  if (n >= 1000) return `₹${(n / 1000).toFixed(1)}k`
  return `₹${Math.round(n)}`
}

function lotCellStyle(status: string, selected: boolean) {
  const ring = selected ? 'ring-2 ring-white scale-[1.06] z-10' : ''
  if (status === 'CRITICAL')
    return `bg-[#ff3b30]/22 border-[#ff3b30]/55 text-[#ffd1ce] hover:bg-[#ff3b30]/38 hover:border-[#ff3b30] hover:shadow-[0_0_20px_rgba(255,59,48,0.45)] ${ring}`
  if (status === 'WATCH')
    return `bg-[#ff9f1c]/16 border-[#ff9f1c]/45 text-[#ffe1b5] hover:bg-[#ff9f1c]/30 hover:border-[#ff9f1c] hover:shadow-[0_0_16px_rgba(255,159,28,0.35)] ${ring}`
  return `bg-[#b4ff39]/10 border-[#b4ff39]/30 text-[#e7ffbd] hover:bg-[#b4ff39]/25 hover:border-[#b4ff39] hover:shadow-[0_0_16px_rgba(180,255,57,0.35)] ${ring}`
}

export function DigitalTwin({ kpis, chambers, lots, selectedLotId, liveTick, onSelectLot, onOpenQueue }: Props) {
  const liveByChamber = new Map(liveTick?.readings.map((r) => [r.chamber_id, r]) ?? [])
  const healthyPct = (kpis.healthy_lots / Math.max(1, kpis.total_lots)) * 100

  return (
    <div className="space-y-8 tab-stage">
      {/* Asymmetrical Editorial KPI Monolith */}
      <Reveal>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Oversized Hero Gain Figure */}
          <TiltCard
            maxTilt={3}
            spotColor="rgba(180,255,57,0.16)"
            className="lg:col-span-6 glass-panel rounded-md p-6 sm:p-8 flex flex-col justify-between border-[#b4ff39]/25 overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#b4ff39]">
                // 01 · Live Value Preserved
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                FEFO vs BLIND 90D HOLD
              </span>
            </div>
            <div className="my-4">
              <div className="font-grotesk font-bold text-[clamp(2.6rem,4.4vw,4.3rem)] leading-none tracking-[-0.03em] text-[#b4ff39] tabular-nums">
                {formatINR(kpis.total_saved_vs_fifo_inr)}
              </div>
              <p className="text-sm text-slate-300 mt-3 max-w-md font-grotesk">
                Recovered across <strong className="text-white">{kpis.total_mt} MT</strong> ({kpis.total_lots} farmer lots) by replacing static FIFO with biological decay &amp; LP routing.
              </p>
            </div>
            <div className="space-y-2 pt-3 border-t border-white/10">
              <div className="flex justify-between text-[11px] font-mono">
                <span className="text-[#b4ff39]">{kpis.healthy_lots} HEALTHY</span>
                <span className="text-[#ff9f1c]">{kpis.watch_lots} WATCH</span>
                <span className="text-[#ff3b30]">{kpis.critical_lots} CRITICAL</span>
              </div>
              <div className="h-2 w-full rounded-full overflow-hidden flex bg-white/5">
                <div className="bg-[#b4ff39] transition-all duration-700" style={{ width: `${healthyPct}%` }} />
                <div className="bg-[#ff9f1c] transition-all duration-700" style={{ width: `${(kpis.watch_lots / Math.max(1, kpis.total_lots)) * 100}%` }} />
                <div className="bg-[#ff3b30] transition-all duration-700" style={{ width: `${(kpis.critical_lots / Math.max(1, kpis.total_lots)) * 100}%` }} />
              </div>
            </div>
          </TiltCard>

          {/* Right Stacked Asymmetric Telemetry Pair */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TiltCard
              maxTilt={4}
              spotColor="rgba(255,59,48,0.18)"
              className="glass-panel rounded-md p-6 flex flex-col justify-between border-[#ff3b30]/25"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#ff6961]">Abandonment Risk</span>
                <Flame className="w-4 h-4 text-[#ff3b30]" />
              </div>
              <div className="my-4">
                <div className="font-display font-bold text-4xl text-white tabular-nums tracking-tight">
                  {formatINR(kpis.at_risk_value_inr)}
                </div>
                <div className="text-xs text-slate-400 mt-1">Capital exposed to expiry abandonment</div>
              </div>
              <button
                onClick={onOpenQueue}
                className="self-start font-mono text-[11px] uppercase tracking-wider text-[#ff6961] hover:text-white border-b border-[#ff3b30]/50 pb-0.5 transition"
              >
                Triage {kpis.critical_lots + kpis.watch_lots} lots →
              </button>
            </TiltCard>

            <TiltCard
              maxTilt={4}
              spotColor="rgba(56,249,215,0.18)"
              className="glass-panel rounded-md p-6 flex flex-col justify-between border-[#38f9d7]/25"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#38f9d7]">Biological Health</span>
                <span className="font-mono text-[10px] text-slate-400">XGB-Q₁₀</span>
              </div>
              <div className="flex items-center gap-4 my-3">
                <RadialGauge
                  value={kpis.avg_rsl_days}
                  max={180}
                  size={84}
                  color={kpis.avg_rsl_days < 45 ? '#ff3b30' : kpis.avg_rsl_days < 75 ? '#ff9f1c' : '#38f9d7'}
                  label={`${Math.round(kpis.avg_rsl_days)}d`}
                  sublabel="AVG RSL"
                />
                <div className="text-xs text-slate-300 leading-relaxed">
                  Mean remaining viable shelf-life under live thermal dose &amp; outage load.
                </div>
              </div>
              <div className="font-mono text-[10px] text-slate-500">
                HOLD-OUT MAE: 4.39 DAYS · R² 0.9916
              </div>
            </TiltCard>

            <div className="sm:col-span-2 glass-panel rounded-md px-6 py-4 flex flex-wrap items-center justify-between gap-3 border-white/10">
              <div>
                <div className="font-display font-semibold text-base text-white">
                  6-Chamber Thermal Floor Matrix
                </div>
                <div className="text-xs text-slate-400">
                  Click any farmer lot tile for Q₁₀ decay, LP split &amp; Hindi voice advisory.
                </div>
              </div>
              <div className="flex items-center gap-4 font-mono text-[10px] uppercase tracking-wider text-slate-300">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[2px] bg-[#b4ff39]/70" /> OK</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[2px] bg-[#ff9f1c]/75" /> Watch</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[2px] bg-[#ff3b30]/85" /> Crit</span>
              </div>
            </div>
          </div>
        </div>
      </Reveal>

      {/* Atmospheric 6-Chamber Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {chambers.map((ch, idx) => {
          const chLots = lots.filter((l) => l.chamber_id === ch.chamber_id)
          const rt = liveByChamber.get(ch.chamber_id)
          const tempDisplay = rt ? rt.temp_c : ch.live_temp_c
          const rhDisplay = rt ? rt.rh_pct : ch.live_rh_pct
          const co2Display = rt ? rt.co2_ppm : ch.live_co2_ppm

          const accentBorder =
            ch.status === 'CRITICAL'
              ? 'border-[#ff3b30]/45 hover:border-[#ff3b30]/80'
              : ch.status === 'WATCH'
                ? 'border-[#ff9f1c]/35 hover:border-[#ff9f1c]/75'
                : 'border-white/10 hover:border-[#38f9d7]/55'

          const spot =
            ch.status === 'CRITICAL'
              ? 'rgba(255,59,48,0.16)'
              : ch.status === 'WATCH'
                ? 'rgba(255,159,28,0.14)'
                : 'rgba(56,249,215,0.13)'

          return (
            <Reveal key={ch.chamber_id} delayMs={idx * 55}>
              <TiltCard
                maxTilt={3.5}
                spotColor={spot}
                className={`glass-panel rounded-md p-5 flex flex-col gap-4 h-full ${accentBorder}`}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.16em]">
                      <span className="text-[#38f9d7] font-bold">{ch.chamber_id}</span>
                      <span className="text-white/25">//</span>
                      <span className="text-slate-400 uppercase">{ch.zone}</span>
                    </div>
                    <h3 className="font-display font-bold text-lg text-white mt-0.5 leading-snug">
                      {ch.name.split('·')[1]?.trim() ?? ch.name}
                    </h3>
                  </div>
                  <span
                    className={`font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full border ${
                      ch.status === 'CRITICAL'
                        ? 'bg-[#ff3b30]/18 text-[#ff857e] border-[#ff3b30]/50'
                        : ch.status === 'WATCH'
                          ? 'bg-[#ff9f1c]/16 text-[#ffc971] border-[#ff9f1c]/45'
                          : 'bg-[#b4ff39]/12 text-[#b4ff39] border-[#b4ff39]/35'
                    }`}
                  >
                    {ch.status}
                  </span>
                </div>

                {/* Live Sensor Strip */}
                <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-white/10 font-mono tabular-nums">
                  <div className="flex items-center gap-2">
                    <Thermometer className={`w-3.5 h-3.5 ${ch.thermal_rise_c > 1.5 ? 'text-[#ff3b30]' : 'text-[#38f9d7]'}`} />
                    <div>
                      <div className="text-xs font-bold text-white">{tempDisplay.toFixed(1)}°C</div>
                      <div className="text-[9px] text-slate-500">TGT {ch.target_temp_c}°</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 border-l border-white/10 pl-2">
                    <Droplets className="w-3.5 h-3.5 text-[#38f9d7]" />
                    <div>
                      <div className="text-xs font-bold text-white">{rhDisplay.toFixed(0)}%</div>
                      <div className="text-[9px] text-slate-500">RH</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 border-l border-white/10 pl-2">
                    <Wind className={`w-3.5 h-3.5 ${co2Display > 2000 ? 'text-[#ff9f1c]' : 'text-slate-400'}`} />
                    <div>
                      <div className="text-xs font-bold text-white">{Math.round(co2Display)}</div>
                      <div className="text-[9px] text-slate-500">CO₂</div>
                    </div>
                  </div>
                </div>

                {/* Interactive Thermal Rack Cells */}
                <div className="grid grid-cols-5 gap-2">
                  {chLots.map((lot) => (
                    <button
                      key={lot.lot_id}
                      onClick={() => onSelectLot(lot)}
                      className={`group rounded-[4px] border px-1.5 py-2 text-left transition-all duration-200 ${lotCellStyle(
                        lot.status,
                        lot.lot_id === selectedLotId,
                      )}`}
                      title={`${lot.lot_id} · ${lot.variety} · RSL ${lot.rsl_days}d · ARI ${lot.ari_score}`}
                    >
                      <div className="font-mono text-[8.5px] opacity-70 leading-none">
                        {lot.lot_id.replace('LOT-', '#')}
                      </div>
                      <div className="font-mono font-bold text-xs tabular-nums mt-1.5 leading-none">
                        {Math.round(lot.rsl_days)}d
                      </div>
                      <div className="font-mono text-[8.5px] opacity-75 mt-1 leading-none">
                        A{Math.round(lot.ari_score)}
                      </div>
                    </button>
                  ))}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between pt-2 border-t border-white/10 font-mono text-[11px] tabular-nums mt-auto">
                  <span className="text-slate-400">
                    RSL <strong className="text-white">{ch.avg_rsl_days}d</strong>
                  </span>
                  <span className="flex items-center gap-1 text-slate-400">
                    {ch.critical_lots > 0 && <AlertTriangle className="w-3 h-3 text-[#ff3b30]" />}
                    ARI <strong className="text-white">{ch.avg_ari_score}</strong>
                  </span>
                  <span className="text-[#b4ff39] font-semibold">+{formatINR(ch.saved_inr)}</span>
                </div>
              </TiltCard>
            </Reveal>
          )
        })}
      </div>
    </div>
  )
}
