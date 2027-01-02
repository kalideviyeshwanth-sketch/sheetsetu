import { useEffect, useRef, useState } from 'react'
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CheckCircle2, ScanLine, Upload } from 'lucide-react'
import { api } from '../api'
import { DashboardPayload, Lot, SampleCrate, ScanResult } from '../types'
import { MagneticButton, RadialGauge, Reveal, TiltCard } from './InteractivePrimitives'

interface Props {
  lots: Lot[]
  preselectedLotId: string | null
  onApplied: (newDashboard: DashboardPayload, lotId: string) => void
}

export function CrateScanner({ lots, preselectedLotId, onApplied }: Props) {
  const [samples, setSamples] = useState<SampleCrate[]>([])
  const [result, setResult] = useState<ScanResult | null>(null)
  const [activeSample, setActiveSample] = useState<string | null>(null)
  const [targetLotId, setTargetLotId] = useState<string>(preselectedLotId ?? lots[0]?.lot_id ?? 'LOT-401')
  const [busy, setBusy] = useState(false)
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (preselectedLotId) setTargetLotId(preselectedLotId)
    else if (lots.length > 0 && !lots.some((l) => l.lot_id === targetLotId)) {
      setTargetLotId(lots[0].lot_id)
    }
  }, [preselectedLotId, lots, targetLotId])

  const loadSamples = () => {
    setError(null)
    api
      .samples()
      .then((list) => {
        setSamples(list)
        if (list.length > 0) {
          void runSample(list[1]?.id ?? list[0].id)
        }
      })
      .catch((e: any) => setError(e?.message ?? 'Failed to load sample crates.'))
  }

  useEffect(() => {
    let active = true
    api
      .samples()
      .then((list) => {
        if (!active) return
        setSamples(list)
        if (list.length > 0 && !result) {
          void runSample(list[1]?.id ?? list[0].id)
        }
      })
      .catch((e: any) => {
        if (active) setError(e?.message ?? 'Failed to load sample crates.')
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const runSample = async (id: string) => {
    setBusy(true)
    setError(null)
    setAppliedMsg(null)
    setActiveSample(id)
    try {
      setResult(await api.scanSample(id))
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }

  const onUpload = async (file: File | undefined) => {
    if (!file) return
    if (fileRef.current) fileRef.current.value = ''
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid PNG, JPEG, or WEBP image file.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image exceeds the 10 MB upload limit. Please compress or retake the photo.')
      return
    }
    setBusy(true)
    setError(null)
    setAppliedMsg(null)
    setActiveSample(null)
    try {
      setResult(await api.scanFile(file))
    } catch (e: any) {
      setError(e?.message ?? String(e))
    } finally {
      setBusy(false)
    }
  }

  const applyToLot = async () => {
    if (!result || !targetLotId) return
    setBusy(true)
    setError(null)
    try {
      const note = `CV scan: ${result.grade} (${result.quality_score}), green ${result.greening_pct}%, rot ${result.rot_bruise_pct}%`
      const res = await api.applyScan(targetLotId, result.quality_score, result.grade, note)
      onApplied(res.dashboard, targetLotId)
      setAppliedMsg(`Synced to ${targetLotId} → ${result.grade} (${result.quality_score}/100). RSL & LP recomputed.`)
    } catch (e: any) {
      setError(e?.message ?? String(e))
    } finally {
      setBusy(false)
    }
  }

  const scoreColor =
    !result ? '#38f9d7' : result.quality_score >= 80 ? '#b4ff39' : result.quality_score >= 55 ? '#ff9f1c' : '#ff3b30'

  return (
    <div className="space-y-7 tab-stage">
      {/* Editorial Section Header */}
      <Reveal>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#38f9d7] mb-2">
              // Engine 02 · Optical Defect Inspection
            </div>
            <h2 className="font-display font-bold text-3xl sm:text-4xl text-white tracking-tight flex items-center gap-3">
              Crate Vision <span className="stroke-title">Lab.</span>
            </h2>
            <p className="text-sm text-slate-400 mt-1.5 max-w-xl">
              Single smartphone crate photo → OpenCV HSV/LAB segmentation extracts chlorophyll greening, soft-rot lesions, sprouting &amp; tuber uniformity.
            </p>
          </div>
          <MagneticButton
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#38f9d7] text-[#040608] font-grotesk font-bold text-xs shadow-[0_0_28px_rgba(56,249,215,0.35)]"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Crate Photo</span>
          </MagneticButton>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onUpload(e.target.files?.[0])} />
        </div>
      </Reveal>

      {/* Interactive Sample Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {samples.map((s) => {
          const active = activeSample === s.id
          return (
            <TiltCard
              key={s.id}
              maxTilt={4}
              spotColor="rgba(56,249,215,0.18)"
              onClick={() => runSample(s.id)}
              className={`cursor-pointer overflow-hidden rounded-md glass-panel transition ${
                active ? 'border-[#b4ff39] shadow-[0_0_26px_rgba(180,255,57,0.2)]' : 'border-white/10 hover:border-white/30'
              }`}
            >
              <div className="relative h-28 overflow-hidden">
                <img
                  src={s.url}
                  alt={s.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-110"
                />
                {active && (
                  <span className="absolute top-2 right-2 font-mono text-[9px] uppercase px-2 py-0.5 rounded-full bg-[#b4ff39] text-[#040608] font-bold">
                    Active
                  </span>
                )}
              </div>
              <div className="p-3">
                <div className="font-grotesk font-semibold text-xs text-white">{s.title}</div>
                <div className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{s.description}</div>
              </div>
            </TiltCard>
          )
        })}
      </div>

      {error && (
        <div className="p-3.5 rounded-md border border-[#ff3b30]/50 bg-[#ff3b30]/10 text-[#ff8a82] text-xs font-mono flex flex-wrap items-center justify-between gap-2">
          <span>{error}</span>
          {samples.length === 0 && (
            <button onClick={loadSamples} className="px-3 py-1 rounded-full bg-[#b4ff39] text-[#040608] font-bold text-[10px]">
              Retry
            </button>
          )}
        </div>
      )}

      {/* Split HUD Scanner Output */}
      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* HUD Image Canvas */}
          <div className="lg:col-span-7 glass-panel rounded-md p-4 space-y-3 border-white/12">
            <div className="flex items-center justify-between font-mono text-[11px] text-slate-400">
              <span className="flex items-center gap-2 text-[#38f9d7]">
                <ScanLine className="w-3.5 h-3.5" />
                {result.source.toUpperCase()}
              </span>
              <span>
                <strong className="text-white">{result.tubers_detected}</strong> DETECTED ·{' '}
                <strong className="text-[#ff9f1c]">{result.defect_tubers_flagged}</strong> FLAGGED
              </span>
            </div>

            <div className="relative overflow-hidden rounded-[4px] border border-white/15 bg-black">
              <img src={result.annotated_image_b64} alt="Annotated crate scan" decoding="async" className="w-full h-auto block" />
              {/* Sweeping laser beam */}
              <div className="scan-beam" />
              {/* HUD Corner Reticles */}
              <span className="absolute top-2.5 left-2.5 w-5 h-5 border-t-2 border-l-2 border-[#b4ff39] pointer-events-none" />
              <span className="absolute top-2.5 right-2.5 w-5 h-5 border-t-2 border-r-2 border-[#b4ff39] pointer-events-none" />
              <span className="absolute bottom-2.5 left-2.5 w-5 h-5 border-b-2 border-l-2 border-[#38f9d7] pointer-events-none" />
              <span className="absolute bottom-2.5 right-2.5 w-5 h-5 border-b-2 border-r-2 border-[#38f9d7] pointer-events-none" />
              {busy && (
                <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center font-mono text-xs text-[#b4ff39] tracking-widest uppercase">
                  Segmenting HSV/LAB...
                </div>
              )}
            </div>
            <p className="font-mono text-[10px] text-slate-500">{result.engine_note}</p>
          </div>

          {/* Telemetry Readouts */}
          <div className="lg:col-span-5 space-y-4">
            <TiltCard maxTilt={3} spotColor={`${scoreColor}24`} className="glass-panel rounded-md p-5 space-y-4 border-white/12">
              <div className="flex items-center justify-between gap-4">
                <RadialGauge
                  value={result.quality_score}
                  max={100}
                  size={96}
                  color={scoreColor}
                  label={`${result.quality_score}`}
                  sublabel="/100"
                />
                <div className="flex-1 text-right">
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">Assigned Grade</div>
                  <div className="font-display font-bold text-2xl sm:text-3xl mt-1" style={{ color: scoreColor }}>
                    {result.grade}
                  </div>
                  <div className="font-mono text-[11px] text-slate-400 mt-1">
                    Price Multiplier ×{result.price_multiplier}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 font-mono tabular-nums">
                <div className="border border-white/10 bg-black/40 rounded-[4px] p-3">
                  <div className="text-[10px] text-slate-400 uppercase">Greening</div>
                  <div className={`text-xl font-bold mt-0.5 ${result.greening_pct > 5 ? 'text-[#ff9f1c]' : 'text-[#b4ff39]'}`}>
                    {result.greening_pct}%
                  </div>
                </div>
                <div className="border border-white/10 bg-black/40 rounded-[4px] p-3">
                  <div className="text-[10px] text-slate-400 uppercase">Soft Rot</div>
                  <div className={`text-xl font-bold mt-0.5 ${result.rot_bruise_pct > 4 ? 'text-[#ff3b30]' : 'text-[#b4ff39]'}`}>
                    {result.rot_bruise_pct}%
                  </div>
                </div>
                <div className="border border-white/10 bg-black/40 rounded-[4px] p-3">
                  <div className="text-[10px] text-slate-400 uppercase">Sprouts</div>
                  <div className={`text-xl font-bold mt-0.5 ${result.sprout_count >= 3 ? 'text-[#ff9f1c]' : 'text-white'}`}>
                    {result.sprout_count}
                  </div>
                </div>
                <div className="border border-white/10 bg-black/40 rounded-[4px] p-3">
                  <div className="text-[10px] text-slate-400 uppercase">Mean / Unif.</div>
                  <div className="text-lg font-bold text-[#38f9d7] mt-0.5">
                    {result.mean_diameter_mm}mm · {Math.round(result.size_uniformity_pct)}%
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-200 border-l-2 pl-3 py-1" style={{ borderColor: scoreColor }}>
                {result.recommendation}
              </p>
            </TiltCard>

            {/* Size Distribution */}
            <div className="glass-panel rounded-md p-5 border-white/12">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400 mb-3">
                Size Grading Histogram
              </div>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={result.size_distribution} margin={{ top: 4, right: 8, bottom: 0, left: -24 }}>
                    <XAxis
                      dataKey="bucket"
                      interval={0}
                      tickFormatter={(v) =>
                        String(v)
                          .replace('Small (<40mm)', '<40mm')
                          .replace('Medium (40-58mm)', '40–58mm')
                          .replace('Large (>58mm)', '>58mm')
                      }
                      tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                      contentStyle={{ background: '#070a0f', border: '1px solid rgba(255,255,255,0.16)', borderRadius: 6, fontSize: 12 }}
                    />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                      {result.size_distribution.map((_, idx) => (
                        <Cell key={idx} fill={['#475569', '#38f9d7', '#b4ff39'][idx % 3]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Close-Loop Apply */}
            <div className="glass-panel rounded-md p-5 border-[#b4ff39]/25 space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#b4ff39]">
                // Close Loop · Mutate Digital Twin
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <select
                  value={targetLotId}
                  onChange={(e) => setTargetLotId(e.target.value)}
                  className="flex-1 min-w-0 bg-black/70 border border-white/15 rounded-full px-3.5 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#b4ff39]"
                >
                  {lots.map((l) => (
                    <option key={l.lot_id} value={l.lot_id}>
                      {l.lot_id} · {l.farmer_name} ({l.grade})
                    </option>
                  ))}
                </select>
                <MagneticButton
                  disabled={busy || !targetLotId}
                  onClick={applyToLot}
                  className="px-4 py-2 rounded-full text-xs font-grotesk font-bold bg-[#b4ff39] text-[#040608] whitespace-nowrap disabled:opacity-50"
                >
                  Apply &amp; Recalc
                </MagneticButton>
              </div>
              {appliedMsg && (
                <div className="flex items-center gap-2 text-[11px] font-mono text-[#b4ff39]">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{appliedMsg}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
