import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, BarChart3, Calculator, Camera, Cpu, HelpCircle, MapPin, Shield, Snowflake } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { HeroCryoCore, MagneticButton, TelemetryTicker, Reveal, TiltCard } from '../components/InteractivePrimitives'
import { PageMeta } from '../components/PageMeta'

const STORY_STEPS = [
  {
    num: '01',
    title: 'Sense Chamber Biology',
    desc: 'Stream temperature, RH, CO₂ & power-outage spikes across every room — zero expensive retrofits required.',
    metric: '2.5s WebSocket Tick',
  },
  {
    num: '02',
    title: 'Scan Potato Crates',
    desc: 'One smartphone snapshot runs OpenCV HSV/LAB grading for greening, soft rot, sprouting & size uniformity.',
    metric: '0 Hardware Cameras',
  },
  {
    num: '03',
    title: 'Forecast & Optimize',
    desc: 'Conformalized LightGBM outputs P10/P50/P90 price bands; HiGHS LP chooses Sell, Hold, or B2B Dehydration.',
    metric: '82.6–98.6% Coverage',
  },
  {
    num: '04',
    title: 'Alert Farmers in Hindi',
    desc: 'Operators approve FEFO dispatch; farmers receive deterministic Hindi WhatsApp & voice advisories with ₹ saved.',
    metric: 'Zero App Install',
  },
]

function formatINR(n: number): string {
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)}Cr`
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)}L`
  return `₹${Math.round(n).toLocaleString('en-IN')}`
}

export function HomePage() {
  const { data, error, loading, refreshDashboard } = useApp()
  const navigate = useNavigate()
  const [storyIdx, setStoryIdx] = useState(0)

  const stressed = (data?.scenario.outage_hours ?? 0) > 0 || (data?.scenario.mandi_crash_pct ?? 0) > 0

  return (
    <div className="overflow-x-clip">
      <PageMeta
        title="Sub-Zero Cold Storage Intelligence"
        description="Complete cold-chain intelligence platform uniting biological shelf-life prediction, interactive UP mandi mapping, and RBAC operations."
      />

      {error && !data && (
        <div className="max-w-[1440px] mx-auto px-5 lg:px-10 pt-4">
          <div className="rounded-xl border border-[#ff9f1c]/45 bg-[#ff9f1c]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-xs text-[#ffd08a]">
              Live backend is waking up or unreachable ({error}).
            </span>
            <button
              onClick={() => void refreshDashboard()}
              className="px-3.5 py-1.5 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs"
            >
              Retry Connection
            </button>
          </div>
        </div>
      )}

      {/* 1. CINEMATIC HERO — Renders immediately; every CTA goes to a UNIQUE route! */}
      <section className="relative min-h-[calc(100vh-4.5rem)] flex flex-col justify-between pt-4 lg:pt-6">
        <div className="max-w-[1440px] w-full mx-auto px-5 lg:px-10 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-4 items-center pb-6">
          <div className="lg:col-span-7 space-y-5 relative z-10 min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] uppercase px-3 py-1 rounded-full border border-[#b4ff39]/35 bg-[#b4ff39]/10 text-[#b4ff39]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#b4ff39] animate-pulse" />
                Hack Uttar Pradesh 2026 · Arena 03
              </span>
              <span className="font-mono text-[10px] tracking-[0.2em] uppercase text-slate-400">
                15 Mapped UP Nodes · 60 Live Lots
              </span>
            </div>

            <h1 className="font-display font-extrabold uppercase tracking-[-0.03em] leading-[0.95] text-[clamp(1.42rem,4.0vw,4.3rem)]">
              <span className="reveal-line whitespace-nowrap"><span style={{ animationDelay: '120ms' }}>Sub-Zero</span></span>
              <span className="reveal-line whitespace-nowrap sm:pl-[5%]">
                <span className={stressed ? 'text-thermal-gradient' : 'text-cryo-gradient'} style={{ animationDelay: '240ms' }}>
                  Intelligence
                </span>
              </span>
              <span className="reveal-line whitespace-nowrap">
                <span className="font-grotesk stroke-title tracking-[-0.02em]" style={{ animationDelay: '360ms' }}>
                  For Bharat.
                </span>
              </span>
            </h1>

            <p className="font-grotesk text-[15px] sm:text-base text-slate-300/90 max-w-lg leading-relaxed">
              Every November, millions of potato sacks are abandoned inside UP cold storages.{' '}
              <strong className="text-white font-semibold">SheetSetu</strong> predicts biological decay, maps live APMC corridors, and tells operators &amp; farmers exactly when and where to sell.
            </p>

            {/* 3 UNIQUE Primary Destinations: /map, /dashboard, /features */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <MagneticButton
                onClick={() => navigate('/map')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-sm shadow-[0_0_40px_rgba(180,255,57,0.38)] hover:shadow-[0_0_55px_rgba(180,255,57,0.62)]"
              >
                <MapPin className="w-4 h-4" />
                <span>Launch Cold-Chain Map</span>
              </MagneticButton>

              <MagneticButton
                onClick={() => navigate('/dashboard')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-[#38f9d7]/45 bg-[#38f9d7]/10 hover:bg-[#38f9d7]/20 text-[#38f9d7] font-grotesk font-semibold text-sm"
              >
                <span>Enter User Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </MagneticButton>

              <Link
                to="/features"
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-full text-slate-300 hover:text-white font-mono text-xs uppercase tracking-wider"
              >
                <span>Explore Features →</span>
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-5 border-t border-white/10 max-w-lg">
              <div>
                <div className="font-grotesk font-bold text-xl sm:text-3xl text-[#b4ff39] tabular-nums leading-none">
                  {data ? formatINR(data.kpis.total_saved_vs_fifo_inr) : loading ? '—' : 'N/A'}
                </div>
                <div className="font-mono text-[10px] uppercase tracking-widest text-slate-400 mt-1.5">FEFO Gain</div>
              </div>
              <div className="border-l border-white/10 pl-4">
                <div className="font-grotesk font-bold text-xl sm:text-3xl text-white tabular-nums leading-none">
                  {data ? (
                    <>
                      {data.kpis.total_mt}<span className="text-sm font-mono font-normal text-slate-400 ml-1">MT</span>
                    </>
                  ) : loading ? '—' : 'N/A'}
                </div>
                <div className="font-mono text-[10px] uppercase tracking-widest text-slate-400 mt-1.5">Tracked Stock</div>
              </div>
              <div className="border-l border-white/10 pl-4">
                <div className="font-grotesk font-bold text-xl sm:text-3xl text-[#ff9f1c] tabular-nums leading-none">
                  {data ? (
                    <>
                      {data.kpis.critical_lots}<span className="text-sm font-mono font-normal text-slate-400 ml-1">/ {data.kpis.total_lots}</span>
                    </>
                  ) : loading ? '—' : 'N/A'}
                </div>
                <div className="font-mono text-[10px] uppercase tracking-widest text-slate-400 mt-1.5">ARI Alerts</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 relative flex items-center justify-center">
            <HeroCryoCore
              chambers={data?.chambers ?? []}
              lots={data?.lots ?? []}
              stressed={stressed}
              avgRsl={data?.kpis.avg_rsl_days ?? 0}
            />
          </div>
        </div>

        <TelemetryTicker
          mandis={data?.mandis ?? []}
          stressed={stressed}
          scenarioLabel={data?.scenario.active_scenario ?? (error ? 'API Offline · Tap Retry' : 'Syncing Live Telemetry')}
        />
      </section>

      {/* 2. INTERACTIVE "HOW IT WORKS" STORYTELLING BAND */}
      <section className="max-w-[1440px] mx-auto px-5 lg:px-10 py-20 space-y-10 content-vis-auto">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#38f9d7] mb-2">// How SheetSetu Works</div>
              <h2 className="font-display font-extrabold text-3xl sm:text-5xl text-white tracking-tight">
                From blind storage to <span className="stroke-title">profitable exit.</span>
              </h2>
            </div>
            <Link to="/about" className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[#b4ff39] hover:text-white">
              Read Mission &amp; Data Honesty <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-2.5">
            {STORY_STEPS.map((st, idx) => (
              <button
                key={st.num}
                onClick={() => setStoryIdx(idx)}
                className={`w-full text-left p-5 rounded-xl border transition ${
                  storyIdx === idx
                    ? 'glass-panel border-[#b4ff39]/55 shadow-[0_0_28px_rgba(180,255,57,0.12)]'
                    : 'bg-white/[0.02] border-white/10 hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px] mb-1">
                  <span className={storyIdx === idx ? 'text-[#b4ff39] font-bold' : 'text-slate-500'}>STEP {st.num}</span>
                  <span className="text-slate-400">{st.metric}</span>
                </div>
                <div className="font-display font-bold text-lg text-white">{st.title}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-7 glass-panel rounded-2xl p-8 lg:p-12 border-white/12 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="font-mono text-xs text-[#38f9d7] uppercase tracking-widest">
                STAGE {STORY_STEPS[storyIdx].num} // {STORY_STEPS[storyIdx].metric}
              </div>
              <h3 className="font-display font-extrabold text-3xl sm:text-4xl text-white">
                {STORY_STEPS[storyIdx].title}
              </h3>
              <p className="text-base text-slate-300 leading-relaxed max-w-xl">
                {STORY_STEPS[storyIdx].desc}
              </p>
            </div>
            <div className="flex flex-wrap gap-3 pt-4 border-t border-white/10">
              <Link to="/technology" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#040608] font-grotesk font-bold text-xs">
                Inspect AI Benchmarks <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link to="/explore" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/20 text-white font-grotesk font-semibold text-xs hover:bg-white/10">
                Browse All 60 Lots
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. DISTINCT DESTINATION SHOWCASE GRID (6 UNIQUE ROUTES!) */}
      <section className="max-w-[1440px] mx-auto px-5 lg:px-10 py-10 space-y-6 content-vis-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { icon: <Cpu className="w-5 h-5 text-[#38f9d7]" />, tag: 'AI Benchmarks', title: 'Live Validation Metrics', desc: 'Inspect verified XGBoost R² 0.9916 & CQR 82.6–98.6% coverage tables.', to: '/technology', label: 'Open /technology' },
            { icon: <Camera className="w-5 h-5 text-[#b4ff39]" />, tag: 'Discovery', title: 'Explore 60 Farmer Lots', desc: 'Search, filter by risk or variety, sort, and bookmark lots into your watchlist.', to: '/explore', label: 'Open /explore' },
            { icon: <Calculator className="w-5 h-5 text-[#ff9f1c]" />, tag: 'ROI', title: 'Savings Calculator', desc: 'Tune capacity, loss % & price/kg to model seasonal value preserved.', to: '/pricing', label: 'Open /pricing' },
            { icon: <HelpCircle className="w-5 h-5 text-[#38f9d7]" />, tag: 'Support', title: 'FAQ & Data Honesty', desc: 'Dynamic CMS-backed knowledge base explaining biology, ops & security.', to: '/faq', label: 'Open /faq' },
            { icon: <Shield className="w-5 h-5 text-blue-400" />, tag: 'Enterprise', title: 'Separate Admin Console', desc: 'RBAC-protected steel-blue control plane for users, CMS, analytics & audit.', to: '/admin', label: 'Open /admin' },
            { icon: <Snowflake className="w-5 h-5 text-[#b4ff39]" />, tag: 'Pilot', title: 'Book an Agra Pilot', desc: 'Submit a tracked 2-step cold-storage onboarding request stored in SQLite.', to: '/contact', label: 'Open /contact' },
          ].map((c) => (
            <Link key={c.to} to={c.to} className="block group">
              <TiltCard maxTilt={3} className="glass-panel rounded-xl p-6 h-full flex flex-col justify-between gap-4 border-white/10 group-hover:border-[#b4ff39]/40">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center">{c.icon}</div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">{c.tag}</span>
                  </div>
                  <h3 className="font-display font-bold text-xl text-white">{c.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{c.desc}</p>
                </div>
                <span className="font-mono text-[11px] text-[#b4ff39] group-hover:translate-x-1 transition-transform inline-flex items-center gap-1">
                  {c.label} <ArrowRight className="w-3 h-3" />
                </span>
              </TiltCard>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. TWO-SIDED PLATFORM CTA */}
      <section className="max-w-[1440px] mx-auto px-5 lg:px-10 py-16 content-vis-auto">
        <Reveal>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="glass-panel rounded-2xl p-8 border-[#b4ff39]/30 space-y-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#b4ff39]">For Operators &amp; FPOs</span>
              <h2 className="font-display font-extrabold text-3xl text-white">Start Using SheetSetu Free</h2>
              <p className="text-sm text-slate-300">Register a real operator account with saved watchlists, live LP risk tuning, and personal activity history.</p>
              <Link to="/signup" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs">
                Create Free Account <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="rounded-2xl p-8 bg-[#090e1a] border border-blue-500/35 space-y-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-blue-400">For Platform Administrators</span>
              <h2 className="font-display font-extrabold text-3xl text-white">Enterprise Control Plane</h2>
              <p className="text-sm text-slate-300">Manage users &amp; roles, publish CMS content to public pages, export analytics reports, and monitor audit logs.</p>
              <Link to="/admin" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-grotesk font-bold text-xs">
                <BarChart3 className="w-4 h-4" /> Open Admin Console
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  )
}
