import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../styles/Dashboard.css'

const NAV_ITEMS = [
  { icon: '⊞', label: 'Overview',        view: 'overview' },
  { icon: '✓', label: 'Artist Approvals', view: 'approvals' },
  { icon: '♪', label: 'Song Reviews',    view: 'songs' },
  { icon: '◉', label: 'All Users',        view: 'users' },
]

export default function AdminDashboard() {
  const navigate      = useNavigate()
  const [activeView, setActiveView]     = useState('overview')
  const [user, setUser]                 = useState(null)
  const [stats, setStats]               = useState({ users: 0, artists: 0, songs: 0, pending: 0 })
  const [pendingArtists, setPendingArtists] = useState([])
  const [pendingSongs, setPendingSongs]     = useState([])
  const [allUsers, setAllUsers]            = useState([])
  const [loading, setLoading]              = useState(false)
  const [actionMsg, setActionMsg]          = useState('')

  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (!stored) { navigate('/login'); return }
    const parsed = JSON.parse(stored)
    if (parsed.role !== 'admin') { navigate('/login'); return }
    setUser(parsed)
    loadAll()
  }, [navigate])

  const token = () => localStorage.getItem('token')

  async function loadAll() {
    setLoading(true)
    await Promise.all([fetchStats(), fetchPendingArtists(), fetchPendingSongs(), fetchUsers()])
    setLoading(false)
  }

  async function fetchStats() {
    try {
      const res = await fetch('http://localhost:5000/api/admin/stats', {
        headers: { Authorization: `Bearer ${token()}` }
      })
      if (res.ok) setStats(await res.json())
    } catch { /* backend offline */ }
  }

  async function fetchPendingArtists() {
    try {
      const res = await fetch('http://localhost:5000/api/admin/pending-artists', {
        headers: { Authorization: `Bearer ${token()}` }
      })
      if (res.ok) setPendingArtists(await res.json())
    } catch { }
  }

  async function fetchPendingSongs() {
    try {
      const res = await fetch('http://localhost:5000/api/admin/pending-songs', {
        headers: { Authorization: `Bearer ${token()}` }
      })
      if (res.ok) setPendingSongs(await res.json())
    } catch { }
  }

  async function fetchUsers() {
    try {
      const res = await fetch('http://localhost:5000/api/admin/users', {
        headers: { Authorization: `Bearer ${token()}` }
      })
      if (res.ok) setAllUsers(await res.json())
    } catch { }
  }

  async function handleArtistAction(userId, action) {
    try {
      const res = await fetch(`http://localhost:5000/api/admin/artist/${userId}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token()}` }
      })
      if (res.ok) {
        setActionMsg(`Artist ${action}d successfully.`)
        fetchPendingArtists()
        fetchStats()
        fetchUsers()
        setTimeout(() => setActionMsg(''), 3000)
      }
    } catch {
      setActionMsg('Could not reach server.')
    }
  }

  async function handleSongAction(songId, action) {
    try {
      const res = await fetch(`http://localhost:5000/api/admin/song/${songId}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token()}` }
      })
      if (res.ok) {
        setActionMsg(`Song ${action}d successfully.`)
        fetchPendingSongs()
        fetchStats()
        setTimeout(() => setActionMsg(''), 3000)
      }
    } catch {
      setActionMsg('Could not reach server.')
    }
  }

  function handleLogout() {
    localStorage.removeItem('user')
    localStorage.removeItem('token')
    navigate('/')
  }

  if (!user) return null

  const initials = user.username ? user.username.slice(0, 2).toUpperCase() : 'AD'

  return (
    <div className="dash-shell">
      {/* ─── SIDEBAR ─── */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <span className="logo-text">Synith AI</span>
          <span className="role-badge admin">Admin</span>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(item => (
            <button
              key={item.view}
              className={`nav-item ${activeView === item.view ? 'active' : ''}`}
              onClick={() => { setActiveView(item.view); loadAll() }}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
              {item.view === 'approvals' && pendingArtists.length > 0 && (
                <span style={{
                  marginLeft: 'auto', background: '#e74c3c', color: '#fff',
                  borderRadius: '50%', width: 18, height: 18,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 10, fontWeight: 700
                }}>
                  {pendingArtists.length}
                </span>
              )}
              {item.view === 'songs' && pendingSongs.length > 0 && (
                <span style={{
                  marginLeft: 'auto', background: '#ffaa44', color: '#000',
                  borderRadius: '50%', width: 18, height: 18,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 10, fontWeight: 700
                }}>
                  {pendingSongs.length}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-info">
            <div className="user-avatar" style={{ background: 'linear-gradient(135deg, #1a4fa0, #3a80e0)' }}>
              {initials}
            </div>
            <div>
              <div className="user-name">{user.username}</div>
              <div className="user-email">{user.email}</div>
            </div>
          </div>
          <button className="logout-btn" onClick={handleLogout}>← Log out</button>
        </div>
      </aside>

      {/* ─── MAIN ─── */}
      <div className="dash-main">
        <header className="topbar">
          <span className="topbar-title">
            {NAV_ITEMS.find(n => n.view === activeView)?.label}
          </span>
          <div className="topbar-right">
            {actionMsg && (
              <span style={{ fontSize: 12, color: '#4cca7a', padding: '4px 12px', background: 'rgba(80,200,120,0.1)', borderRadius: 6 }}>
                {actionMsg}
              </span>
            )}
            <span className="badge badge-admin"><span className="badge-dot" />Admin</span>
          </div>
        </header>

        <div className="dash-content">
          {activeView === 'overview'  && <OverviewView stats={stats} pendingArtists={pendingArtists} pendingSongs={pendingSongs} onNavigate={setActiveView} />}
          {activeView === 'approvals' && <ApprovalsView artists={pendingArtists} onAction={handleArtistAction} />}
          {activeView === 'songs'     && <SongReviewsView songs={pendingSongs} onAction={handleSongAction} />}
          {activeView === 'users'     && <AllUsersView users={allUsers} />}
        </div>
      </div>
    </div>
  )
}

/* ─── OVERVIEW ─── */
function OverviewView({ stats, pendingArtists, pendingSongs, onNavigate }) {
  return (
    <>
      <div className="welcome-banner fade-up">
        <div>
          <div className="welcome-title">Admin <span className="red">Control Panel</span></div>
          <div className="welcome-sub">Manage artist approvals, review song submissions, and oversee the platform.</div>
        </div>
        <div style={{ fontSize: 48, opacity: 0.4 }}>⚙</div>
      </div>

      <div className="stat-grid fade-up-1">
        {[
          { label: 'Total Users',    value: stats.users    || 0, sub: 'registered accounts' },
          { label: 'Artists',        value: stats.artists  || 0, sub: 'verified artists' },
          { label: 'Total Songs',    value: stats.songs    || 0, sub: 'in the library' },
          { label: 'Pending Review', value: stats.pending  || 0, sub: 'needs your action' },
        ].map(s => (
          <div className="stat-card" key={s.label}>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-sub">{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Pending Artists Alert */}
      {pendingArtists.length > 0 && (
        <div className="card fade-up-2" style={{ borderColor: 'rgba(255,165,0,0.3)' }}>
          <div className="card-title">⏳ Pending Artist Approvals</div>
          <div style={{ marginBottom: 14, fontSize: 13, color: 'var(--text-secondary)' }}>
            {pendingArtists.length} artist{pendingArtists.length > 1 ? 's' : ''} waiting for your review.
          </div>
          <button className="btn btn-ghost" onClick={() => onNavigate('approvals')}>
            Review Now →
          </button>
        </div>
      )}

      {/* Pending Songs Alert */}
      {pendingSongs.length > 0 && (
        <div className="card fade-up-3" style={{ borderColor: 'var(--border-red)' }}>
          <div className="card-title">♪ Pending Song Reviews</div>
          <div style={{ marginBottom: 14, fontSize: 13, color: 'var(--text-secondary)' }}>
            {pendingSongs.length} song{pendingSongs.length > 1 ? 's' : ''} submitted and awaiting approval.
          </div>
          <button className="btn btn-ghost" onClick={() => onNavigate('songs')}>
            Review Songs →
          </button>
        </div>
      )}

      {pendingArtists.length === 0 && pendingSongs.length === 0 && (
        <div className="card fade-up-2">
          <div className="empty-state">
            <div className="empty-icon">✓</div>
            <div className="empty-title">All clear</div>
            <div className="empty-desc">No pending approvals or song reviews right now.</div>
          </div>
        </div>
      )}
    </>
  )
}

/* ─── ARTIST APPROVALS ─── */
function ApprovalsView({ artists, onAction }) {
  return (
    <div className="card fade-up">
      <div className="card-title">✓ Pending Artist Applications</div>
      {artists.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">✓</div>
          <div className="empty-title">No pending applications</div>
          <div className="empty-desc">All artist applications have been reviewed.</div>
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Username</th>
              <th>Email</th>
              <th>Applied</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {artists.map(a => (
              <tr key={a.id}>
                <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{a.username}</td>
                <td>{a.email}</td>
                <td>{new Date(a.createdAt).toLocaleDateString()}</td>
                <td>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-approve" onClick={() => onAction(a.id, 'approve')}>
                      ✓ Approve
                    </button>
                    <button className="btn btn-reject" onClick={() => onAction(a.id, 'reject')}>
                      ✗ Reject
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

/* ─── SONG REVIEWS ─── */
function SongReviewsView({ songs, onAction }) {
  return (
    <div className="card fade-up">
      <div className="card-title">♪ Songs Awaiting Review</div>
      {songs.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">✓</div>
          <div className="empty-title">No songs pending review</div>
          <div className="empty-desc">All submitted songs have been reviewed.</div>
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Song Title</th>
              <th>Artist</th>
              <th>Genre</th>
              <th>Submitted</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {songs.map(song => (
              <tr key={song.id}>
                <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{song.title}</td>
                <td>{song.artist?.username || '—'}</td>
                <td>{song.genre || '—'}</td>
                <td>{new Date(song.createdAt).toLocaleDateString()}</td>
                <td>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-approve" onClick={() => onAction(song.id, 'approve')}>
                      ✓ Publish
                    </button>
                    <button className="btn btn-reject" onClick={() => onAction(song.id, 'reject')}>
                      ✗ Reject
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

/* ─── ALL USERS ─── */
function AllUsersView({ users }) {
  return (
    <div className="card fade-up">
      <div className="card-title">◉ All Registered Users</div>
      {users.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">◉</div>
          <div className="empty-title">No users yet</div>
          <div className="empty-desc">Registered users will appear here.</div>
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Username</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Joined</th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{u.username}</td>
                <td>{u.email}</td>
                <td><span className={`badge badge-${u.role}`}>{u.role}</span></td>
                <td>
                  {u.role === 'artist'
                    ? <span className={`badge badge-${u.artistStatus || 'pending'}`}>{u.artistStatus || 'pending'}</span>
                    : <span className="badge badge-active">Active</span>
                  }
                </td>
                <td>{new Date(u.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}