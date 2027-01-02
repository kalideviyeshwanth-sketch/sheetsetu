import { ReactNode, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Menu, Moon, Search, Shield, Snowflake, Sun, X } from 'lucide-react'
import { useApp, useTelemetry } from '../context/AppContext'
import { CursorFX, MagneticButton } from '../components/InteractivePrimitives'

export function MarketingLayout({ children }: { children: ReactNode }) {
  const { data, user, setCommandOpen, theme, toggleTheme } = useApp()
  const { wsConnected } = useTelemetry()
  const [mobileOpen, setMobileOpen] = useState(false)
  const navigate = useNavigate()

  const isStressed = (data?.scenario.outage_hours ?? 0) > 0 || (data?.scenario.mandi_crash_pct ?? 0) > 0

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-1.5 rounded-full text-xs font-grotesk font-semibold whitespace-nowrap transition ${
      isActive ? 'bg-white text-[#040608] shadow-[0_0_20px_rgba(255,255,255,0.22)]' : 'text-slate-300 hover:text-white'
    }`

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-clip">
      <div className={`aurora-canvas ${isStressed ? 'stressed' : ''}`} aria-hidden="true">
        <div className="aurora-orb aurora-orb-1" />
        <div className="aurora-orb aurora-orb-2" />
        <div className="aurora-orb aurora-orb-3" />
        <div className="absolute inset-0 architect-grid" />
      </div>
      <div className="film-grain" aria-hidden="true" />
      <CursorFX />

      <header className="sticky top-3 z-40 px-3 sm:px-6 pointer-events-none">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-2 pointer-events-auto rounded-full glass-panel px-4 h-14 border-white/12">
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-8 h-8 rounded-full bg-[#b4ff39] text-[#040608] flex items-center justify-center shadow-[0_0_20px_rgba(180,255,57,0.45)] transition-transform group-hover:rotate-45 duration-500">
              <Snowflake className="w-4 h-4" />
            </div>
            <div>
              <div className="font-display font-bold text-sm tracking-tight text-white leading-none flex items-center gap-1.5">
                SHEETSETU
                <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-[#38f9d7] animate-pulse' : 'bg-[#ff9f1c]'}`} />
              </div>
              <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-slate-400 mt-0.5 hidden sm:block">
                {wsConnected ? 'LIVE · AGRA' : 'SYNCING'}
              </div>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-0.5 bg-black/40 p-1 rounded-full border border-white/10">
            <NavLink to="/" end className={navClass}>Home</NavLink>
            <NavLink to="/map" className={navClass}>Map</NavLink>
            <NavLink to="/features" className={navClass}>Features</NavLink>
            <NavLink to="/explore" className={navClass}>Explore</NavLink>
            <NavLink to="/technology" className={navClass}>AI Lab</NavLink>
            <NavLink to="/pricing" className={navClass}>Pricing</NavLink>
            <NavLink to="/about" className={navClass}>About</NavLink>
            <NavLink to="/contact" className={navClass}>Contact</NavLink>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setCommandOpen(true)}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs transition"
              title="Search (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="font-mono text-[10px] text-slate-400">⌘K</span>
            </button>

            <button
              onClick={toggleTheme}
              className="p-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition"
              title="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            {user ? (
              <MagneticButton
                strength={0.16}
                onClick={() => navigate(user.role === 'ADMIN' ? '/admin' : '/dashboard')}
                className="hidden sm:inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs whitespace-nowrap"
              >
                {user.role === 'ADMIN' ? 'Admin Panel' : 'Dashboard'}
              </MagneticButton>
            ) : (
              <>
                <Link to="/login" className="hidden sm:inline-flex px-3 py-1.5 rounded-full text-xs font-grotesk font-semibold text-slate-200 hover:text-white whitespace-nowrap">
                  Login
                </Link>
                <MagneticButton
                  strength={0.16}
                  onClick={() => navigate('/signup')}
                  className="hidden sm:inline-flex items-center px-4 py-1.5 rounded-full bg-[#b4ff39] text-[#040608] font-grotesk font-bold text-xs whitespace-nowrap shadow-[0_0_24px_rgba(180,255,57,0.35)]"
                >
                  Get Started
                </MagneticButton>
              </>
            )}

            <button onClick={() => setMobileOpen((o) => !o)} className="lg:hidden p-2 rounded-full bg-white/5 border border-white/15 text-white" aria-label="Toggle Menu">
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden mt-2 pointer-events-auto max-w-md mx-auto glass-panel rounded-2xl border-white/15 p-4 grid grid-cols-2 gap-1.5 tab-stage">
            {[
              ['/', 'Home'],
              ['/map', 'Cold-Chain Map'],
              ['/features', 'Features'],
              ['/explore', 'Explore Lots'],
              ['/technology', 'AI Benchmarks'],
              ['/pricing', 'Pricing & ROI'],
              ['/about', 'About Us'],
              ['/faq', 'FAQ & Help'],
              ['/contact', 'Contact'],
              ['/dashboard', 'User Dashboard'],
              ['/admin', 'Admin Console'],
              ['/login', 'Login'],
              ['/signup', 'Get Started'],
            ].map(([to, label]) => (
              <Link key={to} to={to} onClick={() => setMobileOpen(false)} className="px-3 py-2 rounded-lg text-xs font-grotesk font-medium text-slate-200 hover:bg-white/10 hover:text-white">
                {label}
              </Link>
            ))}
          </div>
        )}
      </header>

      <main className="relative z-10 flex-1">{children}</main>

      <footer className="relative z-10 border-t border-white/10 mt-16 bg-black/45 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-5 lg:px-10 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#b4ff39] text-[#040608] flex items-center justify-center">
                <Snowflake className="w-4 h-4" />
              </div>
              <span className="font-display font-bold text-lg text-white">SHEETSETU</span>
            </div>
            <p className="text-sm text-slate-400 max-w-sm leading-relaxed">
              Biological shelf-life, live geospatial cold-chain mapping &amp; FEFO liquidation intelligence for Uttar Pradesh.
            </p>
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#b4ff39]">
              Hack Uttar Pradesh 2026 · Arena 03
            </div>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-sm">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400 mb-3">Platform</div>
            <Link to="/map" className="block text-slate-300 hover:text-white">Interactive Map</Link>
            <Link to="/features" className="block text-slate-300 hover:text-white">Features</Link>
            <Link to="/explore" className="block text-slate-300 hover:text-white">Explore Lots</Link>
            <Link to="/technology" className="block text-slate-300 hover:text-white">AI Benchmarks</Link>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-sm">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400 mb-3">User Area</div>
            <Link to="/dashboard" className="block text-slate-300 hover:text-white">Dashboard</Link>
            <Link to="/activity" className="block text-slate-300 hover:text-white">My Activity</Link>
            <Link to="/saved" className="block text-slate-300 hover:text-white">Saved Lots</Link>
            <Link to="/notifications" className="block text-slate-300 hover:text-white">Notifications</Link>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-sm">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400 mb-3">Company</div>
            <Link to="/about" className="block text-slate-300 hover:text-white">About Us</Link>
            <Link to="/pricing" className="block text-slate-300 hover:text-white">Pricing &amp; ROI</Link>
            <Link to="/faq" className="block text-slate-300 hover:text-white">FAQ &amp; Support</Link>
            <Link to="/contact" className="block text-slate-300 hover:text-white">Contact</Link>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-sm">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-blue-400 mb-3">Enterprise</div>
            <Link to="/admin" className="inline-flex items-center gap-1.5 text-blue-300 hover:text-white font-medium">
              <Shield className="w-3.5 h-3.5" /> Admin Console
            </Link>
            <Link to="/login" className="block text-slate-300 hover:text-white">Login</Link>
            <Link to="/signup" className="block text-slate-300 hover:text-white">Sign Up</Link>
          </div>
        </div>
        <div className="border-t border-white/10 py-5 px-5 lg:px-10 max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
          <span>© 2026 SheetSetu · FastAPI v3 RBAC · Leaflet · XGBoost · OpenCV · CQR LightGBM</span>
          <span>Agra · Farrukhabad · Kanpur · Lucknow</span>
        </div>
      </footer>
    </div>
  )
}
