import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, ShieldAlert, TrendingUp } from 'lucide-react'
import { PageMeta } from '../components/PageMeta'
import { Reveal, TiltCard } from '../components/InteractivePrimitives'

export function AboutPage() {
  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-10 py-14 space-y-20">
      <PageMeta
        title="About & Mission"
        description="Why Uttar Pradesh's potato cold-storage abandonment crisis happens and how SheetSetu shifts operators from blind FIFO to biological FEFO."
      />

      <Reveal>
        <div className="max-w-3xl space-y-5">
          <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#b4ff39]">
            // About SheetSetu · Hack Uttar Pradesh 2026
          </div>
          <h1 className="font-display font-extrabold text-4xl sm:text-6xl tracking-[-0.03em] leading-[1.0] text-white">
            Fixing the silent <span className="stroke-title">November</span> collapse.
          </h1>
          <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
            In the Agra–Farrukhabad–Kannauj–Kanpur potato belt, cold storages (<em>sheetgrahs</em>) are the financial backbone of lakhs of smallholders. Yet every bumper cycle ends the same way: wholesale crashes turn accruing storage rent into a trap, leaving unclaimed potatoes rotting inside chambers.
          </p>
        </div>
      </Reveal>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          { num: '33–38%', label: 'Share of India’s potato harvest produced by Uttar Pradesh (24+ MMT).' },
          { num: '450+', label: 'Cold storages operating in Agra district alone across 75,000+ hectares.' },
          { num: '₹17k–19k', label: 'Reported net farmer loss per hectare during glut price crashes.' },
        ].map((s, i) => (
          <Reveal key={s.num} delayMs={i * 70}>
            <TiltCard className="glass-panel rounded-xl p-7 border-white/10 h-full">
              <div className="font-display font-extrabold text-4xl text-[#b4ff39] tabular-nums">{s.num}</div>
              <p className="text-sm text-slate-300 mt-3 leading-relaxed">{s.label}</p>
            </TiltCard>
          </Reveal>
        ))}
      </div>

      {/* Mission Principles */}
      <Reveal>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-panel rounded-xl p-8 border-white/10 space-y-5">
            <ShieldAlert className="w-6 h-6 text-[#ff9f1c]" />
            <h2 className="font-display font-bold text-2xl text-white">Scientific Transparency First</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              We refuse to disguise fake numbers as production claims. Our thermal decay engine is explicitly calibrated on ICAR-CPRI potato biology curves (Q₁₀, Tetens VPD, low-temperature sweetening thresholds) — ready for live pilot sensor residuals to recalibrate XGBoost per chamber. Our mandi series mirrors Agmarknet UP seasonality as a drop-in for live <code className="font-mono text-xs text-[#38f9d7]">data.gov.in</code> exports.
            </p>
          </div>
          <div className="glass-panel rounded-xl p-8 border-[#b4ff39]/25 space-y-5">
            <TrendingUp className="w-6 h-6 text-[#b4ff39]" />
            <h2 className="font-display font-bold text-2xl text-white">Zero-Capex Adoption Design</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Rural sheetgrahs cannot afford ₹5 lakh rack-camera retrofits. SheetSetu starts Day 1 with existing smartphone crate photos, daily temperature logs (or low-cost ESP32 nodes), and zero app installs for farmers via automated Hindi WhatsApp and voice advisories.
            </p>
          </div>
        </div>
      </Reveal>

      {/* Roadmap */}
      <Reveal>
        <div className="space-y-6">
          <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#38f9d7]">// Execution Roadmap</div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[
              { stage: 'Stage 1 · Dec 31', title: 'Working 3-Engine MVP', done: true, pts: ['XGBoost Q₁₀ RSL', 'OpenCV 4-crate scanner', 'CQR LightGBM + HiGHS LP', 'Multi-page SaaS + SQLite auth'] },
              { stage: 'Stage 2 · Jan 1–8', title: 'Mentorship Sprint', done: false, pts: ['Live data.gov.in feed', 'Fine-tuned YOLOv8n weights', 'Postgres/TimescaleDB Docker'] },
              { stage: 'Stage 3 · Jan 17', title: 'Grand Finale', done: false, pts: ['Public cloud deployment', 'Live webcam potato demo', 'Bhashini / Sarvam regional TTS'] },
              { stage: '90-Day Pilot', title: 'Agra Cluster Rollout', done: false, pts: ['2–3 Khandoli sheetgrahs', 'Real ESP32 residual tuning', 'Verified ₹/packet saved'] },
            ].map((m) => (
              <div key={m.stage} className={`glass-panel rounded-xl p-6 border ${m.done ? 'border-[#b4ff39]/45' : 'border-white/10'}`}>
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#b4ff39]">{m.stage}</div>
                <h3 className="font-display font-bold text-lg text-white mt-1 mb-3">{m.title}</h3>
                <ul className="space-y-2">
                  {m.pts.map((pt) => (
                    <li key={pt} className="flex items-start gap-2 text-xs text-slate-300">
                      <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${m.done ? 'text-[#b4ff39]' : 'text-slate-500'}`} />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </Reveal>

      <div className="flex flex-wrap gap-3">
        <Link to="/technology" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-sm">
          Explore AI Benchmarks <ArrowRight className="w-4 h-4" />
        </Link>
        <Link to="/contact" className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-white/20 text-white font-grotesk font-semibold text-sm hover:bg-white/10">
          Partner for Pilot
        </Link>
      </div>
    </div>
  )
}
