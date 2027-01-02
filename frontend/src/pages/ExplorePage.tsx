import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Bookmark, Search } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { PageMeta } from '../components/PageMeta'
import { Reveal, TiltCard } from '../components/InteractivePrimitives'

export function ExplorePage() {
  const { data, loading, error, refreshDashboard, bookmarks, toggleBookmark } = useApp()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CRITICAL' | 'WATCH' | 'HEALTHY'>('ALL')
  const [varietyFilter, setVarietyFilter] = useState<string>('ALL')
  const [chamberFilter, setChamberFilter] = useState<string>('ALL')
  const [sortBy, setSortBy] = useState<'ari' | 'rsl' | 'gain' | 'qty'>('ari')
  const [visibleCount, setVisibleCount] = useState(12)

  const filtered = useMemo(() => {
    if (!data) return []
    const t = query.trim().toLowerCase()
    const list = data.lots.filter((l) => {
      if (statusFilter !== 'ALL' && l.status !== statusFilter) return false
      if (varietyFilter !== 'ALL' && l.variety !== varietyFilter) return false
      if (chamberFilter !== 'ALL' && l.chamber_id !== chamberFilter) return false
      if (t) {
        return (
          l.lot_id.toLowerCase().includes(t) ||
          l.farmer_name.toLowerCase().includes(t) ||
          l.block.toLowerCase().includes(t) ||
          l.variety.toLowerCase().includes(t) ||
          l.grade.toLowerCase().includes(t)
        )
      }
      return true
    })
    return list.sort((a, b) => {
      if (sortBy === 'ari') return b.ari_score - a.ari_score
      if (sortBy === 'rsl') return a.rsl_days - b.rsl_days
      if (sortBy === 'gain') return b.gain_vs_fifo_inr - a.gain_vs_fifo_inr
      return b.qty_qtl - a.qty_qtl
    })
  }, [data, query, statusFilter, varietyFilter, chamberFilter, sortBy])

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-10 py-14 space-y-8">
      <PageMeta
        title="Explore Lots & Mandis"
        description="Search, filter, sort, and bookmark all 60 farmer potato lots across Agra cold-storage chambers."
      />

      <Reveal>
        <div className="space-y-2 border-b border-white/10 pb-6">
          <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#b4ff39]">
            // Discovery Catalog · 60 Live Farmer Lots
          </div>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-white tracking-tight">
            Explore <span className="stroke-title">Inventory.</span>
          </h1>
          <p className="text-sm text-slate-400">
            Filter by abandonment risk, variety, or chamber. Click any card for the full biological &amp; dispatch dossier.
          </p>
        </div>
      </Reveal>

      {/* Filter & Search Bar */}
      <div className="glass-panel rounded-xl p-4 flex flex-wrap items-center gap-3 border-white/10">
        <div className="flex-1 min-w-[220px] flex items-center gap-2 bg-black/50 border border-white/15 rounded-full px-4 py-2">
          <Search className="w-4 h-4 text-[#b4ff39]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search LOT-453, farmer, Khandoli, Chipsona..."
            className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="bg-black/60 border border-white/15 rounded-full px-3.5 py-2 text-xs text-white font-mono"
        >
          <option value="ALL">All Risk Levels</option>
          <option value="CRITICAL">Critical</option>
          <option value="WATCH">Watch</option>
          <option value="HEALTHY">Healthy</option>
        </select>

        <select
          value={varietyFilter}
          onChange={(e) => setVarietyFilter(e.target.value)}
          className="bg-black/60 border border-white/15 rounded-full px-3.5 py-2 text-xs text-white font-mono"
        >
          <option value="ALL">All Varieties</option>
          <option value="Kufri Bahar">Kufri Bahar</option>
          <option value="Kufri Chipsona-1">Kufri Chipsona-1</option>
          <option value="Kufri Jyoti">Kufri Jyoti</option>
        </select>

        <select
          value={chamberFilter}
          onChange={(e) => setChamberFilter(e.target.value)}
          className="bg-black/60 border border-white/15 rounded-full px-3.5 py-2 text-xs text-white font-mono"
        >
          <option value="ALL">All Chambers</option>
          {(data?.chambers ?? []).map((c) => (
            <option key={c.chamber_id} value={c.chamber_id}>
              {c.chamber_id} · {c.zone}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as any)}
          className="bg-black/60 border border-white/15 rounded-full px-3.5 py-2 text-xs text-white font-mono"
        >
          <option value="ari">Sort: Highest ARI</option>
          <option value="rsl">Sort: Lowest RSL</option>
          <option value="gain">Sort: Highest ₹ Saved</option>
          <option value="qty">Sort: Largest Qty</option>
        </select>

        <span className="font-mono text-[11px] text-slate-400 px-2">{filtered.length} lots</span>
      </div>

      {/* Results Grid */}
      {!data && loading ? (
        <div className="glass-panel rounded-xl p-14 text-center font-mono text-xs text-slate-400 border-white/10">
          Loading 60 farmer lots...
        </div>
      ) : !data && error ? (
        <div className="glass-panel rounded-xl p-14 text-center space-y-3 border-[#ff9f1c]/40">
          <div className="font-mono text-xs text-[#ffd08a]">{error}</div>
          <button onClick={() => void refreshDashboard()} className="px-4 py-2 rounded-full bg-[#b4ff39] text-[#040608] text-xs font-grotesk font-bold">
            Retry Connection
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-panel rounded-xl p-14 text-center space-y-3 border-white/10">
          <div className="font-display font-bold text-xl text-white">No lots match these filters</div>
          <button
            onClick={() => {
              setQuery('')
              setStatusFilter('ALL')
              setVarietyFilter('ALL')
              setChamberFilter('ALL')
            }}
            className="px-4 py-2 rounded-full bg-[#b4ff39] text-[#040608] text-xs font-grotesk font-bold"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 content-vis-auto">
          {filtered.slice(0, visibleCount).map((lot) => {
            const isSaved = bookmarks.includes(lot.lot_id)
            const spot =
              lot.status === 'CRITICAL'
                ? 'rgba(255,59,48,0.16)'
                : lot.status === 'WATCH'
                  ? 'rgba(255,159,28,0.14)'
                  : 'rgba(180,255,57,0.14)'
            return (
              <TiltCard key={lot.lot_id} maxTilt={3} spotColor={spot} className="glass-panel rounded-xl p-5 border-white/10 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 font-mono text-[10px]">
                        <span className="text-[#38f9d7] font-bold">{lot.lot_id}</span>
                        <span className="text-slate-500">· {lot.chamber_id}</span>
                      </div>
                      <h3 className="font-display font-bold text-lg text-white mt-0.5">{lot.farmer_name}</h3>
                      <p className="text-xs text-slate-400">
                        {lot.block}, Agra · {lot.variety}
                      </p>
                    </div>
                    <button
                      onClick={() => toggleBookmark(lot.lot_id)}
                      className={`p-2 rounded-full border transition ${
                        isSaved
                          ? 'bg-[#b4ff39]/20 border-[#b4ff39]/60 text-[#b4ff39]'
                          : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                      }`}
                      title={isSaved ? 'Remove Bookmark' : 'Save Lot'}
                    >
                      <Bookmark className="w-3.5 h-3.5" fill={isSaved ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 font-mono text-center tabular-nums">
                    <div className="bg-black/40 border border-white/10 rounded-lg p-2">
                      <div className={`text-sm font-bold ${lot.status === 'CRITICAL' ? 'text-[#ff6961]' : lot.status === 'WATCH' ? 'text-[#ffc971]' : 'text-[#b4ff39]'}`}>
                        {lot.ari_score}
                      </div>
                      <div className="text-[9px] text-slate-500 uppercase">ARI</div>
                    </div>
                    <div className="bg-black/40 border border-white/10 rounded-lg p-2">
                      <div className="text-sm font-bold text-white">{Math.round(lot.rsl_days)}d</div>
                      <div className="text-[9px] text-slate-500 uppercase">RSL</div>
                    </div>
                    <div className="bg-black/40 border border-white/10 rounded-lg p-2">
                      <div className="text-sm font-bold text-[#38f9d7]">{lot.grade.split('-')[0]}</div>
                      <div className="text-[9px] text-slate-500 uppercase">Grade</div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-white/10">
                  <div className="font-mono text-[11px] text-[#b4ff39]">
                    +₹{Math.round(lot.gain_vs_fifo_inr).toLocaleString('en-IN')}
                  </div>
                  <Link
                    to={`/lots/${lot.lot_id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-grotesk font-semibold text-white hover:text-[#b4ff39] transition"
                  >
                    View Dossier <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </TiltCard>
            )
          })}
        </div>
      )}
      {data && filtered.length > visibleCount && (
        <div className="flex justify-center pt-2">
          <button
            onClick={() => setVisibleCount((c) => c + 12)}
            className="px-6 py-2.5 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-mono text-white transition"
          >
            Load More Lots ({filtered.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </div>
  )
}
