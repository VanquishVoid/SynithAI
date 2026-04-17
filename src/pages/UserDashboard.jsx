import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../styles/Dashboard.css'

const NAV_ITEMS = [
  { icon: '⊞', label: 'Home',        view: 'home' },
  { icon: '♪', label: 'Browse',      view: 'browse' },
  { icon: '♡', label: 'Library',     view: 'library' },
  { icon: '◎', label: 'Subscription',view: 'subscription' },
]

export default function UserDashboard() {
  const navigate  = useNavigate()
  const [activeView, setActiveView] = useState('home')
  const [user, setUser]             = useState(null)

  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (!stored) { navigate('/login'); return }
    const parsed = JSON.parse(stored)
    if (parsed.role !== 'user') { navigate('/login'); return }
    setUser(parsed)
  }, [navigate])

  function handleLogout() {
    localStorage.removeItem('user')
    localStorage.removeItem('token')
    navigate('/')
  }

  if (!user) return null

  const initials = user.username
    ? user.username.slice(0, 2).toUpperCase()
    : 'U'

  return (
    <div className="dash-shell">
      {/* ─── SIDEBAR ─── */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <span className="logo-text">Synith AI</span>
          <span className="role-badge user">Listener</span>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(item => (
            <button
              key={item.view}
              className={`nav-item ${activeView === item.view ? 'active' : ''}`}
              onClick={() => setActiveView(item.view)}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-info">
            <div className="user-avatar">{initials}</div>
            <div>
              <div className="user-name">{user.username || 'User'}</div>
              <div className="user-email">{user.email}</div>
            </div>
          </div>
          <button className="logout-btn" onClick={handleLogout}>
            ← Log out
          </button>
        </div>
      </aside>

      {/* ─── MAIN ─── */}
      <div className="dash-main">
        <header className="topbar">
          <span className="topbar-title">
            {NAV_ITEMS.find(n => n.view === activeView)?.label}
          </span>
          <div className="topbar-right">
            <span className="topbar-greeting">
              Welcome back, <span>{user.username || 'Listener'}</span>
            </span>
          </div>
        </header>

        <div className="dash-content">
          {activeView === 'home'         && <HomeView username={user.username} />}
          {activeView === 'browse'       && <BrowseView />}
          {activeView === 'library'      && <LibraryView />}
          {activeView === 'subscription' && <SubscriptionView />}
        </div>
      </div>
    </div>
  )
}

/* ─── HOME VIEW ─── */
function HomeView({ username }) {
  return (
    <>
      <div className="welcome-banner fade-up">
        <div>
          <div className="welcome-title">
            Good to see you, <span className="red">{username || 'Listener'}</span>
          </div>
          <div className="welcome-sub">
            The music library is growing. Check back soon for new releases from verified artists.
          </div>
        </div>
        <div style={{ fontSize: 48, opacity: 0.4 }}>♬</div>
      </div>

      <div className="card fade-up-1">
        <div className="card-title">🔥 Trending This Week</div>
        <div className="empty-state">
          <div className="empty-icon">🎵</div>
          <div className="empty-title">No songs yet</div>
          <div className="empty-desc">
            Songs will appear here once verified artists upload and the admin approves them.
          </div>
        </div>
      </div>

      <div className="card fade-up-2">
        <div className="card-title">🆕 New Releases</div>
        <div className="empty-state">
          <div className="empty-icon">💿</div>
          <div className="empty-title">Nothing released yet</div>
          <div className="empty-desc">
            Check back after artists publish their music.
          </div>
        </div>
      </div>
    </>
  )
}

/* ─── BROWSE VIEW ─── */
function BrowseView() {
  return (
    <div className="card fade-up">
      <div className="card-title">🔍 Browse All Songs</div>
      <div className="empty-state">
        <div className="empty-icon">🎧</div>
        <div className="empty-title">The library is empty for now</div>
        <div className="empty-desc">
          Once artists upload songs and they are approved, you'll be able to search and discover music here.
        </div>
      </div>
    </div>
  )
}

/* ─── LIBRARY VIEW ─── */
function LibraryView() {
  return (
    <div className="card fade-up">
      <div className="card-title">📚 Your Library</div>
      <div className="empty-state">
        <div className="empty-icon">♡</div>
        <div className="empty-title">No saved songs</div>
        <div className="empty-desc">
          Songs you like or save will appear here. Start browsing once music is available.
        </div>
      </div>
    </div>
  )
}

/* ─── SUBSCRIPTION VIEW ─── */
function SubscriptionView() {
  return (
    <div className="fade-up" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="section-header">
        <span className="section-title">Choose a Plan</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
        {/* Free */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, letterSpacing: 1 }}>FREE</div>
            <div style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 4 }}>Forever free, limited access</div>
          </div>
          <div style={{ fontSize: 32, fontWeight: 700, color: '#fff' }}>₱0 <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--text-muted)' }}>/mo</span></div>
          <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {['Stream all public songs','Standard audio quality','Ads between songs'].map(f => (
              <li key={f} style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'flex', gap: 8 }}>
                <span style={{ color: '#4cca7a' }}>✓</span> {f}
              </li>
            ))}
          </ul>
          <button className="btn btn-ghost" style={{ marginTop: 'auto' }}>Current Plan</button>
        </div>

        {/* Premium */}
        <div className="card" style={{ border: '1px solid var(--border-red)', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, letterSpacing: 1, color: '#ff6b6b' }}>PREMIUM</div>
            <div style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 4 }}>Full experience, no limits</div>
          </div>
          <div style={{ fontSize: 32, fontWeight: 700, color: '#fff' }}>₱199 <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--text-muted)' }}>/mo</span></div>
          <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {['Everything in Free','High-quality audio','No ads','Offline listening','Early access to new releases'].map(f => (
              <li key={f} style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'flex', gap: 8 }}>
                <span style={{ color: '#ff6b6b' }}>✓</span> {f}
              </li>
            ))}
          </ul>
          <button className="btn btn-red" style={{ marginTop: 'auto' }}>Upgrade to Premium</button>
        </div>
      </div>
    </div>
  )
}