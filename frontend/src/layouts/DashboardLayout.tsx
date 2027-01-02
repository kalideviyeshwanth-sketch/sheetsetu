import { ReactNode, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  Bell,
  Bookmark,
  Camera,
  ChevronRight,
  Compass,
  Grid3X3,
  Home,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  RotateCcw,
  Search,
  Settings,
  Shield,
  Snowflake,
  Sun,
  TrendingDown,
  User as UserIcon,
  X,
  Zap,
} from 'lucide-react'
import { useApp, useTelemetry } from '../context/AppContext'
import { CursorFX, MagneticButton } from '../components/InteractivePrimitives'

const LABELS: Record<string, string> = {
  dashboard: 'Overview',
  twin: 'Digital Twin',
  scanner: 'Vision CV Lab',
  optimizer: 'LP Optimizer',
  alerts: 'FEFO Alerts',
  activity: 'My Activity',
  saved: 'Saved Items',
  notifications: 'Notifications',
  profile: 'My Profile',
  settings: 'Settings',
}

export function DashboardLayout({ children }: { children: ReactNode }) {
  const {
    data,
    busySim,
    runOutage,
    runCrash,
    resetSim,
    user,
    logout,
    signInDemo,
    notifications,
    unreadCount,
    markNotifsRead,
    setCommandOpen,
    theme,
    toggleTheme,
  } = useApp()
  const { wsConnected } = useTelemetry()

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [bellOpen, setBellOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const isStressed = (data?.scenario.outage_hours ?? 0) > 0 || (data?.scenario.mandi_crash_pct ?? 0) > 0
  const segments = location.pathname.split('/').filter(Boolean)

  const workspaceItems = [
    { to: '/dashboard', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" />, end: true },
    { to: '/dashboard/twin', label: 'Digital Twin', icon: <Grid3X3 className="w-4 h-4" /> },
    { to: '/dashboard/scanner', label: 'Vision CV Lab', icon: <Camera className="w-4 h-4" /> },
    { to: '/dashboard/optimizer', label: 'LP Optimizer', icon: <BarChart3 className="w-4 h-4" /> },
    { to: '/map', label: 'Cold-Chain Map', icon: <MapPin className="w-4 h-4" /> },
  ]

  const personalItems = [
    { to: '/activity', label: 'My Activity', icon: <Activity className="w-4 h-4" /> },
    { to: '/saved', label: 'Saved Items', icon: <Bookmark className="w-4 h-4" /> },
    { to: '/notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" />, badge: unreadCount || undefined },
    { to: '/profile', label: 'My Profile', icon: <UserIcon className="w-4 h-4" /> },
    { to: '/settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
  ]

  const sidebarContent = (
    <div className="flex flex-col h-full p-4 gap-5 overflow-y-auto">
      <Link to="/" className="flex items-center gap-2.5 px-2">
        <div className="w-8 h-8 rounded-full bg-[#b4ff39] text-[#040608] flex items-center justify-center shadow-[0_0_20px_rgba(180,255,57,0.4)]">
          <Snowflake className="w-4 h-4" />
        </div>
        <div>
          <div className="font-display font-bold text-sm text-white tracking-tight leading-none">SHEETSETU</div>
          <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-slate-400 mt-0.5 flex items-center gap-1">
            <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-[#38f9d7] animate-pulse' : 'bg-[#ff9f1c]'}`} />
            {wsConnected ? 'USER AREA' : 'SYNCING'}
          </div>
        </div>
      </Link>

      <div className="space-y-1">
        <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-slate-500 px-3 mb-1.5">Operations</div>
        {workspaceItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-grotesk font-semibold transition ${
                isActive ? 'bg-[#b4ff39] text-[#040608] shadow-[0_0_22px_rgba(180,255,57,0.28)]' : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
              }`
            }
          >
            {item.icon}
            {item.label}
          </NavLink>
        ))}
      </div>

      <div className="space-y-1">
        <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-slate-500 px-3 mb-1.5">Personal</div>
        {personalItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center justify-between px-3 py-2 rounded-lg text-xs font-grotesk font-semibold transition ${
                isActive ? 'bg-white text-[#040608]' : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-2.5">{item.icon}{item.label}</span>
                {item.badge !== undefined && (
                  <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${isActive ? 'bg-[#ff3b30] text-white' : 'bg-[#ff3b30]/20 text-[#ff857e]'}`}>
                    {item.badge}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </div>

      <div className="space-y-1">
        <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-slate-500 px-3 mb-1.5">Links</div>
        <Link to="/explore" className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-white/[0.06]">
          <Compass className="w-4 h-4" /> Explore 60 Lots
        </Link>
        {user?.role === 'ADMIN' && (
          <Link to="/admin" className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-blue-300 hover:text-white hover:bg-blue-500/15">
            <Shield className="w-4 h-4" /> Admin Console
          </Link>
        )}
        <Link to="/" className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-white/[0.06]">
          <Home className="w-4 h-4" /> Public Site
        </Link>
      </div>

      <div className="mt-auto border-t border-white/10 pt-3">
        {user ? (
          <div className="space-y-2">
            <Link to="/profile" className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-white/5">
              <div className="w-8 h-8 rounded-full bg-[#38f9d7]/20 border border-[#38f9d7]/50 flex items-center justify-center font-mono text-xs font-bold text-[#38f9d7]">
                {user.full_name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-grotesk font-semibold text-white truncate">{user.full_name}</div>
                <div className="text-[10px] font-mono text-slate-400">{user.role}</div>
              </div>
            </Link>
            <button onClick={async () => { await logout(); navigate('/') }} className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white hover:bg-white/5">
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <button onClick={() => signInDemo()} className="w-full px-3 py-2 rounded-lg bg-[#b4ff39] text-[#040608] text-xs font-grotesk font-bold">
              Demo User Sign-In
            </button>
            <Link to="/login" className="block w-full text-center px-3 py-2 rounded-lg border border-white/15 text-xs text-slate-200 hover:bg-white/5">
              Login / Register
            </Link>
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className="relative min-h-screen flex overflow-x-clip">
      <div className={`aurora-canvas ${isStressed ? 'stressed' : ''}`} aria-hidden="true">
        <div className="aurora-orb aurora-orb-1" />
        <div className="aurora-orb aurora-orb-2" />
        <div className="aurora-orb aurora-orb-3" />
        <div className="absolute inset-0 architect-grid" />
      </div>
      <div className="film-grain" aria-hidden="true" />
      <CursorFX />

      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen z-30 border-r border-white/10 bg-[#05080c]/85 backdrop-blur-xl">
        {sidebarContent}
      </aside>

      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex bg-black/70 backdrop-blur-sm" onClick={() => setSidebarOpen(false)}>
          <aside className="w-64 h-full flex flex-col bg-[#05080c] border-r border-white/15" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-end p-2 shrink-0">
              <button onClick={() => setSidebarOpen(false)} className="p-2 text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex-1 min-h-0">{sidebarContent}</div>
          </aside>
        </div>
      )}

      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 px-4 lg:px-8 border-b border-white/10 bg-[#05080c]/80 backdrop-blur-xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg bg-white/5 border border-white/15 text-white">
              <Menu className="w-4 h-4" />
            </button>
            <nav className="flex items-center gap-1.5 text-xs font-mono truncate">
              <Link to="/" className="text-slate-500 hover:text-white hidden sm:inline">SheetSetu</Link>
              {segments.map((seg, i) => (
                <span key={i} className="flex items-center gap-1.5">
                  <ChevronRight className="w-3 h-3 text-slate-600 hidden sm:inline" />
                  <span className={i === segments.length - 1 ? 'text-white font-semibold' : 'text-slate-400'}>
                    {LABELS[seg] ?? seg}
                  </span>
                </span>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button onClick={() => setCommandOpen(true)} className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300">
              <Search className="w-3.5 h-3.5" />
              <span className="font-mono text-[10px] text-slate-500">⌘K</span>
            </button>
            <MagneticButton strength={0.14} disabled={busySim} onClick={() => runOutage(8, 44)} className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-mono font-semibold border bg-white/5 border-white/15 text-slate-200 hover:border-[#ff9f1c]/60">
              <Zap className="w-3 h-3 text-[#ff9f1c]" /> 8h Outage
            </MagneticButton>
            <MagneticButton strength={0.14} disabled={busySim} onClick={() => runCrash(30)} className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-mono font-semibold border bg-white/5 border-white/15 text-slate-200 hover:border-[#ff3b30]/60">
              <TrendingDown className="w-3 h-3 text-[#ff3b30]" /> -30%
            </MagneticButton>
            {isStressed && (
              <button onClick={resetSim} disabled={busySim} className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/20" title="Reset">
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
            <button onClick={toggleTheme} className="p-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white">
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <div className="relative">
              <button onClick={() => setBellOpen((o) => !o)} className="relative p-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200">
                <Bell className="w-3.5 h-3.5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#ff3b30] text-[9px] font-mono font-bold text-white flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              {bellOpen && (
                <div className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-2rem))] glass-panel rounded-xl border-white/15 p-3 space-y-2 z-50 tab-stage">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <span className="font-mono text-[10px] uppercase text-slate-300">Alerts ({unreadCount})</span>
                    <div className="flex gap-3">
                      <button onClick={() => markNotifsRead()} className="font-mono text-[10px] text-[#b4ff39] hover:underline">Read all</button>
                      <Link to="/notifications" onClick={() => setBellOpen(false)} className="font-mono text-[10px] text-[#38f9d7] hover:underline">Open</Link>
                    </div>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-1.5">
                    {notifications.slice(0, 6).map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          setBellOpen(false)
                          if (n.lot_id) navigate(`/lots/${n.lot_id}`)
                          else navigate('/notifications')
                        }}
                        className="w-full text-left p-2.5 rounded-lg border bg-white/[0.03] border-white/10 hover:bg-white/10"
                      >
                        <div className="text-xs font-semibold text-white">{n.title}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{n.message}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  )
}
