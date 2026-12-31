import { useEffect, useState } from 'react'
import { ArrowRightLeft, Handshake, MessageSquare, Volume2, X } from 'lucide-react'
import { api } from '../api'
import { useApp } from '../context/AppContext'
import { Chamber, FarmerAdvisory, Lot } from '../types'
import { MagneticButton, RadialGauge } from './InteractivePrimitives'

interface Props {
  lot: Lot | null
  chambers?: Chamber[]
  onClose: () => void
  onOpenScannerForLot: (lotId: string) => void
  onOpenOptimizerForLot: (lotId: string) => void
}

export function LotDrawer({ lot, chambers = [], onClose, onOpenScannerForLot, onOpenOptimizerForLot }: Props) {
  const { setDashboardData, refreshNotifications, toast } = useApp()
  const [adv, setAdv] = useState<FarmerAdvisory | null>(null)
  const [loadingAdv, setLoadingAdv] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [targetBay, setTargetBay] = useState('CH-04')
  const [moving, setMoving] = useState(false)
  const [matching, setMatching] = useState(false)

  useEffect(() => {
    setAdv(null)
    setSpeaking(false)
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    if (lot) {
      const healthy = chambers.find((c) => c.chamber_id !== lot.chamber_id && c.status === 'HEALTHY')
      setTargetBay(healthy?.chamber_id ?? (lot.chamber_id === 'CH-04' ? 'CH-01' : 'CH-04'))
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [lot?.lot_id, chambers])

  if (!lot) return null

  const doMove = async () => {
    setMoving(true)
    try {
      const res = await api.moveLot(lot.lot_id, targetBay)
      setDashboardData(res.dashboard)
      await refreshNotifications()
      toast('success', `Moved ${lot.lot_id} → ${targetBay} (RSL ${res.rsl_delta_days >= 0 ? '+' : ''}${res.rsl_delta_days}d, ARI ${res.ari_delta >= 0 ? '+' : ''}${res.ari_delta})`)
      onClose()
    } catch (e: any) {
      toast('error', e.message)
    } finally {
      setMoving(false)
    }
  }

  const doB2B = async () => {
    setMatching(true)
    try {
      const res = await api.matchB2B(lot.lot_id)
      await refreshNotifications()
      toast('success', `PO ${res.order.po_code}: matched to ${res.order.buyer_name} (₹${res.order.total_value_inr.toLocaleString('en-IN')})`)
    } catch (e: any) {
      toast('error', e.message)
    } finally {
      setMatching(false)
    }
  }

  const loadAdvisory = async () => {
    setLoadingAdv(true)
    try {
      setAdv(await api.advisory(lot.lot_id))
    } catch (e: any) {
      toast('error', e?.message ?? 'Could not compose advisory.')
    } finally {
      setLoadingAdv(false)
    }
  }

  const speakHindi = (text: string) => {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'hi-IN'
    u.rate = 0.95
    u.onstart = () => setSpeaking(true)
    u.onend = () => setSpeaking(false)
    u.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(u)
  }

  const color = lot.status === 'CRITICAL' ? '#ff3b30' : lot.status === 'WATCH' ? '#ff9f1c' : '#b4ff39'

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm" onClick={onClose}>
      <aside
        className="w-full max-w-md h-full bg-[#070a0f]/95 border-l border-white/12 shadow-[0_0_80px_rgba(0,0,0,0.85)] overflow-y-auto p-6 space-y-6 tab-stage"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px]">
              <span className="text-[#38f9d7] font-bold">{lot.lot_id}</span>
              <span className="text-white/25">//</span>
              <span className="text-slate-400">{lot.chamber_id}</span>
            </div>
            <h2 className="font-display font-bold text-2xl text-white mt-1 leading-tight">{lot.farmer_name}</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {lot.block}, Agra · {lot.variety} · {lot.bags_50kg} bags ({lot.qty_qtl} qtl)
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full border border-white/15 bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Hero Dual Radial Gauges */}
        <div className="glass-panel rounded-md p-5 flex items-center justify-around border-white/10">
          <RadialGauge value={lot.ari_score} max={100} size={96} color={color} label={`${lot.ari_score}`} sublabel="ARI RISK" />
          <div className="h-14 w-px bg-white/10" />
          <RadialGauge value={lot.rsl_days} max={180} size={96} color="#38f9d7" label={`${Math.round(lot.rsl_days)}d`} sublabel="VIABLE RSL" />
        </div>

        {/* Biological Telemetry */}
        <div className="space-y-2.5">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">
            Engine 1 · Physics-Informed Decay
          </div>
          <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-center">
            <div className="border border-white/10 bg-white/[0.03] rounded-md p-3">
              <div className="text-lg font-bold text-[#ff9f1c]">{Math.round(lot.sugar_spike_risk * 100)}%</div>
              <div className="text-[9px] text-slate-400 uppercase mt-0.5">Sugar Risk</div>
            </div>
            <div className="border border-white/10 bg-white/[0.03] rounded-md p-3">
              <div className="text-lg font-bold text-[#38f9d7]">{lot.shrinkage_pct}%</div>
              <div className="text-[9px] text-slate-400 uppercase mt-0.5">Shrinkage</div>
            </div>
            <div className="border border-white/10 bg-white/[0.03] rounded-md p-3">
              <div className="text-lg font-bold text-white">{lot.outage_survival_hours}h</div>
              <div className="text-[9px] text-slate-400 uppercase mt-0.5">Buffer</div>
            </div>
          </div>
          <div className="flex justify-between font-mono text-[10px] text-slate-400 px-1">
            <span>Q₁₀ Dose: <strong className="text-slate-200">{lot.q10_thermal_dose}</strong></span>
            <span>Grade: <strong className="text-[#b4ff39]">{lot.grade} ({lot.quality_score})</strong></span>
          </div>
        </div>

        {/* LP Dispatch Split */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">
              Engine 3 · Optimal LP Split
            </span>
            <span className="font-mono text-xs font-bold text-[#b4ff39]">
              +₹{Math.round(lot.gain_vs_fifo_inr).toLocaleString('en-IN')}
            </span>
          </div>
          <div className="space-y-2">
            {lot.allocations.map((a, idx) => (
              <div key={idx} className="border border-white/10 bg-white/[0.03] rounded-md p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-grotesk font-semibold text-white">
                    {a.action} <span className="text-slate-400 font-normal">→ {a.channel}</span>
                  </span>
                  <span className="font-mono text-[#b4ff39] font-bold">{a.share_pct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-[#b4ff39] rounded-full" style={{ width: `${a.share_pct}%` }} />
                </div>
                <div className="flex justify-between font-mono text-[10px] text-slate-400">
                  <span>{a.qty_qtl} qtl</span>
                  <span className={a.net_inr_qtl >= 0 ? 'text-[#38f9d7]' : 'text-[#ff6961]'}>
                    {a.net_inr_qtl >= 0 ? '+' : ''}₹{a.net_inr_qtl}/qtl net
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Action Pair */}
        <div className="grid grid-cols-2 gap-2.5">
          <MagneticButton
            onClick={() => onOpenScannerForLot(lot.lot_id)}
            className="px-3 py-2.5 rounded-full text-xs font-grotesk font-semibold bg-white/10 hover:bg-white/20 border border-white/15 text-white"
          >
            Scan Crate →
          </MagneticButton>
          <MagneticButton
            onClick={() => onOpenOptimizerForLot(lot.lot_id)}
            className="px-3 py-2.5 rounded-full text-xs font-grotesk font-semibold bg-[#38f9d7] text-[#040608] font-bold"
          >
            Price Fan Chart →
          </MagneticButton>
        </div>

        {/* Emergency Chamber Transfer & B2B Processor Matching */}
        <div className="glass-panel rounded-md p-4 border-white/10 space-y-3">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#ff9f1c]">
            Emergency Re-Allocation &amp; B2B Match
          </div>
          <div className="flex items-center gap-2">
            <select
              value={targetBay}
              onChange={(e) => setTargetBay(e.target.value)}
              className="flex-1 bg-black/60 border border-white/15 rounded-full px-3 py-1.5 text-xs font-mono text-white"
            >
              {chambers
                .filter((c) => c.chamber_id !== lot.chamber_id)
                .map((c) => (
                  <option key={c.chamber_id} value={c.chamber_id}>
                    {c.chamber_id} ({c.status}, {c.live_temp_c}°C)
                  </option>
                ))}
            </select>
            <button
              disabled={moving}
              onClick={doMove}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#38f9d7]/20 hover:bg-[#38f9d7] text-[#38f9d7] hover:text-[#040608] border border-[#38f9d7]/40 text-xs font-mono font-bold transition whitespace-nowrap"
            >
              <ArrowRightLeft className="w-3 h-3" /> {moving ? '...' : 'Move'}
            </button>
          </div>
          <button
            disabled={matching}
            onClick={doB2B}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-full bg-[#ff9f1c]/15 hover:bg-[#ff9f1c] text-[#ffd28a] hover:text-[#040608] border border-[#ff9f1c]/40 text-xs font-grotesk font-bold transition"
          >
            <Handshake className="w-4 h-4" />
            {matching ? 'Matching Processor...' : 'Match to B2B Processor (Generate PO)'}
          </button>
        </div>

        {/* Hindi Advisory */}
        <div className="space-y-3">
          <MagneticButton
            onClick={loadAdvisory}
            disabled={loadingAdv}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-full text-xs font-grotesk font-bold bg-[#b4ff39] text-[#040608] shadow-[0_0_28px_rgba(180,255,57,0.3)]"
          >
            <MessageSquare className="w-4 h-4" />
            {loadingAdv ? 'Composing Advisory...' : 'Generate Hindi Voice Advisory'}
          </MagneticButton>

          {adv && (
            <div className="rounded-xl bg-[#071913] border border-[#b4ff39]/35 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="font-mono text-[10px] text-[#b4ff39] uppercase tracking-wider">
                  WhatsApp · {adv.farmer_phone}
                </div>
                <button
                  onClick={() => speakHindi(adv.hindi_text)}
                  className="flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-full bg-[#b4ff39]/20 hover:bg-[#b4ff39]/35 text-[#e4ffad] border border-[#b4ff39]/40"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {speaking ? 'Playing' : 'Play HI'}
                </button>
              </div>
              {speaking && (
                <div className="flex items-center gap-1 h-6">
                  {[0, 0.15, 0.3, 0.1, 0.25, 0.4, 0.2].map((d, i) => (
                    <span key={i} className="wave-bar" style={{ animationDelay: `${d}s` }} />
                  ))}
                </div>
              )}
              <p className="text-[13px] leading-relaxed text-white">{adv.hindi_text}</p>
              <p className="text-[11px] leading-relaxed text-slate-400 border-t border-white/10 pt-2">
                {adv.english_text}
              </p>
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}
