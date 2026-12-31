import { useEffect } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AppProvider } from './context/AppContext'
import { CommandPalette } from './components/CommandPalette'
import { ToastStack } from './components/ToastStack'
import { ErrorBoundary } from './components/ErrorBoundary'
import { MarketingLayout } from './layouts/MarketingLayout'
import { DashboardLayout } from './layouts/DashboardLayout'
import { AdminLayout } from './layouts/AdminLayout'
import { HomePage } from './pages/HomePage'
import { MapPage } from './pages/MapPage'
import { FeaturesPage } from './pages/FeaturesPage'
import { AboutPage } from './pages/AboutPage'
import { TechnologyPage } from './pages/TechnologyPage'
import { ExplorePage } from './pages/ExplorePage'
import { LotDetailPage } from './pages/LotDetailPage'
import { PricingPage } from './pages/PricingPage'
import { FaqPage } from './pages/FaqPage'
import { ContactPage } from './pages/ContactPage'
import { LoginPage, SignupPage } from './pages/AuthPages'
import { NotFoundPage } from './pages/NotFoundPage'
import { NotificationsPage, UserActivityPage } from './pages/UserExtrasPages'
import {
  DashboardAlertsPage,
  DashboardOptimizerPage,
  DashboardOverviewPage,
  DashboardProfilePage,
  DashboardSavedPage,
  DashboardScannerPage,
  DashboardSettingsPage,
  DashboardTwinPage,
} from './pages/DashboardPages'
import {
  AdminAnalyticsPage,
  AdminAuditPage,
  AdminContentPage,
  AdminOverviewPage,
  AdminSettingsPage,
  AdminUsersPage,
} from './pages/AdminPages'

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
  return <MarketingLayout><Outlet /></MarketingLayout>
}

function UserOutlet() {
  return <DashboardLayout><Outlet /></DashboardLayout>
}

function AdminOutlet() {
  return <AdminLayout><Outlet /></AdminLayout>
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

          {/* B. Separate USER Area (Obsidian × Bio-Phosphor Workspace) */}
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
            {/* Legacy path redirects */}
            <Route path="/dashboard/saved" element={<Navigate to="/saved" replace />} />
            <Route path="/dashboard/settings" element={<Navigate to="/settings" replace />} />
            <Route path="/dashboard/profile" element={<Navigate to="/profile" replace />} />
          </Route>

          {/* C. Separate ENTERPRISE ADMIN Console (Steel-Slate / Cobalt + Server RBAC) */}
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
