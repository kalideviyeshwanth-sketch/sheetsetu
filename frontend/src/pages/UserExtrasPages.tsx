import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, Bell, CheckCheck, CheckCircle2, Clock } from 'lucide-react'
import { api } from '../api'
import { useApp } from '../context/AppContext'
import { UserActivityPayload } from '../types'
import { PageMeta } from '../components/PageMeta'

export function UserActivityPage() {
  const [act, setAct] = useState<UserActivityPayload | null>(null)

  useEffect(() => {
    api.activity().then(setAct).catch(() => {})
  }, [])

  return (
    <div className="space-y-6 tab-stage">
      <PageMeta title="My Activity" />
      <div className="border-b border-white/10 pb-5">
        <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#38f9d7]">// Personal Operations Timeline</div>
        <h1 className="font-display font-extrabold text-3xl text-white mt-1 flex items-center gap-2.5">
          <Activity className="w-6 h-6 text-[#b4ff39]" /> My Activity
        </h1>
      </div>

      {!act ? (
        <div className="py-12 font-mono text-xs text-slate-400">Loading timeline...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 glass-panel rounded-xl overflow-hidden border-white/10">
            <div className="px-5 py-3.5 border-b border-white/10 font-mono text-[10px] uppercase tracking-widest text-[#b4ff39]">
              Approved FEFO Dispatches ({act.dispatches.length})
            </div>
            {act.dispatches.length === 0 ? (
              <div className="p-8 text-xs text-slate-400">
                No dispatches approved yet. Approve one from <Link to="/dashboard" className="text-[#b4ff39] underline">Overview</Link> or any <Link to="/explore" className="text-[#38f9d7] underline">Lot Dossier</Link>.
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {act.dispatches.map((d) => (
                  <div key={d.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <Link to={`/lots/${d.lot_id}`} className="font-mono text-xs font-bold text-[#38f9d7] hover:underline">{d.lot_id}</Link>
                      <span className="text-xs text-white ml-2">{d.action} → {d.channel}</span>
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5">{d.created_at}</div>
                    </div>
                    <div className="text-right font-mono text-xs">
                      <div className="text-[#b4ff39]">+₹{Math.round(d.saved_inr).toLocaleString('en-IN')}</div>
                      <div className="text-[10px] text-emerald-300 flex items-center justify-end gap-1"><CheckCircle2 className="w-3 h-3" /> {d.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="glass-panel rounded-xl p-5 border-white/10 space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#38f9d7] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Recently Viewed Lots ({act.recent_views.length})
              </div>
              {act.recent_views.length === 0 ? (
                <p className="text-xs text-slate-400">Open any lot dossier to log history here.</p>
              ) : (
                <div className="space-y-2">
                  {act.recent_views.map((rv) => (
                    <Link key={rv.lot_id} to={`/lots/${rv.lot_id}`} className="flex items-center justify-between px-3 py-2 rounded-lg bg-black/40 border border-white/10 hover:border-[#38f9d7]/50 text-xs font-mono">
                      <span className="text-[#38f9d7] font-bold">{rv.lot_id}</span>
                      <span className="text-slate-500">{rv.viewed_at.slice(0, 19).replace('T', ' ')}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export function NotificationsPage() {
  const { notifications, unreadCount, markNotifsRead } = useApp()
  const [filter, setFilter] = useState<'ALL' | 'UNREAD' | 'critical' | 'warning' | 'info'>('ALL')

  const list = notifications.filter((n) => {
    if (filter === 'UNREAD') return !n.is_read
    if (filter === 'ALL') return true
    return n.severity === filter
  })

  return (
    <div className="space-y-6 tab-stage">
      <PageMeta title="Notifications Center" />
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#ff9f1c]">// Real-Time Event Feed</div>
          <h1 className="font-display font-extrabold text-3xl text-white mt-1 flex items-center gap-2.5">
            <Bell className="w-6 h-6 text-[#ff9f1c]" /> Notifications ({unreadCount} unread)
          </h1>
        </div>
        <button
          onClick={() => markNotifsRead()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#b4ff39] text-[#040608] text-xs font-grotesk font-bold"
        >
          <CheckCheck className="w-3.5 h-3.5" /> Mark All Read
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['ALL', 'UNREAD', 'critical', 'warning', 'info'] as const).map((k) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`px-3.5 py-1.5 rounded-full font-mono text-[11px] uppercase border transition ${
              filter === k ? 'bg-white text-[#040608] border-white font-bold' : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
            }`}
          >
            {k}
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        {list.map((n) => (
          <div
            key={n.id}
            className={`glass-panel rounded-xl p-5 border flex flex-wrap items-start justify-between gap-3 ${
              n.is_read
                ? 'border-white/5 opacity-75'
                : n.severity === 'critical'
                  ? 'border-[#ff3b30]/45 bg-[#ff3b30]/5'
                  : n.severity === 'warning'
                    ? 'border-[#ff9f1c]/40 bg-[#ff9f1c]/5'
                    : 'border-[#38f9d7]/35'
            }`}
          >
            <div className="space-y-1 max-w-2xl">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase">
                <span className={n.severity === 'critical' ? 'text-[#ff6961]' : n.severity === 'warning' ? 'text-[#ffc971]' : 'text-[#38f9d7]'}>
                  {n.severity}
                </span>
                {!n.is_read && <span className="px-1.5 py-0.5 rounded bg-[#b4ff39] text-[#040608] font-bold">NEW</span>}
                <span className="text-slate-500">{n.created_at.replace('T', ' ')}</span>
              </div>
              <div className="font-grotesk font-bold text-sm text-white">{n.title}</div>
              <div className="text-xs text-slate-300">{n.message}</div>
            </div>
            {n.lot_id && (
              <Link to={`/lots/${n.lot_id}`} className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-mono text-[#38f9d7]">
                Inspect {n.lot_id} →
              </Link>
            )}
          </div>
        ))}
        {list.length === 0 && (
          <div className="glass-panel rounded-xl p-10 text-center text-xs text-slate-400">No notifications in this filter.</div>
        )}
      </div>
    </div>
  )
}
