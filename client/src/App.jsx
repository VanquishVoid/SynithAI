import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect } from 'react'

import LandingPage      from './pages/LandingPage'
import Login            from './pages/Login'
import Register         from './pages/Register'
import ArtistApplyPage  from './pages/ArtistApplyPage'
import UserDashboard    from './pages/UserDashboard'
import ArtistDashboard  from './pages/ArtistDashboard'
import AdminDashboard   from './pages/AdminDashboard'
import DiscoverPage     from './pages/DiscoverPage'
import ArtistsPage      from './pages/ArtistsPage'
import PlansPage        from './pages/PlansPage'
import AboutPage        from './pages/AboutPage'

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
// Requires login but allows ANY role.
// Used for /artist/apply so only logged-in users can access it.
function AnyAuthRoute({ children }) {
  const user = getUser()
  if (!user) return <Navigate to="/login" replace />
  return children
}

// ─── PublicRoute ──────────────────────────────────────────────
// If already logged in, skip login/register and go to dashboard.
function PublicRoute({ children }) {
  const user = getUser()

  if (!user) return children

  if (user.role === 'admin')  return <Navigate to="/admin"  replace />
  if (user.role === 'artist') return <Navigate to="/artist" replace />
  if (user.role === 'user')   return <Navigate to="/home"   replace />

  return children
}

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

        {/* ── Landing: always visible, no redirect ── */}
        <Route path="/" element={<PublicRoute><LandingPage /></PublicRoute>} />

        {/* ── Public only (redirect if already logged in) ── */}
        <Route path="/login"    element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />

        {/* ── Artist application: must be logged in ── */}
        <Route path="/artist/apply" element={<AnyAuthRoute><ArtistApplyPage /></AnyAuthRoute>} />

        {/* ── Protected dashboards ── */}
        <Route
          path="/home"
          element={
            <ProtectedRoute allowedRole="user">
              <UserDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/artist"
          element={
            <ProtectedRoute allowedRole="artist">
              <ArtistDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        <Route path="/discover" element={<DiscoverPage />} />
        <Route path="/artists"  element={<ArtistsPage />} />
        <Route path="/plans"    element={<PlansPage />} />
        <Route path="/about"    element={<AboutPage />} />

        {/* ── Catch-all → back to landing ── */}
        <Route path="*" element={<Navigate to="/" replace />} />

      </Routes>
    </BrowserRouter>
  )
}