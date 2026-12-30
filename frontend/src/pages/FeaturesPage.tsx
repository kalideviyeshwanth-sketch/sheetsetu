import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BarChart3, Camera, Cpu, MapPin, MessageSquare, ShieldCheck, Zap } from 'lucide-react'
import { PageMeta } from '../components/PageMeta'
import { Reveal, TiltCard } from '../components/InteractivePrimitives'

const PILLARS = [
  {
    key: 'biology',
    label: 'Q₁₀ Shelf-Life',
    icon: <Cpu className="w-4 h-4" />,
    color: '#38f9d7',
    title: 'Physics-Informed Biological Decay Engine',
    summary: 'Wall thermometers miss cumulative stress. We encode Arrhenius/Q₁₀ thermal dose, Tetens vapor-pressure deficit (VPD), and low-temperature sweetening degree-hours directly into XGBoost.',
    bullets: [
      'Variety-specific biology: Kufri Bahar, Chipsona-1 & Kufri Jyoti',
      'Predicts Remaining Viable Shelf-Life (RSL), moisture shrinkage % & sugar risk',
      'Estimates thermal outage survival hours before tipping point',
      'Validated holdout R² = 0.9916 on RSL (MAE 4.39 days)',
    ],
    ctaLabel: 'Open Live Digital Twin',
    ctaTo: '/dashboard/twin',
  },
  {
    key: 'vision',
    label: 'Crate Vision',
    icon: <Camera className="w-4 h-4" />,
    color: '#b4ff39',
    title: 'Zero-Hardware OpenCV Defect & Size Inspector',
    summary: 'Instead of ₹5L rack cameras, workers snap one smartphone photo of a sample crate. Real HSV/LAB segmentation grades defects and feeds quality multipliers straight back into Engine 1 and Engine 3.',
    bullets: [
      'Chlorophyll greening (solanine %) via calibrated HSV/LAB a* mask',
      'Soft-rot & bruising lesion detection inside tuber contours',
      'Apical white-sprout edge morphology counter',
      'Equivalent diameter sizing & uniformity histogram (Processing-A → Divert-Starch)',
    ],
    ctaLabel: 'Test Crate Scanner',
    ctaTo: '/dashboard/scanner',
  },
  {
    key: 'market',
    label: 'LP Arbitrage',
    icon: <BarChart3 className="w-4 h-4" />,
    color: '#ff9f1c',
    title: 'Conformalized Forecasting + HiGHS Linear Programming',
    summary: 'Single-point price guesses destroy farmers during glut crashes. We output calibrated P10/P50/P90 uncertainty bands across 6 UP/hub mandis and solve constrained optimal dispatch per lot.',
    bullets: [
      'Strict 3-way chronological split + split-conformal CQR calibration (82.6–98.6% cov.)',
      'Deducts UP diesel freight, mandi fees, accruing sheetgrah rent & ML shrinkage',
      'Compares Sell Now vs Hold 30/60/90d vs B2B Dehydration/Starch floor',
      'Live risk-aversion λ slider in Settings re-solves every allocation',
    ],
    ctaLabel: 'Open LP Optimizer',
    ctaTo: '/dashboard/optimizer',
  },
  {
    key: 'map',
    label: 'Geospatial Map',
    icon: <MapPin className="w-4 h-4" />,
    color: '#38f9d7',
    title: 'Interactive UP Cold-Chain Network Map',
    summary: 'Real Leaflet + OpenStreetMap map uniting 6 Agra block storages, 6 APMC wholesale mandis, and 3 B2B processing plants with live corridor links and geolocation.',
    bullets: [
      'Zoom, pan, search & filter by Cold Storage, APMC Mandi, or B2B Processor',
      'Map/List switcher with smooth flyTo marker animations',
      'Live chamber temperatures & mandi spot prices in side intelligence panel',
      'Geolocation ("Near Me") support for field operators',
    ],
    ctaLabel: 'Launch Interactive Map',
    ctaTo: '/map',
  },
  {
    key: 'voice',
    label: 'Vernacular Voice',
    icon: <MessageSquare className="w-4 h-4" />,
    color: '#b4ff39',
    title: 'Zero-App Hindi WhatsApp & Audio Advisories',
    summary: 'Farmers never need to learn English charts. Every lot generates deterministic Hindi advisories grounded 100% in Engine 1 + Engine 3 math, with native speech synthesis playback.',
    bullets: [
      'Exact ₹/kg projected net margin & rupee savings vs blind expiry holding',
      'Clear Hindi urgency status & salvage deadline warning',
      'Zero LLM hallucinations inside financial math',
      'One-click play with animated waveform visualizer',
    ],
    ctaLabel: 'Browse Lot Dossiers',
    ctaTo: '/explore',
  },
  {
    key: 'rbac',
    label: 'Enterprise RBAC',
    icon: <ShieldCheck className="w-4 h-4" />,
    color: '#60a5fa',
    title: 'Separate User Workspace & Admin Control Plane',
    summary: 'Production-grade role separation between USER operators and ADMIN controllers — enforced server-side on every FastAPI endpoint with full SQLite audit logging.',
    bullets: [
      'PBKDF2-HMAC-SHA256 password hashing (310k iterations) + opaque Bearer tokens',
      'Admin CMS publishing directly updates public FAQ/content pages',
      'User management with live role assignment & account suspension',
      'No hardcoded admin passwords in frontend or source code',
    ],
    ctaLabel: 'Open Admin Console',
    ctaTo: '/admin',
  },
]

export function FeaturesPage() {
  const [activeKey, setActiveKey] = useState('biology')
  const current = PILLARS.find((p) => p.key === activeKey) ?? PILLARS[0]

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-10 py-14 space-y-14">
      <PageMeta title="Platform Features" description="Explore SheetSetu's 6 technical pillars: Q10 biology, OpenCV crate vision, CQR LP arbitrage, Leaflet cold-chain map, Hindi voice, and RBAC." />

      <Reveal>
        <div className="max-w-3xl space-y-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#b4ff39]">// Platform Capabilities</div>
          <h1 className="font-display font-extrabold text-4xl sm:text-6xl text-white tracking-tight leading-[1.02]">
            Engineered to <span className="stroke-title">end waste.</span>
          </h1>
          <p className="text-base text-slate-300">
            Select any pillar below to inspect how SheetSetu turns passive UP cold storage rooms into profitable, risk-aware networks.
          </p>
        </div>
      </Reveal>

      {/* Interactive Pillar Tabs */}
      <div className="flex flex-wrap gap-2">
        {PILLARS.map((p) => {
          const active = p.key === activeKey
          return (
            <button
              key={p.key}
              onClick={() => setActiveKey(p.key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-grotesk font-semibold border transition ${
                active
                  ? 'bg-white text-[#040608] border-white shadow-[0_0_24px_rgba(255,255,255,0.2)]'
                  : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
              }`}
            >
              {p.icon}
              {p.label}
            </button>
          )
        })}
      </div>

      {/* Active Pillar Showcase */}
      <TiltCard key={current.key} maxTilt={2.5} spotColor={`${current.color}22`} className="glass-panel rounded-2xl p-8 lg:p-12 border-white/12 tab-stage">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider px-3 py-1 rounded-full border" style={{ color: current.color, borderColor: `${current.color}55`, background: `${current.color}18` }}>
              {current.icon} {current.label}
            </div>
            <h2 className="font-display font-bold text-3xl sm:text-4xl text-white leading-tight">{current.title}</h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">{current.summary}</p>
            <div className="pt-2">
              <Link
                to={current.ctaTo}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-[#040608] font-grotesk font-bold text-xs"
                style={{ backgroundColor: current.color }}
              >
                {current.ctaLabel} <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            {current.bullets.map((b, i) => (
              <div key={b} className="flex items-start gap-3 p-4 rounded-xl bg-black/45 border border-white/10">
                <span className="font-mono text-xs font-bold shrink-0" style={{ color: current.color }}>
                  0{i + 1}
                </span>
                <span className="text-xs sm:text-sm text-slate-200 leading-snug">{b}</span>
              </div>
            ))}
          </div>
        </div>
      </TiltCard>

      {/* Chaos Resilience Callout */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: '01 · Sense', title: 'Live WebSocket + Phone Photo', desc: 'Ingest °C/RH/CO₂ logs every 2.5s and grade potato crates with zero hardware retrofit.' },
          { label: '02 · Predict', title: 'Biology + Market Uncertainty', desc: 'Run Q₁₀ XGBoost RSL alongside calibrated P10–P90 mandi bands to spot trouble 90 days early.' },
          { label: '03 · Act', title: 'Approve FEFO + Notify Farmer', desc: 'Solve optimal HiGHS dispatch splits and trigger zero-app Hindi voice alerts.' },
        ].map((s) => (
          <div key={s.label} className="glass-panel rounded-xl p-6 border-white/10 space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#b4ff39] flex items-center gap-1.5">
              <Zap className="w-3 h-3" /> {s.label}
            </div>
            <h3 className="font-display font-bold text-lg text-white">{s.title}</h3>
            <p className="text-xs text-slate-400 leading-relaxed">{s.desc}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
