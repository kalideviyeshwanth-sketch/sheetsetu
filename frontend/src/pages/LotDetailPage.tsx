import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Bookmark, CheckCircle2, Share2, Volume2 } from 'lucide-react'
import { api } from '../api'
import { useApp } from '../context/AppContext'
import { FarmerAdvisory, Lot } from '../types'
import { PageMeta } from '../components/PageMeta'
import { MagneticButton, RadialGauge } from '../components/InteractivePrimitives'

export function LotDetailPage() {
  const { lotId } = useParams<{ lotId: string }>()
  const { bookmarks, toggleBookmark, approveDispatch, toast } = useApp()
  const [lot, setLot] = useState<Lot | null>(null)
  const [adv, setAdv] = useState<FarmerAdvisory | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [speaking, setSpeaking] = useState(false)
  const [approving, setApproving] = useState(false)

  useEffect(() => {
    if (!lotId) return
    setLoading(true)
    setError(null)
    api
      .lotDetail(lotId)
      .then((res) => {
        setLot(res.lot)
        setAdv(res.advisory)
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [lotId])

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 lg:px-10 py-24 text-center font-mono text-xs text-slate-400">
        Loading dossier for {lotId}...
      </div>
    )
  }

  if (error || !lot) {
    return (
      <div className="max-w-xl mx-auto px-5 py-24 text-center space-y-4">
        <h1 className="font-display font-bold text-3xl text-white">Lot Not Found</h1>
        <p className="text-sm text-slate-400">{error ?? `No record for ${lotId}.`}</p>
        <Link to="/explore" className="inline-flex px-5 py-2.5 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs">
          Back to Explore
        </Link>
      </div>
    )
  }

  const isSaved = bookmarks.includes(lot.lot_id)
  const color = lot.status === 'CRITICAL' ? '#ff3b30' : lot.status === 'WATCH' ? '#ff9f1c' : '#b4ff39'

  const shareLink = async () => {
    const url = window.location.href
    try {
      await navigator.clipboard.writeText(url)
      toast('success', `Copied shareable link for ${lot.lot_id}!`)
    } catch {
      toast('info', url)
    }
  }

  const speak = () => {
    if (!adv || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(adv.hindi_text)
    u.lang = 'hi-IN'
    u.rate = 0.95
    u.onstart = () => setSpeaking(true)
    u.onend = () => setSpeaking(false)
    u.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(u)
  }

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-10 py-10 space-y-8 tab-stage">
      <PageMeta title={`${lot.lot_id} · ${lot.farmer_name}`} description={`Biological shelf-life and dispatch dossier for ${lot.lot_id} in ${lot.chamber_id}.`} />

      {/* Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/explore" className="inline-flex items-center gap-2 text-xs font-mono text-slate-400 hover:text-white">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Explore Lots
        </Link>
        <div className="flex items-center gap-2">
          <button
            onClick={() => toggleBookmark(lot.lot_id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-grotesk font-semibold border transition ${
              isSaved ? 'bg-[#b4ff39]/20 border-[#b4ff39]/55 text-[#b4ff39]' : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" fill={isSaved ? 'currentColor' : 'none'} />
            {isSaved ? 'Saved' : 'Save Lot'}
          </button>
          <button
            onClick={shareLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-grotesk font-semibold bg-white/5 border border-white/15 text-slate-200 hover:bg-white/10"
          >
            <Share2 className="w-3.5 h-3.5" /> Share
          </button>
          <MagneticButton
            disabled={approving}
            onClick={async () => {
              setApproving(true)
              try {
                await approveDispatch(lot.lot_id)
              } finally {
                setApproving(false)
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#b4ff39] text-[#040608] text-xs font-grotesk font-bold"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {approving ? 'Logging...' : 'Approve FEFO Dispatch'}
          </MagneticButton>
        </div>
      </div>

      {/* Hero Banner */}
      <div className="glass-panel rounded-2xl p-7 lg:p-10 border-white/12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="text-[#38f9d7] font-bold">{lot.lot_id}</span>
            <span className="text-slate-500">//</span>
            <span className="text-slate-300">{lot.chamber_name}</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border" style={{ color, borderColor: `${color}66`, background: `${color}18` }}>
              {lot.status}
            </span>
          </div>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-white tracking-tight">
            {lot.farmer_name}
          </h1>
          <p className="text-sm text-slate-300">
            {lot.block}, Agra · <strong>{lot.variety}</strong> · {lot.bags_50kg} packets ({lot.qty_qtl} qtl) · Stored {lot.days_stored} days · Phone {lot.farmer_phone}
          </p>
        </div>

        <div className="lg:col-span-5 flex items-center justify-around gap-4">
          <RadialGauge value={lot.ari_score} max={100} size={118} stroke={8} color={color} label={`${lot.ari_score}`} sublabel="ARI RISK" />
          <RadialGauge value={lot.rsl_days} max={180} size={118} stroke={8} color="#38f9d7" label={`${Math.round(lot.rsl_days)}d`} sublabel="VIABLE RSL" />
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Biological & Economic Stats */}
        <div className="lg:col-span-7 space-y-6">
          <div className="glass-panel rounded-xl p-6 border-white/10 space-y-4">
            <h2 className="font-display font-bold text-lg text-white">Biological Telemetry (Engine 01)</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
              {[
                ['Temp / RH', `${lot.live_temp_c}°C / ${lot.live_rh_pct}%`],
                ['Sugar Risk', `${Math.round(lot.sugar_spike_risk * 100)}%`],
                ['Shrinkage', `${lot.shrinkage_pct}%`],
                ['Outage Buffer', `${lot.outage_survival_hours}h`],
                ['Q₁₀ Dose', `${lot.q10_thermal_dose}`],
                ['VPD', `${lot.vpd_kpa} kPa`],
                ['Grade', `${lot.grade} (${lot.quality_score})`],
                ['Break-Even', `₹${lot.break_even_qtl}/q`],
              ].map(([k, v]) => (
                <div key={k} className="bg-black/45 border border-white/10 rounded-lg p-3">
                  <div className="text-[10px] text-slate-400 uppercase">{k}</div>
                  <div className="text-sm font-bold text-white mt-1">{v}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-panel rounded-xl overflow-hidden border-white/10">
            <div className="px-6 py-4 border-b border-white/10 flex justify-between items-center">
              <h2 className="font-display font-bold text-lg text-white">Immediate Mandi Route Margin</h2>
              <span className="font-mono text-xs text-[#b4ff39]">
                +₹{Math.round(lot.gain_vs_fifo_inr).toLocaleString('en-IN')} vs Blind FIFO
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left font-mono tabular-nums">
                <thead className="bg-black/45 text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-5 py-3">Channel</th>
                    <th className="px-5 py-3 text-right">Gross</th>
                    <th className="px-5 py-3 text-right">Freight</th>
                    <th className="px-5 py-3 text-right">Net ₹/qtl</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {lot.route_table.map((r, i) => (
                    <tr key={r.id} className={i === 0 ? 'bg-[#b4ff39]/[0.07]' : ''}>
                      <td className="px-5 py-3 font-grotesk font-semibold text-white">{r.channel}</td>
                      <td className="px-5 py-3 text-right text-slate-300">₹{r.gross_price_qtl}</td>
                      <td className="px-5 py-3 text-right text-slate-500">-₹{r.freight_qtl}</td>
                      <td className={`px-5 py-3 text-right font-bold ${r.expected_net_qtl >= 0 ? 'text-[#b4ff39]' : 'text-[#ff6961]'}`}>
                        ₹{r.expected_net_qtl}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Hindi Advisory Card */}
        <div className="lg:col-span-5 space-y-5">
          {adv && (
            <div className="rounded-2xl bg-[#071913] border border-[#b4ff39]/35 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#b4ff39]">
                  Hindi WhatsApp &amp; Voice Card
                </span>
                <button
                  onClick={speak}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#b4ff39] text-[#040608] font-mono text-[11px] font-bold"
                >
                  <Volume2 className="w-3.5 h-3.5" /> {speaking ? 'Playing' : 'Speak'}
                </button>
              </div>
              {speaking && (
                <div className="flex items-center gap-1 h-6">
                  {[0, 0.14, 0.28, 0.1, 0.22, 0.34].map((d, i) => (
                    <span key={i} className="wave-bar" style={{ animationDelay: `${d}s` }} />
                  ))}
                </div>
              )}
              <p className="text-sm leading-relaxed text-emerald-50">{adv.hindi_text}</p>
              <p className="text-xs leading-relaxed text-slate-300 border-t border-white/10 pt-3">{adv.english_text}</p>
            </div>
          )}

          <div className="glass-panel rounded-xl p-6 border-white/10 space-y-3">
            <h3 className="font-display font-bold text-base text-white">Continue Workflow</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <Link to={`/dashboard/scanner?lot=${lot.lot_id}`} className="text-center px-3 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-grotesk font-semibold text-white">
                Scan Crate Photo
              </Link>
              <Link to={`/dashboard/optimizer?lot=${lot.lot_id}`} className="text-center px-3 py-2.5 rounded-full bg-[#38f9d7] text-[#040608] text-xs font-grotesk font-bold">
                Open Fan Chart
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
