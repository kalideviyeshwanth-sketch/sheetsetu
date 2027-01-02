import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, getStoredToken, setStoredToken } from '../api'
import { DashboardPayload, DispatchLog, NotificationItem, TelemetryTick, User, UserPreferences } from '../types'

const DASH_CACHE_KEY = 'sheetsetu_dash_snapshot_v1'
const DASH_CACHE_TTL_MS = 10 * 60 * 1000

function loadCachedDashboard(): DashboardPayload | null {
  try {
    const raw = sessionStorage.getItem(DASH_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { ts: number; payload: DashboardPayload }
    if (!parsed?.payload?.lots || Date.now() - parsed.ts > DASH_CACHE_TTL_MS) return null
    return parsed.payload
  } catch {
    return null
  }
}

function saveCachedDashboard(payload: DashboardPayload): void {
  try {
    sessionStorage.setItem(DASH_CACHE_KEY, JSON.stringify({ ts: Date.now(), payload }))
  } catch {
    // quota full or disabled — non-fatal
  }
}

export interface ToastItem {
  id: number
  kind: 'success' | 'info' | 'warning' | 'error'
  text: string
}

interface TelemetryCtx {
  wsConnected: boolean
  liveTick: TelemetryTick | null
}

const TelemetryContext = createContext<TelemetryCtx>({ wsConnected: false, liveTick: null })

interface AppCtx {
  data: DashboardPayload | null
  error: string | null
  loading: boolean
  busySim: boolean
  user: User | null
  preferences: UserPreferences
  authReady: boolean
  bookmarks: string[]
  recentViews: { lot_id: string; viewed_at: string }[]
  notifications: NotificationItem[]
  unreadCount: number
  dispatchLogs: DispatchLog[]
  commandOpen: boolean
  setCommandOpen: (v: boolean) => void
  theme: 'dark' | 'light'
  toggleTheme: () => void
  refreshDashboard: () => Promise<void>
  setDashboardData: (d: DashboardPayload) => void
  runOutage: (hours?: number, ambient?: number) => Promise<void>
  runCrash: (pct?: number) => Promise<void>
  resetSim: () => Promise<void>
  toggleBookmark: (lotId: string) => Promise<void>
  refreshNotifications: () => Promise<void>
  markNotifsRead: () => Promise<void>
  refreshDispatchLogs: () => Promise<void>
  approveDispatch: (lotId: string) => Promise<void>
  loginWithToken: (token: string, u: User, prefs: UserPreferences) => Promise<void>
  signInDemo: () => Promise<void>
  logout: () => Promise<void>
  setUser: (u: User) => void
  savePreferences: (p: Omit<UserPreferences, 'updated_at'>) => Promise<void>
  toast: (kind: ToastItem['kind'], text: string) => void
  toasts: ToastItem[]
  dismissToast: (id: number) => void
}

const DEFAULT_PREFS: UserPreferences = {
  theme: 'dark',
  default_mandi: 'Kanpur',
  risk_aversion: 0.35,
  alert_ari_threshold: 70,
  whatsapp_auto_draft: true,
  email_digest: true,
}

const AppContext = createContext<AppCtx | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [initialSnap] = useState<DashboardPayload | null>(() => loadCachedDashboard())
  const [data, setData] = useState<DashboardPayload | null>(initialSnap)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(!initialSnap)
  const [busySim, setBusySim] = useState(false)
  const [wsConnected, setWsConnected] = useState(false)
  const [liveTick, setLiveTick] = useState<TelemetryTick | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFS)
  const [authReady, setAuthReady] = useState(false)
  const [bookmarks, setBookmarks] = useState<string[]>([])
  const [recentViews, setRecentViews] = useState<{ lot_id: string; viewed_at: string }[]>([])
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [dispatchLogs, setDispatchLogs] = useState<DispatchLog[]>([])
  const [commandOpen, setCommandOpen] = useState(false)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('sheetsetu_theme') === 'light' ? 'light' : 'dark'
    } catch {
      return 'dark'
    }
  })

  const toast = useCallback((kind: ToastItem['kind'], text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000)
    setToasts((prev) => [...prev.slice(-3), { id, kind, text }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3800)
  }, [])

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement
    if (theme === 'light') {
      root.classList.add('light-mode')
      root.classList.remove('dark')
    } else {
      root.classList.remove('light-mode')
      root.classList.add('dark')
    }
    try {
      localStorage.setItem('sheetsetu_theme', theme)
    } catch {
      // ignore
    }
  }, [theme])

  // Global Cmd/Ctrl + K command search shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandOpen((o) => !o)
      } else if (e.key === 'Escape') {
        setCommandOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await api.notifications()
      setNotifications(res.notifications)
      setUnreadCount(res.unread_count)
    } catch {
      // non-fatal
    }
  }, [])

  const refreshBookmarks = useCallback(async () => {
    try {
      const res = await api.bookmarks()
      setBookmarks(res.bookmarks)
      setRecentViews(res.recent)
    } catch {
      // non-fatal
    }
  }, [])

  const refreshDispatchLogs = useCallback(async () => {
    try {
      const res = await api.dispatchLogs()
      setDispatchLogs(res.logs)
    } catch {
      // non-fatal
    }
  }, [])

  const refreshDashboard = useCallback(async () => {
    setLoading((prev) => prev)
    const delays = [0, 1500, 3000, 5000]
    let lastErr: unknown = null
    for (let i = 0; i < delays.length; i++) {
      if (delays[i] > 0) {
        await new Promise((r) => window.setTimeout(r, delays[i]))
      }
      try {
        const res = await api.dashboard()
        setData(res)
        saveCachedDashboard(res)
        setError(null)
        setLoading(false)
        return
      } catch (err: any) {
        lastErr = err
      }
    }
    setError((lastErr as any)?.message ?? 'Unable to reach live backend. Tap Retry to reconnect.')
    setLoading(false)
  }, [])

  // Initial bootstrap: run dashboard in parallel with auth check for faster mobile load
  useEffect(() => {
    const boot = async () => {
      const dashPromise = refreshDashboard()
      const tok = getStoredToken()
      if (tok) {
        try {
          const res = await api.me()
          setUser(res.user)
          setPreferences(res.preferences)
          setTheme(res.preferences.theme)
        } catch {
          setStoredToken(null)
        }
      }
      setAuthReady(true)
      await Promise.all([dashPromise, refreshBookmarks(), refreshNotifications(), refreshDispatchLogs()])
    }
    boot()
  }, [refreshDashboard, refreshBookmarks, refreshNotifications, refreshDispatchLogs])

  // Live WebSocket telemetry stream (isolated context + pauses when tab is hidden to save battery & CPU)
  useEffect(() => {
    if (typeof WebSocket === 'undefined') return
    const envWsBase = (import.meta.env.VITE_WS_BASE as string | undefined)?.replace(/\/+$/, '')
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = envWsBase ? `${envWsBase}/ws/telemetry` : `${proto}//${window.location.host}/ws/telemetry`
    let ws: WebSocket | null = null
    let timer: number | undefined
    let disposed = false
    let attempts = 0

    const closeWs = () => {
      if (timer) window.clearTimeout(timer)
      timer = undefined
      if (ws) {
        const old = ws
        ws = null
        try {
          old.onclose = null
          old.close()
        } catch {
          // ignore
        }
      }
      setWsConnected(false)
    }

    const scheduleReconnect = () => {
      if (disposed || document.hidden || attempts >= 8) return
      const waitMs = Math.min(15000, 3500 * Math.pow(1.4, attempts))
      attempts += 1
      timer = window.setTimeout(connect, waitMs)
    }

    const connect = () => {
      if (disposed || document.hidden || ws) return
      try {
        ws = new WebSocket(wsUrl)
      } catch {
        setWsConnected(false)
        scheduleReconnect()
        return
      }
      ws.onopen = () => {
        attempts = 0
        setWsConnected(true)
      }
      ws.onmessage = (ev) => {
        try {
          setLiveTick(JSON.parse(ev.data) as TelemetryTick)
        } catch {
          // ignore
        }
      }
      ws.onerror = () => {
        setWsConnected(false)
      }
      ws.onclose = () => {
        ws = null
        setWsConnected(false)
        scheduleReconnect()
      }
    }

    const onVisibility = () => {
      if (document.hidden) {
        closeWs()
      } else {
        attempts = 0
        connect()
      }
    }

    document.addEventListener('visibilitychange', onVisibility)
    connect()
    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', onVisibility)
      closeWs()
    }
  }, [])

  const runOutage = useCallback(
    async (hours = 8, ambient = 44) => {
      setBusySim(true)
      try {
        const next = await api.simulateOutage(hours, ambient)
        setData(next)
        await refreshNotifications()
        toast('warning', `Simulated ${hours}h outage @ ${ambient}°C — avg RSL now ${next.kpis.avg_rsl_days}d`)
      } catch (err: any) {
        toast('error', err?.message ?? 'Outage simulation failed')
      } finally {
        setBusySim(false)
      }
    },
    [refreshNotifications, toast],
  )

  const runCrash = useCallback(
    async (pct = 30) => {
      setBusySim(true)
      try {
        const next = await api.simulateCrash(pct)
        setData(next)
        await refreshNotifications()
        toast('error', `Simulated -${pct}% mandi crash — ${next.kpis.critical_lots} critical lots flagged`)
      } catch (err: any) {
        toast('error', err?.message ?? 'Crash simulation failed')
      } finally {
        setBusySim(false)
      }
    },
    [refreshNotifications, toast],
  )

  const resetSim = useCallback(async () => {
    setBusySim(true)
    try {
      const next = await api.resetSim()
      setData(next)
      await refreshNotifications()
      toast('success', 'Baseline Agra sheetgrah simulation restored.')
    } catch (err: any) {
      toast('error', err?.message ?? 'Failed to reset simulation')
    } finally {
      setBusySim(false)
    }
  }, [refreshNotifications, toast])

  const toggleBookmark = useCallback(
    async (lotId: string) => {
      try {
        const res = await api.toggleBookmark(lotId)
        setBookmarks(res.bookmarks)
        toast('info', res.saved ? `Saved ${lotId} to your watchlist.` : `Removed ${lotId} from saved lots.`)
      } catch (err: any) {
        toast('error', err?.message ?? 'Failed to update bookmark')
      }
    },
    [toast],
  )

  const markNotifsRead = useCallback(async () => {
    try {
      await api.markAllRead()
      await refreshNotifications()
      toast('info', 'All notifications marked read.')
    } catch (err: any) {
      toast('error', err?.message ?? 'Failed to mark notifications read')
    }
  }, [refreshNotifications, toast])

  const approveDispatch = useCallback(
    async (lotId: string) => {
      const lot = data?.lots.find((l) => l.lot_id === lotId)
      if (!lot) return
      try {
        const res = await api.approveDispatch({
          lot_id: lot.lot_id,
          action: lot.best_action,
          channel: lot.best_channel,
          qty_qtl: lot.qty_qtl,
          expected_net_qtl: lot.expected_net_qtl,
          saved_inr: lot.gain_vs_fifo_inr,
        })
        setDispatchLogs(res.logs)
        await refreshNotifications()
        toast('success', `Dispatch approved: ${lot.lot_id} → ${lot.best_channel}`)
      } catch (err: any) {
        toast('error', err?.message ?? 'Failed to approve dispatch')
      }
    },
    [data, refreshNotifications, toast],
  )

  const loginWithToken = useCallback(
    async (token: string, u: User, prefs: UserPreferences) => {
      setStoredToken(token)
      setUser(u)
      setPreferences(prefs)
      setTheme(prefs.theme)
      await Promise.all([refreshDashboard(), refreshBookmarks(), refreshNotifications(), refreshDispatchLogs()])
    },
    [refreshDashboard, refreshBookmarks, refreshNotifications, refreshDispatchLogs],
  )

  const signInDemo = useCallback(async () => {
    const res = await api.demoLogin()
    await loginWithToken(res.token, res.user, res.preferences)
    toast('success', `Signed in as ${res.user.full_name} (Demo Operator).`)
  }, [loginWithToken, toast])

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } catch {
      // ignore
    }
    setStoredToken(null)
    setUser(null)
    setPreferences(DEFAULT_PREFS)
    setBookmarks([])
    setRecentViews([])
    toast('info', 'Signed out cleanly.')
    void refreshDashboard()
  }, [toast, refreshDashboard])

  const savePreferences = useCallback(
    async (prefs: Omit<UserPreferences, 'updated_at'>) => {
      try {
        const res = await api.savePreferences(prefs)
        setPreferences(res.preferences)
        setTheme(res.preferences.theme)
        setData(res.dashboard)
        toast('success', 'Preferences saved & LP risk aversion λ updated live!')
      } catch (err: any) {
        toast('error', err?.message ?? 'Failed to save preferences')
        throw err
      }
    },
    [toast],
  )

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }, [])

  const setDashboardData = useCallback((d: DashboardPayload) => {
    setData(d)
    saveCachedDashboard(d)
  }, [])

  const appValue = useMemo<AppCtx>(
    () => ({
      data,
      error,
      loading,
      busySim,
      user,
      preferences,
      authReady,
      bookmarks,
      recentViews,
      notifications,
      unreadCount,
      dispatchLogs,
      commandOpen,
      setCommandOpen,
      theme,
      toggleTheme,
      refreshDashboard,
      setDashboardData,
      runOutage,
      runCrash,
      resetSim,
      toggleBookmark,
      refreshNotifications,
      markNotifsRead,
      refreshDispatchLogs,
      approveDispatch,
      loginWithToken,
      signInDemo,
      logout,
      setUser,
      savePreferences,
      toast,
      toasts,
      dismissToast,
    }),
    [
      data, error, loading, busySim, user, preferences, authReady, bookmarks,
      recentViews, notifications, unreadCount, dispatchLogs, commandOpen, theme,
      toggleTheme, refreshDashboard, setDashboardData, runOutage, runCrash, resetSim,
      toggleBookmark, refreshNotifications, markNotifsRead, refreshDispatchLogs,
      approveDispatch, loginWithToken, signInDemo, logout, savePreferences, toast,
      toasts, dismissToast,
    ],
  )

  const telemetryValue = useMemo<TelemetryCtx>(
    () => ({ wsConnected, liveTick }),
    [wsConnected, liveTick],
  )

  return (
    <AppContext.Provider value={appValue}>
      <TelemetryContext.Provider value={telemetryValue}>
        {children}
      </TelemetryContext.Provider>
    </AppContext.Provider>
  )
}

export function useApp(): AppCtx {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}

export function useTelemetry(): TelemetryCtx {
  return useContext(TelemetryContext)
}
