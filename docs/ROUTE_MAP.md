# SheetSetu V2 — Complete Route-to-Button Mapping & RBAC Matrix

Every primary homepage button and navigation item routes to a **distinct, dedicated page** with its own layout, content, and functionality.

## 1. Homepage Button → Unique Destination Audit

| Section | Button / CTA Label | Destination Route | Purpose |
| :--- | :--- | :--- | :--- |
| Navbar Brand | `SHEETSETU` | `/` | Public Introduction Home |
| Navbar Link | `Map` | `/map` | Real Leaflet + OpenStreetMap UP Cold-Chain Map |
| Navbar Link | `Features` | `/features` | Interactive Feature Showcase (6 tabbed pillars) |
| Navbar Link | `Explore` | `/explore` | Searchable & filterable 60-lot catalog |
| Navbar Link | `Pricing` | `/pricing` | Season ROI Calculator & pricing tiers |
| Navbar Link | `About` | `/about` | UP potato crisis story & transparency |
| Navbar Link | `Contact` | `/contact` | 2-step SQLite-persisted pilot request form |
| Navbar Action | `Login` | `/login` | USER & ADMIN authentication |
| Navbar CTA | `Get Started` | `/signup` | New USER registration |
| **Hero Primary** | `Launch Cold-Chain Map` | `/map` | Interactive Agra/UP geospatial network map |
| **Hero Secondary** | `Enter User Workspace` | `/dashboard` | Personal operator SaaS dashboard |
| **Hero Tertiary** | `Explore Features` | `/features` | Deep-dive feature carousel & walkthrough |
| **Story Band** | `Read Mission & Data Honesty` | `/about` | Full crisis context & roadmap |
| **3-Engine Band** | `Inspect AI Benchmarks` | `/technology` | Live `/api/metrics` validation tables & equations |
| **Live Lots Band** | `Browse All 60 Lots` | `/explore` | Search, filter, sort & bookmark catalog |
| **ROI Teaser Band** | `Calculate Your Savings` | `/pricing` | Interactive MT / loss % / price/kg sliders |
| **Support Teaser** | `Visit FAQ & Help` | `/faq` | Dynamic CMS-backed searchable accordions |
| **Final CTA Band** | `Create Free Account` | `/signup` | Operator onboarding |
| **Final Secondary** | `Request Agra Pilot` | `/contact` | Tracked pilot inquiry (`SS-XXXXXX`) |
| **Footer Admin** | `Admin Console` | `/admin` | Separate RBAC-protected Enterprise Control Center |

## 2. User Area Routes (`USER` / `ADMIN` — `UserLayout`)

| Route | Component | Backend API |
| :--- | :--- | :--- |
| `/dashboard` | `DashboardOverviewPage` | `GET /api/dashboard`, `/api/dispatch/logs` |
| `/dashboard/twin` | `DashboardTwinPage` | `GET /api/dashboard`, `/ws/telemetry`, `/api/simulate/*` |
| `/dashboard/scanner` | `DashboardScannerPage` | `POST /api/scan`, `/api/lots/:id/apply-scan` |
| `/dashboard/optimizer` | `DashboardOptimizerPage` | `GET /api/forecast/:market`, HiGHS LP |
| `/activity` | `UserActivityPage` | `GET /api/activity` |
| `/saved` | `DashboardSavedPage` | `GET/POST /api/bookmarks` |
| `/notifications` | `NotificationsPage` | `GET /api/notifications`, `POST /api/notifications/read` |
| `/profile` | `DashboardProfilePage` | `PUT /api/profile` (**401 if unauth**) |
| `/settings` | `DashboardSettingsPage` | `PUT /api/preferences` (**401 if unauth**) |

## 3. Admin Area Routes (`ADMIN` ONLY — `AdminLayout` Steel-Blue Enterprise Theme)

| Route | Component | Server-Side RBAC Endpoint |
| :--- | :--- | :--- |
| `/admin` | `AdminOverviewPage` | `GET /api/admin/overview` (**401/403**) |
| `/admin/users` | `AdminUsersPage` | `GET /api/admin/users`, `PATCH /api/admin/users/:id` (**401/403**) |
| `/admin/content` | `AdminContentPage` | `GET/POST/PUT/DELETE /api/admin/content` (**401/403**) |
| `/admin/analytics` | `AdminAnalyticsPage` | `GET /api/admin/analytics` (**401/403**) |
| `/admin/audit` | `AdminAuditPage` | `GET /api/admin/audit`, `/api/admin/inquiries` (**401/403**) |
| `/admin/settings` | `AdminSettingsPage` | `GET/PUT /api/admin/settings` (**401/403**) |
