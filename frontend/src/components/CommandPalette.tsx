import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Box, Compass, LayoutDashboard, MapPin, Search, X } from 'lucide-react'
import { api } from '../api'
import { useApp } from '../context/AppContext'
import { SearchResults } from '../types'

const QUICK_ROUTES = [
  { label: 'Overview Dashboard', path: '/dashboard', hint: 'SaaS Workspace' },
  { label: 'UP Cold-Chain Map', path: '/map', hint: 'Interactive Leaflet' },
  { label: '6-Chamber Digital Twin', path: '/dashboard/twin', hint: 'Live Telemetry' },
  { label: 'Crate Vision CV Lab', path: '/dashboard/scanner', hint: 'OpenCV Defect Scan' },
  { label: 'Mandi & LP Optimizer', path: '/dashboard/optimizer', hint: 'P10–P90 Fan Chart' },
  { label: 'FEFO Triage & Advisories', path: '/dashboard/alerts', hint: 'Hindi Voice Cards' },
  { label: 'Explore All 60 Lots', path: '/explore', hint: 'Search & Filters' },
  { label: 'Technology & AI Benchmarks', path: '/technology', hint: 'XGBoost · CQR · LP' },
  { label: 'Pricing & Pilot ROI Calculator', path: '/pricing', hint: 'Estimate ₹ Saved' },
  { label: 'Settings & LP Risk Lambda', path: '/settings', hint: 'Preferences' },
  { label: 'Request Agra Pilot', path: '/contact', hint: 'Contact Form' },
]

export function CommandPalette() {
  const { commandOpen, setCommandOpen } = useApp()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResults | null>(null)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (commandOpen) {
      setQuery('')
      setTimeout(() => inputRef.current?.focus(), 40)
    }
  }, [commandOpen])

  useEffect(() => {
    if (!commandOpen) return
    let active = true
    setLoading(true)
    const t = window.setTimeout(async () => {
      try {
        const res = await api.search(query)
        if (active) setResults(res)
      } catch {
        if (active) setResults(null)
      } finally {
        if (active) setLoading(false)
      }
    }, 150)
    return () => {
      active = false
      window.clearTimeout(t)
    }
  }, [query, commandOpen])

  if (!commandOpen) return null

  const go = (path: string) => {
    setCommandOpen(false)
    navigate(path)
  }

  const filteredRoutes = QUICK_ROUTES.filter(
    (r) => !query.trim() || r.label.toLowerCase().includes(query.toLowerCase()) || r.hint.toLowerCase().includes(query.toLowerCase()),
  )

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="w-full max-w-xl glass-panel rounded-xl border-white/15 overflow-hidden shadow-[0_30px_90px_rgba(0,0,0,0.85)] tab-stage"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
          <Search className="w-4 h-4 text-[#b4ff39] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search lots (LOT-453, Chipsona, Khandoli), mandis, or jump to a page..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button onClick={() => setCommandOpen(false)} className="p-1 rounded hover:bg-white/10 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {/* Quick Page Jumps */}
          {filteredRoutes.length > 0 && (
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500 px-2 mb-1.5">
                Pages &amp; Tools
              </div>
              <div className="space-y-0.5">
                {filteredRoutes.slice(0, 5).map((r) => (
                  <button
                    key={r.path}
                    onClick={() => go(r.path)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-md text-left hover:bg-white/10 transition group"
                  >
                    <span className="flex items-center gap-2.5 text-xs text-slate-100 font-medium">
                      <LayoutDashboard className="w-3.5 h-3.5 text-[#38f9d7]" />
                      {r.label}
                    </span>
                    <span className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500 group-hover:text-[#b4ff39]">
                      {r.hint}
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Live Lot Results */}
          {loading ? (
            <div className="px-3 py-2 font-mono text-[11px] text-slate-400">Searching Agra index...</div>
          ) : (
            results && (
              <>
                {results.lots.length > 0 && (
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500 px-2 mb-1.5">
                      Farmer Lots ({results.lots.length})
                    </div>
                    <div className="space-y-0.5">
                      {results.lots.slice(0, 6).map((l) => (
                        <button
                          key={l.lot_id}
                          onClick={() => go(`/lots/${l.lot_id}`)}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-md text-left hover:bg-white/10 transition"
                        >
                          <div className="flex items-center gap-2.5">
                            <Box className="w-3.5 h-3.5 text-[#b4ff39]" />
                            <div>
                              <span className="font-mono text-xs font-bold text-white">{l.lot_id}</span>
                              <span className="text-xs text-slate-300 ml-2">{l.farmer_name}</span>
                              <span className="text-[11px] text-slate-500 ml-2">
                                {l.variety} · {l.block}
                              </span>
                            </div>
                          </div>
                          <span
                            className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${
                              l.status === 'CRITICAL'
                                ? 'text-[#ff857e] border-[#ff3b30]/40 bg-[#ff3b30]/15'
                                : l.status === 'WATCH'
                                  ? 'text-[#ffc971] border-[#ff9f1c]/40 bg-[#ff9f1c]/15'
                                  : 'text-[#b4ff39] border-[#b4ff39]/35 bg-[#b4ff39]/10'
                            }`}
                          >
                            ARI {l.ari_score}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {results.mandis.length > 0 && (
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500 px-2 mb-1.5">
                      Mandis
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 px-1">
                      {results.mandis.map((m) => (
                        <button
                          key={m.market}
                          onClick={() => go(`/dashboard/optimizer?market=${encodeURIComponent(m.market)}`)}
                          className="flex items-center justify-between px-3 py-2 rounded-md bg-white/[0.03] hover:bg-white/10 border border-white/10 text-xs"
                        >
                          <span className="flex items-center gap-1.5 text-white">
                            <MapPin className="w-3 h-3 text-[#38f9d7]" />
                            {m.market}
                          </span>
                          <span className="font-mono text-[#b4ff39]">₹{Math.round(m.spot_qtl)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )
          )}

          {!loading && results && results.lots.length === 0 && filteredRoutes.length === 0 && (
            <div className="px-3 py-6 text-center text-xs text-slate-400">
              <Compass className="w-5 h-5 mx-auto mb-2 text-slate-500" />
              No matching lots or pages for “{query}”.
            </div>
          )}
        </div>

        <div className="px-4 py-2 border-t border-white/10 flex items-center justify-between font-mono text-[10px] text-slate-500 bg-black/40">
          <span>ENTER OR CLICK TO OPEN</span>
          <span>ESC TO CLOSE · CTRL+K</span>
        </div>
      </div>
    </div>
  )
}
