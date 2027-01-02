import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BarChart3, Camera, Cpu } from 'lucide-react'
import { api } from '../api'
import { SampleCrate } from '../types'
import { PageMeta } from '../components/PageMeta'
import { Reveal, TiltCard } from '../components/InteractivePrimitives'

export function TechnologyPage() {
  const [metrics, setMetrics] = useState<Record<string, any> | null>(null)
  const [samples, setSamples] = useState<SampleCrate[]>([])
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    api.metrics().then(setMetrics).catch((e: any) => setErr(e?.message ?? 'Could not fetch live /api/metrics.'))
    api.samples().then(setSamples).catch(() => {})
  }, [])

  const rsl = metrics?.engine1_rsl?.metrics
  const fc = metrics?.engine3a_forecast?.metrics

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-10 py-14 space-y-16">
      <PageMeta
        title="Technology & AI Benchmarks"
        description="Live verified holdout metrics for SheetSetu's Q10 XGBoost RSL engine, OpenCV HSV/LAB crate defect pipeline, and Conformalized LightGBM + SciPy HiGHS LP."
      />

      <Reveal>
        <div className="max-w-3xl space-y-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#38f9d7]">
            // Live From /api/metrics · Zero Mocked Benchmarks
          </div>
          <h1 className="font-display font-extrabold text-4xl sm:text-6xl tracking-[-0.03em] text-white leading-[1.02]">
            Three real <span className="text-cryo-gradient">AI engines.</span>
          </h1>
          <p className="text-base text-slate-300 leading-relaxed">
            Every recommendation in SheetSetu traces back to deterministic physics, real pixel segmentation, calibrated uncertainty bands, and linear programming — never prompt-wrapped guesses.
          </p>
        </div>
      </Reveal>

      {/* Engine 1 & Engine 3 Live Metrics Tables */}
      {err && (
        <div className="p-4 rounded-xl border border-[#ff9f1c]/40 bg-[#ff9f1c]/10 text-[#ffd08a] text-xs font-mono">
          {err}
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TiltCard spotColor="rgba(56,249,215,0.16)" className="glass-panel rounded-xl p-7 border-[#38f9d7]/25 space-y-5 h-full tab-stage">
          <div className="flex items-center justify-between">
            <Cpu className="w-6 h-6 text-[#38f9d7]" />
            <span className="font-mono text-[10px] px-2.5 py-1 rounded-full bg-[#38f9d7]/15 text-[#38f9d7] border border-[#38f9d7]/35">
              ENGINE 01
            </span>
          </div>
          <div>
            <h2 className="font-display font-bold text-2xl text-white">Physics-Informed XGBoost RSL</h2>
            <p className="text-xs text-slate-400 mt-1">
              Features: Q₁₀ thermal dose, Tetens Vapor Pressure Deficit, LTS degree-hours, outage stress &amp; curing bonus.
            </p>
          </div>
          <div className="font-mono text-xs bg-black/50 border border-white/10 rounded-lg p-3.5 text-[#38f9d7]">
            Dose = days × Q₁₀ ^ ((T_avg − T_opt) / 10)
          </div>
          <table className="w-full text-xs font-mono tabular-nums">
            <thead className="text-[10px] uppercase text-slate-400 border-b border-white/10">
              <tr>
                <th className="py-2 text-left">Target</th>
                <th className="py-2 text-right">MAE</th>
                <th className="py-2 text-right">RMSE</th>
                <th className="py-2 text-right">R²</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rsl ? (
                Object.entries(rsl).map(([k, v]: [string, any]) => (
                  <tr key={k}>
                    <td className="py-2.5 text-white">{k}</td>
                    <td className="py-2.5 text-right text-slate-300">{v.mae}</td>
                    <td className="py-2.5 text-right text-slate-400">{v.rmse}</td>
                    <td className="py-2.5 text-right text-[#b4ff39] font-bold">{v.r2}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="py-4 text-slate-500">Loading live metrics...</td>
                </tr>
              )}
            </tbody>
          </table>
        </TiltCard>

        <TiltCard spotColor="rgba(255,159,28,0.16)" className="glass-panel rounded-xl p-7 border-[#ff9f1c]/25 space-y-5 h-full tab-stage">
          <div className="flex items-center justify-between">
            <BarChart3 className="w-6 h-6 text-[#ff9f1c]" />
            <span className="font-mono text-[10px] px-2.5 py-1 rounded-full bg-[#ff9f1c]/15 text-[#ffc971] border border-[#ff9f1c]/35">
              ENGINE 03
            </span>
          </div>
          <div>
            <h2 className="font-display font-bold text-2xl text-white">CQR LightGBM + SciPy HiGHS LP</h2>
            <p className="text-xs text-slate-400 mt-1">
              Strict 3-way chronological split: Train → Conformal Calibration → 180-day future holdout (no leakage).
            </p>
          </div>
          <div className="font-mono text-xs bg-black/50 border border-white/10 rounded-lg p-3.5 text-[#ff9f1c]">
            max Σ x_k · (P50·(1−s)·g − Freight − Rent − λ(P50−P10))
          </div>
          <table className="w-full text-xs font-mono tabular-nums">
            <thead className="text-[10px] uppercase text-slate-400 border-b border-white/10">
              <tr>
                <th className="py-2 text-left">Horizon</th>
                <th className="py-2 text-right">MAE P50</th>
                <th className="py-2 text-right">CQR Offset</th>
                <th className="py-2 text-right">80% Cov.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {fc ? (
                Object.entries(fc).map(([k, v]: [string, any]) => (
                  <tr key={k}>
                    <td className="py-2.5 text-white">{k.replace('_days', '')}</td>
                    <td className="py-2.5 text-right text-slate-300">₹{v.mae_p50_inr_qtl}</td>
                    <td className="py-2.5 text-right text-slate-400">±₹{v.cqr_offset_inr_qtl}</td>
                    <td className="py-2.5 text-right text-[#b4ff39] font-bold">
                      {(v.interval_coverage_80pct * 100).toFixed(1)}%
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="py-4 text-slate-500">Loading live metrics...</td>
                </tr>
              )}
            </tbody>
          </table>
        </TiltCard>
      </div>

      {/* Engine 2 Optical Gallery */}
      <Reveal>
        <div className="glass-panel rounded-xl p-8 border-white/10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Camera className="w-6 h-6 text-[#b4ff39]" />
              <div>
                <h2 className="font-display font-bold text-2xl text-white">Engine 02 · OpenCV HSV/LAB Defect Pipeline</h2>
                <p className="text-xs text-slate-400">Click through to test live uploads &amp; attach grades to Digital Twin lots.</p>
              </div>
            </div>
            <Link
              to="/dashboard/scanner"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs"
            >
              Open Live Scanner <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {samples.map((s) => (
              <Link
                key={s.id}
                to="/dashboard/scanner"
                className="group rounded-lg overflow-hidden border border-white/10 bg-black/50 hover:border-[#b4ff39]/60 transition"
              >
                <div className="h-32 overflow-hidden">
                  <img src={s.url} alt={s.title} loading="lazy" decoding="async" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                </div>
                <div className="p-3">
                  <div className="text-xs font-grotesk font-semibold text-white">{s.title}</div>
                  <div className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{s.description}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </Reveal>
    </div>
  )
}
