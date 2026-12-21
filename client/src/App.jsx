import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect } from 'react'

import LandingPage        from './pages/LandingPage'
import Login              from './pages/Login'
import Register           from './pages/Register'
import VerifyEmail        from './pages/VerifyEmail'
import ForgotPassword     from './pages/ForgotPassword'
import ResetPassword      from './pages/ResetPassword'
import ArtistApplyPage    from './pages/ArtistApplyPage'
import UserDashboard      from './pages/UserDashboard'
import ArtistDashboard    from './pages/ArtistDashboard'
import AdminDashboard     from './pages/AdminDashboard'
import DiscoverPage       from './pages/DiscoverPage'
import ArtistsPage        from './pages/ArtistsPage'
import PlansPage          from './pages/PlansPage'
import AboutPage          from './pages/AboutPage'

// ✅ NEW (Stripe pages)
import SubscriptionSuccess from './pages/SubscriptionSuccess'
import SubscriptionCancel  from './pages/SubscriptionCancel'

// ─── Helper: safely read stored user ─────────────────────────
function getUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null')
  } catch {
    return null
  }
}

// ─── ProtectedRoute ───────────────────────────────────────────
function ProtectedRoute({ allowedRole, children }) {
  const user = getUser()

  if (!user) return <Navigate to="/login" replace />

  if (user.role !== allowedRole) {
    if (user.role === 'admin')  return <Navigate to="/admin"  replace />
    if (user.role === 'artist') return <Navigate to="/artist" replace />
    if (user.role === 'user')   return <Navigate to="/home"   replace />
    return <Navigate to="/login" replace />
  }

  return children
}

// ─── AnyAuthRoute ─────────────────────────────────────────────
function AnyAuthRoute({ children }) {
  const user = getUser()
  if (!user) return <Navigate to="/login" replace />
  return children
}

// ─── PublicRoute ──────────────────────────────────────────────
function PublicRoute({ children }) {
  const user = getUser()

  if (!user) return children

  if (user.role === 'admin')  return <Navigate to="/admin"  replace />
  if (user.role === 'artist') return <Navigate to="/artist" replace />
  if (user.role === 'user')   return <Navigate to="/home"   replace />

  return children
}

// ─── Scroll Fix ───────────────────────────────────────────────
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])
  return null
}

// ─── App ──────────────────────────────────────────────────────
export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>

        {/* ── Public (redirect if logged in) ── */}
        <Route path="/"         element={<PublicRoute><LandingPage /></PublicRoute>} />
        <Route path="/login"    element={<PublicRoute><LandingPage scene="login"><Login /></LandingPage></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><LandingPage scene="register"><Register /></LandingPage></PublicRoute>} />
        <Route path="/forgot-password" element={<PublicRoute><LandingPage scene="halo"><ForgotPassword /></LandingPage></PublicRoute>} />
        <Route path="/reset-password/:token" element={<PublicRoute><LandingPage scene="halo"><ResetPassword /></LandingPage></PublicRoute>} />

        {/* Verification links also work for users who have already signed in. */}
        <Route path="/verify-email/:token" element={<VerifyEmail />} />

        {/* ── Auth required ── */}
        <Route path="/artist/apply" element={<AnyAuthRoute><ArtistApplyPage /></AnyAuthRoute>} />

        {/* ── Protected dashboards ── */}
        <Route path="/home"   element={<ProtectedRoute allowedRole="user"><UserDashboard /></ProtectedRoute>} />
        <Route path="/artist" element={<ProtectedRoute allowedRole="artist"><ArtistDashboard /></ProtectedRoute>} />
        <Route path="/admin"  element={<ProtectedRoute allowedRole="admin"><AdminDashboard /></ProtectedRoute>} />

        {/* ✅ Stripe redirect routes */}
        <Route path="/subscription/success" element={<SubscriptionSuccess />} />
        <Route path="/subscription/cancel"  element={<SubscriptionCancel />} />

        {/* ── Public pages ── */}
        <Route path="/discover" element={<DiscoverPage />} />
        <Route path="/artists"  element={<ArtistsPage />} />
        <Route path="/plans"    element={<PlansPage />} />
        <Route path="/about"    element={<AboutPage />} />

        {/* ── Catch-all ── */}
        <Route path="*" element={<Navigate to="/" replace />} />

      </Routes>
    </BrowserRouter>
  )
}