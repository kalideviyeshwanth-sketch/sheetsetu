import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Download,
  History,
  Lock,
  Save,
  Zap,
} from 'lucide-react'
import { api } from '../api'
import { useApp, useTelemetry } from '../context/AppContext'
import { Lot } from '../types'
import { DigitalTwin } from '../components/DigitalTwin'
import { CrateScanner } from '../components/CrateScanner'
import { MandiOptimizer } from '../components/MandiOptimizer'
import { AbandonmentQueue } from '../components/AbandonmentQueue'
import { LotDrawer } from '../components/LotDrawer'
import { PageMeta } from '../components/PageMeta'
import { MagneticButton, RadialGauge, TiltCard } from '../components/InteractivePrimitives'

function formatINR(n: number): string {
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)}Cr`
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)}L`
  return `₹${Math.round(n).toLocaleString('en-IN')}`
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, authReady, signInDemo } = useApp()
  const location = useLocation()

  if (!authReady) {
    return <div className="py-20 text-center font-mono text-xs text-slate-400">Verifying session...</div>
  }
  if (!user) {
    return (
      <div className="max-w-lg mx-auto my-12 glass-panel rounded-2xl p-8 border-white/12 text-center space-y-4 tab-stage">
        <Lock className="w-8 h-8 text-[#b4ff39] mx-auto" />
        <h2 className="font-display font-bold text-2xl text-white">Operator Sign-In Required</h2>
        <p className="text-sm text-slate-400">
          This route persists private profile details and LP optimization parameters in SQLite. Sign in or jump straight in as the Demo Operator.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <MagneticButton
            onClick={() => signInDemo()}
            className="px-5 py-2.5 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs"
          >
            Enter Demo Operator
          </MagneticButton>
          <Link
            to={`/login?next=${encodeURIComponent(location.pathname)}`}
            className="px-5 py-2.5 rounded-full border border-white/20 text-white font-grotesk font-semibold text-xs hover:bg-white/10"
          >
            Login Page
          </Link>
        </div>
      </div>
    )
  }
  return <>{children}</>
}

/* ---------- 1. Dashboard Overview ---------- */
export function DashboardOverviewPage() {
  const { data, user, notifications, dispatchLogs, runOutage, approveDispatch } = useApp()
  const navigate = useNavigate()
  const [b2bOrders, setB2bOrders] = useState<import('../types').B2BOrder[]>([])
  const [approvingLot, setApprovingLot] = useState<string | null>(null)

  useEffect(() => {
    api.b2bOrders().then((r) => setB2bOrders(r.orders)).catch(() => {})
  }, [])

  if (!data) {
    return <div className="py-20 text-center font-mono text-xs text-slate-400">Loading workspace...</div>
  }

  const exportCsv = () => {
    const headers = ['lot_id', 'chamber_id', 'farmer_name', 'variety', 'qty_qtl', 'grade', 'rsl_days', 'ari_score', 'best_action', 'best_channel', 'gain_vs_fifo_inr']
    const rows = data.fefo_queue.map((l) => headers.map((h) => JSON.stringify((l as any)[h] ?? '')).join(','))
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'sheetsetu_fefo_plan.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6 tab-stage">
      <PageMeta title="Dashboard Overview" />

      {/* Welcome Banner */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#b4ff39]">
            // {data.scenario.active_scenario}
          </div>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-white mt-1">
            {user ? `Welcome, ${user.full_name.split(' ')[0]}.` : 'Agra Command Overview.'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {user ? `${user.sheetgrah_name} · ${user.district}` : 'Khandoli Agro Cold Storage Pilot · 6 chambers active'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-mono text-white transition"
          >
            <Download className="w-3.5 h-3.5" /> Export FEFO CSV
          </button>
          <MagneticButton
            onClick={async () => {
              await runOutage(8, 44)
              navigate('/dashboard/twin')
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#b4ff39] text-[#040608] text-xs font-grotesk font-bold"
          >
            <Zap className="w-3.5 h-3.5" /> Stress Test Outage
          </MagneticButton>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <TiltCard className="glass-panel rounded-xl p-5 border-[#b4ff39]/25">
          <div className="font-mono text-[10px] uppercase text-slate-400">FEFO Value Preserved</div>
          <div className="font-grotesk font-bold text-3xl text-[#b4ff39] mt-2 tabular-nums tracking-tight">
            {formatINR(data.kpis.total_saved_vs_fifo_inr)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Risk aversion λ = {data.scenario.risk_aversion}</div>
        </TiltCard>
        <TiltCard className="glass-panel rounded-xl p-5 border-[#ff3b30]/25">
          <div className="font-mono text-[10px] uppercase text-slate-400">Exposure at Risk</div>
          <div className="font-grotesk font-bold text-3xl text-[#ff6961] mt-2 tabular-nums tracking-tight">
            {formatINR(data.kpis.at_risk_value_inr)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">{data.kpis.critical_lots} critical · {data.kpis.watch_lots} watch</div>
        </TiltCard>
        <TiltCard className="glass-panel rounded-xl p-5 border-[#38f9d7]/25 flex items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[10px] uppercase text-slate-400">Mean Shelf-Life</div>
            <div className="font-grotesk font-bold text-3xl text-white mt-2 tabular-nums tracking-tight">
              {data.kpis.avg_rsl_days}d
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Across {data.kpis.total_mt} MT</div>
          </div>
          <RadialGauge value={data.kpis.avg_rsl_days} max={180} size={64} stroke={6} color="#38f9d7" label={`${Math.round(data.kpis.avg_rsl_days)}`} />
        </TiltCard>
        <TiltCard className="glass-panel rounded-xl p-5 border-white/10">
          <div className="font-mono text-[10px] uppercase text-slate-400">Approved Dispatches</div>
          <div className="font-grotesk font-bold text-3xl text-white mt-2 tabular-nums tracking-tight">{dispatchLogs.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">Logged in SQLite audit table</div>
        </TiltCard>
      </div>

      {/* Main Split: Top Priority Lots + Activity Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 glass-panel rounded-xl overflow-hidden border-white/10">
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
            <h2 className="font-display font-bold text-base text-white">Top FEFO Priorities</h2>
            <Link to="/dashboard/alerts" className="font-mono text-[11px] text-[#b4ff39] hover:underline flex items-center gap-1">
              View All <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-white/5">
            {data.fefo_queue.slice(0, 5).map((l) => (
              <div key={l.lot_id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-white/[0.03]">
                <div>
                  <Link to={`/lots/${l.lot_id}`} className="font-mono text-xs font-bold text-[#38f9d7] hover:underline">
                    {l.lot_id}
                  </Link>
                  <span className="text-sm font-grotesk font-semibold text-white ml-2">{l.farmer_name}</span>
                  <div className="text-[11px] text-slate-400">
                    {l.best_action} → {l.best_channel} · RSL {l.rsl_days}d · ARI {l.ari_score}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[#b4ff39]">+{formatINR(l.gain_vs_fifo_inr)}</span>
                  <button
                    disabled={approvingLot === l.lot_id}
                    onClick={async () => {
                      setApprovingLot(l.lot_id)
                      try {
                        await approveDispatch(l.lot_id)
                      } finally {
                        setApprovingLot(null)
                      }
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#b4ff39]/15 hover:bg-[#b4ff39] text-[#b4ff39] hover:text-[#040608] font-mono text-[10px] font-bold border border-[#b4ff39]/35 transition disabled:opacity-50"
                  >
                    {approvingLot === l.lot_id ? '...' : 'Approve'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-5 glass-panel rounded-xl p-5 border-white/10 space-y-4">
          <h2 className="font-display font-bold text-base text-white">Recent System Activity</h2>
          <div className="space-y-2.5 max-h-72 overflow-y-auto">
            {notifications.slice(0, 6).map((n) => (
              <div key={n.id} className="p-3 rounded-lg bg-black/40 border border-white/10">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span
                    className={
                      n.severity === 'critical'
                        ? 'text-[#ff6961] uppercase'
                        : n.severity === 'warning'
                          ? 'text-[#ffc971] uppercase'
                          : 'text-[#38f9d7] uppercase'
                    }
                  >
                    {n.severity}
                  </span>
                  <span className="text-slate-500">{n.created_at.slice(11, 19)} UTC</span>
                </div>
                <div className="text-xs font-semibold text-white mt-1">{n.title}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{n.message}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Dispatch Audit Log */}
      {dispatchLogs.length > 0 && (
        <div className="glass-panel rounded-xl overflow-hidden border-white/10">
          <div className="px-5 py-3.5 border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.2em] text-[#b4ff39]">
            Approved Dispatch Audit Log ({dispatchLogs.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono text-left">
              <thead className="bg-black/45 text-[10px] uppercase text-slate-400">
                <tr>
                  <th className="px-5 py-2.5">Lot</th>
                  <th className="px-5 py-2.5">Action → Channel</th>
                  <th className="px-5 py-2.5 text-right">Qty</th>
                  <th className="px-5 py-2.5 text-right">Saved</th>
                  <th className="px-5 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {dispatchLogs.slice(0, 6).map((d) => (
                  <tr key={d.id}>
                    <td className="px-5 py-2.5 text-[#38f9d7]">{d.lot_id}</td>
                    <td className="px-5 py-2.5 text-white">{d.action} → {d.channel}</td>
                    <td className="px-5 py-2.5 text-right text-slate-300">{d.qty_qtl} q</td>
                    <td className="px-5 py-2.5 text-right text-[#b4ff39]">+₹{Math.round(d.saved_inr).toLocaleString('en-IN')}</td>
                    <td className="px-5 py-2.5 text-right"><span className="inline-flex items-center gap-1 text-[#b4ff39]"><CheckCircle2 className="w-3 h-3" /> {d.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* B2B Matched Purchase Orders */}
      {b2bOrders.length > 0 && (
        <div className="glass-panel rounded-xl overflow-hidden border-[#ff9f1c]/30">
          <div className="px-5 py-3.5 border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.2em] text-[#ff9f1c]">
            Matched B2B Processor Purchase Orders ({b2bOrders.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono text-left">
              <thead className="bg-black/45 text-[10px] uppercase text-slate-400">
                <tr>
                  <th className="px-5 py-2.5">PO Code</th>
                  <th className="px-5 py-2.5">Lot</th>
                  <th className="px-5 py-2.5">Processor Buyer</th>
                  <th className="px-5 py-2.5 text-right">Qty</th>
                  <th className="px-5 py-2.5 text-right">Total Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {b2bOrders.slice(0, 6).map((o) => (
                  <tr key={o.id}>
                    <td className="px-5 py-2.5 text-[#ff9f1c] font-bold">{o.po_code}</td>
                    <td className="px-5 py-2.5 text-[#38f9d7]">{o.lot_id}</td>
                    <td className="px-5 py-2.5 text-white font-grotesk">{o.buyer_name} ({o.buyer_district})</td>
                    <td className="px-5 py-2.5 text-right text-slate-300">{o.qty_qtl} q</td>
                    <td className="px-5 py-2.5 text-right text-[#b4ff39]">₹{Math.round(o.total_value_inr).toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------- 2. Digital Twin Page (Sliders + New Lot Modal + Emergency Move + B2B) ---------- */
export function DashboardTwinPage() {
  const { data, busySim, setDashboardData, runOutage, resetSim, refreshNotifications, toast } = useApp()
  const { liveTick } = useTelemetry()
  const [selectedLot, setSelectedLot] = useState<Lot | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [outageHours, setOutageHours] = useState(0)
  const [ambientTemp, setAmbientTemp] = useState(44)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({
    chamber_id: 'CH-01',
    farmer_name: '',
    farmer_phone: '+91 98370 55123',
    block: 'Khandoli',
    variety: 'Kufri Bahar',
    bags_50kg: 320,
    days_stored: 15,
    curing_days: 12,
    quality_score: 88,
  })
  const navigate = useNavigate()

  useEffect(() => {
    if (data) {
      setOutageHours(data.scenario.outage_hours)
      setAmbientTemp(data.scenario.ambient_temp_c)
    }
  }, [data?.scenario.outage_hours, data?.scenario.ambient_temp_c])

  if (!data) return <div className="py-20 text-center font-mono text-xs text-slate-400">Loading chambers...</div>

  const submitNewLot = async (e: React.FormEvent) => {
    e.preventDefault()
    setAdding(true)
    try {
      const res = await api.createLot(form)
      setDashboardData(res.dashboard)
      await refreshNotifications()
      setShowAdd(false)
      setForm({ ...form, farmer_name: '' })
      toast('success', `Added ${res.lot.lot_id} to ${res.lot.chamber_id} — scored live by XGBoost & HiGHS LP!`)
    } catch (err: any) {
      toast('error', err.message)
    } finally {
      setAdding(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Interactive Outage / Heatwave Slider & Live + New Lot Control Bar */}
      <div className="glass-panel rounded-xl p-4 sm:p-5 border-white/12 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5 flex-1 min-w-[260px]">
          <div className="space-y-1 min-w-[160px] flex-1">
            <div className="flex justify-between font-mono text-[10px] uppercase">
              <span className="text-slate-400">Feeder Outage</span>
              <span className="text-[#ff9f1c] font-bold">{outageHours}h</span>
            </div>
            <input type="range" min={0} max={24} step={1} value={outageHours} onChange={(e) => setOutageHours(Number(e.target.value))} className="w-full accent-[#ff9f1c]" />
          </div>
          <div className="space-y-1 min-w-[160px] flex-1">
            <div className="flex justify-between font-mono text-[10px] uppercase">
              <span className="text-slate-400">Ambient Heat</span>
              <span className="text-[#ff3b30] font-bold">{ambientTemp}°C</span>
            </div>
            <input type="range" min={26} max={48} step={1} value={ambientTemp} onChange={(e) => setAmbientTemp(Number(e.target.value))} className="w-full accent-[#ff3b30]" />
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={busySim}
              onClick={() => runOutage(outageHours, ambientTemp)}
              className="px-4 py-2 rounded-full bg-[#ff9f1c] text-[#040608] font-mono text-[11px] font-bold whitespace-nowrap disabled:opacity-50"
            >
              {busySim ? 'Running...' : 'Simulate'}
            </button>
            {(data.scenario.outage_hours > 0 || data.scenario.mandi_crash_pct > 0) && (
              <button
                onClick={resetSim}
                className="px-3 py-2 rounded-full border border-white/15 text-xs font-mono text-slate-300 hover:text-white"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <MagneticButton
          onClick={() => setShowAdd(true)}
          className="px-4 py-2.5 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs whitespace-nowrap shadow-[0_0_24px_rgba(180,255,57,0.3)]"
        >
          + Add Farmer Lot
        </MagneticButton>
      </div>

      <DigitalTwin
        kpis={data.kpis}
        chambers={data.chambers}
        lots={data.lots}
        selectedLotId={selectedLot?.lot_id ?? null}
        liveTick={liveTick}
        onSelectLot={setSelectedLot}
        onOpenQueue={() => navigate('/dashboard/alerts')}
      />

      <LotDrawer
        lot={selectedLot}
        chambers={data.chambers}
        onClose={() => setSelectedLot(null)}
        onOpenScannerForLot={(id) => {
          setSelectedLot(null)
          navigate(`/dashboard/scanner?lot=${id}`)
        }}
        onOpenOptimizerForLot={(id) => {
          setSelectedLot(null)
          navigate(`/dashboard/optimizer?lot=${id}`)
        }}
      />

      {/* Live + New Lot Intake Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
          <form
            onSubmit={submitNewLot}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto glass-panel rounded-2xl p-6 border-[#b4ff39]/35 space-y-4 tab-stage"
          >
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#b4ff39]">// Live Intake · SQLite + XGBoost</div>
              <h2 className="font-display font-bold text-2xl text-white mt-0.5">Register New Farmer Lot</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase text-slate-400">Farmer Name</span>
                <input required value={form.farmer_name} onChange={(e) => setForm({ ...form, farmer_name: e.target.value })} placeholder="Mohan Singh" className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white" />
              </label>
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase text-slate-400">Agra Block</span>
                <select value={form.block} onChange={(e) => setForm({ ...form, block: e.target.value })} className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white">
                  {['Khandoli', 'Fatehabad', 'Shamsabad', 'Etmadpur', 'Kiraoli', 'Bah'].map((b) => <option key={b}>{b}</option>)}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase text-slate-400">Chamber</span>
                <select value={form.chamber_id} onChange={(e) => setForm({ ...form, chamber_id: e.target.value })} className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white">
                  {data.chambers.map((c) => <option key={c.chamber_id} value={c.chamber_id}>{c.chamber_id} · {c.zone}</option>)}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase text-slate-400">Variety</span>
                <select value={form.variety} onChange={(e) => setForm({ ...form, variety: e.target.value })} className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white">
                  <option>Kufri Bahar</option>
                  <option>Kufri Chipsona-1</option>
                  <option>Kufri Jyoti</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase text-slate-400">50-kg Bags</span>
                <input required type="number" min={20} max={5000} value={form.bags_50kg} onChange={(e) => setForm({ ...form, bags_50kg: Math.max(20, Math.min(5000, Number(e.target.value) || 20)) })} className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs font-mono text-white" />
              </label>
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase text-slate-400">Days Stored</span>
                <input required type="number" min={0} max={250} value={form.days_stored} onChange={(e) => setForm({ ...form, days_stored: Math.max(0, Math.min(250, Number(e.target.value) || 0)) })} className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs font-mono text-white" />
              </label>
              <label className="block space-y-1 sm:col-span-2">
                <div className="flex justify-between font-mono text-[10px] uppercase">
                  <span className="text-slate-400">Initial Crate Quality Score</span>
                  <span className="text-[#b4ff39]">{form.quality_score}/100</span>
                </div>
                <input type="range" min={30} max={98} value={form.quality_score} onChange={(e) => setForm({ ...form, quality_score: Number(e.target.value) })} className="w-full accent-[#b4ff39]" />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-full border border-white/15 text-xs text-slate-300">Cancel</button>
              <MagneticButton type="submit" disabled={adding} className="px-5 py-2 rounded-full bg-[#b4ff39] text-[#040608] text-xs font-grotesk font-bold">
                {adding ? 'Scoring...' : 'Add & Score Lot'}
              </MagneticButton>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

/* ---------- 3. Scanner Page ---------- */
export function DashboardScannerPage() {
  const { data, setDashboardData, refreshNotifications } = useApp()
  const [params] = useSearchParams()
  if (!data) return <div className="py-20 text-center font-mono text-xs text-slate-400">Loading scanner...</div>
  return (
    <>
      <PageMeta title="Crate Vision CV Lab" />
      <CrateScanner
        lots={data.lots}
        preselectedLotId={params.get('lot')}
        onApplied={(next) => {
          setDashboardData(next)
          refreshNotifications()
        }}
      />
    </>
  )
}

/* ---------- 4. Optimizer Page ---------- */
export function DashboardOptimizerPage() {
  const { data } = useApp()
  const [params] = useSearchParams()
  if (!data) return <div className="py-20 text-center font-mono text-xs text-slate-400">Loading optimizer...</div>
  return (
    <>
      <PageMeta title="Mandi & LP Optimizer" />
      <MandiOptimizer
        lots={data.lots}
        mandis={data.mandis}
        forecasts={data.forecasts}
        preselectedLotId={params.get('lot')}
        crashPct={data.scenario.mandi_crash_pct}
      />
    </>
  )
}

/* ---------- 5. Alerts Page ---------- */
export function DashboardAlertsPage() {
  const { data } = useApp()
  const navigate = useNavigate()
  if (!data) return <div className="py-20 text-center font-mono text-xs text-slate-400">Loading triage queue...</div>
  return (
    <>
      <PageMeta title="FEFO Triage & Advisories" />
      <AbandonmentQueue fefoQueue={data.fefo_queue} onSelectLot={(lot) => navigate(`/lots/${lot.lot_id}`)} />
    </>
  )
}

/* ---------- 6. Saved & Recently Viewed Page ---------- */
export function DashboardSavedPage() {
  const { data, bookmarks, recentViews, toggleBookmark } = useApp()
  if (!data) return <div className="py-20 text-center font-mono text-xs text-slate-400">Loading saved items...</div>

  const savedLots = data.lots.filter((l) => bookmarks.includes(l.lot_id))
  const recentLots = recentViews
    .map((rv) => data.lots.find((l) => l.lot_id === rv.lot_id))
    .filter(Boolean) as Lot[]

  return (
    <div className="space-y-8 tab-stage">
      <PageMeta title="Saved Lots & Recent Views" />
      <div className="border-b border-white/10 pb-5">
        <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#b4ff39]">// Personal Watchlist</div>
        <h1 className="font-display font-extrabold text-3xl text-white mt-1">Saved &amp; Recent Lots</h1>
      </div>

      <section className="space-y-3">
        <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
          <Bookmark className="w-4 h-4 text-[#b4ff39]" /> Saved Lots ({savedLots.length})
        </h2>
        {savedLots.length === 0 ? (
          <div className="glass-panel rounded-xl p-8 text-sm text-slate-400">
            No lots saved yet. Bookmark lots from <Link to="/explore" className="text-[#b4ff39] underline">Explore</Link>.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {savedLots.map((l) => (
              <div key={l.lot_id} className="glass-panel rounded-xl p-5 border-white/10 flex flex-col justify-between gap-3">
                <div className="flex justify-between items-start">
                  <div>
                    <Link to={`/lots/${l.lot_id}`} className="font-mono text-xs font-bold text-[#38f9d7] hover:underline">
                      {l.lot_id}
                    </Link>
                    <div className="font-display font-bold text-lg text-white">{l.farmer_name}</div>
                    <div className="text-xs text-slate-400">{l.variety} · {l.block}</div>
                  </div>
                  <button onClick={() => toggleBookmark(l.lot_id)} className="text-[#b4ff39] text-xs font-mono hover:underline">
                    Remove
                  </button>
                </div>
                <div className="flex justify-between font-mono text-xs pt-2 border-t border-white/10">
                  <span>ARI <strong className="text-white">{l.ari_score}</strong></span>
                  <span>RSL <strong className="text-white">{l.rsl_days}d</strong></span>
                  <span className="text-[#b4ff39]">+{formatINR(l.gain_vs_fifo_inr)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
          <History className="w-4 h-4 text-[#38f9d7]" /> Recently Viewed ({recentLots.length})
        </h2>
        {recentLots.length === 0 ? (
          <div className="glass-panel rounded-xl p-6 text-sm text-slate-400">Open any lot dossier to track it here automatically.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {recentLots.map((l) => (
              <Link key={l.lot_id} to={`/lots/${l.lot_id}`} className="glass-panel rounded-xl p-4 border-white/10 hover:border-[#38f9d7]/50 transition">
                <div className="font-mono text-xs font-bold text-[#38f9d7]">{l.lot_id}</div>
                <div className="font-grotesk font-semibold text-sm text-white mt-0.5">{l.farmer_name}</div>
                <div className="flex items-center gap-1 text-[10px] font-mono text-slate-400 mt-1">
                  <Clock className="w-3 h-3" /> {l.variety} · ARI {l.ari_score}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

/* ---------- 7. Settings Page (Protected) ---------- */
export function DashboardSettingsPage() {
  return (
    <RequireAuth>
      <SettingsFormInner />
    </RequireAuth>
  )
}

function SettingsFormInner() {
  const { preferences, savePreferences } = useApp()
  const [form, setForm] = useState({
    theme: preferences.theme,
    default_mandi: preferences.default_mandi,
    risk_aversion: preferences.risk_aversion,
    alert_ari_threshold: preferences.alert_ari_threshold,
    whatsapp_auto_draft: preferences.whatsapp_auto_draft,
    email_digest: preferences.email_digest,
  })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setForm({
      theme: preferences.theme,
      default_mandi: preferences.default_mandi,
      risk_aversion: preferences.risk_aversion,
      alert_ari_threshold: preferences.alert_ari_threshold,
      whatsapp_auto_draft: preferences.whatsapp_auto_draft,
      email_digest: preferences.email_digest,
    })
  }, [preferences])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await savePreferences(form)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-6 tab-stage">
      <PageMeta title="Settings & LP Preferences" />
      <div className="border-b border-white/10 pb-5">
        <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#b4ff39]">// Persisted in SQLite</div>
        <h1 className="font-display font-extrabold text-3xl text-white mt-1">Settings &amp; Model Tuning</h1>
      </div>

      <div className="glass-panel rounded-xl p-6 border-white/10 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="font-mono text-[10px] uppercase text-slate-400">Interface Theme</span>
            <select
              value={form.theme}
              onChange={(e) => setForm({ ...form, theme: e.target.value as 'dark' | 'light' })}
              className="w-full bg-black/60 border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white"
            >
              <option value="dark">Obsidian Dark (Default)</option>
              <option value="light">Studio Light</option>
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="font-mono text-[10px] uppercase text-slate-400">Default Dispatch Mandi</span>
            <select
              value={form.default_mandi}
              onChange={(e) => setForm({ ...form, default_mandi: e.target.value })}
              className="w-full bg-black/60 border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white"
            >
              {['Agra', 'Farrukhabad', 'Kanpur', 'Lucknow', 'Delhi Azadpur', 'Kolkata'].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="block space-y-2">
          <div className="flex justify-between font-mono text-xs">
            <span className="text-slate-300">LP Risk Aversion (λ) — Live-Wired Into Optimizer!</span>
            <span className="text-[#b4ff39] font-bold">{form.risk_aversion.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={form.risk_aversion}
            onChange={(e) => setForm({ ...form, risk_aversion: Number(e.target.value) })}
            className="w-full accent-[#b4ff39]"
          />
          <p className="text-[11px] text-slate-500">
            Higher λ penalizes downside P10–P50 uncertainty, pushing the LP solver toward safer immediate liquidation.
          </p>
        </label>

        <label className="block space-y-2">
          <div className="flex justify-between font-mono text-xs">
            <span className="text-slate-300">Critical Alert ARI Threshold</span>
            <span className="text-[#ff9f1c] font-bold">{form.alert_ari_threshold}</span>
          </div>
          <input
            type="range"
            min={40}
            max={90}
            step={5}
            value={form.alert_ari_threshold}
            onChange={(e) => setForm({ ...form, alert_ari_threshold: Number(e.target.value) })}
            className="w-full accent-[#ff9f1c]"
          />
        </label>

        <div className="space-y-3 pt-2 border-t border-white/10">
          <label className="flex items-center justify-between text-sm text-slate-200 cursor-pointer">
            <span>Auto-draft Hindi WhatsApp advisories for critical lots</span>
            <input
              type="checkbox"
              checked={form.whatsapp_auto_draft}
              onChange={(e) => setForm({ ...form, whatsapp_auto_draft: e.target.checked })}
              className="w-4 h-4 accent-[#b4ff39]"
            />
          </label>
          <label className="flex items-center justify-between text-sm text-slate-200 cursor-pointer">
            <span>Daily evening risk digest summary</span>
            <input
              type="checkbox"
              checked={form.email_digest}
              onChange={(e) => setForm({ ...form, email_digest: e.target.checked })}
              className="w-4 h-4 accent-[#b4ff39]"
            />
          </label>
        </div>

        <MagneticButton
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs"
        >
          <Save className="w-3.5 h-3.5" />
          {busy ? 'Saving & Recalculating...' : 'Save Preferences'}
        </MagneticButton>
      </div>
    </form>
  )
}

/* ---------- 8. Profile Page (Protected) ---------- */
export function DashboardProfilePage() {
  return (
    <RequireAuth>
      <ProfileInner />
    </RequireAuth>
  )
}

function ProfileInner() {
  const { user, setUser, toast, bookmarks, dispatchLogs } = useApp()
  const [form, setForm] = useState({
    full_name: user?.full_name ?? '',
    sheetgrah_name: user?.sheetgrah_name ?? '',
    district: user?.district ?? '',
    phone: user?.phone ?? '',
  })
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await api.updateProfile(form)
      setUser(res.user)
      toast('success', 'Operator profile saved to SQLite.')
    } catch (e: any) {
      toast('error', e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-2xl space-y-6 tab-stage">
      <PageMeta title="My Profile" />
      <div className="border-b border-white/10 pb-5">
        <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#38f9d7]">// Account</div>
        <h1 className="font-display font-extrabold text-3xl text-white mt-1">My Profile</h1>
      </div>

      <div className="glass-panel rounded-xl p-6 border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-[#b4ff39] text-[#040608] font-display font-extrabold text-xl flex items-center justify-center">
            {user?.full_name
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div>
            <div className="font-display font-bold text-xl text-white">{user?.full_name}</div>
            <div className="font-mono text-xs text-slate-400">
              {user?.email} · <span className="text-[#b4ff39]">{user?.role}</span>
            </div>
          </div>
        </div>
        <div className="flex gap-4 font-mono text-center">
          <div>
            <div className="text-lg font-bold text-[#b4ff39]">{bookmarks.length}</div>
            <div className="text-[10px] text-slate-400 uppercase">Saved</div>
          </div>
          <div>
            <div className="text-lg font-bold text-[#38f9d7]">{dispatchLogs.length}</div>
            <div className="text-[10px] text-slate-400 uppercase">Dispatches</div>
          </div>
        </div>
      </div>

      <form onSubmit={submit} className="glass-panel rounded-xl p-6 border-white/10 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="font-mono text-[10px] uppercase text-slate-400">Full Name</span>
            <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full bg-black/50 border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white" />
          </label>
          <label className="block space-y-1.5">
            <span className="font-mono text-[10px] uppercase text-slate-400">Assigned Role (Admin-Managed)</span>
            <input disabled value={user?.role ?? 'USER'} className="w-full bg-black/30 border border-white/10 rounded-lg px-3.5 py-2.5 text-sm font-mono text-slate-400 cursor-not-allowed" />
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="font-mono text-[10px] uppercase text-slate-400">Sheetgrah Name</span>
            <input required value={form.sheetgrah_name} onChange={(e) => setForm({ ...form, sheetgrah_name: e.target.value })} className="w-full bg-black/50 border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white" />
          </label>
          <label className="block space-y-1.5">
            <span className="font-mono text-[10px] uppercase text-slate-400">District</span>
            <input required value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="w-full bg-black/50 border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white" />
          </label>
        </div>
        <label className="block space-y-1.5">
          <span className="font-mono text-[10px] uppercase text-slate-400">Phone</span>
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full bg-black/50 border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white" />
        </label>
        <MagneticButton
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs"
        >
          <Save className="w-3.5 h-3.5" />
          {busy ? 'Saving...' : 'Update Profile'}
        </MagneticButton>
      </form>
    </div>
  )
}
