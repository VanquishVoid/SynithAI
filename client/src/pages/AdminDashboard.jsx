import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../styles/Dashboard.css'

const NAV = [
  { icon: '⊞', label: 'Overview',      view: 'overview'   },
  { icon: '📋', label: 'Applications',  view: 'apps'       },
  { icon: '♪', label: 'Song Reviews', view: 'songs'      },
  { icon: '◉', label: 'All Users',     view: 'users'      },
]
const BASE = 'http://localhost:5000'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [view, setView]                   = useState('overview')
  const [user, setUser]                   = useState(null)
  const [stats, setStats]                 = useState({ users:0, artists:0, songs:0, pendingApps:0, pendingSongs:0 })
  const [applications, setApplications]   = useState([])
  const [pendingSongs, setPendingSongs]    = useState([])
  const [allUsers, setAllUsers]           = useState([])
  const [actionMsg, setActionMsg]         = useState('')
  const [selectedApp, setSelectedApp]     = useState(null)

  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (!stored) { navigate('/login'); return }
    const parsed = JSON.parse(stored)
    if (parsed.role !== 'admin') { navigate('/login'); return }
    setUser(parsed)
    loadAll()
  }, [navigate])

  const token = () => localStorage.getItem('token')
  const hdr   = () => ({ Authorization: `Bearer ${token()}` })

  async function loadAll() {
    await Promise.all([fetchStats(), fetchApps(), fetchSongs(), fetchUsers()])
  }

  async function fetchStats() {
    try { const r = await fetch(`${BASE}/api/admin/stats`, { headers: hdr() }); if (r.ok) setStats(await r.json()) } catch {}
  }
  async function fetchApps() {
    try { const r = await fetch(`${BASE}/api/admin/applications`, { headers: hdr() }); if (r.ok) setApplications(await r.json()) } catch {}
  }
  async function fetchSongs() {
    try { const r = await fetch(`${BASE}/api/admin/pending-songs`, { headers: hdr() }); if (r.ok) setPendingSongs(await r.json()) } catch {}
  }
  async function fetchUsers() {
    try { const r = await fetch(`${BASE}/api/admin/users`, { headers: hdr() }); if (r.ok) setAllUsers(await r.json()) } catch {}
  }

  async function appAction(id, action, note = '') {
    try {
      const r = await fetch(`${BASE}/api/admin/applications/${id}/${action}`, {
        method: 'POST', headers: { ...hdr(), 'Content-Type':'application/json' },
        body: JSON.stringify({ note })
      })
      if (r.ok) {
        flash(`Application ${action}d.`)
        setSelectedApp(null)
        fetchApps(); fetchStats(); fetchUsers()
      }
    } catch {}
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
    } catch {}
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
    <div className="dash-shell">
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
              {n.view === 'apps'  && applications.length > 0 && <NotifBadge count={applications.length} color="#e74c3c" />}
              {n.view === 'songs' && pendingSongs.length  > 0 && <NotifBadge count={pendingSongs.length}  color="#ffaa44" />}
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
            {actionMsg && <span style={{ fontSize:12, color:'#4cca7a', padding:'4px 12px', background:'rgba(80,200,120,0.1)', borderRadius:6 }}>{actionMsg}</span>}
            <span className="badge badge-admin"><span className="badge-dot"/>Admin</span>
          </div>
        </header>

        <div className="dash-content">
          {view === 'overview' && <OverviewView stats={stats} applications={applications} pendingSongs={pendingSongs} onNav={setView} />}
          {view === 'apps'     && <ApplicationsView apps={applications} onAction={appAction} selected={selectedApp} onSelect={setSelectedApp} />}
          {view === 'songs'    && <SongReviewsView songs={pendingSongs} onAction={songAction} />}
          {view === 'users'    && <AllUsersView users={allUsers} />}
          {view === 'profile'  && <AdminProfileView user={user} onLogout={logout} onBack={() => setView('overview')} />}
        </div>
      </div>
    </div>
  )
}

function NotifBadge({ count, color }) {
  return (
    <span style={{ marginLeft:'auto', background:color, color:'#fff', borderRadius:'50%',
      width:18, height:18, display:'flex', alignItems:'center', justifyContent:'center',
      fontSize:10, fontWeight:700, flexShrink:0 }}>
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
        <div style={{ fontSize:48, opacity:0.4 }}>⚙</div>
      </div>

      <div className="stat-grid fade-up-1">
        {[
          { label:'Total Users',     value: stats.users       || 0, sub:'registered accounts' },
          { label:'Verified Artists',value: stats.artists     || 0, sub:'approved artists'    },
          { label:'Published Songs', value: stats.songs       || 0, sub:'live on platform'    },
          { label:'Pending Actions', value: (stats.pendingApps||0)+(stats.pendingSongs||0), sub:'need your review' },
        ].map(s => (
          <div className="stat-card" key={s.label}>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-sub">{s.sub}</div>
          </div>
        ))}
      </div>

      {applications.length > 0 && (
        <div className="card fade-up-2" style={{ borderColor:'rgba(255,165,0,0.3)' }}>
          <div className="card-title">📋 Pending Artist Applications</div>
          <p style={{ fontSize:13, color:'var(--text-secondary)', marginBottom:14 }}>
            {applications.length} artist{applications.length>1?'s':''} waiting for your verification.
          </p>
          <button className="btn btn-ghost" onClick={() => onNav('apps')}>Review Applications →</button>
        </div>
      )}

      {pendingSongs.length > 0 && (
        <div className="card fade-up-3" style={{ borderColor:'var(--border-red)' }}>
          <div className="card-title">♪ Songs Awaiting Review</div>
          <p style={{ fontSize:13, color:'var(--text-secondary)', marginBottom:14 }}>
            {pendingSongs.length} song{pendingSongs.length>1?'s':''} submitted and awaiting approval.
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

/* ─── APPLICATIONS ─── */
function ApplicationsView({ apps, onAction, selected, onSelect }) {
  const [note, setNote] = useState('')

  if (selected) {
    const a = selected
    return (
      <div className="card fade-up" style={{ maxWidth:660 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:24 }}>
          <div className="card-title" style={{ margin:0 }}>📋 Artist Application</div>
          <button className="btn btn-ghost" style={{ padding:'6px 14px', fontSize:12 }} onClick={() => onSelect(null)}>← Back to List</button>
        </div>

        {/* Artist name + email */}
        <div style={{ display:'flex', alignItems:'center', gap:14, padding:'16px 0', borderBottom:'1px solid var(--border-subtle)', marginBottom:20 }}>
          <div style={{ width:48, height:48, borderRadius:'50%', background:'linear-gradient(135deg,#b8600a,#e8801a)', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, fontSize:18 }}>
            {(a.user?.username||'AR').slice(0,2).toUpperCase()}
          </div>
          <div>
            <div style={{ fontWeight:600, fontSize:16 }}>{a.artistName}</div>
            <div style={{ fontSize:13, color:'var(--text-muted)' }}>{a.user?.username} · {a.user?.email}</div>
          </div>
          <span className="badge badge-pending" style={{ marginLeft:'auto' }}>Pending</span>
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'14px 24px', marginBottom:20 }}>
          {[
            { label:'Real Name',   value: a.realName   },
            { label:'Country',     value: a.country || '—' },
            { label:'Genre',       value: a.genre      },
            { label:'Applied',     value: new Date(a.createdAt).toLocaleDateString() },
          ].map(r => (
            <div key={r.label}>
              <div style={{ fontSize:11, fontWeight:600, letterSpacing:'1px', textTransform:'uppercase', color:'var(--text-muted)', marginBottom:4 }}>{r.label}</div>
              <div style={{ fontSize:14 }}>{r.value}</div>
            </div>
          ))}
        </div>

        <div style={{ marginBottom:16 }}>
          <div style={{ fontSize:11, fontWeight:600, letterSpacing:'1px', textTransform:'uppercase', color:'var(--text-muted)', marginBottom:8 }}>Artist Bio</div>
          <div style={{ fontSize:14, color:'var(--text-secondary)', lineHeight:1.7, background:'rgba(255,255,255,0.03)', padding:'12px 14px', borderRadius:8 }}>{a.bio}</div>
        </div>

        <div style={{ marginBottom:16 }}>
          <div style={{ fontSize:11, fontWeight:600, letterSpacing:'1px', textTransform:'uppercase', color:'var(--text-muted)', marginBottom:8 }}>Why Synith AI</div>
          <div style={{ fontSize:14, color:'var(--text-secondary)', lineHeight:1.7, background:'rgba(255,255,255,0.03)', padding:'12px 14px', borderRadius:8 }}>{a.reason}</div>
        </div>

        {/* Social links */}
        <div style={{ display:'flex', flexWrap:'wrap', gap:8, marginBottom:20 }}>
          {a.facebookUrl   && <a href={a.facebookUrl}   target="_blank" rel="noreferrer" className="btn btn-ghost" style={{ fontSize:12, padding:'6px 14px' }}>f Facebook</a>}
          {a.youtubeUrl    && <a href={a.youtubeUrl}    target="_blank" rel="noreferrer" className="btn btn-ghost" style={{ fontSize:12, padding:'6px 14px' }}>▶ YouTube</a>}
          {a.soundcloudUrl && <a href={a.soundcloudUrl} target="_blank" rel="noreferrer" className="btn btn-ghost" style={{ fontSize:12, padding:'6px 14px' }}>☁ SoundCloud</a>}
          {!a.facebookUrl && !a.youtubeUrl && !a.soundcloudUrl && (
            <span style={{ fontSize:13, color:'var(--text-muted)' }}>No social links provided.</span>
          )}
        </div>

        {/* Admin note */}
        <div className="form-group" style={{ marginBottom:20 }}>
          <label className="form-label">Admin Note (optional — sent to artist)</label>
          <textarea className="form-textarea" rows={2} placeholder="e.g. Welcome to Synith! or Please resubmit with more info."
            value={note} onChange={e => setNote(e.target.value)} />
        </div>

        <div style={{ display:'flex', gap:10 }}>
          <button className="btn btn-approve" style={{ padding:'10px 24px', fontSize:13 }} onClick={() => onAction(a.id, 'approve', note)}>✓ Approve Artist</button>
          <button className="btn btn-reject"  style={{ padding:'10px 24px', fontSize:13 }} onClick={() => onAction(a.id, 'reject',  note)}>✗ Reject Application</button>
        </div>
      </div>
    )
  }

  return (
    <div className="card fade-up">
      <div className="card-title">📋 Pending Artist Applications</div>
      {apps.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">✓</div>
          <div className="empty-title">No pending applications</div>
          <div className="empty-desc">All artist applications have been reviewed.</div>
        </div>
      ) : (
        <table className="data-table">
          <thead><tr><th>Artist Name</th><th>Username</th><th>Genre</th><th>Applied</th><th>Action</th></tr></thead>
          <tbody>
            {apps.map(a => (
              <tr key={a.id}>
                <td style={{ color:'var(--text-primary)', fontWeight:500 }}>{a.artistName}</td>
                <td>{a.user?.username}</td>
                <td>{a.genre}</td>
                <td>{new Date(a.createdAt).toLocaleDateString()}</td>
                <td>
                  <button className="btn btn-ghost" style={{ padding:'6px 14px', fontSize:12 }}
                    onClick={() => onSelect(a)}>View Details</button>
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
      <div className="card-title">♪ Song Reviews & Deletion Requests</div>
      <p style={{ fontSize:12, color:'var(--text-muted)', marginBottom:16 }}>
        Review new uploads or process deletion requests from artists.
      </p>
      {songs.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">✓</div>
          <div className="empty-title">No songs pending</div>
          <div className="empty-desc">All submitted songs have been reviewed.</div>
        </div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:0 }}>
          {songs.map(s => (
            <div key={s.id} style={{ padding:'16px 0', borderBottom:'1px solid var(--border-subtle)', display:'flex', alignItems:'center', gap:14, flexWrap:'wrap' }}>
              {/* Cover */}
              <div style={{ width:48, height:48, borderRadius:8, background: s.coverPath
                ? `url(${BASE}/uploads/covers/${s.coverPath}) center/cover`
                : 'linear-gradient(135deg,#1a0505,#3d0808)',
                flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center', fontSize:20, opacity: s.coverPath ? 1 : 0.4 }}>
                {!s.coverPath && '♪'}
              </div>

              {/* Info */}
              <div style={{ flex:1, minWidth:160 }}>
                <div style={{ fontWeight:500, fontSize:14 }}>{s.title}</div>
                <div style={{ fontSize:12, color:'var(--text-muted)', marginTop:2 }}>
                  by {s.artist?.username || '—'} · {s.genre || 'No genre'}
                </div>
              </div>

              {/* Audio preview */}
              {s.filePath && (
                <div style={{ flex:2, minWidth:200 }}>
                  <audio
                    controls
                    style={{ width:'100%', height:32, accentColor:'#e74c3c' }}
                    src={`${BASE}/api/songs/stream/${s.filePath}`}
                  />
                </div>
              )}

              {/* Actions */}
              <div style={{ display:'flex', gap:8, flexShrink:0 }}>
                {s.status === 'delete_requested' ? (
                  <>
                    <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
                      <span className="badge badge-rejected" style={{ fontSize:9, padding:'2px 6px' }}>Deletion Requested</span>
                      <div style={{ display:'flex', gap:6 }}>
                        <button className="btn btn-reject" onClick={() => onAction(s.id, 'approve', true)} title="Permanently delete this song">✓ Confirm Delete</button>
                        <button className="btn btn-ghost" style={{ padding:'6px 14px', fontSize:12 }} onClick={() => onAction(s.id, 'reject', true)} title="Keep this song online">✗ Keep Song</button>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <button className="btn btn-approve" onClick={() => onAction(s.id, 'approve')}>✓ Publish</button>
                    <button className="btn btn-reject"  onClick={() => onAction(s.id, 'reject')}>✗ Reject</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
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
          <thead><tr><th>Username</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th></tr></thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td style={{ color:'var(--text-primary)', fontWeight:500 }}>{u.username}</td>
                <td>{u.email}</td>
                <td><span className={`badge badge-${u.role}`}>{u.role}</span></td>
                <td>
                  {u.role === 'artist'
                    ? <span className={`badge badge-${u.artistStatus||'pending'}`}>{u.artistStatus||'pending'}</span>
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