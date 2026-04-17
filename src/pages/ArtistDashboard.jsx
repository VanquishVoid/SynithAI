import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../styles/Dashboard.css'

const NAV_ITEMS = [
  { icon: '⊞', label: 'Overview',  view: 'overview' },
  { icon: '↑',  label: 'Upload',   view: 'upload' },
  { icon: '♪', label: 'My Songs', view: 'songs' },
  { icon: '◎', label: 'Profile',  view: 'profile' },
]

export default function ArtistDashboard() {
  const navigate    = useNavigate()
  const [activeView, setActiveView] = useState('overview')
  const [user, setUser]             = useState(null)
  const [songs, setSongs]           = useState([])
  const [uploadForm, setUploadForm] = useState({ title: '', genre: '', description: '' })
  const [uploading, setUploading]   = useState(false)
  const [uploadMsg, setUploadMsg]   = useState('')

  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (!stored) { navigate('/login'); return }
    const parsed = JSON.parse(stored)
    if (parsed.role !== 'artist') { navigate('/login'); return }
    setUser(parsed)
    fetchSongs(parsed.id)
  }, [navigate])

  async function fetchSongs(artistId) {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`http://localhost:5000/api/songs/my`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (res.ok) {
        const data = await res.json()
        setSongs(data)
      }
    } catch {
      // backend not yet connected — stays empty
    }
  }

  async function handleUpload(e) {
    e.preventDefault()
    if (!uploadForm.title.trim()) return
    setUploading(true)
    setUploadMsg('')
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('http://localhost:5000/api/songs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(uploadForm)
      })
      if (res.ok) {
        setUploadMsg('Song submitted! An admin will review it before publishing.')
        setUploadForm({ title: '', genre: '', description: '' })
        fetchSongs(user.id)
        setTimeout(() => setActiveView('songs'), 1500)
      } else {
        const data = await res.json()
        setUploadMsg(data.message || 'Upload failed. Try again.')
      }
    } catch {
      setUploadMsg('Cannot reach server. Make sure the backend is running.')
    } finally {
      setUploading(false)
    }
  }

  function handleLogout() {
    localStorage.removeItem('user')
    localStorage.removeItem('token')
    navigate('/')
  }

  if (!user) return null

  const initials   = user.username ? user.username.slice(0, 2).toUpperCase() : 'AR'
  const isApproved = user.artistStatus === 'approved'
  const isPending  = user.artistStatus === 'pending' || !user.artistStatus
  const isRejected = user.artistStatus === 'rejected'

  return (
    <div className="dash-shell">
      {/* ─── SIDEBAR ─── */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <span className="logo-text">Synith AI</span>
          <span className="role-badge artist">Artist</span>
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
            <div className="user-avatar" style={{ background: 'linear-gradient(135deg, #b8600a, #e8801a)' }}>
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
            {isApproved && <span className="badge badge-approved"><span className="badge-dot" />Verified Artist</span>}
            {isPending  && <span className="badge badge-pending"><span className="badge-dot" />Pending Review</span>}
            {isRejected && <span className="badge badge-rejected"><span className="badge-dot" />Not Approved</span>}
          </div>
        </header>

        <div className="dash-content">
          {activeView === 'overview' && (
            <OverviewView
              user={user}
              songs={songs}
              isApproved={isApproved}
              isPending={isPending}
              isRejected={isRejected}
              onGoUpload={() => setActiveView('upload')}
            />
          )}
          {activeView === 'upload' && (
            <UploadView
              isApproved={isApproved}
              isPending={isPending}
              uploadForm={uploadForm}
              setUploadForm={setUploadForm}
              onSubmit={handleUpload}
              uploading={uploading}
              uploadMsg={uploadMsg}
            />
          )}
          {activeView === 'songs'   && <SongsView songs={songs} isApproved={isApproved} />}
          {activeView === 'profile' && <ProfileView user={user} />}
        </div>
      </div>
    </div>
  )
}

/* ─── OVERVIEW ─── */
function OverviewView({ user, songs, isApproved, isPending, isRejected, onGoUpload }) {
  const published = songs.filter(s => s.status === 'approved').length
  const pending   = songs.filter(s => s.status === 'pending').length

  return (
    <>
      <div className="welcome-banner fade-up">
        <div>
          <div className="welcome-title">
            Hey, <span className="red">{user.username}</span>
          </div>
          <div className="welcome-sub">
            {isApproved && 'Your artist profile is verified. Start uploading your music.'}
            {isPending  && 'Your artist account is under review by our admin team.'}
            {isRejected && 'Your artist application was not approved. Contact support for more info.'}
          </div>
        </div>
        <div style={{ fontSize: 48, opacity: 0.4 }}>🎙</div>
      </div>

      {isPending && (
        <div className="pending-notice fade-up-1">
          <div className="pending-notice-icon">⏳</div>
          <div>
            <div className="pending-notice-title">Awaiting Admin Approval</div>
            <div className="pending-notice-desc">
              Your artist account is currently being reviewed. Once an admin approves it,
              you'll be able to upload songs. This usually takes 1–2 business days.
            </div>
          </div>
        </div>
      )}

      {isRejected && (
        <div className="pending-notice fade-up-1" style={{ background: 'rgba(231,76,60,0.08)', borderColor: 'rgba(231,76,60,0.25)' }}>
          <div className="pending-notice-icon">✗</div>
          <div>
            <div className="pending-notice-title" style={{ color: '#ff6b6b' }}>Application Rejected</div>
            <div className="pending-notice-desc">
              Your artist application was rejected. Please contact our support team
              for more details or to reapply.
            </div>
          </div>
        </div>
      )}

      {isApproved && (
        <>
          <div className="stat-grid fade-up-2">
            <div className="stat-card">
              <div className="stat-label">Total Songs</div>
              <div className="stat-value">{songs.length}</div>
              <div className="stat-sub">uploaded by you</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Published</div>
              <div className="stat-value">{published}</div>
              <div className="stat-sub">approved &amp; live</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Under Review</div>
              <div className="stat-value">{pending}</div>
              <div className="stat-sub">awaiting admin</div>
            </div>
          </div>

          <div className="card fade-up-3">
            <div className="card-title">🚀 Quick Actions</div>
            <div style={{ display: 'flex', gap: 12 }}>
              <button className="btn btn-red" onClick={onGoUpload}>↑ Upload New Song</button>
            </div>
          </div>
        </>
      )}
    </>
  )
}

/* ─── UPLOAD VIEW ─── */
function UploadView({ isApproved, isPending, uploadForm, setUploadForm, onSubmit, uploading, uploadMsg }) {
  if (!isApproved) {
    return (
      <div className="card fade-up">
        <div className="card-title">↑ Upload Song</div>
        <div className="empty-state">
          <div className="empty-icon">🔒</div>
          <div className="empty-title">Upload locked</div>
          <div className="empty-desc">
            {isPending
              ? 'You can upload songs once your artist account is approved by an admin.'
              : 'Your account was not approved. You cannot upload songs at this time.'}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="card fade-up" style={{ maxWidth: 560 }}>
      <div className="card-title">↑ Upload New Song</div>
      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 20, lineHeight: 1.6 }}>
        Songs you upload will be reviewed by our admin team before they go live to listeners.
      </div>

      <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="form-group">
          <label className="form-label">Song Title *</label>
          <input
            className="form-input"
            placeholder="e.g. Midnight Drive"
            value={uploadForm.title}
            onChange={e => setUploadForm(p => ({ ...p, title: e.target.value }))}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label">Genre</label>
          <select
            className="form-select"
            value={uploadForm.genre}
            onChange={e => setUploadForm(p => ({ ...p, genre: e.target.value }))}
          >
            <option value="">Select genre...</option>
            {['Pop','R&B','Hip Hop','Rock','Electronic','Jazz','Classical','Indie','Lo-Fi','K-Pop','OPM','Others'].map(g => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label className="form-label">Description</label>
          <textarea
            className="form-textarea"
            placeholder="Tell listeners about this song..."
            value={uploadForm.description}
            onChange={e => setUploadForm(p => ({ ...p, description: e.target.value }))}
          />
        </div>

        {uploadMsg && (
          <div style={{
            padding: '10px 14px',
            borderRadius: 8,
            fontSize: 13,
            background: uploadMsg.includes('submitted') ? 'rgba(80,200,120,0.1)' : 'rgba(231,76,60,0.1)',
            color:      uploadMsg.includes('submitted') ? '#4cca7a' : '#ff6b6b',
            border: `1px solid ${uploadMsg.includes('submitted') ? 'rgba(80,200,120,0.25)' : 'rgba(231,76,60,0.25)'}`
          }}>
            {uploadMsg}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, paddingTop: 4 }}>
          <button className="btn btn-red" type="submit" disabled={uploading}>
            {uploading ? 'Submitting...' : '↑ Submit for Review'}
          </button>
        </div>
      </form>
    </div>
  )
}

/* ─── MY SONGS VIEW ─── */
function SongsView({ songs, isApproved }) {
  if (!isApproved) {
    return (
      <div className="card fade-up">
        <div className="card-title">♪ My Songs</div>
        <div className="empty-state">
          <div className="empty-icon">🔒</div>
          <div className="empty-title">Account pending approval</div>
          <div className="empty-desc">Your songs will appear here once your artist account is verified.</div>
        </div>
      </div>
    )
  }

  return (
    <div className="card fade-up">
      <div className="card-title">♪ My Songs</div>
      {songs.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🎵</div>
          <div className="empty-title">No songs uploaded yet</div>
          <div className="empty-desc">Head to Upload to submit your first song for review.</div>
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Genre</th>
              <th>Status</th>
              <th>Uploaded</th>
            </tr>
          </thead>
          <tbody>
            {songs.map(song => (
              <tr key={song.id}>
                <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{song.title}</td>
                <td>{song.genre || '—'}</td>
                <td>
                  <span className={`badge badge-${song.status}`}>{song.status}</span>
                </td>
                <td>{new Date(song.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

/* ─── PROFILE VIEW ─── */
function ProfileView({ user }) {
  return (
    <div className="card fade-up" style={{ maxWidth: 480 }}>
      <div className="card-title">◎ Artist Profile</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <div style={{
          width: 64, height: 64, borderRadius: '50%',
          background: 'linear-gradient(135deg, #b8600a, #e8801a)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: 700, fontSize: 22
        }}>
          {user.username?.slice(0, 2).toUpperCase()}
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: 16 }}>{user.username}</div>
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>{user.email}</div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {[
          { label: 'Account Type', value: 'Artist' },
          { label: 'Status', value: user.artistStatus || 'pending' },
          { label: 'Member Since', value: user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—' },
        ].map(row => (
          <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid var(--border-subtle)' }}>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{row.label}</span>
            <span style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 500 }}>{row.value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}