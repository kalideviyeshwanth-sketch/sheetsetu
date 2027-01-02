import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AppProvider } from './context/AppContext'
import { CommandPalette } from './components/CommandPalette'
import { ToastStack } from './components/ToastStack'
import { ErrorBoundary } from './components/ErrorBoundary'
import { MarketingLayout } from './layouts/MarketingLayout'
import { HomePage } from './pages/HomePage'

// Lazy-load layouts & every non-home route so initial "/" skips Recharts (421 KB), Leaflet (146 KB) & admin code
const DashboardLayout = lazy(() => import('./layouts/DashboardLayout').then((m) => ({ default: m.DashboardLayout })))
const AdminLayout = lazy(() => import('./layouts/AdminLayout').then((m) => ({ default: m.AdminLayout })))

const MapPage = lazy(() => import('./pages/MapPage').then((m) => ({ default: m.MapPage })))
const FeaturesPage = lazy(() => import('./pages/FeaturesPage').then((m) => ({ default: m.FeaturesPage })))
const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })))
const TechnologyPage = lazy(() => import('./pages/TechnologyPage').then((m) => ({ default: m.TechnologyPage })))
const ExplorePage = lazy(() => import('./pages/ExplorePage').then((m) => ({ default: m.ExplorePage })))
const LotDetailPage = lazy(() => import('./pages/LotDetailPage').then((m) => ({ default: m.LotDetailPage })))
const PricingPage = lazy(() => import('./pages/PricingPage').then((m) => ({ default: m.PricingPage })))
const FaqPage = lazy(() => import('./pages/FaqPage').then((m) => ({ default: m.FaqPage })))
const ContactPage = lazy(() => import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })))
const LoginPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.LoginPage })))
const SignupPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.SignupPage })))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })))
const UserActivityPage = lazy(() => import('./pages/UserExtrasPages').then((m) => ({ default: m.UserActivityPage })))
const NotificationsPage = lazy(() => import('./pages/UserExtrasPages').then((m) => ({ default: m.NotificationsPage })))

const DashboardOverviewPage = lazy(() => import('./pages/DashboardPages').then((m) => ({ default: m.DashboardOverviewPage })))
const DashboardTwinPage = lazy(() => import('./pages/DashboardPages').then((m) => ({ default: m.DashboardTwinPage })))
const DashboardScannerPage = lazy(() => import('./pages/DashboardPages').then((m) => ({ default: m.DashboardScannerPage })))
const DashboardOptimizerPage = lazy(() => import('./pages/DashboardPages').then((m) => ({ default: m.DashboardOptimizerPage })))
const DashboardAlertsPage = lazy(() => import('./pages/DashboardPages').then((m) => ({ default: m.DashboardAlertsPage })))
const DashboardSavedPage = lazy(() => import('./pages/DashboardPages').then((m) => ({ default: m.DashboardSavedPage })))
const DashboardProfilePage = lazy(() => import('./pages/DashboardPages').then((m) => ({ default: m.DashboardProfilePage })))
const DashboardSettingsPage = lazy(() => import('./pages/DashboardPages').then((m) => ({ default: m.DashboardSettingsPage })))

const AdminOverviewPage = lazy(() => import('./pages/AdminPages').then((m) => ({ default: m.AdminOverviewPage })))
const AdminUsersPage = lazy(() => import('./pages/AdminPages').then((m) => ({ default: m.AdminUsersPage })))
const AdminContentPage = lazy(() => import('./pages/AdminPages').then((m) => ({ default: m.AdminContentPage })))
const AdminAnalyticsPage = lazy(() => import('./pages/AdminPages').then((m) => ({ default: m.AdminAnalyticsPage })))
const AdminAuditPage = lazy(() => import('./pages/AdminPages').then((m) => ({ default: m.AdminAuditPage })))
const AdminSettingsPage = lazy(() => import('./pages/AdminPages').then((m) => ({ default: m.AdminSettingsPage })))

function RouteSkeleton() {
  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-10 py-14 space-y-6 animate-pulse" aria-busy="true" aria-label="Loading page">
      <div className="h-3 w-36 rounded bg-white/10" />
      <div className="h-10 w-72 max-w-full rounded bg-white/10" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
        <div className="h-36 rounded-xl bg-white/[0.06] border border-white/10" />
        <div className="h-36 rounded-xl bg-white/[0.06] border border-white/10" />
        <div className="h-36 rounded-xl bg-white/[0.06] border border-white/10" />
      </div>
    </div>
  )
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    try {
      window.scrollTo({ top: 0, behavior: 'auto' })
    } catch {
      window.scrollTo(0, 0)
    }
  }, [pathname])
  return null
}

function MarketingOutlet() {
  return (
    <MarketingLayout>
      <Suspense fallback={<RouteSkeleton />}>
        <Outlet />
      </Suspense>
    </MarketingLayout>
  )
}

function UserOutlet() {
  return (
    <Suspense fallback={<RouteSkeleton />}>
      <DashboardLayout>
        <Suspense fallback={<RouteSkeleton />}>
          <Outlet />
        </Suspense>
      </DashboardLayout>
    </Suspense>
  )
}

function AdminOutlet() {
  return (
    <Suspense fallback={<RouteSkeleton />}>
      <AdminLayout>
        <Suspense fallback={<RouteSkeleton />}>
          <Outlet />
        </Suspense>
      </AdminLayout>
    </Suspense>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            {/* A. Public Introduction, Map & Discovery */}
            <Route element={<MarketingOutlet />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/map" element={<MapPage />} />
              <Route path="/features" element={<FeaturesPage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/lots/:lotId" element={<LotDetailPage />} />
              <Route path="/technology" element={<TechnologyPage />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/faq" element={<FaqPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* B. Separate USER Area */}
            <Route element={<UserOutlet />}>
              <Route path="/dashboard" element={<DashboardOverviewPage />} />
              <Route path="/dashboard/twin" element={<DashboardTwinPage />} />
              <Route path="/dashboard/scanner" element={<DashboardScannerPage />} />
              <Route path="/dashboard/optimizer" element={<DashboardOptimizerPage />} />
              <Route path="/dashboard/alerts" element={<DashboardAlertsPage />} />
              <Route path="/activity" element={<UserActivityPage />} />
              <Route path="/saved" element={<DashboardSavedPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/profile" element={<DashboardProfilePage />} />
              <Route path="/settings" element={<DashboardSettingsPage />} />
              <Route path="/dashboard/saved" element={<Navigate to="/saved" replace />} />
              <Route path="/dashboard/settings" element={<Navigate to="/settings" replace />} />
              <Route path="/dashboard/profile" element={<Navigate to="/profile" replace />} />
            </Route>

            {/* C. Separate ENTERPRISE ADMIN Console */}
            <Route path="/admin" element={<AdminOutlet />}>
              <Route index element={<AdminOverviewPage />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="content" element={<AdminContentPage />} />
              <Route path="analytics" element={<AdminAnalyticsPage />} />
              <Route path="audit" element={<AdminAuditPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>
          </Routes>

          <CommandPalette />
          <ToastStack />
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  )
}
