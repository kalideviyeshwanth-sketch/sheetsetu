import { useEffect, useState } from 'react'
import { MessageSquare, Volume2 } from 'lucide-react'
import { api } from '../api'
import { useApp } from '../context/AppContext'
import { FarmerAdvisory, Lot } from '../types'
import { MagneticButton, Reveal } from './InteractivePrimitives'

interface Props {
  fefoQueue: Lot[]
  onSelectLot: (lot: Lot) => void
}

export function AbandonmentQueue({ fefoQueue, onSelectLot }: Props) {
  const { toast } = useApp()
  const [filter, setFilter] = useState<'ALL' | 'CRITICAL' | 'WATCH'>('ALL')
  const [advisory, setAdvisory] = useState<FarmerAdvisory | null>(null)
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [speaking, setSpeaking] = useState(false)
  const [visibleRows, setVisibleRows] = useState(20)

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  const rows = fefoQueue.filter((l) => (filter === 'ALL' ? l.ari_score >= 45 : l.status === filter))

  const preview = async (lotId: string) => {
    setLoadingId(lotId)
    setSpeaking(false)
    try {
      setAdvisory(await api.advisory(lotId))
    } catch (e: any) {
      toast('error', e?.message ?? 'Could not load Hindi advisory.')
    } finally {
      setLoadingId(null)
    }
  }

  const speak = (text: string) => {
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

  return (
    <div className="space-y-7 tab-stage">
      <Reveal>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#ff3b30] mb-2">
              // Early Warning · 90-Day Abandonment Prevention
            </div>
            <h2 className="font-display font-bold text-3xl sm:text-4xl text-white tracking-tight">
              FEFO <span className="stroke-title">Triage.</span>
            </h2>
          </div>

          <div className="flex items-center gap-1 rounded-full bg-black/50 p-1 border border-white/10 font-mono text-[11px]">
            {(['ALL', 'CRITICAL', 'WATCH'] as const).map((k) => (
              <button
                key={k}
                onClick={() => setFilter(k)}
                className={`px-3.5 py-1.5 rounded-full transition ${
                  filter === k ? 'bg-white text-[#040608] font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
      </Reveal>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Leaderboard Table */}
        <div className="lg:col-span-8 glass-panel rounded-md overflow-hidden border-white/12">
          <div className="overflow-x-auto max-h-[580px]">
            <table className="w-full text-xs text-left">
              <thead className="sticky top-0 bg-[#070a0f] font-mono text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                <tr>
                  <th className="px-4 py-3">Lot</th>
                  <th className="px-4 py-3">Farmer / Variety</th>
                  <th className="px-4 py-3 text-right">ARI</th>
                  <th className="px-4 py-3 text-right">RSL</th>
                  <th className="px-4 py-3">Optimal Play</th>
                  <th className="px-4 py-3 text-right">Voice Card</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {rows.slice(0, visibleRows).map((l) => (
                  <tr key={l.lot_id} className="hover:bg-white/[0.035] transition-colors">
                    <td className="px-4 py-3 font-mono whitespace-nowrap">
                      <button onClick={() => onSelectLot(l)} className="text-[#38f9d7] hover:underline font-bold whitespace-nowrap">
                        {l.lot_id}
                      </button>
                      <div className="text-[10px] text-slate-500">{l.chamber_id}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-grotesk font-semibold text-white">{l.farmer_name}</div>
                      <div className="text-[11px] text-slate-400">
                        {l.variety} · {l.bags_50kg} bags
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                          l.status === 'CRITICAL'
                            ? 'bg-[#ff3b30]/20 text-[#ff857e] border-[#ff3b30]/45'
                            : 'bg-[#ff9f1c]/18 text-[#ffc971] border-[#ff9f1c]/45'
                        }`}
                      >
                        {l.ari_score}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-white">{l.rsl_days}d</td>
                    <td className="px-4 py-3">
                      <div className="text-white font-medium">
                        {l.best_action} → {l.best_channel}
                      </div>
                      <div className="font-mono text-[10px] text-[#b4ff39]">
                        +₹{Math.round(l.gain_vs_fifo_inr).toLocaleString('en-IN')} vs FIFO
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => preview(l.lot_id)}
                        disabled={loadingId === l.lot_id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-mono font-semibold bg-[#b4ff39]/12 hover:bg-[#b4ff39] text-[#b4ff39] hover:text-[#040608] border border-[#b4ff39]/40 transition"
                      >
                        <MessageSquare className="w-3 h-3" />
                        {loadingId === l.lot_id ? '...' : 'Hindi'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > visibleRows && (
            <div className="px-4 py-3 border-t border-white/10 flex justify-center">
              <button
                onClick={() => setVisibleRows((v) => v + 20)}
                className="px-4 py-1.5 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 font-mono text-[11px] text-white transition"
              >
                Show More ({rows.length - visibleRows} remaining)
              </button>
            </div>
          )}
        </div>

        {/* Sleek Phone Frame Preview */}
        <div className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="rounded-[28px] border border-white/15 bg-[#05080b] p-3 shadow-[0_30px_70px_rgba(0,0,0,0.8)]">
            <div className="rounded-[22px] bg-[#071913] border border-[#b4ff39]/25 p-5 min-h-[360px] flex flex-col justify-between">
              <div className="flex items-center justify-center mb-3">
                <span className="w-16 h-1 rounded-full bg-white/15" />
              </div>

              {!advisory ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 px-2">
                  <div className="w-12 h-12 rounded-full bg-[#b4ff39]/15 border border-[#b4ff39]/40 flex items-center justify-center text-[#b4ff39]">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div className="font-display font-bold text-lg text-white">Zero-App Advisory</div>
                  <p className="text-xs text-slate-300/80 leading-relaxed">
                    Select any flagged farmer lot to generate a deterministic Hindi WhatsApp &amp; voice advisory powered by live Engine 1 + Engine 3 math.
                  </p>
                </div>
              ) : (
                <div className="space-y-4 flex-1 flex flex-col">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                      <div className="font-grotesk font-bold text-sm text-white">{advisory.farmer_name}</div>
                      <div className="font-mono text-[10px] text-[#b4ff39]">{advisory.farmer_phone} · {advisory.block}</div>
                    </div>
                    <MagneticButton
                      onClick={() => speak(advisory.hindi_text)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-mono font-bold bg-[#b4ff39] text-[#040608]"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      {speaking ? 'ON' : 'PLAY'}
                    </MagneticButton>
                  </div>

                  {speaking && (
                    <div className="flex items-center gap-1 h-6">
                      {[0, 0.14, 0.28, 0.08, 0.22, 0.36, 0.18, 0.3, 0.12].map((d, i) => (
                        <span key={i} className="wave-bar" style={{ animationDelay: `${d}s` }} />
                      ))}
                    </div>
                  )}

                  <div className="rounded-xl rounded-tl-sm bg-black/45 border border-[#b4ff39]/25 p-3.5 text-[13px] leading-relaxed text-emerald-50">
                    {advisory.hindi_text}
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-300/80">{advisory.english_text}</p>

                  <div className="mt-auto pt-3 border-t border-white/10 flex items-center justify-between font-mono text-[11px]">
                    <span className="text-[#b4ff39] font-bold">
                      SAVE ₹{advisory.estimated_gain_inr.toLocaleString('en-IN')}
                    </span>
                    <span className="text-slate-400">hi-IN TTS</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
