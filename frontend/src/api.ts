import {
  AdminOverviewPayload,
  AdminUserRecord,
  AuditLog,
  B2BOrder,
  CmsItem,
  ContactInquiry,
  ContactReceipt,
  DashboardPayload,
  DispatchLog,
  FarmerAdvisory,
  Lot,
  MapLocation,
  MarketForecast,
  NotificationItem,
  SampleCrate,
  ScanResult,
  ScenarioState,
  SearchResults,
  User,
  UserActivityPayload,
  UserPreferences,
} from './types'

const TOKEN_KEY = 'sheetsetu_token'

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // ignore
  }
}

const inflight = new Map<string, Promise<unknown>>()
const responseCache = new Map<string, { data: unknown; expiresAt: number }>()

export function invalidateApiCache(prefix?: string): void {
  if (!prefix) {
    responseCache.clear()
    return
  }
  for (const key of Array.from(responseCache.keys())) {
    if (key.startsWith(prefix)) responseCache.delete(key)
  }
}

async function req<T>(url: string, init: RequestInit = {}, cacheTtlMs = 0): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase()
  const token = getStoredToken()
  const cacheKey = `${method}:${url}:${token ? 'auth' : 'anon'}`

  if (method === 'GET' && cacheTtlMs > 0) {
    const hit = responseCache.get(cacheKey)
    if (hit && hit.expiresAt > Date.now()) {
      return hit.data as T
    }
  }

  if (method === 'GET' && !init.signal) {
    const existing = inflight.get(cacheKey)
    if (existing) return existing as Promise<T>
  }

  const exec = (async (): Promise<T> => {
    const headers = new Headers(init.headers)
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`)
    }
    const hasAbort = typeof AbortController !== 'undefined' && !init.signal
    const ctrl = hasAbort ? new AbortController() : null
    const timer = ctrl ? window.setTimeout(() => ctrl.abort(), 45000) : undefined
    let res: Response
    try {
      res = await fetch(url, { ...init, headers, signal: init.signal ?? ctrl?.signal })
    } finally {
      if (timer !== undefined) window.clearTimeout(timer)
    }
    if (!res.ok) {
      let msg = `HTTP ${res.status}`
      try {
        const data = await res.json()
        if (data?.detail) msg = String(data.detail)
      } catch {
        const text = await res.text()
        if (text) msg = text
      }
      throw new Error(msg)
    }
    const parsed = (await res.json()) as T
    if (method === 'GET' && cacheTtlMs > 0) {
      responseCache.set(cacheKey, { data: parsed, expiresAt: Date.now() + cacheTtlMs })
    }
    return parsed
  })()

  if (method === 'GET' && !init.signal) {
    inflight.set(cacheKey, exec)
    try {
      return await exec
    } finally {
      inflight.delete(cacheKey)
    }
  }
  return exec
}

export const api = {
  dashboard: () => req<DashboardPayload>('/api/dashboard'),
  lotDetail: (lotId: string) =>
    req<{ lot: Lot; advisory: FarmerAdvisory; scenario: ScenarioState }>(`/api/lots/${encodeURIComponent(lotId)}`),
  search: (q: string) => req<SearchResults>(`/api/search?q=${encodeURIComponent(q)}`),
  metrics: () => req<Record<string, any>>('/api/metrics', {}, 300_000),
  mapLocations: (category?: string) =>
    req<{ locations: MapLocation[]; corridor_origin: [number, number]; scenario: ScenarioState }>(
      category && category !== 'ALL' ? `/api/map/locations?category=${encodeURIComponent(category)}` : '/api/map/locations',
      {},
      30_000,
    ),
  publicContent: (kind?: string) =>
    req<{ items: CmsItem[] }>(kind ? `/api/content?kind=${encodeURIComponent(kind)}` : '/api/content', {}, 120_000),
  forecast: (market: string) => req<MarketForecast>(`/api/forecast/${encodeURIComponent(market)}`, {}, 60_000),
  samples: () => req<SampleCrate[]>('/api/samples', {}, 300_000),
  scanSample: (id: string) => req<ScanResult>(`/api/scan/sample/${encodeURIComponent(id)}`, { method: 'POST' }),
  scanFile: (file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return req<ScanResult>('/api/scan', { method: 'POST', body: fd })
  },
  applyScan: (lotId: string, quality_score: number, grade: string, note: string) => {
    invalidateApiCache('GET:/api/map/locations')
    return req<{ updated_lot: unknown; dashboard: DashboardPayload }>(`/api/lots/${encodeURIComponent(lotId)}/apply-scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quality_score, grade, note }),
    })
  },
  advisory: (lotId: string) => req<FarmerAdvisory>(`/api/advisory/${encodeURIComponent(lotId)}`, {}, 15_000),
  simulateOutage: (outage_hours: number, ambient_temp_c = 44) => {
    invalidateApiCache('GET:/api/map/locations')
    return req<DashboardPayload>('/api/simulate/outage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ outage_hours, ambient_temp_c }),
    })
  },
  simulateCrash: (mandi_crash_pct: number) => {
    invalidateApiCache('GET:/api/forecast/')
    invalidateApiCache('GET:/api/map/locations')
    return req<DashboardPayload>('/api/simulate/crash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mandi_crash_pct }),
    })
  },
  resetSim: () => {
    invalidateApiCache()
    return req<DashboardPayload>('/api/simulate/reset', { method: 'POST' })
  },

  // Auth & User Profile
  register: (payload: { full_name: string; email: string; password: string; sheetgrah_name: string; district: string; phone?: string }) =>
    req<{ token: string; user: User; preferences: UserPreferences }>('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  login: (email: string, password: string) =>
    req<{ token: string; user: User; preferences: UserPreferences }>('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    }),
  demoLogin: () => req<{ token: string; user: User; preferences: UserPreferences }>('/api/auth/demo', { method: 'POST' }),
  me: () => req<{ user: User; preferences: UserPreferences }>('/api/auth/me'),
  logout: () => req<{ status: string }>('/api/auth/logout', { method: 'POST' }),
  updateProfile: (payload: { full_name: string; sheetgrah_name: string; district: string; phone: string }) =>
    req<{ user: User }>('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  savePreferences: (prefs: Omit<UserPreferences, 'updated_at'>) =>
    req<{ preferences: UserPreferences; dashboard: DashboardPayload }>('/api/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(prefs),
    }),

  // User Activity, Bookmarks, Notifications, Dispatch, Contact
  bookmarks: () => req<{ bookmarks: string[]; recent: { lot_id: string; viewed_at: string }[] }>('/api/bookmarks'),
  toggleBookmark: (lotId: string) =>
    req<{ lot_id: string; saved: boolean; bookmarks: string[] }>(`/api/bookmarks/${encodeURIComponent(lotId)}`, { method: 'POST' }),
  notifications: () => req<{ notifications: NotificationItem[]; unread_count: number }>('/api/notifications'),
  markAllRead: (notifId?: number) =>
    req<{ status: string }>(notifId ? `/api/notifications/read?notif_id=${notifId}` : '/api/notifications/read', { method: 'POST' }),
  approveDispatch: (payload: { lot_id: string; action: string; channel: string; qty_qtl: number; expected_net_qtl: number; saved_inr: number }) =>
    req<{ dispatch: DispatchLog; logs: DispatchLog[] }>('/api/dispatch/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  dispatchLogs: () => req<{ logs: DispatchLog[] }>('/api/dispatch/logs'),
  activity: () => req<UserActivityPayload>('/api/activity'),
  submitContact: (payload: { full_name: string; email: string; phone: string; sheetgrah_name: string; district: string; capacity_mt: number; message: string }) =>
    req<ContactReceipt>('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  // STRICT ADMIN RBAC ENDPOINTS
  adminOverview: () => req<AdminOverviewPayload>('/api/admin/overview'),
  adminUsers: () => req<{ users: AdminUserRecord[] }>('/api/admin/users'),
  adminUpdateUser: (userId: string, payload: { role?: 'USER' | 'ADMIN'; status?: 'active' | 'suspended' }) =>
    req<{ user: AdminUserRecord }>(`/api/admin/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  adminContent: () => req<{ items: CmsItem[] }>('/api/admin/content'),
  adminCreateContent: (payload: { title: string; category: string; kind: CmsItem['kind']; status: CmsItem['status']; body: string }) => {
    invalidateApiCache('GET:/api/content')
    return req<{ item: CmsItem }>('/api/admin/content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  },
  adminUpdateContent: (id: number, payload: { title: string; category: string; kind: CmsItem['kind']; status: CmsItem['status']; body: string }) => {
    invalidateApiCache('GET:/api/content')
    return req<{ item: CmsItem }>(`/api/admin/content/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  },
  adminDeleteContent: (id: number) => {
    invalidateApiCache('GET:/api/content')
    return req<{ deleted: boolean }>(`/api/admin/content/${id}`, { method: 'DELETE' })
  },
  adminAnalytics: (rangeDays = 30) => req<any>(`/api/admin/analytics?range_days=${rangeDays}`),
  adminAudit: () => req<{ logs: AuditLog[] }>('/api/admin/audit'),
  adminInquiries: () => req<{ inquiries: ContactInquiry[] }>('/api/admin/inquiries'),
  adminUpdateInquiry: (id: number, status: ContactInquiry['status']) =>
    req<{ status: string; inquiries: ContactInquiry[] }>(`/api/admin/inquiries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }),
  adminSettings: () => req<{ settings: Record<string, string>; db_counts: Record<string, number>; engines: Record<string, boolean> }>('/api/admin/settings'),
  adminSaveSettings: (updates: Record<string, string>) =>
    req<{ settings: Record<string, string> }>('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    }),

  // V4: Live Lot Intake, Emergency Move & B2B Buyer Matching
  createLot: (payload: {
    chamber_id: string
    farmer_name: string
    farmer_phone: string
    block: string
    variety: string
    bags_50kg: number
    days_stored: number
    curing_days: number
    quality_score: number
  }) =>
    req<{ lot: Lot; dashboard: DashboardPayload }>('/api/lots', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  moveLot: (lotId: string, target_chamber_id: string) =>
    req<{ moved_lot: Lot; rsl_delta_days: number; ari_delta: number; dashboard: DashboardPayload }>(
      `/api/lots/${encodeURIComponent(lotId)}/move`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target_chamber_id }),
      },
    ),
  matchB2B: (lot_id: string) =>
    req<{ order: B2BOrder; orders: B2BOrder[] }>('/api/b2b/match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lot_id }),
    }),
  b2bOrders: () => req<{ orders: B2BOrder[] }>('/api/b2b/orders'),
}
