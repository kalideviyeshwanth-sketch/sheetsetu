import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Search } from 'lucide-react'
import { api } from '../api'
import { CmsItem } from '../types'
import { PageMeta } from '../components/PageMeta'
import { Reveal } from '../components/InteractivePrimitives'

export function FaqPage() {
  const [items, setItems] = useState<CmsItem[]>([])
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState('ALL')
  const [openIdx, setOpenIdx] = useState<number | null>(0)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    api.publicContent().then((res) => setItems(res.items)).catch((e: any) => setErr(e?.message ?? 'Failed to load published articles.'))
  }, [])

  const cats = ['ALL', ...Array.from(new Set(items.map((i) => i.category)))]
  const list = items.filter(
    (f) =>
      (cat === 'ALL' || f.category === cat) &&
      (!query.trim() || f.title.toLowerCase().includes(query.toLowerCase()) || f.body.toLowerCase().includes(query.toLowerCase())),
  )

  return (
    <div className="max-w-4xl mx-auto px-5 lg:px-8 py-14 space-y-10">
      <PageMeta title="FAQ & Help Center" description="Live CMS-powered FAQs, operational bulletins, and scientific transparency documentation." />

      <Reveal>
        <div className="text-center space-y-3">
          <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#38f9d7]">// Live From Admin CMS (/api/content)</div>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-white tracking-tight">
            Help &amp; <span className="stroke-title">Bulletins.</span>
          </h1>
          <p className="text-sm text-slate-400">Published FAQs and agronomy bulletins managed live from the Admin Content CMS.</p>
        </div>
      </Reveal>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px] flex items-center gap-2 glass-panel rounded-full px-4 py-2.5 border-white/15">
          <Search className="w-4 h-4 text-[#b4ff39]" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search help articles..." className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {cats.map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`px-3 py-1.5 rounded-full font-mono text-[11px] border transition ${cat === c ? 'bg-white text-[#040608] border-white font-bold' : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'}`}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {err && (
        <div className="p-4 rounded-xl border border-[#ff9f1c]/40 bg-[#ff9f1c]/10 text-[#ffd08a] text-xs font-mono">
          {err}
        </div>
      )}
      <div className="space-y-3">
        {list.map((item, idx) => {
          const open = openIdx === idx
          return (
            <div key={item.id} className="glass-panel rounded-xl border-white/10 overflow-hidden">
              <button onClick={() => setOpenIdx(open ? null : idx)} className="w-full flex items-center justify-between gap-4 px-6 py-4 text-left hover:bg-white/[0.03] transition">
                <div>
                  <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider mb-1">
                    <span className="text-[#b4ff39]">{item.category}</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-[#38f9d7]">{item.kind}</span>
                  </div>
                  <div className="font-grotesk font-semibold text-sm sm:text-base text-white">{item.title}</div>
                </div>
                <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-300 ${open ? 'rotate-180 text-[#b4ff39]' : ''}`} />
              </button>
              {open && (
                <div className="px-6 pb-5 pt-1 text-sm text-slate-300 leading-relaxed border-t border-white/5 tab-stage">
                  {item.body}
                </div>
              )}
            </div>
          )
        })}
        {list.length === 0 && (
          <div className="glass-panel rounded-xl p-10 text-center text-sm text-slate-400">No published items match your filter.</div>
        )}
      </div>

      <div className="glass-panel rounded-xl p-7 border-[#b4ff39]/25 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display font-bold text-lg text-white">Need pilot onboarding support?</h3>
          <p className="text-xs text-slate-400 mt-0.5">Submit an inquiry with tracked SQLite reference ID.</p>
        </div>
        <Link to="/contact" className="px-5 py-2.5 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs">
          Contact Team →
        </Link>
      </div>
    </div>
  )
}
