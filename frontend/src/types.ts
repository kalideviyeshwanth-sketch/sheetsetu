export type RiskStatus = 'HEALTHY' | 'WATCH' | 'CRITICAL'

export interface ScenarioState {
  outage_hours: number
  ambient_temp_c: number
  mandi_crash_pct: number
  risk_aversion: number
  active_scenario: string
}

export interface KPIs {
  total_lots: number
  total_mt: number
  total_saved_vs_fifo_inr: number
  at_risk_value_inr: number
  avg_rsl_days: number
  critical_lots: number
  watch_lots: number
  healthy_lots: number
}

export interface Chamber {
  chamber_id: string
  name: string
  zone: string
  capacity_mt: number
  target_temp_c: number
  base_temp_c: number
  live_temp_c: number
  live_rh_pct: number
  live_co2_ppm: number
  thermal_rise_c: number
  door_events_day: number
  lot_count: number
  total_qtl: number
  avg_rsl_days: number
  avg_ari_score: number
  critical_lots: number
  watch_lots: number
  saved_inr: number
  status: RiskStatus
}

export interface Allocation {
  action: string
  channel: string
  horizon_days: number
  qty_qtl: number
  share_pct: number
  net_inr_qtl: number
  risk_adj_inr_qtl: number
}

export interface RouteOption {
  id: string
  action: string
  channel: string
  horizon_days: number
  gross_price_qtl: number
  p10_net_qtl: number
  expected_net_qtl: number
  p90_net_qtl: number
  freight_qtl: number
  extra_rent_qtl: number
  risk_adj_net_qtl: number
  feasible: boolean
}

export interface Lot {
  lot_id: string
  chamber_id: string
  chamber_name: string
  slot_row: number
  slot_col: number
  farmer_name: string
  farmer_phone: string
  block: string
  variety: string
  qty_qtl: number
  bags_50kg: number
  days_stored: number
  curing_days: number
  outage_hours_cum: number
  quality_score: number
  grade: string
  last_scan_note?: string
  live_temp_c: number
  live_rh_pct: number
  rsl_days: number
  shrinkage_pct: number
  sugar_spike_risk: number
  outage_survival_hours: number
  q10_thermal_dose: number
  vpd_kpa: number
  break_even_qtl: number
  accrued_rent_qtl: number
  cultivation_cost_qtl: number
  grade_multiplier: number
  best_action: string
  best_channel: string
  expected_net_qtl: number
  fifo_net_qtl: number
  gain_vs_fifo_inr: number
  ari_score: number
  status: RiskStatus
  salvage_deadline_days: number
  allocations: Allocation[]
  route_table: RouteOption[]
  hold_options: RouteOption[]
}

export interface ForecastPoint {
  horizon_days: number
  label: string
  p10: number
  p50: number
  p90: number
}

export interface MarketForecast {
  market: string
  as_of: string
  spot_qtl: number
  crash_pct_applied: number
  forecast: ForecastPoint[]
  history_90d?: { date: string; price_qtl: number; arrivals_mt: number }[]
}

export interface MandiSummary {
  market: string
  dist_km: number
  lat: number
  lon: number
  spot_qtl: number
  p50_60d: number
  p50_90d: number
}

export interface DashboardPayload {
  scenario: ScenarioState
  kpis: KPIs
  chambers: Chamber[]
  lots: Lot[]
  fefo_queue: Lot[]
  mandis: MandiSummary[]
  forecasts: Record<string, MarketForecast>
}

export interface SampleCrate {
  id: string
  title: string
  description: string
  url: string
}

export interface ScanResult {
  source: string
  tubers_detected: number
  defect_tubers_flagged: number
  quality_score: number
  grade: string
  price_multiplier: number
  greening_pct: number
  rot_bruise_pct: number
  sprout_count: number
  sprout_risk_pct: number
  mean_diameter_mm: number
  size_uniformity_pct: number
  size_distribution: { bucket: string; count: number }[]
  recommendation: string
  engine_note: string
  annotated_image_b64: string
}

export interface FarmerAdvisory {
  lot_id: string
  farmer_name: string
  farmer_phone: string
  block: string
  urgency: RiskStatus
  hindi_text: string
  english_text: string
  whatsapp_preview: string
  estimated_gain_inr: number
  tts_lang: string
}

export interface TelemetryTick {
  scenario: string
  readings: { chamber_id: string; temp_c: number; rh_pct: number; co2_ppm: number }[]
}

export interface User {
  user_id: string
  full_name: string
  email: string
  role: string
  sheetgrah_name: string
  district: string
  phone: string
  created_at: string
}

export interface UserPreferences {
  theme: 'dark' | 'light'
  default_mandi: string
  risk_aversion: number
  alert_ari_threshold: number
  whatsapp_auto_draft: boolean
  email_digest: boolean
  updated_at?: string
}

export interface NotificationItem {
  id: number
  severity: 'info' | 'warning' | 'critical'
  title: string
  message: string
  lot_id?: string | null
  is_read: boolean
  created_at: string
}

export interface DispatchLog {
  id: number
  lot_id: string
  action: string
  channel: string
  qty_qtl: number
  expected_net_qtl: number
  saved_inr: number
  status: string
  created_at: string
}

export interface ContactReceipt {
  ref_code: string
  created_at: string
  status: string
}

export interface SearchResults {
  lots: Lot[]
  mandis: MandiSummary[]
  chambers: Chamber[]
}

export interface MapLocation {
  loc_id: string
  name: string
  category: 'Cold Storage' | 'APMC Mandi' | 'B2B Processor'
  district: string
  lat: number
  lon: number
  capacity_mt: number
  status: string
  chamber_ref?: string | null
  phone: string
  notes: string
  live_temp_c?: number
  live_rh_pct?: number
  avg_rsl_days?: number
  avg_ari_score?: number
  critical_lots?: number
  live_status?: string
  spot_qtl?: number
  p50_60d?: number
  dist_km?: number
}

export interface CmsItem {
  id: number
  title: string
  category: string
  kind: 'FAQ' | 'Article' | 'Bulletin'
  status: 'published' | 'draft'
  body: string
  author_email: string
  updated_at: string
}

export interface AuditLog {
  id: number
  actor_id: string
  actor_email: string
  action: string
  target_type: string
  target_id: string
  details: string
  created_at: string
}

export interface ContactInquiry {
  id: number
  ref_code: string
  full_name: string
  email: string
  phone: string
  sheetgrah_name: string
  district: string
  capacity_mt: number
  message: string
  status: 'new' | 'contacted' | 'pilot_scheduled' | 'closed'
  created_at: string
}

export interface AdminUserRecord extends User {
  status: 'active' | 'suspended'
}

export interface AdminOverviewPayload {
  admin: User
  stats: {
    total_users: number
    active_users: number
    suspended_users: number
    admin_users: number
    open_inquiries: number
    published_content: number
    draft_content: number
    audit_events: number
    dispatches_approved: number
    total_mt: number
    critical_lots: number
    total_saved_inr: number
  }
  db_counts: Record<string, number>
  system_status: string
  recent_audits: AuditLog[]
  recent_inquiries: ContactInquiry[]
  scenario: ScenarioState
}

export interface UserActivityPayload {
  dispatches: DispatchLog[]
  recent_views: { lot_id: string; viewed_at: string }[]
  notifications: NotificationItem[]
  bookmarks_count: number
}

export interface B2BOrder {
  id: number
  po_code: string
  lot_id: string
  buyer_name: string
  buyer_district: string
  qty_qtl: number
  price_qtl: number
  total_value_inr: number
  reason: string
  status: string
  created_at: string
}
