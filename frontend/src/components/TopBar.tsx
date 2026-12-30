import { AlertTriangle, BarChart3, Camera, Grid3X3, RotateCcw, Snowflake, TrendingDown, Zap } from 'lucide-react'
import { ScenarioState } from '../types'
import { MagneticButton } from './InteractivePrimitives'

export type TabKey = 'twin' | 'scanner' | 'optimizer' | 'queue'

interface Props {
  activeTab: TabKey
  onTabChange: (tab: TabKey) => void
  onBrandClick: () => void
  scenario: ScenarioState
  wsConnected: boolean
  criticalCount: number
  busySim: boolean
  onSimulateOutage: () => void
  onSimulateCrash: () => void
  onReset: () => void
}

export function TopBar({
  activeTab,
  onTabChange,
  onBrandClick,
  scenario,
  wsConnected,
  criticalCount,
  busySim,
  onSimulateOutage,
  onSimulateCrash,
  onReset,
}: Props) {
  const tabs: { key: TabKey; label: string; shortLabel: string; icon: React.ReactNode; badge?: number }[] = [
    { key: 'twin', label: 'Digital Twin', shortLabel: 'Twin', icon: <Grid3X3 className="w-3.5 h-3.5 shrink-0" /> },
    { key: 'scanner', label: 'Vision CV', shortLabel: 'CV', icon: <Camera className="w-3.5 h-3.5 shrink-0" /> },
    { key: 'optimizer', label: 'Optimizer', shortLabel: 'LP', icon: <BarChart3 className="w-3.5 h-3.5 shrink-0" /> },
    {
      key: 'queue',
      label: 'Alerts',
      shortLabel: 'ARI',
      icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
      badge: criticalCount > 0 ? criticalCount : undefined,
    },
  ]

  const isStressed = scenario.outage_hours > 0 || scenario.mandi_crash_pct > 0

  return (
    <header className="sticky top-3 z-40 px-3 sm:px-6 pointer-events-none">
      <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-2 pointer-events-auto rounded-full glass-panel px-3 sm:px-4 h-14 border-white/10">
        {/* Brand */}
        <button
          onClick={onBrandClick}
          className="flex items-center gap-2.5 shrink-0 group text-left"
          title="Scroll to Hero"
        >
          <div className="w-8 h-8 rounded-full bg-[#b4ff39] text-[#040608] flex items-center justify-center shadow-[0_0_20px_rgba(180,255,57,0.45)] transition-transform group-hover:rotate-45 duration-500">
            <Snowflake className="w-4 h-4" />
          </div>
          <div className="hidden sm:block">
            <div className="font-display font-bold tracking-tight text-white text-sm leading-none flex items-center gap-1.5">
              SHEETSETU
              <span className="w-1.5 h-1.5 rounded-full bg-[#38f9d7] animate-pulse" />
            </div>
            <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-slate-400 mt-0.5 flex items-center gap-1.5">
              <span>{wsConnected ? 'WS LIVE' : 'SYNCING'}</span>
              <span className="text-white/25">/</span>
              <span className={isStressed ? 'text-[#ff9f1c]' : 'text-slate-500'}>
                {isStressed ? 'STRESS TEST' : 'AGRA NODE'}
              </span>
            </div>
          </div>
        </button>

        {/* Center Floating Navigation Pill */}
        <nav className="hidden md:flex items-center gap-1 bg-black/45 p-1 rounded-full border border-white/10">
          {tabs.map((t) => {
            const active = activeTab === t.key
            return (
              <button
                key={t.key}
                onClick={() => onTabChange(t.key)}
                className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-grotesk font-semibold whitespace-nowrap transition-all duration-300 ${
                  active
                    ? 'bg-white text-[#040608] shadow-[0_0_22px_rgba(255,255,255,0.28)]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.icon}
                <span className="hidden lg:inline">{t.label}</span>
                <span className="lg:hidden">{t.shortLabel}</span>
                {t.badge !== undefined && (
                  <span
                    className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                      active ? 'bg-[#ff3b30] text-white' : 'bg-[#ff3b30]/20 text-[#ff6961] border border-[#ff3b30]/40'
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        {/* Right Chaos Simulator Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <MagneticButton
            strength={0.18}
            disabled={busySim}
            onClick={onSimulateOutage}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] font-mono font-semibold uppercase tracking-wide border whitespace-nowrap transition ${
              scenario.outage_hours > 0
                ? 'bg-[#ff9f1c]/25 border-[#ff9f1c]/70 text-[#ffd28a] shadow-[0_0_20px_rgba(255,159,28,0.3)]'
                : 'bg-white/5 border-white/15 text-slate-200 hover:border-[#ff9f1c]/60 hover:text-[#ffd28a]'
            } disabled:opacity-50`}
            title="Simulate 8h UPPCL power outage @ 44°C"
          >
            <Zap className="w-3 h-3 text-[#ff9f1c] shrink-0" />
            <span>8h Outage</span>
          </MagneticButton>

          <MagneticButton
            strength={0.18}
            disabled={busySim}
            onClick={onSimulateCrash}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] font-mono font-semibold uppercase tracking-wide border whitespace-nowrap transition ${
              scenario.mandi_crash_pct > 0
                ? 'bg-[#ff3b30]/25 border-[#ff3b30]/70 text-[#ffb3ae] shadow-[0_0_20px_rgba(255,59,48,0.3)]'
                : 'bg-white/5 border-white/15 text-slate-200 hover:border-[#ff3b30]/60 hover:text-[#ffb3ae]'
            } disabled:opacity-50`}
            title="Simulate 30% UP mandi price crash"
          >
            <TrendingDown className="w-3 h-3 text-[#ff3b30] shrink-0" />
            <span>-30%</span>
          </MagneticButton>

          {isStressed && (
            <button
              disabled={busySim}
              onClick={onReset}
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/20 transition"
              title="Reset baseline simulation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Mobile Bottom-row pill strip */}
      <div className="md:hidden mt-2 flex items-center justify-center gap-1 pointer-events-auto">
        <div className="flex items-center gap-1 glass-panel p-1 rounded-full border-white/10 overflow-x-auto max-w-full">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => onTabChange(t.key)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-grotesk font-semibold whitespace-nowrap ${
                activeTab === t.key ? 'bg-white text-[#040608]' : 'text-slate-400'
              }`}
            >
              {t.icon}
              <span>{t.shortLabel}</span>
            </button>
          ))}
        </div>
      </div>
    </header>
  )
}
