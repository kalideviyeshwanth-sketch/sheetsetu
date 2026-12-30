import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ArrowRight } from 'lucide-react'
import { PageMeta } from '../components/PageMeta'
import { Reveal, TiltCard } from '../components/InteractivePrimitives'

export function PricingPage() {
  const [capacityMt, setCapacityMt] = useState(5000)
  const [lossPct, setLossPct] = useState(8)
  const [priceKg, setPriceKg] = useState(10)

  const reducedLossPts = Math.min(lossPct * 0.4, 4)
  const tonnesSaved = Math.round(capacityMt * (reducedLossPts / 100))
  const valueSavedInr = tonnesSaved * 1000 * priceKg
  const packets = capacityMt * 20 // 50-kg packets
  const annualFeeInr = packets * 4 // ₹4/packet middle tier
  const roiX = annualFeeInr > 0 ? Math.round(valueSavedInr / annualFeeInr) : 0

  const tiers = [
    {
      name: 'Pilot Starter',
      price: '₹0',
      unit: 'First 90 days · 1 chamber',
      highlight: false,
      features: [
        'Digital Twin & WebSocket dashboard',
        'Smartphone OpenCV crate grading',
        'Agra / Kanpur / Azadpur mandi bands',
        'Hindi WhatsApp advisory drafts',
      ],
    },
    {
      name: 'Sheetgrah Pro',
      price: '₹3–5',
      unit: 'Per 50-kg packet / season',
      highlight: true,
      features: [
        'Unlimited chambers & farmer lots',
        'Q₁₀ XGBoost RSL + outage simulator',
        'CQR LightGBM + HiGHS LP optimizer',
        'Automated IVR / WhatsApp Hindi alerts',
        'Operator roles & audit logs',
      ],
    },
    {
      name: 'Cluster & B2B',
      price: '1.5–2%',
      unit: 'Matching fee on diverted lots',
      highlight: false,
      features: [
        'Multi-site FPO / district command center',
        'Direct dehydration & starch buyers',
        'Live ESP32/MQTT residual calibration',
        'Dedicated agronomy onboarding',
      ],
    },
  ]

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-10 py-14 space-y-16">
      <PageMeta
        title="Pricing & Pilot ROI Calculator"
        description="Transparent zero-capex pricing and interactive seasonal savings calculator for UP cold storage operators."
      />

      <Reveal>
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#b4ff39]">
            // Zero-Capex Unit Economics
          </div>
          <h1 className="font-display font-extrabold text-4xl sm:text-6xl text-white tracking-tight">
            Pay pennies per <span className="text-cryo-gradient">packet.</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-300">
            ~3% of the existing ₹130/50-kg storage rent — paid by operators who save far more by eliminating unclaimed rot.
          </p>
        </div>
      </Reveal>

      {/* Interactive ROI Calculator */}
      <Reveal>
        <div className="glass-panel rounded-2xl p-7 lg:p-10 border-[#b4ff39]/25 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-5">
            <h2 className="font-display font-bold text-2xl text-white">Interactive Season ROI Estimator</h2>

            <label className="block space-y-2">
              <div className="flex justify-between font-mono text-xs">
                <span className="text-slate-300">Storage Capacity</span>
                <span className="text-[#b4ff39] font-bold">{capacityMt.toLocaleString('en-IN')} MT</span>
              </div>
              <input type="range" min={1000} max={20000} step={500} value={capacityMt} onChange={(e) => setCapacityMt(Number(e.target.value))} className="w-full accent-[#b4ff39]" />
            </label>

            <label className="block space-y-2">
              <div className="flex justify-between font-mono text-xs">
                <span className="text-slate-300">Current Abandonment / Spoilage Loss</span>
                <span className="text-[#ff9f1c] font-bold">{lossPct}%</span>
              </div>
              <input type="range" min={2} max={18} step={1} value={lossPct} onChange={(e) => setLossPct(Number(e.target.value))} className="w-full accent-[#ff9f1c]" />
            </label>

            <label className="block space-y-2">
              <div className="flex justify-between font-mono text-xs">
                <span className="text-slate-300">Average Potato Value (₹/kg)</span>
                <span className="text-[#38f9d7] font-bold">₹{priceKg}/kg</span>
              </div>
              <input type="range" min={6} max={20} step={1} value={priceKg} onChange={(e) => setPriceKg(Number(e.target.value))} className="w-full accent-[#38f9d7]" />
            </label>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-4 font-mono">
            <div className="col-span-2 bg-black/50 border border-[#b4ff39]/35 rounded-xl p-6">
              <div className="text-[10px] uppercase tracking-widest text-slate-400">Modeled Value Preserved / Season*</div>
              <div className="font-display font-extrabold text-4xl sm:text-5xl text-[#b4ff39] mt-1 tabular-nums">
                ₹{(valueSavedInr / 10000000).toFixed(2)} Cr
              </div>
              <div className="text-xs text-slate-300 mt-2">
                {tonnesSaved} MT rescued ({reducedLossPts.toFixed(1)}% loss reduction estimate)
              </div>
            </div>
            <div className="bg-black/45 border border-white/10 rounded-xl p-4">
              <div className="text-[10px] uppercase text-slate-400">Est. SaaS Fee</div>
              <div className="text-xl font-bold text-white mt-1">₹{(annualFeeInr / 100000).toFixed(1)}L</div>
            </div>
            <div className="bg-black/45 border border-white/10 rounded-xl p-4">
              <div className="text-[10px] uppercase text-slate-400">Gross ROI Multiple</div>
              <div className="text-xl font-bold text-[#38f9d7] mt-1">{roiX}×</div>
            </div>
          </div>
        </div>
      </Reveal>

      {/* Tiers */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {tiers.map((t) => (
          <TiltCard
            key={t.name}
            maxTilt={3}
            className={`glass-panel rounded-2xl p-7 flex flex-col justify-between gap-6 border ${
              t.highlight ? 'border-[#b4ff39]/55 shadow-[0_0_40px_rgba(180,255,57,0.12)]' : 'border-white/10'
            }`}
          >
            <div className="space-y-5">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#b4ff39]">{t.name}</div>
                <div className="font-display font-extrabold text-4xl text-white mt-2">{t.price}</div>
                <div className="text-xs text-slate-400 mt-1">{t.unit}</div>
              </div>
              <ul className="space-y-2.5">
                {t.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-sm text-slate-200">
                    <Check className="w-4 h-4 text-[#b4ff39] shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link
              to={t.highlight ? '/signup' : '/contact'}
              className={`w-full inline-flex items-center justify-center gap-2 py-3 rounded-full text-xs font-grotesk font-bold transition ${
                t.highlight
                  ? 'bg-[#b4ff39] text-[#040608]'
                  : 'border border-white/20 text-white hover:bg-white/10'
              }`}
            >
              {t.highlight ? 'Start Free Trial' : 'Request Pilot'} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </TiltCard>
        ))}
      </div>
    </div>
  )
}
