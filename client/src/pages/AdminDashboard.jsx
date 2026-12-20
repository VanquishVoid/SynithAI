import { BASE } from '../config'

import { useEffectEvent, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../styles/Dashboard.css'
import '../styles/StaffMobile.css'

const NAV = [
  { icon: '⊞', label: 'Overview', view: 'overview' },
  { icon: '📈', label: 'Analytics', view: 'analytics' },
  { icon: '📋', label: 'Applications', view: 'apps' },
  { icon: '♪', label: 'Song Reviews', view: 'songs' },
  { icon: '◉', label: 'All Users', view: 'users' },
]

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [view, setView] = useState('overview')
  const [user] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'))
  const [stats, setStats] = useState({ users: 0, artists: 0, songs: 0, pendingApps: 0, pendingSongs: 0 })
  const [applications, setApplications] = useState([])
  const [pendingSongs, setPendingSongs] = useState([])
  const [allUsers, setAllUsers] = useState([])
  const [actionMsg, setActionMsg] = useState('')
  const [selectedApp, setSelectedApp] = useState(null)

  const initialize = useEffectEvent(() => {
    const stored = localStorage.getItem('user')
    if (!stored) { navigate('/login'); return }
    const parsed = JSON.parse(stored)
    if (parsed.role !== 'admin') { navigate('/login'); return }
    loadAll()
  })
  useEffect(() => { initialize() }, [navigate])

  const token = () => localStorage.getItem('token')
  const hdr = () => ({ Authorization: `Bearer ${token()}` })

  async function loadAll() {
    await Promise.all([fetchStats(), fetchApps(), fetchSongs(), fetchUsers()])
  }

  async function fetchStats() {
    try { const r = await fetch(`${BASE}/api/admin/stats`, { headers: hdr() }); if (r.ok) setStats(await r.json()) } catch (error) { console.warn('Operation failed', error.message) }
  }
  async function fetchApps() {
    try { const r = await fetch(`${BASE}/api/admin/applications`, { headers: hdr() }); if (r.ok) setApplications(await r.json()) } catch (error) { console.warn('Operation failed', error.message) }
  }
  async function fetchSongs() {
    try { const r = await fetch(`${BASE}/api/admin/pending-songs`, { headers: hdr() }); if (r.ok) setPendingSongs(await r.json()) } catch (error) { console.warn('Operation failed', error.message) }
  }
  async function fetchUsers() {
    try { const r = await fetch(`${BASE}/api/admin/users`, { headers: hdr() }); if (r.ok) setAllUsers(await r.json()) } catch (error) { console.warn('Operation failed', error.message) }
  }

  async function appAction(id, action, note = '') {
    try {
      const r = await fetch(`${BASE}/api/admin/applications/${id}/${action}`, {
        method: 'POST', headers: { ...hdr(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ note })
      })
      if (r.ok) {
        flash(`Application ${action}d.`)
        setSelectedApp(null)
        fetchApps(); fetchStats(); fetchUsers()
      }
    } catch (error) { console.warn('Operation failed', error.message) }
  }

  async function songAction(id, action, isDeleteRequest = false) {
    let url = `${BASE}/api/admin/song/${id}/${action}`
    let method = 'POST'

    if (isDeleteRequest) {
      if (action === 'approve') {
        url = `${BASE}/api/admin/song/${id}` // Permanent delete
        method = 'DELETE'
      } else {
        url = `${BASE}/api/admin/song/${id}/reject-delete` // Keep the song
      }
    }

    try {
      const r = await fetch(url, { method, headers: hdr() })
      if (r.ok) { flash(isDeleteRequest && action === 'approve' ? 'Song deleted permanently.' : `Song ${action}d.`); fetchSongs(); fetchStats() }
    } catch (error) { console.warn('Operation failed', error.message) }
  }

  function flash(msg) {
    setActionMsg(msg)
    setTimeout(() => setActionMsg(''), 3000)
  }

  function logout() {
    localStorage.removeItem('user')
    localStorage.removeItem('token')
    navigate('/')
  }

  if (!user) return null
  const initials = (user.username || 'AD').slice(0, 2).toUpperCase()
  const avatarUrl = user.avatarPath ? `${BASE}/uploads/avatars/${user.avatarPath}` : null

  return (
    <div className="dash-shell staff-shell">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="sidebar-logo-row">
            <div>
              <span className="logo-text">Synith AI</span>
              <span className="role-badge admin">Admin</span>
            </div>
            <button className="sidebar-avatar-btn" onClick={() => setView('profile')} title="My Profile">
              {avatarUrl ? (
                <img src={avatarUrl} alt="avatar" className="sidebar-avatar-img" />
              ) : (
                <span className="sidebar-avatar-initials">{initials}</span>
              )}
            </button>
          </div>
        </div>
        <nav className="sidebar-nav">
          {NAV.map(n => (
            <button key={n.view} className={`nav-item ${view === n.view ? 'active' : ''}`}
              onClick={() => { setView(n.view); loadAll() }}>
              <span className="nav-icon">{n.icon}</span>
              {n.label}
              {n.view === 'apps' && applications.length > 0 && <NotifBadge count={applications.length} color="#e74c3c" />}
              {n.view === 'songs' && pendingSongs.length > 0 && <NotifBadge count={pendingSongs.length} color="#ffaa44" />}
            </button>
          ))}
        </nav>
      </aside>

      <div className="dash-main">
        <header className="topbar">
          <span className="topbar-title">
            {view === 'profile' ? 'Admin Profile' : NAV.find(n => n.view === view)?.label}
          </span>
          <div className="topbar-right">
            {actionMsg && <span style={{ fontSize: 12, color: '#4cca7a', padding: '4px 12px', background: 'rgba(80,200,120,0.1)', borderRadius: 6 }}>{actionMsg}</span>}
            <span className="badge badge-admin"><span className="badge-dot" />Admin</span>
          </div>
        </header>

        <div className="dash-content">
          {view === 'overview' && <OverviewView stats={stats} applications={applications} pendingSongs={pendingSongs} onNav={setView} />}
          {view === 'analytics' && <AnalyticsView stats={stats} />}
          {view === 'apps' && <ApplicationsView apps={applications} onAction={appAction} selected={selectedApp} onSelect={setSelectedApp} />}
          {view === 'songs' && <SongReviewsView songs={pendingSongs} onAction={songAction} />}
          {view === 'users' && <AllUsersView users={allUsers} />}
          {view === 'profile' && <AdminProfileView user={user} onLogout={logout} onBack={() => setView('overview')} />}
        </div>
      </div>
    </div>
  )
}

function NotifBadge({ count, color }) {
  return (
    <span style={{
      marginLeft: 'auto', background: color, color: '#fff', borderRadius: '50%',
      width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 10, fontWeight: 700, flexShrink: 0
    }}>
      {count}
    </span>
  )
}

/* ─── ADMIN PROFILE ─── */
function AdminProfileView({ user, onLogout, onBack }) {
  const initials = (user.username || 'AD').slice(0, 2).toUpperCase()
  const avatarUrl = user.avatarPath ? `${BASE}/uploads/avatars/${user.avatarPath}` : null

  return (
    <div className="profile-page fade-up">
      <div className="profile-hero">
        <div className="profile-hero-bg" />
        <div className="profile-avatar-wrap">
          <div className="profile-avatar">
            {avatarUrl ? (
              <img src={avatarUrl} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
            ) : (
              <span className="profile-avatar-initials">{initials}</span>
            )}
          </div>
        </div>
        <div className="profile-hero-info">
          <h1 className="profile-username">{user.username}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
            <span className="badge badge-admin"><span className="badge-dot" />Admin</span>
          </div>
          <p className="profile-email">{user.email}</p>
          <p className="profile-since">Member since {user.createdAt ? new Date(user.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long' }) : '—'}</p>
        </div>
      </div>

      <div className="profile-grid">
        <div className="profile-section-card">
          <div className="profile-section-header">
            <span className="profile-section-title">Account Details</span>
          </div>
          <div className="profile-info-rows">
            {[
              { label: 'Username', value: user.username },
              { label: 'Email', value: user.email },
              { label: 'Account Type', value: 'Administrator' },
              { label: 'Member Since', value: user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—' },
            ].map(r => (
              <div className="profile-info-row" key={r.label}>
                <span className="profile-info-label">{r.label}</span>
                <span className="profile-info-value">{r.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="profile-section-card profile-placeholder-card">
          <div className="profile-section-header">
            <span className="profile-section-title">Admin Console</span>
            <span className="profile-coming-soon">Active</span>
          </div>
          <div className="profile-placeholder-body">
            <div className="profile-placeholder-icon">⚙</div>
            <div className="profile-placeholder-text">You have full control over the Synith AI platform.</div>
          </div>
        </div>
      </div>

      <div style={{ padding: '0 40px 48px', display: 'flex', gap: 12 }}>
        <button className="btn btn-reject" onClick={onLogout} style={{ padding: '13px 32px', fontSize: 14, borderRadius: 12 }}>
          ← Log Out
        </button>
        <button className="btn btn-ghost" onClick={onBack} style={{ padding: '13px 32px', fontSize: 14, borderRadius: 12 }}>
          ← Back to Dashboard
        </button>
      </div>
    </div>
  )
}

/* ─── OVERVIEW ─── */
function OverviewView({ stats, applications, pendingSongs, onNav }) {
  return (
    <>
      <div className="welcome-banner fade-up">
        <div>
          <div className="welcome-title">Admin <span className="red">Control Panel</span></div>
          <div className="welcome-sub">Verify artist applications, review song submissions, and manage the platform.</div>
        </div>
        <div style={{ fontSize: 48, opacity: 0.4 }}>⚙</div>
      </div>

      <div className="stat-grid fade-up-1">
        {[
          { label: 'Total Users', value: stats.users || 0, sub: 'registered accounts' },
          { label: 'Verified Artists', value: stats.artists || 0, sub: 'approved artists' },
          { label: 'Published Songs', value: stats.songs || 0, sub: 'live on platform' },
          { label: 'Pending Actions', value: (stats.pendingApps || 0) + (stats.pendingSongs || 0), sub: 'need your review' },
        ].map(s => (
          <div className="stat-card" key={s.label}>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-sub">{s.sub}</div>
          </div>
        ))}
      </div>

      {applications.length > 0 && (
        <div className="card fade-up-2" style={{ borderColor: 'rgba(255,165,0,0.3)' }}>
          <div className="card-title">📋 Pending Artist Applications</div>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14 }}>
            {applications.length} artist{applications.length > 1 ? 's' : ''} waiting for your verification.
          </p>
          <button className="btn btn-ghost" onClick={() => onNav('apps')}>Review Applications →</button>
        </div>
      )}

      {pendingSongs.length > 0 && (
        <div className="card fade-up-3" style={{ borderColor: 'var(--border-red)' }}>
          <div className="card-title">♪ Songs Awaiting Review</div>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14 }}>
            {pendingSongs.length} song{pendingSongs.length > 1 ? 's' : ''} submitted and awaiting approval.
          </p>
          <button className="btn btn-ghost" onClick={() => onNav('songs')}>Review Songs →</button>
        </div>
      )}

      {applications.length === 0 && pendingSongs.length === 0 && (
        <div className="card fade-up-2">
          <div className="empty-state">
            <div className="empty-icon">✓</div>
            <div className="empty-title">All clear</div>
            <div className="empty-desc">No pending applications or song reviews right now.</div>
          </div>
        </div>
      )}
    </>
  )
}

/* ─── APPLICATIONS (ENHANCED) ─── */
function ApplicationsView({ apps, onAction, selected, onSelect }) {
  const [note, setNote] = useState('')

  if (selected) {
    const a = selected
    const initials = (a.artistName || a.user?.username || 'AR').slice(0, 2).toUpperCase()

    return (
      <div className="fade-up">
        <div style={{ marginBottom: 20 }}>
          <button className="btn btn-ghost" onClick={() => onSelect(null)}>
            <span style={{ fontSize: 18 }}>←</span> Back to Applications
          </button>
        </div>

        <div className="admin-app-detail-card">
          <div className="admin-app-header">
            <div className="admin-app-artist-profile">
              <div className="admin-app-avatar">
                {initials}
              </div>
              <div className="admin-app-name-wrap">
                <h2 className="admin-app-artist-name">{a.artistName}</h2>
                <div className="admin-app-user-info">
                  <span>@{a.user?.username}</span>
                  <span className="dot">•</span>
                  <span>{a.user?.email}</span>
                </div>
              </div>
            </div>
            <div className="badge badge-pending-lg">Pending Review</div>
          </div>

          <div className="admin-app-grid">
            <div className="admin-app-main">
              <div className="admin-app-section">
                <h3 className="admin-app-section-title">Artist Information</h3>
                <div className="admin-app-info-grid">
                  <div className="info-item">
                    <label>Real Name</label>
                    <div>{a.realName}</div>
                  </div>
                  <div className="info-item">
                    <label>Country / Region</label>
                    <div>{a.country || 'Not specified'}</div>
                  </div>
                  <div className="info-item">
                    <label>Primary Genre</label>
                    <div className="genre-pill">{a.genre}</div>
                  </div>
                  <div className="info-item">
                    <label>Applied On</label>
                    <div>{new Date(a.createdAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</div>
                  </div>
                </div>
              </div>

              <div className="admin-app-section">
                <h3 className="admin-app-section-title">Artist Biography</h3>
                <div className="admin-app-text-block">
                  {a.bio || 'No biography provided.'}
                </div>
              </div>

              <div className="admin-app-section">
                <h3 className="admin-app-section-title">Why Synith AI?</h3>
                <div className="admin-app-text-block highlight">
                  {a.reason || 'No reason provided.'}
                </div>
              </div>
            </div>

            <div className="admin-app-side">
              <div className="admin-app-section">
                <h3 className="admin-app-section-title">Social Presence</h3>
                <div className="admin-app-social-links">
                  {a.facebookUrl && (
                    <a href={a.facebookUrl} target="_blank" rel="noreferrer" className="social-link fb">
                      <span className="social-icon">f</span> Facebook
                    </a>
                  )}
                  {a.youtubeUrl && (
                    <a href={a.youtubeUrl} target="_blank" rel="noreferrer" className="social-link yt">
                      <span className="social-icon">▶</span> YouTube
                    </a>
                  )}
                  {a.soundcloudUrl && (
                    <a href={a.soundcloudUrl} target="_blank" rel="noreferrer" className="social-link sc">
                      <span className="social-icon">☁</span> SoundCloud
                    </a>
                  )}
                  {!a.facebookUrl && !a.youtubeUrl && !a.soundcloudUrl && (
                    <div className="empty-socials">No social links provided.</div>
                  )}
                </div>
              </div>

              <div className="admin-app-section admin-app-actions-panel">
                <h3 className="admin-app-section-title">Decision Tools</h3>
                <div className="form-group">
                  <label className="form-label">Review Note (Sent to Artist)</label>
                  <textarea
                    className="form-textarea"
                    placeholder="Write a message to the artist..."
                    value={note}
                    onChange={e => setNote(e.target.value)}
                  />
                </div>
                <div className="admin-app-action-buttons">
                  <button className="btn btn-approve-lg" onClick={() => onAction(a.id, 'approve', note)}>
                    Approve Artist
                  </button>
                  <button className="btn btn-reject-lg" onClick={() => onAction(a.id, 'reject', note)}>
                    Decline Application
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="fade-up">
      <div className="section-header">
        <h2 className="section-title">📋 Artist Applications</h2>
        <div className="badge badge-pending">{apps.length} Pending</div>
      </div>

      <div className="card">
        {apps.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">✓</div>
            <div className="empty-title">No pending applications</div>
            <div className="empty-desc">You're all caught up! All artists have been reviewed.</div>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Artist Name</th>
                <th>Username</th>
                <th>Genre</th>
                <th>Applied</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {apps.map(a => (
                <tr key={a.id} onClick={() => onSelect(a)} style={{ cursor: 'pointer' }}>
                  <td style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{a.artistName}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>@{a.user?.username}</td>
                  <td><span className="genre-pill-sm">{a.genre}</span></td>
                  <td>{new Date(a.createdAt).toLocaleDateString()}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn btn-ghost" style={{ padding: '6px 14px', fontSize: 12 }}>
                      Review Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

/* ─── SONG REVIEWS (REDESIGNED) ─── */
function SongReviewsView({ songs, onAction }) {
  return (
    <div className="fade-up">
      <div className="section-header">
        <h2 className="section-title">♪ Song Reviews & Deletion Requests</h2>
        <div className="badge badge-pending">{songs.length} Pending</div>
      </div>

      {songs.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-icon">✓</div>
            <div className="empty-title">No songs pending</div>
            <div className="empty-desc">All submitted songs have been reviewed and processed.</div>
          </div>
        </div>
      ) : (
        <div className="song-reviews-list">
          {songs.map(s => {
            const artistInitials = (s.artist?.username || 'AR').slice(0, 2).toUpperCase();
            const artistAvatar = s.artist?.avatarPath ? `${BASE}/uploads/avatars/${s.artist.avatarPath}` : null;

            return (
              <div key={s.id} className="song-review-card">
                <div className="song-review-cover-wrap">
                  {s.coverPath ? (
                    <img src={`${BASE}/uploads/covers/${s.coverPath}`} alt={s.title} className="song-review-cover" />
                  ) : (
                    <div className="song-review-placeholder">♪</div>
                  )}
                </div>

                <div className="song-review-content">
                  <div className="song-review-header">
                    <div>
                      <h3 className="song-review-title">{s.title}</h3>
                      <div className="song-review-meta">
                        <span>{s.genre || 'No Genre'}</span>
                        <span>•</span>
                        <span>Uploaded {new Date(s.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <div className="song-review-artist-top">
                      <div className="song-review-artist-avatar">
                        {artistAvatar ? <img src={artistAvatar} alt={s.artist?.username} /> : artistInitials}
                      </div>
                      <span className="song-review-artist-name">{s.artist?.username || 'Unknown Artist'}</span>
                      {s.status === 'delete_requested' && <span className="badge badge-rejected" style={{ marginLeft: 12 }}>Deletion Requested</span>}
                    </div>
                  </div>

                  <p className="song-review-desc">{s.description || 'No description provided for this track.'}</p>


                  <div style={{ marginBottom: 20 }}>
                    <audio
                      controls
                      style={{ width: '100%', height: 36, accentColor: '#e74c3c' }}
                      src={`${BASE}${s.streamUrl}`}
                    />
                  </div>

                  <div className="song-review-footer">
                    <div className="song-review-actions" style={{ marginLeft: 'auto' }}>
                      {s.status === 'delete_requested' ? (
                        <>
                          <button className="btn btn-reject-lg" onClick={() => onAction(s.id, 'reject', true)}>Keep Song</button>
                          <button className="btn btn-publish" onClick={() => onAction(s.id, 'approve', true)}>Confirm Delete</button>
                        </>
                      ) : (
                        <>
                          <button className="btn btn-reject-lg" onClick={() => onAction(s.id, 'reject')}>Reject</button>
                          <button className="btn btn-publish" onClick={() => onAction(s.id, 'approve')}>Publish Song</button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ─── ANALYTICS VIEW ─── */
function AnalyticsView({ stats }) {
  const growth = stats.userGrowth || [];
  const maxGrowth = Math.max(...growth.map(g => g.count), 10);

  // Simple SVG Line Chart generator
  const width = 1000;
  const height = 200;
  const padding = 40;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;

  const points = growth.map((g, i) => {
    const x = padding + (i / (growth.length - 1 || 1)) * chartWidth;
    const y = padding + chartHeight - (g.count / maxGrowth) * chartHeight;
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className="fade-up">
      <div className="analytics-grid">
        <div className="stat-card-premium subscribers">
          <div className="stat-label">Total Subscribers</div>
          <div className="stat-value">{stats.totalSubscribers || 0}</div>
          <div className="stat-sub">Across all paid plans</div>
        </div>
        <div className="stat-card-premium premium">
          <div className="stat-label">Active Premium</div>
          <div className="stat-value">{stats.activePremium || 0}</div>
          <div className="stat-sub">Currently active users</div>
        </div>
        <div className="stat-card-premium revenue">
          <div className="stat-label">Monthly Revenue</div>
          <div className="stat-value">₱{(stats.revenue || 0).toLocaleString()}</div>
          <div className="stat-sub">Estimated earnings</div>
        </div>
        <div className="stat-card-premium growth">
          <div className="stat-label">Platform Growth</div>
          <div className="stat-value">+{growth[growth.length - 1]?.count || 0}</div>
          <div className="stat-sub">New users this month</div>
        </div>
      </div>

      <div className="analytics-card">
        <div className="card-title">📈 User Registration Trends (Last 6 Months)</div>
        <div className="chart-container">
          {growth.length > 0 ? (
            <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg" preserveAspectRatio="none">
              <defs>
                <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e74c3c" />
                  <stop offset="100%" stopColor="transparent" />
                </linearGradient>
              </defs>

              {/* Horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map(v => (
                <line key={v} x1={padding} y1={padding + v * chartHeight} x2={width - padding} y2={padding + v * chartHeight} className="chart-axis" />
              ))}

              {/* Area */}
              <polyline points={`${padding},${height - padding} ${points} ${width - padding},${height - padding}`} className="chart-area" />

              {/* Line */}
              <polyline points={points} className="chart-line" />

              {/* Points */}
              {growth.map((g, i) => {
                const x = padding + (i / (growth.length - 1 || 1)) * chartWidth;
                const y = padding + chartHeight - (g.count / maxGrowth) * chartHeight;
                return (
                  <circle key={i} cx={x} cy={y} r="5" className="chart-point">
                    <title>{g.month}: {g.count} users</title>
                  </circle>
                );
              })}

              {/* Labels */}
              {growth.map((g, i) => {
                const x = padding + (i / (growth.length - 1 || 1)) * chartWidth;
                return (
                  <text key={i} x={x} y={height - 5} className="chart-label">{g.month}</text>
                );
              })}
            </svg>
          ) : (
            <div className="empty-state">No growth data available yet.</div>
          )}
        </div>
      </div>
    </div>
  );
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
          <thead><tr><th>Username</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th></tr></thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{u.username}</td>
                <td>{u.email}</td>
                <td><span className={`badge badge-${u.role}`}>{u.role}</span></td>
                <td>
                  {u.role === 'artist'
                    ? <span className={`badge badge-${u.artistStatus || 'pending'}`}>{u.artistStatus || 'pending'}</span>
                    : <span className="badge badge-active">Active</span>}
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