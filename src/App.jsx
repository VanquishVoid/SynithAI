import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import LandingPage      from './pages/LandingPage'
import Login            from './pages/Login'
import Register         from './pages/Register'
import UserDashboard    from './pages/UserDashboard'
import ArtistDashboard  from './pages/ArtistDashboard'
import AdminDashboard   from './pages/AdminDashboard'

// ─── Protected Route Helper ───────────────────────────────────
function ProtectedRoute({ allowedRole, children }) {
  const stored = localStorage.getItem('user')
  if (!stored) return <Navigate to="/login" replace />

  let user
  try { user = JSON.parse(stored) }
  catch { return <Navigate to="/login" replace /> }

  if (user.role !== allowedRole) {
    if (user.role === 'admin')  return <Navigate to="/admin"  replace />
    if (user.role === 'artist') return <Navigate to="/artist" replace />
    if (user.role === 'user')   return <Navigate to="/home"   replace />
    return <Navigate to="/login" replace />
  }

  return children
}

// ─── Auto-redirect if already logged in ──────────────────────
function PublicRoute({ children }) {
  const stored = localStorage.getItem('user')
  if (!stored) return children

  let user
  try { user = JSON.parse(stored) }
  catch { return children }

  if (user.role === 'admin')  return <Navigate to="/admin"  replace />
  if (user.role === 'artist') return <Navigate to="/artist" replace />
  if (user.role === 'user')   return <Navigate to="/home"   replace />

  return children
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/"         element={<PublicRoute><LandingPage /></PublicRoute>} />
        <Route path="/login"    element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />

        <Route path="/home"   element={<ProtectedRoute allowedRole="user"><UserDashboard /></ProtectedRoute>} />
        <Route path="/artist" element={<ProtectedRoute allowedRole="artist"><ArtistDashboard /></ProtectedRoute>} />
        <Route path="/admin"  element={<ProtectedRoute allowedRole="admin"><AdminDashboard /></ProtectedRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}