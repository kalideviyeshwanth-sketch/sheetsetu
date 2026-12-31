import { ReactNode, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  FileText,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  ScrollText,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'

/**
 * COMPLETELY DISTINCT ENTERPRISE ADMIN IDENTITY
 * Steel-slate & cobalt carbon control center — visually separate from User/Marketing lime UI.
 */
export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, authReady, logout } = useApp()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const navItems = [
    { to: '/admin', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" />, end: true },
    { to: '/admin/users', label: 'User Management', icon: <Users className="w-4 h-4" /> },
    { to: '/admin/content', label: 'Content CMS', icon: <FileText className="w-4 h-4" /> },
    { to: '/admin/analytics', label: 'Analytics & Reports', icon: <BarChart3 className="w-4 h-4" /> },
    { to: '/admin/audit', label: 'Audit Logs & Leads', icon: <ScrollText className="w-4 h-4" /> },
    { to: '/admin/settings', label: 'System Settings', icon: <Settings className="w-4 h-4" /> },
  ]

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#060911] flex items-center justify-center font-mono text-xs text-blue-300">
        Verifying administrator clearance...
      </div>
    )
  }

  // Unauthenticated gate
  if (!user) {
    return (
      <div className="min-h-screen bg-[#060911] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#0c1220] border border-blue-500/30 rounded-xl p-8 space-y-5 shadow-2xl">
          <div className="w-11 h-11 rounded-lg bg-blue-500/15 border border-blue-500/40 flex items-center justify-center text-blue-400">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-blue-400">Enterprise Control Plane</div>
            <h1 className="font-grotesk font-bold text-2xl text-white mt-1">Admin Sign-In Required</h1>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              This console enforces strict server-side <code className="text-blue-300">ADMIN</code> RBAC on every API call. Authenticate with your provisioned administrator credentials.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to={`/login?next=${encodeURIComponent(location.pathname)}`}
              className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition"
            >
              Sign In as Admin
            </Link>
            <Link to="/" className="px-4 py-2.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white text-xs">
              Back to Site
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // Authenticated non-admin (HTTP 403 UI guard echoing server-side 403)
  if (user.role !== 'ADMIN') {
    return (
      <div className="min-h-screen bg-[#060911] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#0c1220] border border-rose-500/40 rounded-xl p-8 space-y-5 shadow-2xl">
          <div className="w-11 h-11 rounded-lg bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-rose-400">HTTP 403 · Forbidden</div>
            <h1 className="font-grotesk font-bold text-2xl text-white mt-1">Access Denied</h1>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              You are signed in as <strong className="text-white">{user.email}</strong> with role{' '}
              <code className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300">{user.role}</code>. Administrator clearance is required for <code className="text-slate-300">/admin/*</code>.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/dashboard" className="px-5 py-2.5 rounded-lg bg-slate-100 text-slate-950 text-xs font-semibold">
              Go to User Dashboard
            </Link>
            <button
              onClick={async () => {
                await logout()
                navigate('/login?next=/admin')
              }}
              className="px-4 py-2.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white text-xs"
            >
              Switch Account
            </button>
          </div>
        </div>
      </div>
    )
  }

  const sidebar = (
    <div className="flex flex-col h-full p-4 gap-6">
      <div className="flex items-center gap-2.5 px-2">
        <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-[0_0_20px_rgba(59,130,246,0.45)]">
          <ShieldCheck className="w-4 h-4" />
        </div>
        <div>
          <div className="font-grotesk font-bold text-sm text-white leading-none tracking-tight">SHEETSETU</div>
          <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-blue-400 mt-0.5">ADMIN CONSOLE</div>
        </div>
      </div>

      <nav className="space-y-1 flex-1">
        <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-slate-500 px-3 mb-2">Control Plane</div>
        {navItems.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition ${
                isActive
                  ? 'bg-blue-600/20 text-blue-200 border border-blue-500/40'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
              }`
            }
          >
            {it.icon}
            {it.label}
          </NavLink>
        ))}

        <div className="pt-5 space-y-1">
          <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-slate-500 px-3 mb-2">Switch View</div>
          <Link to="/dashboard" className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800/60">
            <LayoutDashboard className="w-4 h-4" /> User Workspace
          </Link>
          <Link to="/" className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800/60">
            <Home className="w-4 h-4" /> Public Site
          </Link>
        </div>
      </nav>

      <div className="border-t border-slate-800 pt-4 space-y-2.5">
        <div className="px-2">
          <div className="text-xs font-semibold text-white truncate">{user.full_name}</div>
          <div className="font-mono text-[10px] text-blue-400 truncate">{user.email}</div>
        </div>
        <button
          onClick={async () => {
            await logout()
            navigate('/')
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs text-slate-300 hover:text-white transition"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex bg-[#060911] text-slate-100">
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen bg-[#090e1a] border-r border-slate-800">
        {sidebar}
      </aside>

      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex bg-black/75" onClick={() => setSidebarOpen(false)}>
          <aside className="w-64 h-full flex flex-col bg-[#090e1a] border-r border-slate-800" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-end p-2 shrink-0">
              <button onClick={() => setSidebarOpen(false)} className="p-2 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto">{sidebar}</div>
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 lg:px-8 border-b border-slate-800 bg-[#090e1a]/90 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-1.5 rounded bg-slate-800 text-white">
              <Menu className="w-4 h-4" />
            </button>
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              RBAC: <strong className="text-blue-400">ADMIN</strong> · Server-Enforced Control Center
            </span>
          </div>
          <span className="font-mono text-[10px] px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
            ● SYSTEMS OPERATIONAL
          </span>
        </header>
        <main className="flex-1 p-5 lg:p-8 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  )
}
