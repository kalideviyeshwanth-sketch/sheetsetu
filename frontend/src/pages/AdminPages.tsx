import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Activity,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  FileText,
  Plus,
  Save,
  Search,
  Server,
  Shield,
  Trash2,
  Users,
} from 'lucide-react'
import { api } from '../api'
import { useApp } from '../context/AppContext'
import { AdminOverviewPayload, AdminUserRecord, AuditLog, CmsItem, ContactInquiry } from '../types'
import { PageMeta } from '../components/PageMeta'

/* ---------- 1. ADMIN OVERVIEW (/admin) ---------- */
export function AdminOverviewPage() {
  const [ov, setOv] = useState<AdminOverviewPayload | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    api.adminOverview().then(setOv).catch((e) => setErr(e.message))
  }, [])

  if (err) return <div className="p-6 rounded-xl bg-rose-950/40 border border-rose-500/40 text-rose-200 text-xs font-mono">{err}</div>
  if (!ov) return <div className="py-16 font-mono text-xs text-blue-300">Loading Enterprise Overview...</div>

  const s = ov.stats
  const cards = [
    { label: 'Total Users', value: s.total_users, sub: `${s.active_users} active · ${s.suspended_users} suspended`, color: 'text-blue-400' },
    { label: 'Admin Accounts', value: s.admin_users, sub: 'Server-enforced RBAC', color: 'text-indigo-400' },
    { label: 'Open Pilot Leads', value: s.open_inquiries, sub: 'From /contact form', color: 'text-amber-400' },
    { label: 'Published CMS', value: s.published_content, sub: `${s.draft_content} drafts`, color: 'text-emerald-400' },
    { label: 'Approved Dispatches', value: s.dispatches_approved, sub: `${s.total_mt} MT monitored`, color: 'text-sky-400' },
    { label: 'Audit Events', value: s.audit_events, sub: 'Immutable SQLite log', color: 'text-slate-200' },
  ]

  return (
    <div className="space-y-6 tab-stage">
      <PageMeta title="Admin Overview" />
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-blue-400">// Enterprise Control Plane</div>
          <h1 className="font-grotesk font-bold text-3xl text-white mt-1">Platform Overview</h1>
          <p className="text-xs text-slate-400 mt-1">{ov.system_status} · {ov.scenario.active_scenario}</p>
        </div>
        <div className="flex gap-2">
          <Link to="/admin/users" className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">Manage Users</Link>
          <Link to="/admin/content" className="px-4 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-semibold">Publish Content</Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="bg-[#0c1220] border border-slate-800 rounded-xl p-5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">{c.label}</div>
            <div className={`font-grotesk font-bold text-3xl mt-2 tabular-nums ${c.color}`}>{c.value}</div>
            <div className="text-[11px] text-slate-500 mt-1">{c.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-[#0c1220] border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-300">Recent Audit Events</span>
            <Link to="/admin/audit" className="text-xs text-blue-400 hover:underline">View All →</Link>
          </div>
          <div className="divide-y divide-slate-800/70">
            {ov.recent_audits.map((a) => (
              <div key={a.id} className="px-5 py-3 flex items-start justify-between gap-3 text-xs">
                <div>
                  <span className="font-mono text-blue-400 font-semibold">{a.action}</span>
                  <div className="text-slate-300 mt-0.5">{a.details}</div>
                  <div className="font-mono text-[10px] text-slate-500 mt-0.5">{a.actor_email}</div>
                </div>
                <span className="font-mono text-[10px] text-slate-500 shrink-0">{a.created_at.slice(11, 19)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Database className="w-3.5 h-3.5 text-blue-400" /> SQLite Table Counts
          </div>
          <div className="grid grid-cols-2 gap-2 font-mono text-xs">
            {Object.entries(ov.db_counts).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between px-3 py-2 rounded bg-slate-950 border border-slate-800">
                <span className="text-slate-400">{k}</span>
                <span className="text-white font-bold">{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------- 2. ADMIN USER MANAGEMENT (/admin/users) ---------- */
export function AdminUsersPage() {
  const { toast } = useApp()
  const [users, setUsers] = useState<AdminUserRecord[]>([])
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'USER' | 'ADMIN'>('ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'suspended'>('ALL')
  const [selected, setSelected] = useState<AdminUserRecord | null>(null)

  const load = () => api.adminUsers().then((r) => setUsers(r.users)).catch((e) => toast('error', e.message))
  useEffect(() => { load() }, [])

  const mutate = async (u: AdminUserRecord, payload: { role?: 'USER' | 'ADMIN'; status?: 'active' | 'suspended' }) => {
    try {
      const res = await api.adminUpdateUser(u.user_id, payload)
      setUsers((prev) => prev.map((x) => (x.user_id === u.user_id ? res.user : x)))
      if (selected?.user_id === u.user_id) setSelected(res.user)
      toast('success', `Updated ${u.email}`)
    } catch (e: any) {
      toast('error', e.message)
    }
  }

  const list = users.filter((u) => {
    if (roleFilter !== 'ALL' && u.role !== roleFilter) return false
    if (statusFilter !== 'ALL' && u.status !== statusFilter) return false
    const t = query.trim().toLowerCase()
    if (!t) return true
    return u.full_name.toLowerCase().includes(t) || u.email.toLowerCase().includes(t) || u.district.toLowerCase().includes(t)
  })

  return (
    <div className="space-y-6 tab-stage">
      <PageMeta title="Admin · User Management" />
      <div className="border-b border-slate-800 pb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-blue-400">// RBAC Directory</div>
          <h1 className="font-grotesk font-bold text-3xl text-white mt-1 flex items-center gap-2.5">
            <Users className="w-6 h-6 text-blue-400" /> User Management
          </h1>
        </div>
        <span className="font-mono text-xs text-slate-400">{list.length} of {users.length} users</span>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <div className="flex-1 min-w-[220px] flex items-center gap-2 bg-[#0c1220] border border-slate-700 rounded-lg px-3.5 py-2">
          <Search className="w-4 h-4 text-slate-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email, district..." className="flex-1 bg-transparent text-xs text-white focus:outline-none" />
        </div>
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as any)} className="bg-[#0c1220] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white font-mono">
          <option value="ALL">All Roles</option>
          <option value="USER">USER</option>
          <option value="ADMIN">ADMIN</option>
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className="bg-[#0c1220] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white font-mono">
          <option value="ALL">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <div className="bg-[#0c1220] border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950 font-mono text-[10px] uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Sheetgrah / District</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {list.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center font-mono text-xs text-slate-400">
                    No users match the selected filters.
                  </td>
                </tr>
              )}
              {list.map((u) => (
                <tr key={u.user_id} className="hover:bg-slate-800/30">
                  <td className="px-5 py-3.5">
                    <button onClick={() => setSelected(u)} className="font-semibold text-white hover:text-blue-400 text-left">
                      {u.full_name}
                    </button>
                    <div className="font-mono text-[11px] text-slate-400">{u.email}</div>
                  </td>
                  <td className="px-5 py-3.5 text-slate-300">
                    {u.sheetgrah_name}
                    <div className="text-[11px] text-slate-500">{u.district}</div>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={`font-mono text-[10px] px-2 py-0.5 rounded border ${u.role === 'ADMIN' ? 'bg-blue-500/20 text-blue-300 border-blue-500/40' : 'bg-slate-800 text-slate-300 border-slate-700'}`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={`font-mono text-[10px] px-2 py-0.5 rounded border ${u.status === 'active' ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' : 'bg-rose-500/15 text-rose-300 border-rose-500/35'}`}>
                      {u.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                    <button
                      onClick={() => mutate(u, { role: u.role === 'ADMIN' ? 'USER' : 'ADMIN' })}
                      className="px-2.5 py-1 rounded border border-blue-500/40 text-blue-300 hover:bg-blue-500/15 font-mono text-[10px]"
                    >
                      Make {u.role === 'ADMIN' ? 'USER' : 'ADMIN'}
                    </button>
                    <button
                      onClick={() => mutate(u, { status: u.status === 'active' ? 'suspended' : 'active' })}
                      className={`px-2.5 py-1 rounded border font-mono text-[10px] ${
                        u.status === 'active'
                          ? 'border-rose-500/40 text-rose-300 hover:bg-rose-500/15'
                          : 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/15'
                      }`}
                    >
                      {u.status === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className="max-w-md w-full bg-[#0c1220] border border-slate-700 rounded-xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start">
              <div>
                <h2 className="font-grotesk font-bold text-xl text-white">{selected.full_name}</h2>
                <div className="font-mono text-xs text-blue-400">{selected.email}</div>
              </div>
              <Shield className="w-5 h-5 text-blue-400" />
            </div>
            <div className="grid grid-cols-2 gap-3 font-mono text-xs">
              <div className="bg-slate-950 p-3 rounded border border-slate-800"><span className="text-slate-500 block text-[10px]">ROLE</span>{selected.role}</div>
              <div className="bg-slate-950 p-3 rounded border border-slate-800"><span className="text-slate-500 block text-[10px]">STATUS</span>{selected.status}</div>
              <div className="bg-slate-950 p-3 rounded border border-slate-800"><span className="text-slate-500 block text-[10px]">DISTRICT</span>{selected.district}</div>
              <div className="bg-slate-950 p-3 rounded border border-slate-800"><span className="text-slate-500 block text-[10px]">PHONE</span>{selected.phone || '—'}</div>
            </div>
            <div className="text-xs text-slate-400">Facility: <strong className="text-white">{selected.sheetgrah_name}</strong></div>
            <button onClick={() => setSelected(null)} className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold">Close</button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------- 3. ADMIN CONTENT CMS (/admin/content) ---------- */
export function AdminContentPage() {
  const { toast } = useApp()
  const [items, setItems] = useState<CmsItem[]>([])
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState({
    title: '',
    category: 'Operations',
    kind: 'FAQ' as CmsItem['kind'],
    status: 'published' as CmsItem['status'],
    body: '',
  })

  const load = () => api.adminContent().then((r) => setItems(r.items)).catch((e) => toast('error', e.message))
  useEffect(() => { load() }, [])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (editingId !== null) {
        await api.adminUpdateContent(editingId, form)
        toast('success', 'Content updated — live on /faq if published.')
      } else {
        await api.adminCreateContent(form)
        toast('success', 'Content item created!')
      }
      setEditingId(null)
      setForm({ title: '', category: 'Operations', kind: 'FAQ', status: 'published', body: '' })
      await load()
    } catch (e: any) {
      toast('error', e.message)
    }
  }

  const toggleStatus = async (it: CmsItem) => {
    try {
      const next = it.status === 'published' ? 'draft' : 'published'
      await api.adminUpdateContent(it.id, { title: it.title, category: it.category, kind: it.kind, status: next, body: it.body })
      toast('info', `Marked "${it.title.slice(0, 28)}..." as ${next}.`)
      await load()
    } catch (e: any) {
      toast('error', e?.message ?? 'Failed to update status')
    }
  }

  const remove = async (id: number) => {
    try {
      await api.adminDeleteContent(id)
      toast('info', 'Content item deleted.')
      await load()
    } catch (e: any) {
      toast('error', e?.message ?? 'Failed to delete entry')
    }
  }

  return (
    <div className="space-y-6 tab-stage">
      <PageMeta title="Admin · Content CMS" />
      <div className="border-b border-slate-800 pb-4">
        <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-blue-400">// Live Public Sync → /faq</div>
        <h1 className="font-grotesk font-bold text-3xl text-white mt-1 flex items-center gap-2.5">
          <FileText className="w-6 h-6 text-blue-400" /> Content Management (CMS)
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form onSubmit={save} className="lg:col-span-5 bg-[#0c1220] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="font-mono text-xs text-blue-300 font-semibold flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> {editingId ? `Editing Item #${editingId}` : 'Create CMS Entry'}
          </div>
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Headline or FAQ question" className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2 text-xs text-white" />
          <div className="grid grid-cols-3 gap-2">
            <input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Category" className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white" />
            <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as any })} className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-2 text-xs text-white">
              <option>FAQ</option>
              <option>Article</option>
              <option>Bulletin</option>
            </select>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as any })} className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-2 text-xs text-white">
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>
          <textarea required rows={5} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Answer or bulletin content..." className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2 text-xs text-white" />
          <div className="flex gap-2">
            <button type="submit" className="flex-1 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">
              {editingId ? 'Save Changes' : 'Create Entry'}
            </button>
            {editingId && (
              <button type="button" onClick={() => { setEditingId(null); setForm({ title: '', category: 'Operations', kind: 'FAQ', status: 'published', body: '' }) }} className="px-4 py-2 rounded-lg border border-slate-700 text-xs text-slate-300">
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="lg:col-span-7 space-y-2.5">
          {items.map((it) => (
            <div key={it.id} className="bg-[#0c1220] border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 font-mono text-[10px] uppercase">
                    <span className="text-blue-400">{it.kind}</span>
                    <span className="text-slate-500">{it.category}</span>
                    <span className={`px-1.5 py-0.5 rounded border ${it.status === 'published' ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' : 'bg-amber-500/15 text-amber-300 border-amber-500/35'}`}>
                      {it.status}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-white mt-1">{it.title}</div>
                </div>
                <div className="flex gap-1.5">
                  <button onClick={() => toggleStatus(it)} className="px-2.5 py-1 rounded border border-slate-700 hover:bg-slate-800 font-mono text-[10px] text-slate-300">
                    {it.status === 'published' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button onClick={() => { setEditingId(it.id); setForm({ title: it.title, category: it.category, kind: it.kind, status: it.status, body: it.body }) }} className="p-1.5 rounded border border-slate-700 hover:bg-slate-800 text-blue-300">
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => remove(it.id)} className="p-1.5 rounded border border-rose-500/30 hover:bg-rose-500/15 text-rose-400">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-400 line-clamp-2">{it.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ---------- 4. ADMIN ANALYTICS & REPORTS (/admin/analytics) ---------- */
export function AdminAnalyticsPage() {
  const [rangeDays, setRangeDays] = useState(30)
  const [analytics, setAnalytics] = useState<any | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    setErr(null)
    api.adminAnalytics(rangeDays).then(setAnalytics).catch((e: any) => setErr(e?.message ?? 'Failed to load analytics'))
  }, [rangeDays])

  const exportCsv = () => {
    if (!analytics) return
    const rows = [
      ['chamber', 'used_mt', 'capacity_mt', 'avg_ari', 'avg_rsl'],
      ...analytics.chamber_utilization.map((c: any) => [c.chamber, c.used_mt, c.capacity_mt, c.avg_ari, c.avg_rsl]),
    ]
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `sheetsetu_admin_report_${rangeDays}d.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6 tab-stage">
      <PageMeta title="Admin · Analytics & Reports" />
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-blue-400">// Telemetry & Growth</div>
          <h1 className="font-grotesk font-bold text-3xl text-white mt-1 flex items-center gap-2.5">
            <Activity className="w-6 h-6 text-blue-400" /> Analytics &amp; Reports
          </h1>
        </div>
        <div className="flex gap-2">
          <select value={rangeDays} onChange={(e) => setRangeDays(Number(e.target.value))} className="bg-[#0c1220] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white font-mono">
            <option value={7}>Last 7d</option>
            <option value={30}>Last 30d</option>
            <option value={90}>Last 90d</option>
          </select>
          <button onClick={exportCsv} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      {err ? (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-500/40 text-rose-200 text-xs font-mono">{err}</div>
      ) : !analytics ? (
        <div className="py-16 font-mono text-xs text-blue-300">Computing analytics...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5">
            <div className="font-mono text-[11px] uppercase text-slate-300 mb-3">User Growth &amp; Dispatch Volume</div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.user_growth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="period" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: '#090e1a', border: '1px solid #334155', fontSize: 12 }} />
                  <Line type="monotone" dataKey="users" stroke="#3b82f6" strokeWidth={2.5} isAnimationActive={false} name="Users" />
                  <Line type="monotone" dataKey="dispatches" stroke="#818cf8" strokeWidth={2.5} isAnimationActive={false} name="Dispatches" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5">
            <div className="font-mono text-[11px] uppercase text-slate-300 mb-3">Chamber Utilization (MT) &amp; Avg ARI</div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.chamber_utilization}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="chamber" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: '#090e1a', border: '1px solid #334155', fontSize: 12 }} />
                  <Bar dataKey="used_mt" fill="#3b82f6" radius={[4, 4, 0, 0]} isAnimationActive={false} name="Used MT" />
                  <Bar dataKey="avg_ari" fill="#f59e0b" radius={[4, 4, 0, 0]} isAnimationActive={false} name="Avg ARI" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------- 5. ADMIN AUDIT LOGS & PILOT INQUIRIES (/admin/audit) ---------- */
export function AdminAuditPage() {
  const { toast } = useApp()
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([])

  useEffect(() => {
    api.adminAudit().then((r) => setLogs(r.logs)).catch(() => {})
    api.adminInquiries().then((r) => setInquiries(r.inquiries)).catch(() => {})
  }, [])

  const updateStatus = async (id: number, status: ContactInquiry['status']) => {
    try {
      const res = await api.adminUpdateInquiry(id, status)
      setInquiries(res.inquiries)
      toast('success', `Inquiry #${id} marked ${status}.`)
    } catch (e: any) {
      toast('error', e?.message ?? 'Failed to update inquiry')
    }
  }

  return (
    <div className="space-y-6 tab-stage">
      <PageMeta title="Admin · Audit Logs & Inquiries" />
      <div className="border-b border-slate-800 pb-4">
        <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-blue-400">// Security &amp; Inbound Leads</div>
        <h1 className="font-grotesk font-bold text-3xl text-white mt-1">Audit Trail &amp; Pilot Inquiries</h1>
      </div>

      {/* Pilot Inquiries */}
      <div className="bg-[#0c1220] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 font-mono text-[11px] uppercase tracking-wider text-amber-300">
          Submitted Pilot Inquiries ({inquiries.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950 font-mono text-[10px] uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="px-5 py-3">Ref</th>
                <th className="px-5 py-3">Contact</th>
                <th className="px-5 py-3">Sheetgrah / District</th>
                <th className="px-5 py-3 text-right">Capacity</th>
                <th className="px-5 py-3 text-right">Pipeline Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {inquiries.map((inq) => (
                <tr key={inq.id}>
                  <td className="px-5 py-3 font-mono text-blue-400">{inq.ref_code}</td>
                  <td className="px-5 py-3">
                    <div className="font-semibold text-white">{inq.full_name}</div>
                    <div className="font-mono text-[10px] text-slate-400">{inq.email}</div>
                  </td>
                  <td className="px-5 py-3 text-slate-300">{inq.sheetgrah_name} · {inq.district}</td>
                  <td className="px-5 py-3 text-right font-mono text-slate-300">{inq.capacity_mt} MT</td>
                  <td className="px-5 py-3 text-right">
                    <select
                      value={inq.status}
                      onChange={(e) => updateStatus(inq.id, e.target.value as any)}
                      className="bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono text-[10px] text-white"
                    >
                      <option value="new">new</option>
                      <option value="contacted">contacted</option>
                      <option value="pilot_scheduled">pilot_scheduled</option>
                      <option value="closed">closed</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Log */}
      <div className="bg-[#0c1220] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 font-mono text-[11px] uppercase tracking-wider text-blue-300">
          Immutable Admin Audit Log ({logs.length})
        </div>
        <div className="max-h-96 overflow-y-auto divide-y divide-slate-800/70 font-mono text-[11px]">
          {logs.map((l) => (
            <div key={l.id} className="px-5 py-2.5 flex flex-wrap justify-between gap-2">
              <div>
                <span className="text-blue-400 font-bold">{l.action}</span>
                <span className="text-slate-500 mx-2">·</span>
                <span className="text-slate-200">{l.details}</span>
              </div>
              <div className="text-slate-500">{l.actor_email} · {l.created_at}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ---------- 6. ADMIN SYSTEM SETTINGS (/admin/settings) ---------- */
export function AdminSettingsPage() {
  const { toast } = useApp()
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [engines, setEngines] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.adminSettings().then((r) => {
      setSettings(r.settings)
      setEngines(r.engines)
    }).catch((e) => toast('error', e.message))
  }, [])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await api.adminSaveSettings(settings)
      setSettings(res.settings)
      toast('success', 'System settings persisted & audit-logged.')
    } catch (e: any) {
      toast('error', e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-2xl space-y-6 tab-stage">
      <PageMeta title="Admin · System Settings" />
      <div className="border-b border-slate-800 pb-4">
        <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-blue-400">// Runtime Configuration</div>
        <h1 className="font-grotesk font-bold text-3xl text-white mt-1 flex items-center gap-2.5">
          <Server className="w-6 h-6 text-blue-400" /> System Settings &amp; Health
        </h1>
      </div>

      <div className="grid grid-cols-2 gap-3 font-mono text-xs">
        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4 flex items-center justify-between">
          <span className="text-slate-400">XGBoost RSL Engine</span>
          <span className="text-emerald-400 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> {engines.rsl_loaded ? 'ONLINE' : 'INIT'}</span>
        </div>
        <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-4 flex items-center justify-between">
          <span className="text-slate-400">CQR LightGBM Engine</span>
          <span className="text-emerald-400 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> {engines.forecast_loaded ? 'ONLINE' : 'INIT'}</span>
        </div>
      </div>

      <form onSubmit={save} className="bg-[#0c1220] border border-slate-800 rounded-xl p-6 space-y-4">
        <label className="flex items-center justify-between text-sm text-slate-200 cursor-pointer">
          <span>Allow Public User Registrations</span>
          <input
            type="checkbox"
            checked={settings.allow_public_signup === 'true'}
            onChange={(e) => setSettings({ ...settings, allow_public_signup: e.target.checked ? 'true' : 'false' })}
            className="w-4 h-4 accent-blue-500"
          />
        </label>
        <label className="flex items-center justify-between text-sm text-slate-200 cursor-pointer">
          <span>Maintenance Banner Mode</span>
          <input
            type="checkbox"
            checked={settings.maintenance_mode === 'true'}
            onChange={(e) => setSettings({ ...settings, maintenance_mode: e.target.checked ? 'true' : 'false' })}
            className="w-4 h-4 accent-amber-500"
          />
        </label>
        <label className="block space-y-1.5">
          <span className="font-mono text-[10px] uppercase text-slate-400">Default Global Risk Aversion (λ)</span>
          <input
            type="number"
            min={0}
            max={1}
            step={0.05}
            value={settings.default_risk_aversion ?? '0.35'}
            onChange={(e) => setSettings({ ...settings, default_risk_aversion: e.target.value })}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2 text-xs font-mono text-white"
          />
        </label>
        <label className="block space-y-1.5">
          <span className="font-mono text-[10px] uppercase text-slate-400">Data Feed Source Mode</span>
          <select
            value={settings.data_feed_mode ?? 'calibrated_local_snapshot'}
            onChange={(e) => setSettings({ ...settings, data_feed_mode: e.target.value })}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2 text-xs font-mono text-white"
          >
            <option value="calibrated_local_snapshot">calibrated_local_snapshot (offline-safe)</option>
            <option value="agmarknet_live_api">agmarknet_live_api (requires API key)</option>
          </select>
        </label>
        <button disabled={busy} type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">
          <Save className="w-3.5 h-3.5" /> {busy ? 'Saving...' : 'Save System Config'}
        </button>
      </form>
    </div>
  )
}
