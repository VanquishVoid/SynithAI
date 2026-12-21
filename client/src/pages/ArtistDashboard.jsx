import { useNotifications } from '../useNotifications'
import { BASE } from '../config'
import { useEffectEvent, useEffect, useRef, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import '../styles/Dashboard.css'
import '../styles/StaffMobile.css'
import '../styles/Player.css'

const NAV = [
  { icon: '⊞', label: 'Overview', view: 'overview' },
  { icon: '↑', label: 'Upload', view: 'upload' },
  { icon: '♪', label: 'My Songs', view: 'songs' },
  { icon: '💿', label: 'Albums', view: 'albums' },
  { icon: '◎', label: 'Profile', view: 'profile' },
]
const API_URL = `${BASE}/api`
const GENRES = [
  // Pop
  'Pop', 'Dance Pop', 'Electropop', 'Indie Pop', 'Alternative Pop', 'Synth-Pop', 'K-Pop', 'J-Pop', 'OPM',
  // R&B / Soul
  'R&B', 'R&B Soul', 'Neo Soul', 'Contemporary R&B', 'Funk', 'Gospel',
  // Hip-Hop
  'Hip Hop', 'Trap', 'Drill', 'Lo-Fi Hip Hop', 'Conscious Hip Hop', 'Boom Bap',
  // Rock
  'Rock', 'Alternative Rock', 'Indie Rock', 'Classic Rock', 'Hard Rock', 'Punk Rock', 'Post-Rock', 'Emo', 'Grunge', 'Metal', 'Heavy Metal',
  // Electronic
  'Electronic', 'EDM', 'House', 'Deep House', 'Tech House', 'Techno', 'Trance', 'Dubstep', 'Drum and Bass', 'Ambient', 'Chillwave',
  // Jazz / Blues
  'Jazz', 'Blues', 'Soul Jazz', 'Smooth Jazz',
  // Classical / Orchestral
  'Classical', 'Orchestral', 'Cinematic', 'Film Score',
  // Folk / Acoustic
  'Indie', 'Folk', 'Acoustic', 'Singer-Songwriter', 'Country', 'Bluegrass',
  // World / Cultural
  'Afrobeats', 'Latin', 'Reggae', 'Dancehall', 'Bossa Nova', 'Flamenco',
  // Chill / Mood
  'Lo-Fi', 'Chillout', 'Study Music', 'Sleep Music',
  // Others
  'Experimental', 'Spoken Word', 'Podcast', 'Others',
]

/* ════════════════════════════════════════════════════════
   SEARCHABLE SELECT — Reusable combobox for genre picking
════════════════════════════════════════════════════════ */
function SearchableSelect({ options, value, onChange, placeholder = 'Search genre...' }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const containerRef = useRef(null)

  const filtered = query.trim()
    ? options.filter(o => o.toLowerCase().includes(query.toLowerCase()))
    : options

  // Close on outside click
  useEffect(() => {
    function handleClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  function selectOption(opt) {
    onChange(opt)
    setQuery('')
    setOpen(false)
  }

  function clearSelection(e) {
    e.stopPropagation()
    onChange('')
    setQuery('')
  }

  return (
    <div className="searchable-select" ref={containerRef}>
      <div
        className={`searchable-select-trigger ${open ? 'open' : ''} ${value ? 'has-value' : ''}`}
        onClick={() => setOpen(o => !o)}
      >
        <span className="searchable-select-value">
          {value || <span className="searchable-select-placeholder">{placeholder}</span>}
        </span>
        <div className="searchable-select-icons">
          {value && (
            <button className="searchable-select-clear" onClick={clearSelection}>✕</button>
          )}
          <span className="searchable-select-chevron">{open ? '▲' : '▼'}</span>
        </div>
      </div>

      {open && (
        <div className="searchable-select-dropdown">
          <div className="searchable-select-search">
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Type to filter..."
              autoFocus
              onClick={e => e.stopPropagation()}
            />
          </div>
          <div className="searchable-select-list">
            {filtered.length === 0 ? (
              <div className="searchable-select-empty">No genres match "{query}"</div>
            ) : (
              <>
                <button
                  className={`searchable-select-option ${value === '' ? 'selected' : ''}`}
                  onClick={() => selectOption('')}
                >
                  <span className="searchable-select-option-dot" />
                  Any / None
                </button>
                {filtered.map(opt => (
                  <button
                    key={opt}
                    className={`searchable-select-option ${value === opt ? 'selected' : ''}`}
                    onClick={() => selectOption(opt)}
                  >
                    {value === opt && <span className="searchable-select-check">✓</span>}
                    {opt}
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function ArtistDashboard() {
  const navigate = useNavigate()
  const [view, setView] = useState('overview')
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'))
  const [appDetails, setAppDetails] = useState(null)
  const [songs, setSongs] = useState([])
  const [albums, setAlbums] = useState([])
  const [insights, setInsights] = useState(null)
  const [followerCount, setFollowerCount] = useState(0)


  const [currentSong, setCurrentSong] = useState(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentQueue, setCurrentQueue] = useState([])
  const [liked, setLiked] = useState([])

  // Notifications states
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [showNotifCenter, setShowNotifCenter] = useState(false)

  const initialize = useEffectEvent(() => {
    const stored = localStorage.getItem('user')
    if (!stored) { navigate('/login'); return }
    const parsed = JSON.parse(stored)
    if (parsed.role !== 'artist') { navigate('/login'); return }
    syncUser()
    fetchSongs()
    fetchAlbums()
    fetchFollowers()
    fetch(API_URL + '/artist/insights', { headers: { Authorization: 'Bearer ' + localStorage.getItem('token') } })
      .then(res => res.ok ? res.json() : null)
      .then(setInsights)
      .catch(error => console.warn('Insights unavailable', error.message))
    loadNotifications()
    syncLikes()
  })
  useEffect(() => { initialize() }, [navigate])

  useNotifications(loadNotifications)

  async function loadNotifications() {
    try {
      const res = await fetch(`${BASE}/api/auth/notifications`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      if (res.ok) {
        const data = await res.json()
        if (data[0] && data[0].id !== notifications[0]?.id) fetchSongs()
        setNotifications(data)
        setUnreadCount(data.filter(n => !n.isRead).length)
      }
    } catch (err) { console.error("Error loading notifications:", err) }
  }

  async function markRead(id) {
    try {
      const res = await fetch(`${BASE}/api/auth/notifications/${id}/read`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      if (res.ok) {
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n))
        setUnreadCount(prev => Math.max(0, prev - 1))
      }
    } catch (error) { console.warn('Operation failed', error.message) }
  }

  async function dismissNotification(id) {
    try {
      const res = await fetch(`${BASE}/api/auth/notifications/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      if (res.ok) {
        const notifToRemove = notifications.find(n => n.id === id)
        setNotifications(prev => prev.filter(n => n.id !== id))
        if (notifToRemove && !notifToRemove.isRead) {
          setUnreadCount(prev => Math.max(0, prev - 1))
        }
      }
    } catch (error) { console.warn('Operation failed', error.message) }
  }

  async function clearAllNotifications() {
    try {
      const res = await fetch(`${BASE}/api/auth/notifications`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      if (res.ok) {
        setNotifications([])
        setUnreadCount(0)
      }
    } catch (error) { console.warn('Operation failed', error.message) }
  }

  async function markAllRead() {
    try {
      const res = await fetch(`${BASE}/api/auth/notifications/read-all`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      if (res.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, isRead: true })))
        setUnreadCount(0)
      }
    } catch (error) { console.warn('Operation failed', error.message) }
  }

  async function syncUser() {
    try {
      const res = await fetch(`${API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      if (res.ok) {
        const freshUser = await res.json()
        setUser(freshUser)
        localStorage.setItem('user', JSON.stringify(freshUser))

        // Fetch application details if there's a specific status to show notes for
        if (freshUser.artistStatus === 'rejected' || freshUser.artistStatus === 'approved') {
          fetchAppDetails()
        }
      }
    } catch (err) { console.error("Sync user error:", err) }
  }

  async function fetchAppDetails() {
    try {
      const res = await fetch(`${API_URL}/artist/apply/status`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      if (res.ok) {
        setAppDetails(await res.json())
      }
    } catch (err) { console.error("Fetch app details error:", err) }
  }

  async function fetchSongs() {
    try {
      const res = await fetch(`${BASE}/api/artist/my-songs`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      if (res.ok) setSongs(await res.json())
      else setSongs([])
    } catch { setSongs([]) }
  }

  async function fetchAlbums() {
    try {
      const res = await fetch(`${BASE}/api/albums/my`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      if (res.ok) setAlbums(await res.json())
      else setAlbums([])
    } catch { setAlbums([]) }
  }

  async function fetchFollowers() {
    try {
      const res = await fetch(`${BASE}/api/artist/my-followers-count`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      if (res.ok) {
        const data = await res.json()
        setFollowerCount(data.count)
      }
    } catch (error) { console.warn('Operation failed', error.message) }
  }


  async function playSong(song, queue) {
    if (currentSong?.id === song.id) {
      setIsPlaying(!isPlaying)
      return
    }

    try {
      const res = await fetch(API_URL + '/songs/' + song.id + '/play', {
        method: 'POST', headers: { Authorization: 'Bearer ' + localStorage.getItem('token') }
      })
      const data = await res.json()
      if (!res.ok) return window.alert(data.message || 'Playback unavailable')
      setCurrentSong({ ...song, streamUrl: data.streamUrl })
      setCurrentQueue(queue || songs)
      setIsPlaying(true)
    } catch { window.alert('Unable to start playback.') }
  }

  async function syncLikes(songId) {
    try {
      const res = await fetch(API_URL + '/library/likes' + (songId ? '/' + songId : ''), {
        method: songId ? 'POST' : 'GET',
        headers: { Authorization: 'Bearer ' + localStorage.getItem('token') }
      })
      if (!res.ok) throw new Error('Unable to update library')
      const data = await res.json()
      if (!songId) setLiked(data)
      else setLiked(prev => data.liked ? [...prev, songId] : prev.filter(id => id !== songId))
    } catch (error) { console.warn('Library unavailable', error.message) }
  }
  const toggleLike = syncLikes

  function handleProfileUpdate(updatedUser) {
    const merged = { ...user, ...updatedUser }
    setUser(merged)
    localStorage.setItem('user', JSON.stringify(merged))
  }

  function logout() { localStorage.clear(); navigate('/') }

  if (!user) return null
  const initials = (user.username || 'AR').slice(0, 2).toUpperCase()
  const avatarUrl = user.avatarPath ? `${BASE}/uploads/avatars/${user.avatarPath}` : null
  const isApproved = user.artistStatus === 'approved'
  const isPending = user.artistStatus === 'pending'
  const isRejected = user.artistStatus === 'rejected'
  const isIncomplete = !user.artistStatus || user.artistStatus === 'none'

  return (
    <div className="dash-shell staff-shell">
      <aside className="sidebar" style={{ paddingBottom: currentSong ? 88 : 0 }}>
        <div className="sidebar-logo">
          <div className="sidebar-logo-row">
            <div>
              <span className="logo-text">Synith AI</span>
              <span className="role-badge artist">
                {user.artistStatus === 'approved' ? 'Verified Artist' : 'Artist'}
              </span>
            </div>
            <button className="sidebar-avatar-btn" onClick={() => setView('profile')} title="My Profile">
              {avatarUrl
                ? <img src={avatarUrl} alt="avatar" className="sidebar-avatar-img" />
                : <span className="sidebar-avatar-initials" style={{ background: 'linear-gradient(135deg,#b8600a,#e8801a)' }}>{initials}</span>
              }
            </button>
          </div>
        </div>

        <nav className="sidebar-nav">
          {NAV.map(n => (
            <button key={n.view} className={`nav-item ${view === n.view ? 'active' : ''}`}
              onClick={() => setView(n.view)}>
              <span className="nav-icon">{n.icon}</span>{n.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="dash-main" style={{ marginBottom: currentSong ? 88 : 0 }}>
        <header className="topbar">
          <span className="topbar-title">{NAV.find(n => n.view === view)?.label}</span>
          <div className="topbar-right">
            {isApproved && <span className="badge badge-approved"><span className="badge-dot" />Verified Artist</span>}
            {isPending && <span className="badge badge-pending"><span className="badge-dot" />Pending Review</span>}
            {isRejected && <span className="badge badge-rejected"><span className="badge-dot" />Not Approved</span>}
            {isIncomplete && <span className="badge badge-pending"><span className="badge-dot" />Profile Incomplete</span>}
            <div style={{ position: 'relative' }}>
              <button className="topbar-btn" onClick={() => { if (!showNotifCenter) loadNotifications(); setShowNotifCenter(!showNotifCenter) }} title="Notifications">
                <span style={{ fontSize: 20 }}>🔔</span>
                {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
              </button>
              {showNotifCenter && (
                <div className="notif-center">
                  <div className="notif-header">
                    <span>Notifications</span>
                    <div className="notif-header-actions">
                      {notifications.some(n => !n.isRead) && (
                        <button className="notif-clear-btn" onClick={markAllRead} title="Mark all as read" style={{ color: '#4cca7a' }}>
                          ✓
                        </button>
                      )}
                      {notifications.length > 0 && (
                        <button className="notif-clear-btn" onClick={clearAllNotifications} title="Clear all notifications">
                          🗑
                        </button>
                      )}
                      <button className="notif-close-btn" onClick={() => setShowNotifCenter(false)} title="Close">
                        ✕
                      </button>
                    </div>
                  </div>
                  <div className="notif-list">
                    {notifications.length === 0 ? (
                      <div className="notif-empty">
                        <div className="notif-empty-icon">🔔</div>
                        <div>No notifications yet</div>
                        <div className="notif-empty-sub">You're all caught up!</div>
                      </div>
                    ) : (
                      notifications.map(n => (
                        <div key={n.id} className={`notif-item ${n.isRead ? 'read' : 'unread'}`}
                          onClick={() => { markRead(n.id); if (n.link) setView('songs'); setShowNotifCenter(false); }}>
                          <div className="notif-item-icon">{getNotificationIcon(n.title)}</div>
                          <div className="notif-item-content">
                            <div className="notif-item-title">{n.title}</div>
                            <div className="notif-item-msg">{n.message}</div>
                            <div className="notif-item-time">{formatRelativeTime(n.createdAt)}</div>
                          </div>
                          <button className="notif-item-dismiss" onClick={(e) => { e.stopPropagation(); dismissNotification(n.id); }} title="Dismiss">
                            ✕
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="dash-content">
          {view === 'overview' && (
            <OverviewView insights={insights}
              user={user} songs={songs} albums={albums} followerCount={followerCount}
              isApproved={isApproved} isPending={isPending}
              isRejected={isRejected} isIncomplete={isIncomplete}
              appDetails={appDetails}
              onUpload={() => setView('upload')}
              onAlbums={() => setView('albums')}
              onApply={() => navigate('/artist/apply')}
              onPlay={playSong} liked={liked} onLike={toggleLike} currentSong={currentSong} isPlaying={isPlaying}
            />
          )}
          {view === 'upload' && <UploadView isApproved={isApproved} isPending={isPending} onDone={() => { fetchSongs(); setView('songs') }} />}
          {view === 'songs' && <SongsView songs={songs} onRefresh={fetchSongs} onPlay={playSong} liked={liked} onLike={toggleLike} currentSong={currentSong} isPlaying={isPlaying} />}
          {view === 'albums' && <AlbumsView albums={albums} songs={songs} isApproved={isApproved} onRefresh={fetchAlbums} onPlay={playSong} currentSong={currentSong} isPlaying={isPlaying} liked={liked} onLike={toggleLike} />}
          {view === 'profile' && <ArtistProfileView user={user} followerCount={followerCount} onLogout={logout} onProfileUpdate={handleProfileUpdate} />}

        </div>
      </div>

      {currentSong && (
        <PlayerBar
          song={currentSong}
          playing={isPlaying}
          setPlaying={setIsPlaying}
          songs={currentQueue.length ? currentQueue : songs}
          onChangeSong={s => playSong(s, currentQueue)}
          onClose={() => setCurrentSong(null)}
          liked={liked}
          onLike={toggleLike}
        />
      )}
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   NOTIFICATION CENTER HELPERS
   ════════════════════════════════════════════════════════ */
function formatRelativeTime(dateStr) {
  const date = new Date(dateStr)
  const now = new Date()
  const seconds = Math.floor((now - date) / 1000)

  if (seconds < 60) return 'now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`

  return date.toLocaleDateString()
}

function getNotificationIcon(title) {
  if (!title) return '📢'
  const t = title.toLowerCase()
  if (t.includes('follow')) return '👥'
  if (t.includes('release') || t.includes('album') || t.includes('new')) return '🎵'
  if (t.includes('update')) return '📝'
  if (t.includes('like')) return '♡'
  if (t.includes('comment')) return '💬'
  if (t.includes('approve')) return '✅'
  if (t.includes('reject')) return '❌'
  if (t.includes('delet')) return '🗑️'
  return '📢'
}

/* ─── OVERVIEW ─── */
function OverviewView({ insights, user, songs, albums, followerCount, isApproved, isPending, isRejected, isIncomplete, appDetails, onUpload, onAlbums,  onPlay, liked, onLike, currentSong, isPlaying }) {

  const approved = songs.filter(s => s.status === 'approved').length
  const pending = songs.filter(s => s.status === 'pending').length
  const plays = songs.reduce((a, s) => a + (s.plays || 0), 0)
  const pubAlbums = albums.filter(a => a.status === 'published').length
  const playableSongs = songs.filter(s => s.status === 'approved')

  return (
    <>
      <div className="welcome-banner fade-up">
        <div>
          <div className="welcome-title">Hey, <span className="red">{user.username}</span></div>
          <div className="welcome-sub">
            {isApproved && (appDetails?.adminNote || 'Your artist profile is verified. Upload music and create albums.')}
            {isPending && 'Your application is under review.'}
            {isRejected && 'Your application was not approved.'}
            {isIncomplete && 'Complete your artist profile to start uploading.'}
          </div>
        </div>
        <div style={{ fontSize: 48, opacity: 0.4 }}>🎙</div>
      </div>

      {isIncomplete && (
        <div className="complete-profile-banner fade-up-1">
          <div className="complete-profile-icon">📋</div>
          <div className="complete-profile-body">
            <div className="complete-profile-title">Complete Your Artist Profile</div>
            <div className="complete-profile-desc">Fill out a short form to get verified and unlock uploads.</div>
            <Link to="/artist/apply" className="btn btn-red" style={{ marginTop: 12, alignSelf: 'flex-start', textDecoration: 'none' }}>
              🎙 Submit Application →
            </Link>
          </div>
        </div>
      )}
      {isPending && (
        <div className="pending-notice fade-up-1">
          <div className="pending-notice-icon">⏳</div>
          <div>
            <div className="pending-notice-title">Awaiting Admin Approval</div>
            <div className="pending-notice-desc">Once approved you'll be able to upload songs and create albums.</div>
          </div>
        </div>
      )}
      {isRejected && (
        <div className="pending-notice fade-up-1" style={{ background: 'rgba(231,76,60,0.08)', borderColor: 'rgba(231,76,60,0.25)' }}>
          <div className="pending-notice-icon">✗</div>
          <div style={{ flex: 1 }}>
            <div className="pending-notice-title" style={{ color: '#ff6b6b' }}>Application Rejected</div>
            <div className="pending-notice-desc" style={{ marginBottom: 12 }}>
              {appDetails?.adminNote
                ? `Reason: "${appDetails.adminNote}"`
                : "Your application was not approved at this time."}
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <Link to="/artist/apply" className="btn btn-red" style={{ textDecoration: 'none' }}>🎙 Reapply Now →</Link>
            </div>
          </div>
        </div>
      )}
      {isApproved && (
        <>
          <div className="stat-grid fade-up-2">
            {[
              { label: 'Total Songs', value: songs.length, sub: 'uploaded' },
              { label: 'Published', value: approved, sub: 'live songs' },
              { label: 'Followers', value: followerCount, sub: 'verified fans' },
              { label: 'Under Review', value: pending, sub: 'awaiting admin' },
              { label: 'Albums', value: pubAlbums, sub: 'published' },
              { label: 'Monthly listeners', value: insights?.active ?? '—', sub: 'unique listeners in 30 days' },
              { label: 'Total Plays', value: plays, sub: 'across all songs' },
            ].map(s => (

              <div className="stat-card" key={s.label}>
                <div className="stat-label">{s.label}</div>
                <div className="stat-value">{s.value}</div>
                <div className="stat-sub">{s.sub}</div>
              </div>
            ))}
          </div>
          <div className="card fade-up-3">
            <div className="card-title">🚀 Quick Actions</div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <button className="btn btn-red" onClick={onUpload}>↑ Upload Song</button>
              <button className="btn btn-ghost" onClick={onAlbums}>💿 Manage Albums</button>
            </div>
          </div>
          {playableSongs.length > 0 && (
            <div className="fade-up-4">
              <div className="section-header"><span className="section-title">🎵 Preview Your Music</span></div>
              <div className="songs-grid">
                {playableSongs.map(s => (
                  <SongCard key={s.id} song={s} onPlay={() => onPlay(s, playableSongs)} onLike={onLike} liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id && isPlaying} />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </>
  )
}

/* ─── SONG CARD ─── */
function SongCard({ song, onPlay, onLike, liked, isPlaying }) {
  const coverUrl = song.coverPath ? `${BASE}/uploads/covers/${song.coverPath}` : null
  return (
    <div className={`song-card ${isPlaying ? 'playing' : ''}`} onClick={() => onPlay(song)}>
      <div className="song-cover">
        {coverUrl ? <img src={coverUrl} alt={song.title} /> : <div className="song-cover-placeholder">♪</div>}
        <div className="song-play-overlay">{isPlaying ? '⏸' : '▶'}</div>
      </div>
      <div className="song-info">
        <div className="song-title">{song.title}</div>
        <div className="song-artist">{song.artist?.username || 'You'}</div>
        {song.genre && <div className="song-genre">{song.genre}</div>}
        <button aria-label={liked ? 'Unlike song' : 'Like song'} onClick={event => { event.stopPropagation(); onLike(song.id) }}>{liked ? '♥' : '♡'}</button>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   UPLOAD VIEW — Immersive full-panel experience
════════════════════════════════════════════════════════ */
function UploadView({ isApproved, isPending, onDone }) {
  const audioRef = useRef()
  const coverRef = useRef()
  const dropRef = useRef()

  const [form, setForm] = useState({ title: '', genre: '', description: '' })
  const [audioFile, setAudioFile] = useState(null)
  const [coverFile, setCoverFile] = useState(null)
  const [coverPreview, setCoverPreview] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [msg, setMsg] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [step, setStep] = useState(1) // 1=drop, 2=details

  const [aiWriting, setAiWriting] = useState(false)
  const [localDraft, setLocalDraft] = useState(false)
  const [aiWriteError, setAiWriteError] = useState('')

  async function handleAIWriteDescription() {
    setAiWriteError('')
    if (!form.title?.trim() || !form.genre) {
      setAiWriteError("Fill in title and genre first.")
      return
    }

    setAiWriting(true)
    try {
      const res = await fetch(`${BASE}/api/ai/write-description`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          title: form.title,
          genre: form.genre,
          roughDescription: form.description
        })
      })

      const data = await res.json()
      if (res.ok) {
        setLocalDraft(data.source === 'local')
        setForm(p => ({ ...p, description: data.description || '' }))
      } else {
        setAiWriteError(data.message || 'AI error')
      }
    } catch (err) {
      console.error(err)
      setAiWriteError('AI error')
    } finally {
      setAiWriting(false)
    }
  }

  if (!isApproved) return (
    <div className="upload-locked">
      <div className="upload-locked-icon">🔒</div>
      <div className="upload-locked-title">Upload Locked</div>
      <div className="upload-locked-desc">{isPending ? 'Your application is under review. Hang tight.' : 'Your account is not approved for uploads.'}</div>
    </div>
  )

  function handleDrop(e) {
    e.preventDefault(); setDragging(false)
    const f = e.dataTransfer.files[0]
    if (!f) return
    processAudioFile(f)
  }

  function handleAudio(e) {
    const f = e.target.files[0]; if (!f) return
    processAudioFile(f)
  }

  function processAudioFile(f) {
    if (!f.name.toLowerCase().endsWith('.mp3') && f.type !== 'audio/mpeg') {
      setMsg({ type: 'error', text: 'Only MP3 files are accepted.' }); return
    }
    setAudioFile(f); setMsg(null)
    if (!form.title) setForm(p => ({ ...p, title: f.name.replace(/\\.mp3$/i, '').replace(/[-_]/g, ' ') }))
    setStep(2)
  }

  async function submit(e) {
    e.preventDefault()
    if (!audioFile) { setMsg({ type: 'error', text: 'Please select an MP3.' }); return }
    if (!form.title.trim()) { setMsg({ type: 'error', text: 'Song title is required.' }); return }
    setUploading(true); setMsg(null); setProgress(0)
    const fd = new FormData()
    fd.append('audio', audioFile)
    if (coverFile) fd.append('cover', coverFile)
    fd.append('title', form.title.trim())
    fd.append('genre', form.genre)
    fd.append('description', form.description)
    fd.append('lyrics', form.lyrics || '')
    try {
      await new Promise((res, rej) => {
        const xhr = new XMLHttpRequest()
        xhr.open('POST', `${BASE}/api/artist/upload`)
        xhr.setRequestHeader('Authorization', `Bearer ${localStorage.getItem('token')}`)
        xhr.upload.onprogress = ev => { if (ev.lengthComputable) setProgress(Math.round(ev.loaded / ev.total * 100)) }
        xhr.onload = () => xhr.status === 201 ? res() : rej(JSON.parse(xhr.responseText))
        xhr.onerror = () => rej({ message: 'Network error.' })
        xhr.send(fd)
      })
      setMsg({ type: 'success', text: 'Song uploaded! Awaiting admin review.' })
      setForm({ title: '', genre: '', description: '' })
      setAudioFile(null); setCoverFile(null); setCoverPreview(null); setProgress(0); setStep(1)
      setTimeout(onDone, 1600)
    } catch (err) { setMsg({ type: 'error', text: err.message || 'Upload failed.' }) }
    finally { setUploading(false) }
  }

  return (
    <div className="upload-stage">
      {/* ── Step 1: Drop Zone ── */}
      {step === 1 && (
        <div
          ref={dropRef}
          className={`upload-fullzone ${dragging ? 'drag-over' : ''}`}
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => audioRef.current.click()}
        >
          <input ref={audioRef} type="file" accept=".mp3,audio/mpeg" style={{ display: 'none' }} onChange={handleAudio} />

          <div className="upload-fullzone-ring">
            <div className="upload-fullzone-inner">
              <div className="upload-fullzone-icon">{dragging ? '🎵' : '↑'}</div>
              <div className="upload-fullzone-title">{dragging ? 'Release to Upload' : 'Drop Your Track'}</div>
              <div className="upload-fullzone-sub">MP3 only · max 30MB · or click anywhere</div>
            </div>
          </div>

          <div className="upload-fullzone-hint">
            <span className="upload-hint-tag supported">MP3 ✓</span>
          </div>

          {msg && (
            <div className="upload-inline-err" onClick={e => e.stopPropagation()}>{msg.text}</div>
          )}
        </div>
      )}

      {/* ── Step 2: Details ── */}
      {step === 2 && (
        <form className="upload-details-panel" onSubmit={submit}>

          {/* Left — cover art */}
          <div className="upload-details-left">
            <div
              className="upload-cover-canvas"
              style={{ backgroundImage: coverPreview ? `url(${coverPreview})` : undefined }}
              onClick={() => coverRef.current.click()}
            >
              <input ref={coverRef} type="file" accept="image/*" style={{ display: 'none' }}
                onChange={e => { const f = e.target.files[0]; if (f) { setCoverFile(f); setCoverPreview(URL.createObjectURL(f)) } }} />
              {!coverPreview && (
                <div className="upload-cover-placeholder">
                  <span>🖼</span>
                  <span>Add Cover Art</span>
                </div>
              )}
              {coverPreview && (
                <div className="upload-cover-edit">✎ Change</div>
              )}
            </div>

            <div className="upload-file-chip">
              <span className="upload-file-chip-icon">🎵</span>
              <div className="upload-file-chip-info">
                <div className="upload-file-chip-name">{audioFile?.name}</div>
                <div className="upload-file-chip-size">{audioFile ? (audioFile.size / 1024 / 1024).toFixed(2) + ' MB' : ''}</div>
              </div>
              <button type="button" className="upload-file-chip-remove" onClick={() => { setAudioFile(null); setStep(1) }}>✕</button>
            </div>
          </div>

          {/* Right — metadata */}
          <div className="upload-details-right">
            <div className="upload-details-heading">
              <span className="upload-details-step">Step 2 of 2</span>
              <span className="upload-details-title">Track Details</span>
            </div>

            <div className="form-group">
              <label className="form-label">Song Title *</label>
              <input className="form-input upload-input-lg" placeholder="e.g. Midnight Drive"
                value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} required />
            </div>

            {/* Searchable Combobox for Genre */}
            <div className="form-group">
              <label className="form-label">Genre</label>
              <SearchableSelect
                options={GENRES}
                value={form.genre}
                onChange={g => setForm(p => ({ ...p, genre: g }))}
                placeholder="Pick a genre..."
              />
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: 6 }}>
                <label className="form-label" style={{ margin: 0 }}>Description</label>
                <button
                  type="button"
                  className="btn btn-premium"
                  style={{
                    padding: '4px 10px',
                    fontSize: '11px',
                    height: 'auto',
                    minHeight: '0',
                    marginLeft: 'auto',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4
                  }}
                  onClick={handleAIWriteDescription}
                  disabled={aiWriting}
                >
                  {aiWriting && <span className="btn-loading-spinner" />}
                  ✦ Draft description
                </button>
              </div>
              <textarea className="form-textarea" rows={3}
                placeholder="Tell listeners what this song is about..."
                value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
              {localDraft && !aiWriteError && <small>Local draft from your track details. Edit before publishing.</small>}
              {aiWriteError && <div style={{ color: '#ff6b6b', fontSize: '11px', marginTop: 4 }}>{aiWriteError}</div>}
            </div>

            <label className="form-group">
              <span className="form-label">Lyrics (optional)</span>
              <textarea className="form-textarea" rows={3} maxLength={30000}
                placeholder="Paste lyrics or timed lines like [00:12.50]First line"
                value={form.lyrics || ''} onChange={e => setForm(p => ({ ...p, lyrics: e.target.value }))} />
            </label>
            {msg && (
              <div className={`upload-msg ${msg.type}`}>{msg.text}</div>
            )}

            {uploading && (
              <div className="upload-progress-wrap">
                <div className="upload-progress-label">Uploading — {progress}%</div>
                <div className="upload-progress-track">
                  <div className="upload-progress-fill" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setStep(1)} disabled={uploading}>← Back</button>
              <button type="submit" className="btn btn-red upload-submit-btn" disabled={uploading}>
                {uploading ? `Uploading ${progress}%...` : '↑ Submit for Review'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  )
}

/* ─── MY SONGS ─── */
function SongsView({ songs, onRefresh, onPlay, liked, onLike, currentSong, isPlaying }) {
  const cUrl = p => p ? `${BASE}/uploads/covers/${p}` : null
  const approvedSongs = songs.filter(s => s.status === 'approved')

  const [mode, setMode] = useState('list')
  const [editingSong, setEditingSong] = useState(null)
  const [editForm, setEditForm] = useState({ title: '', genre: '', description: '' })
  const [coverFile, setCoverFile] = useState(null)
  const [coverPreview, setCoverPreview] = useState(null)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState(null)
  const coverRef = useRef()

  function startEdit(song) {
    setEditingSong(song)
    setEditForm({ title: song.title || '', genre: song.genre || '', description: song.description || '' })
    setCoverFile(null)
    setCoverPreview(song.coverPath ? `${BASE}/uploads/covers/${song.coverPath}` : null)
    setMsg(null)
    setMode('edit')
  }

  async function handleEditSubmit(e) {
    e.preventDefault()
    if (!editForm.title.trim()) { setMsg({ type: 'error', text: 'Song title is required.' }); return }
    setSaving(true); setMsg(null)
    const fd = new FormData()
    fd.append('title', editForm.title.trim())
    if (editForm.genre) fd.append('genre', editForm.genre)
    if (editForm.description) fd.append('description', editForm.description)
    if (coverFile) fd.append('cover', coverFile)

    try {
      const res = await fetch(`${BASE}/api/artist/song/${editingSong.id}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: fd
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setMsg({ type: 'success', text: 'Changes saved! Awaiting admin re-approval.' })
        onRefresh()
        setTimeout(() => setMode('list'), 2000)
      } else {
        setMsg({ type: 'error', text: data.message || 'Update failed.' })
      }
    } catch {
      setMsg({ type: 'error', text: 'Network error.' })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(song) {
    if (!confirm(`Are you sure you want to delete "${song.title}"?`)) return
    try {
      const res = await fetch(`${BASE}/api/artist/song/${song.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      if (res.ok) {
        alert("Deletion request submitted. An admin will review and process the removal shortly.")
        onRefresh()
      } else {
        const data = await res.json()
        alert(data.message || 'Failed to delete song.')
      }
    } catch {
      alert('Network error.')
    }
  }

  if (mode === 'edit') {
    return (
      <div className="upload-stage fade-up">
        <form className="upload-details-panel" onSubmit={handleEditSubmit}>
          <div className="upload-details-left">
            <div
              className="upload-cover-canvas"
              style={{ backgroundImage: coverPreview ? `url(${coverPreview})` : undefined }}
              onClick={() => coverRef.current.click()}
            >
              <input ref={coverRef} type="file" accept="image/*" style={{ display: 'none' }}
                onChange={e => { const f = e.target.files[0]; if (f) { setCoverFile(f); setCoverPreview(URL.createObjectURL(f)) } }} />
              {!coverPreview && (
                <div className="upload-cover-placeholder">
                  <span>🖼</span>
                  <span>Add Cover Art</span>
                </div>
              )}
              {coverPreview && (
                <div className="upload-cover-edit">✎ Change</div>
              )}
            </div>
          </div>

          <div className="upload-details-right">
            <div className="upload-details-heading">
              <span className="upload-details-title">Edit Song Details</span>
            </div>

            <div className="form-group">
              <label className="form-label">Song Title *</label>
              <input className="form-input upload-input-lg" placeholder="e.g. Midnight Drive"
                value={editForm.title} onChange={e => setEditForm(p => ({ ...p, title: e.target.value }))} required />
            </div>

            <div className="form-group">
              <label className="form-label">Genre</label>
              <SearchableSelect
                options={GENRES}
                value={editForm.genre}
                onChange={g => setEditForm(p => ({ ...p, genre: g }))}
                placeholder="Pick a genre..."
              />
            </div>

            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="form-textarea" rows={3}
                placeholder="Tell listeners what this song is about..."
                value={editForm.description} onChange={e => setEditForm(p => ({ ...p, description: e.target.value }))} />
            </div>

            {msg && (
              <div className={`upload-msg ${msg.type}`}>{msg.text}</div>
            )}

            <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setMode('list')} disabled={saving}>← Cancel</button>
              <button type="submit" className="btn btn-red upload-submit-btn" disabled={saving}>
                {saving ? 'Saving...' : '💾 Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card fade-up">
        <div className="card-title" style={{ justifyContent: 'space-between' }}>
          <span>♪ My Songs</span>
          <button className="btn btn-ghost" style={{ fontSize: 12, padding: '5px 12px' }} onClick={onRefresh}>↺ Refresh</button>
        </div>
        {songs.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">🎵</div>
            <div className="empty-title">No songs yet</div>
            <div className="empty-desc">Upload your first song and wait for admin approval.</div>
          </div>
        ) : (
          <table className="data-table">
            <thead><tr><th>Cover</th><th>Title</th><th>Genre</th><th>Plays</th><th>Status</th><th>Uploaded</th><th></th></tr></thead>
            <tbody>
              {songs.map(s => (
                <tr key={s.id}>
                  <td>
                    <div style={{ width: 40, height: 40, borderRadius: 6, background: cUrl(s.coverPath) ? `url(${cUrl(s.coverPath)}) center/cover` : 'linear-gradient(135deg,#1a0505,#3d0808)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, opacity: cUrl(s.coverPath) ? 1 : 0.4 }}>
                      {!cUrl(s.coverPath) && '♪'}
                    </div>
                  </td>
                  <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{s.title}</td>
                  <td>{s.genre || '—'}</td>
                  <td>{s.plays || 0}</td>
                  <td><span className={`badge badge-${s.status}`}>
                    {s.status === 'delete_requested' ? 'pending deletion' : s.status}
                  </span></td>
                  <td>{new Date(s.createdAt).toLocaleDateString()}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      {s.status === 'approved' && (
                        <button className="btn btn-ghost" style={{ padding: '5px 12px', fontSize: 12, color: currentSong?.id === s.id ? '#e74c3c' : undefined, borderColor: currentSong?.id === s.id ? 'rgba(231,76,60,0.4)' : undefined }}
                          onClick={() => onPlay(s, approvedSongs)}>
                          {currentSong?.id === s.id ? (isPlaying ? '⏸ Playing' : '▶ Paused') : '▶ Play'}
                        </button>
                      )}
                      <button className="btn btn-ghost" style={{ padding: '5px 12px', fontSize: 12 }} onClick={() => startEdit(s)}>
                        ✎ Edit
                      </button>
                      <button className="btn btn-reject" style={{ padding: '5px 12px', fontSize: 12 }} disabled={s.status !== 'approved'} title={s.status !== 'approved' ? 'Only published songs can enter deletion review' : 'Request deletion'} onClick={() => handleDelete(s)}>
                        🗑 Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {approvedSongs.length > 0 && (
        <div className="fade-up-1">
          <div className="section-header"><span className="section-title">▶ Play Your Approved Songs</span></div>
          <div className="songs-grid">
            {approvedSongs.map(s => (
              <SongCard key={s.id} song={s} onPlay={() => onPlay(s, approvedSongs)} onLike={onLike} liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id && isPlaying} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   ALBUMS VIEW — Cinematic shelf + full-bleed manage
════════════════════════════════════════════════════════ */
function AlbumsView({ albums, songs, isApproved, onRefresh, onPlay, currentSong, isPlaying }) {
  const [mode, setMode] = useState('shelf')   // shelf | create | manage
  const [selectedAlbumId, setSelectedAlbumId] = useState(null)
  const coverRef = useRef()
  const [newAlbum, setNewAlbum] = useState({ title: '', description: '', genre: '' })
  const [coverFile, setCoverFile] = useState(null)
  const [coverPreview, setCoverPreview] = useState(null)
  const [creating, setCreating] = useState(false)
  const [msg, setMsg] = useState(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const approvedSongs = songs.filter(s => s.status === 'approved')

  if (!isApproved) return (
    <div className="upload-locked">
      <div className="upload-locked-icon">🔒</div>
      <div className="upload-locked-title">Albums Locked</div>
      <div className="upload-locked-desc">You need to be a verified artist to create albums.</div>
    </div>
  )

  async function createAlbum(e) {
    e.preventDefault()
    if (!newAlbum.title.trim()) { setMsg({ type: 'error', text: 'Album title is required.' }); return }
    setCreating(true); setMsg(null)
    const fd = new FormData()
    fd.append('title', newAlbum.title.trim())
    if (newAlbum.description) fd.append('description', newAlbum.description)
    if (newAlbum.genre) fd.append('genre', newAlbum.genre)
    if (coverFile) fd.append('cover', coverFile)
    try {
      const res = await fetch(`${BASE}/api/albums`, { method: 'POST', headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }, body: fd })
      const data = await res.json()
      if (res.ok) {
        setMsg({ type: 'success', text: 'Album created!' })
        setNewAlbum({ title: '', description: '', genre: '' }); setCoverFile(null); setCoverPreview(null)
        onRefresh()
        setTimeout(() => { setMode('shelf'); setMsg(null) }, 1500)
      } else { setMsg({ type: 'error', text: data.message || 'Failed.' }) }
    } catch { setMsg({ type: 'error', text: 'Network error.' }) }
    finally { setCreating(false) }
  }

  async function togglePublish(album) {
    const endpoint = album.status === 'published' ? 'unpublish' : 'publish'
    try {
      const res = await fetch(`${BASE}/api/albums/${album.id}/${endpoint}`, { method: 'POST', headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
      const data = await res.json()
      if (!res.ok) { alert(data.message); return }
      onRefresh()
    } catch { alert('Network error.') }
  }

  async function deleteAlbum(album) {
    if (!confirm(`Delete "${album.title}"?`)) return
    try {
      const res = await fetch(`${BASE}/api/albums/${album.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
      if (res.ok) { setMode('shelf'); setSelectedAlbumId(null); onRefresh() }
    } catch (error) { console.warn('Operation failed', error.message) }
  }

  async function addSongToAlbum(albumId, songId) {
    try {
      const res = await fetch(`${BASE}/api/albums/${albumId}/songs`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` }, body: JSON.stringify({ songId }) })
      const data = await res.json()
      if (res.ok) onRefresh(); else alert(data.message)
    } catch (error) { console.warn('Operation failed', error.message) }
  }

  async function removeSongFromAlbum(albumId, songId) {
    try {
      await fetch(`${BASE}/api/albums/${albumId}/songs/${songId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
      onRefresh()
    } catch (error) { console.warn('Operation failed', error.message) }
  }

  /* ── MANAGE MODE — full bleed album hero ── */
  if (mode === 'manage' && selectedAlbumId) {
    const album = albums.find(a => a.id === selectedAlbumId)
    if (!album) { setMode('shelf'); return null }
    const cUrl = album.coverPath ? `${BASE}/uploads/covers/${album.coverPath}` : null
    const trackIds = (album.tracks || []).map(t => t.songId || t.song?.id)
    const addable = approvedSongs.filter(s => !trackIds.includes(s.id))
    const trackSongs = (album.tracks || []).sort((a, b) => a.trackNo - b.trackNo).map(t => t.song).filter(Boolean)
    const isThisAlbumActive = trackSongs.some(s => s.id === currentSong?.id)
    const isThisAlbumPlaying = isPlaying && isThisAlbumActive

    return (
      <div className="album-manage-stage">
        {/* ── Hero bg ── */}
        <div className="album-hero-bg" style={{ backgroundImage: cUrl ? `url(${cUrl})` : undefined }} />
        <div className="album-hero-overlay" />

        {/* ── Content ── */}
        <div className="album-hero-content">

          {/* Back + actions bar */}
          <div className="album-hero-topbar">
            <button className="btn btn-ghost album-back-btn" onClick={() => { setMode('shelf'); setSelectedAlbumId(null); onRefresh() }}>
              ← Back to Albums
            </button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className={`btn ${album.status === 'published' ? 'btn-ghost' : 'btn-approve'}`} onClick={() => togglePublish(album)}>
                {album.status === 'published' ? '⬇ Set Draft' : '🌐 Publish'}
              </button>
              <button className="btn btn-reject" onClick={() => deleteAlbum(album)}>🗑</button>
            </div>
          </div>

          {/* Album identity */}
          <div className="album-hero-identity">
            <div className="album-hero-cover" style={{ backgroundImage: cUrl ? `url(${cUrl})` : undefined }}>
              {!cUrl && <span style={{ fontSize: 48, opacity: 0.3 }}>💿</span>}
            </div>
            <div className="album-hero-meta">
              <span className={`badge ${album.status === 'published' ? 'badge-approved' : 'badge-pending'}`}>{album.status}</span>
              <h1 className="album-hero-title">{album.title}</h1>
              {album.genre && <div className="song-genre" style={{ display: 'inline-block' }}>{album.genre}</div>}
              <div className="album-hero-stats">
                <span>{(album.tracks || []).length} track{(album.tracks || []).length !== 1 ? 's' : ''}</span>
                {album.description && <span style={{ color: 'rgba(255,255,255,0.4)' }}>·</span>}
                {album.description && <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13 }}>{album.description}</span>}
              </div>
              {trackSongs.length > 0 && (
                <button className="btn btn-red" style={{ marginTop: 8, alignSelf: 'flex-start' }} onClick={() => onPlay(isThisAlbumActive ? currentSong : trackSongs[0], trackSongs)}>
                  {isThisAlbumPlaying ? '⏸ Pause Album' : '▶ Play Album'}
                </button>
              )}
            </div>
          </div>

          {/* Tracklist + drawer */}
          <div className="album-body">
            {/* Tracklist */}
            <div className="album-tracklist-panel">
              <div className="album-tracklist-header">
                <span>Tracklist</span>
                <button className="btn btn-red" style={{ padding: '7px 16px', fontSize: 12 }} onClick={() => setDrawerOpen(o => !o)}>
                  {drawerOpen ? '✕ Close' : '+ Add Songs'}
                </button>
              </div>

              {(album.tracks || []).length === 0 ? (
                <div className="album-tracklist-empty">No tracks yet. Add your approved songs →</div>
              ) : (
                <div className="album-tracklist">
                  {(album.tracks || []).sort((a, b) => a.trackNo - b.trackNo).map((t, i) => {
                    const s = t.song; if (!s) return null
                    const isThisTrackActive = currentSong?.id === s.id
                    const isThisTrackPlaying = isThisTrackActive && isPlaying
                    const sCover = s.coverPath ? `${BASE}/uploads/covers/${s.coverPath}` : null
                    return (
                      <div key={t.id || t.songId}
                        className={`album-track-row ${isThisTrackActive ? 'playing' : ''}`}
                        onClick={() => onPlay(s, trackSongs)}>
                        <div className="album-track-num">{isThisTrackPlaying ? '⏸' : (isThisTrackActive ? '▶' : i + 1)}</div>
                        <div className="album-track-cover" style={{ backgroundImage: sCover ? `url(${sCover})` : undefined }}>
                          {!sCover && <span style={{ opacity: 0.3, fontSize: 14 }}>♪</span>}
                        </div>
                        <div className="album-track-info">
                          <div className="album-track-title">{s.title}</div>
                          <div className="album-track-genre">{s.genre || '—'}</div>
                        </div>
                        <button className="btn btn-reject" style={{ padding: '4px 10px', fontSize: 11, marginLeft: 'auto', flexShrink: 0 }}
                          onClick={e => { e.stopPropagation(); removeSongFromAlbum(album.id, t.songId || s.id) }}>
                          Remove
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Add Songs Drawer */}
            {drawerOpen && (
              <div className="album-drawer">
                <div className="album-drawer-header">Add Songs</div>
                {addable.length === 0 ? (
                  <div className="album-tracklist-empty">All your approved songs are already in this album.</div>
                ) : (
                  <div className="album-drawer-list">
                    {addable.map(s => {
                      const sCover = s.coverPath ? `${BASE}/uploads/covers/${s.coverPath}` : null
                      return (
                        <div key={s.id} className="album-drawer-row">
                          <div className="album-track-cover" style={{ backgroundImage: sCover ? `url(${sCover})` : undefined }}>
                            {!sCover && <span style={{ opacity: 0.3, fontSize: 14 }}>♪</span>}
                          </div>
                          <div className="album-track-info">
                            <div className="album-track-title">{s.title}</div>
                            <div className="album-track-genre">{s.genre || 'No genre'}</div>
                          </div>
                          <button className="btn btn-approve" style={{ padding: '5px 12px', fontSize: 12, marginLeft: 'auto', flexShrink: 0 }}
                            onClick={() => addSongToAlbum(album.id, s.id)}>
                            + Add
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  /* ── CREATE MODE ── */
  if (mode === 'create') {
    return (
      <div className="album-create-stage fade-up">
        <div className="album-create-header">
          <button className="btn btn-ghost" style={{ padding: '7px 14px', fontSize: 12 }} onClick={() => {
            setMode('shelf');
            setMsg(null);
            setNewAlbum({ title: '', description: '', genre: '' });
            setCoverFile(null);
            setCoverPreview(null);
          }}>← Back</button>
          <span className="album-create-title">Create New Album</span>
        </div>
        <form onSubmit={createAlbum} className="album-create-form">
          {/* Cover art */}
          <div
            className="album-create-cover"
            style={{ backgroundImage: coverPreview ? `url(${coverPreview})` : undefined }}
            onClick={() => coverRef.current.click()}
          >
            <input ref={coverRef} type="file" accept="image/*" style={{ display: 'none' }}
              onChange={e => { const f = e.target.files[0]; if (f) { setCoverFile(f); setCoverPreview(URL.createObjectURL(f)) } }} />
            {!coverPreview && (
              <div className="upload-cover-placeholder">
                <span style={{ fontSize: 40 }}>💿</span>
                <span>Add Album Art</span>
              </div>
            )}
            {coverPreview && <div className="upload-cover-edit">✎ Change</div>}
          </div>

          <div className="album-create-fields">
            <div className="form-group">
              <label className="form-label">Album Title *</label>
              <input className="form-input upload-input-lg" placeholder="e.g. Midnight Sessions"
                value={newAlbum.title} onChange={e => setNewAlbum(p => ({ ...p, title: e.target.value }))} required />
            </div>

            {/* Searchable Combobox for Genre */}
            <div className="form-group">
              <label className="form-label">Genre</label>
              <SearchableSelect
                options={GENRES}
                value={newAlbum.genre}
                onChange={g => setNewAlbum(p => ({ ...p, genre: g }))}
                placeholder="Pick a genre..."
              />
            </div>

            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="form-textarea" rows={3} placeholder="Describe this album..."
                value={newAlbum.description} onChange={e => setNewAlbum(p => ({ ...p, description: e.target.value }))} />
            </div>
            {msg && <div className={`upload-msg ${msg.type}`}>{msg.text}</div>}
            <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>Albums start as <strong style={{ color: 'var(--text-secondary)' }}>Draft</strong>. Publish after adding tracks.</p>
            <button className="btn btn-red upload-submit-btn" type="submit" disabled={creating}>
              {creating ? 'Creating...' : '💿 Create Album'}
            </button>
          </div>
        </form>
      </div>
    )
  }

  /* ── SHELF MODE ── */
  return (
    <div className="albums-shelf-stage fade-up">
      <div className="albums-shelf-topbar">
        <div className="albums-shelf-stats">
          <span>{albums.length} album{albums.length !== 1 ? 's' : ''}</span>
          <span className="albums-shelf-dot">·</span>
          <span>{albums.filter(a => a.status === 'published').length} published</span>
        </div>
        <button className="btn btn-red" onClick={() => setMode('create')}>+ New Album</button>
      </div>

      {albums.length === 0 ? (
        <div className="albums-empty-stage">
          <div className="albums-empty-icon">💿</div>
          <div className="albums-empty-title">No Albums Yet</div>
          <div className="albums-empty-desc">Create your first album to showcase your music in style.</div>
          <button className="btn btn-red" style={{ marginTop: 20 }} onClick={() => setMode('create')}>+ Create Your First Album</button>
        </div>
      ) : (
        <div className="albums-shelf">
          {albums.map(album => {
            const cUrl = album.coverPath ? `${BASE}/uploads/covers/${album.coverPath}` : null
            const trackCount = (album.tracks || []).length
            const totalPlays = (album.tracks || []).reduce((a, t) => a + (t.song?.plays || 0), 0)
            return (
              <div key={album.id} className="album-shelf-card" onClick={() => { setSelectedAlbumId(album.id); setMode('manage') }}>
                <div className="album-shelf-cover" style={{ backgroundImage: cUrl ? `url(${cUrl})` : undefined }}>
                  {!cUrl && <span className="album-shelf-nocover">💿</span>}
                  <div className="album-shelf-hover">
                    <span className="album-shelf-play">Manage →</span>
                  </div>
                  <div className="album-shelf-status-badge">
                    <span className={`badge ${album.status === 'published' ? 'badge-approved' : 'badge-pending'}`}>{album.status}</span>
                  </div>
                </div>
                <div className="album-shelf-info">
                  <div className="album-shelf-title">{album.title}</div>
                  <div className="album-shelf-meta">
                    <span>{trackCount} track{trackCount !== 1 ? 's' : ''}</span>
                    {album.genre && <><span>·</span><span>{album.genre}</span></>}
                  </div>
                  {totalPlays > 0 && <div className="album-shelf-plays">{totalPlays.toLocaleString()} plays</div>}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   ARTIST PROFILE  (mirrors listener profile layout)
════════════════════════════════════════════════════════ */
function ArtistBilling() {
  const [available, setAvailable] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const token = localStorage.getItem('token')
  useEffect(() => {
    const controller = new AbortController()
    fetch(BASE + '/api/stripe/status', { signal:controller.signal,headers:{Authorization:'Bearer '+token} })
      .then(res => res.ok ? res.json() : null)
      .then(data => setAvailable(data?.manageBilling))
      .catch(() => {})
    return () => controller.abort()
  }, [token])
  async function openPortal() {
    setBusy(true)
    try {
      const res = await fetch(BASE+'/api/stripe/portal',{method:'POST',headers:{Authorization:'Bearer '+token}})
      if (!res.ok) throw new Error()
      window.location.assign((await res.json()).url)
    } catch { setError('Could not open billing. Please retry.'); setBusy(false) }
  }
  return available && <div><button className="btn btn-ghost" disabled={busy} onClick={openPortal}>Manage billing</button>{error && <p role="alert">{error}</p>}</div>
}

function ArtistProfileView({ user, followerCount, onLogout, onProfileUpdate }) {

  const fileRef = useRef()
  const initials = (user.username || 'AR').slice(0, 2).toUpperCase()
  const avatarUrl = user.avatarPath ? `${BASE}/uploads/avatars/${user.avatarPath}` : null
  const statusColor = { approved: '#4cca7a', pending: '#ffaa44', rejected: '#ff6b6b' }[user.artistStatus] || '#ffaa44'
  const statusLabel = { approved: 'Verified', pending: 'Pending Verification', rejected: 'Not Approved', none: 'Incomplete', '': 'Incomplete' }[user.artistStatus] || 'Incomplete'

  const [avatarPreview, setAvatarPreview] = useState(null)
  const [avatarSaving, setAvatarSaving] = useState(false)
  const [username, setUsername] = useState(user.username || '')
  const [bio, setBio] = useState(user.bio || '')
  const [editInfo, setEditInfo] = useState(false)
  const [infoSaving, setInfoSaving] = useState(false)
  const [infoMsg, setInfoMsg] = useState(null)
  const [showPw, setShowPw] = useState(false)
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' })
  const [pwSaving, setPwSaving] = useState(false)
  const [pwMsg, setPwMsg] = useState(null)

  const [today] = useState(Date.now)

  const memberSince = user.createdAt ? new Date(user.createdAt) : null
  const memberMonths = memberSince
    ? Math.max(1, Math.round((today - memberSince.getTime()) / (1000 * 60 * 60 * 24 * 30)))
    : 0

  async function uploadAvatar(file) {
    setAvatarSaving(true)
    try {
      const fd = new FormData()
      fd.append('avatar', file)
      const res = await fetch(`${BASE}/api/auth/profile`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: fd
      })
      const data = await res.json()
      if (res.ok) onProfileUpdate(data.user)
    } catch (error) { console.warn('Operation failed', error.message) }
    finally { setAvatarSaving(false) }
  }

  async function saveInfo() {
    setInfoSaving(true); setInfoMsg(null)
    try {
      const fd = new FormData()
      fd.append('username', username.trim())
      fd.append('bio', bio.trim())
      const res = await fetch(`${BASE}/api/auth/profile`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: fd
      })
      const data = await res.json()
      if (res.ok) {
        setInfoMsg({ ok: true, text: 'Profile saved!' })
        onProfileUpdate(data.user)
        setEditInfo(false)
        setTimeout(() => setInfoMsg(null), 3000)
      } else {
        setInfoMsg({ ok: false, text: data.message || 'Save failed.' })
      }
    } catch { setInfoMsg({ ok: false, text: 'Network error.' }) }
    finally { setInfoSaving(false) }
  }

  function cancelEdit() {
    setEditInfo(false); setShowPw(false)
    setUsername(user.username || ''); setBio(user.bio || '')
    setPwForm({ current: '', next: '', confirm: '' })
    setPwMsg(null); setInfoMsg(null)
  }

  async function changePassword(e) {
    e.preventDefault(); setPwMsg(null)
    if (!pwForm.current || !pwForm.next || !pwForm.confirm) {
      setPwMsg({ ok: false, text: 'All password fields are required.' }); return
    }
    if (pwForm.next.length < 6) {
      setPwMsg({ ok: false, text: 'New password must be at least 6 characters.' }); return
    }
    if (pwForm.next !== pwForm.confirm) {
      setPwMsg({ ok: false, text: 'New password and confirmation do not match.' }); return
    }
    setPwSaving(true)
    try {
      const res = await fetch(`${BASE}/api/auth/change-password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ currentPassword: pwForm.current, newPassword: pwForm.next }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setPwMsg({ ok: true, text: data.message || 'Password updated successfully.' })
        setPwForm({ current: '', next: '', confirm: '' })
        setShowPw(false)
        setTimeout(() => setPwMsg(null), 3500)
      } else {
        setPwMsg({ ok: false, text: data.message || 'Failed to update password.' })
      }
    } catch { setPwMsg({ ok: false, text: 'Network error.' }) }
    finally { setPwSaving(false) }
  }

  const msgStyle = (ok) => ({
    padding: '10px 14px', borderRadius: 8, fontSize: 13,
    background: ok ? 'rgba(80,200,120,0.1)' : 'rgba(231,76,60,0.1)',
    color: ok ? '#4cca7a' : '#ff6b6b',
    border: `1px solid ${ok ? 'rgba(80,200,120,0.25)' : 'rgba(231,76,60,0.25)'}`,
  })

  return (
    <div className="profile-page fade-up">
      <div className="profile-hero">
        <div className="profile-hero-bg" style={{ background: 'linear-gradient(135deg, rgba(139,0,0,0.35) 0%, rgba(192,57,43,0.2) 50%, transparent 100%)' }} />
        <div className="profile-avatar-wrap">
          <div className="profile-avatar" onClick={() => fileRef.current.click()}>
            {(avatarPreview || avatarUrl)
              ? <img src={avatarPreview || avatarUrl} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
              : <span className="profile-avatar-initials">{initials}</span>}
            <div className="profile-avatar-overlay">{avatarSaving ? '⏳' : '📷'}</div>
          </div>
          <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }}
            onChange={e => {
              const f = e.target.files[0]
              if (!f) return
              setAvatarPreview(URL.createObjectURL(f))
              uploadAvatar(f)
            }} />
          <div className="profile-avatar-hint">{avatarSaving ? 'Uploading…' : 'Click to change photo'}</div>
        </div>
        <div className="profile-hero-info">
          <h1 className="profile-username">{user.username}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="badge badge-artist">
              {user.artistStatus === 'approved' ? 'Verified Artist' : 'Artist'}
            </span>
            {user.artistStatus && (
              <span className="badge" style={{
                background: `${statusColor}18`,
                color: statusColor,
                border: `1px solid ${statusColor}44`
              }}>
                {statusLabel}
              </span>
            )}
          </div>
          <p className="profile-email">{user.email}</p>
          <p className="profile-since">
            Member since {memberSince ? memberSince.toLocaleDateString('en-US', { year: 'numeric', month: 'long' }) : '—'}
          </p>
        </div>
      </div>

      <div className="profile-info-bar fade-up">
        <div className="profile-info-bar-top">
          <div className="profile-info-bar-bio">
            {!editInfo && (
              <p className="profile-bio-text" style={{ margin: 0 }}>
                {user.bio || <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>No bio yet — click Edit to add one.</span>}
              </p>
            )}
          </div>
          <div className="profile-info-bar-actions">
            {!editInfo ? (
              <button className="btn btn-ghost" style={{ fontSize: 12, padding: '7px 16px' }}
                onClick={() => setEditInfo(true)}>✎ Edit Information</button>
            ) : (
              <>
                <button className="btn btn-ghost" style={{ fontSize: 12, padding: '7px 14px' }} onClick={cancelEdit}>✕ Cancel</button>
                <button className="btn btn-red" style={{ fontSize: 12, padding: '7px 16px' }}
                  onClick={saveInfo} disabled={infoSaving}>
                  {infoSaving ? 'Saving…' : '✓ Save Changes'}
                </button>
              </>
            )}
          </div>
        </div>
        {infoMsg && <div style={msgStyle(infoMsg.ok)}>{infoMsg.text}</div>}
        {pwMsg && <div style={msgStyle(pwMsg.ok)}>{pwMsg.text}</div>}
        {editInfo && (
          <div className="profile-edit-grid">
            <div className="form-group">
              <label className="form-label">Display Name</label>
              <input className="form-input" value={username}
                onChange={e => setUsername(e.target.value)} maxLength={50} placeholder="Your artist name" />
              <span style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'right' }}>{username.length}/50</span>
            </div>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Bio</label>
              <textarea className="form-textarea" value={bio}
                onChange={e => setBio(e.target.value)} maxLength={500}
                placeholder="Tell the world about your music…"
                style={{ minHeight: 80, resize: 'vertical' }} />
              <span style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'right' }}>{bio.length}/500</span>
            </div>
            <div style={{ gridColumn: '1 / -1', borderTop: '1px solid var(--border-subtle)', paddingTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Password</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {showPw ? 'Fill in the fields below to update your password.' : 'Click to change your account password.'}
                </div>
              </div>
              <button className="btn btn-ghost" style={{ fontSize: 12, padding: '7px 14px' }}
                onClick={() => { setShowPw(s => !s); setPwMsg(null) }}>
                {showPw ? '✕ Hide' : '🔒 Update Password'}
              </button>
            </div>
            {showPw && (
              <>
                <div className="form-group">
                  <label className="form-label">Current Password</label>
                  <input className="form-input" type="password" autoComplete="current-password"
                    value={pwForm.current} onChange={e => setPwForm(p => ({ ...p, current: e.target.value }))} placeholder="••••••••" />
                </div>
                <div className="form-group">
                  <label className="form-label">New Password</label>
                  <input className="form-input" type="password" autoComplete="new-password"
                    value={pwForm.next} onChange={e => setPwForm(p => ({ ...p, next: e.target.value }))} placeholder="Min. 6 characters" />
                </div>
                <div className="form-group">
                  <label className="form-label">Confirm New Password</label>
                  <input className="form-input" type="password" autoComplete="new-password"
                    value={pwForm.confirm} onChange={e => setPwForm(p => ({ ...p, confirm: e.target.value }))} placeholder="Repeat new password" />
                </div>
                <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <button className="btn btn-red" style={{ fontSize: 12, padding: '8px 18px' }}
                    onClick={changePassword} disabled={pwSaving}>
                    {pwSaving ? 'Updating…' : '🔒 Update Password'}
                  </button>
                  {pwForm.next.length > 0 && (
                    <span style={{ fontSize: 11, color: pwForm.next.length < 6 ? '#ff6b6b' : pwForm.next.length < 10 ? '#ffaa44' : '#4cca7a' }}>
                      {pwForm.next.length < 6 ? 'Too short' : pwForm.next.length < 10 ? 'Fair' : 'Strong'}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        )}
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
              { label: 'Account Type', value: user.artistStatus === 'approved' ? 'Verified Artist' : 'Artist' },
              { label: 'Artist Status', value: statusLabel, color: statusColor },
              { label: 'Member Since', value: memberSince ? memberSince.toLocaleDateString() : '—' },
            ].map(r => (
              <div className="profile-info-row" key={r.label}>
                <span className="profile-info-label">{r.label}</span>
                <span className="profile-info-value" style={r.color ? { color: r.color } : undefined}>{r.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="profile-section-card">
          <div className="profile-section-header">
            <span className="profile-section-title">Artist Stats</span>
          </div>
          <div className="stat-grid" style={{ marginTop: 4 }}>
            <div className="stat-card">
              <div className="stat-label">Followers</div>
              <div className="stat-value">{followerCount}</div>
              <div className="stat-sub">verified fans</div>
            </div>
            <div className="stat-card">

              <div className="stat-label">Status</div>
              <div className="stat-value" style={{ fontSize: 28, letterSpacing: 0.5 }}>{statusLabel}</div>
              <div className="stat-sub">verification</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Months Active</div>
              <div className="stat-value">{memberMonths}</div>
              <div className="stat-sub">since you joined</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Member Since</div>
              <div className="stat-value" style={{ fontSize: 28, letterSpacing: 0.5 }}>
                {memberSince ? memberSince.getFullYear() : '—'}
              </div>
              <div className="stat-sub">year joined</div>
            </div>
          </div>
          <div style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {[
              { label: 'Upload Songs', icon: '↑', active: user.artistStatus === 'approved' },
              { label: 'Create Albums', icon: '💿', active: user.artistStatus === 'approved' },
              { label: 'Verified Badge', icon: '✓', active: user.artistStatus === 'approved' },
              { label: 'Apply to Verify', icon: '🎙', active: user.artistStatus !== 'approved' },
              { label: 'Profile Public', icon: '◎', active: true },
            ].map(f => (
              <span key={f.label} style={{
                display: 'inline-flex', alignItems: 'center', gap: 5,
                padding: '4px 10px', borderRadius: 50,
                fontSize: 11, fontWeight: 600,
                background: f.active ? 'rgba(231,76,60,0.1)' : 'rgba(255,255,255,0.03)',
                border: `1px solid ${f.active ? 'rgba(231,76,60,0.25)' : 'rgba(255,255,255,0.06)'}`,
                color: f.active ? '#ff6b6b' : 'rgba(255,255,255,0.2)',
                textDecoration: f.active ? 'none' : 'line-through',
                opacity: f.active ? 1 : 0.5,
              }}>
                {f.icon} {f.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div style={{ padding: '0 40px 48px' }}>
        <ArtistBilling />
        <button className="btn btn-reject" onClick={onLogout}
          style={{ padding: '13px 32px', fontSize: 14, borderRadius: 12 }}>
          ← Log Out
        </button>
      </div>
    </div>
  )
}

/* ─── PLAYER BAR ─── */
function PlayerBar({ song, songs, playing, setPlaying, onChangeSong, onClose }) {
  const audioRef = useRef(null)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.8)
  const [muted, setMuted] = useState(false)
  const idx = songs.findIndex(s => s.id === song.id)

  useEffect(() => {
    if (!audioRef.current || !song) return
    if (playing) {
      audioRef.current.play().catch(() => setPlaying(false))
    } else {
      audioRef.current.pause()
    }
  }, [song, playing, setPlaying])

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = muted ? 0 : volume
  }, [volume, muted])

  const fmt = s => (!s || isNaN(s)) ? '0:00' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
  function togglePlay() {
    if (!audioRef.current) return
    if (playing) { audioRef.current.pause(); setPlaying(false) }
    else { audioRef.current.play(); setPlaying(true) }
  }

  const coverUrl = song.coverPath ? `${BASE}/uploads/covers/${song.coverPath}` : null
  return (
    <div className="player-bar">
      <audio ref={audioRef} src={`${BASE}${song.streamUrl}`}
        onTimeUpdate={e => setCurrent(e.target.currentTime)}
        onLoadedMetadata={e => setDuration(e.target.duration)}
        onEnded={() => { if (idx < songs.length - 1) onChangeSong(songs[idx + 1]) }}
      />
      <div className="player-info">
        <div className="player-cover">
          {coverUrl ? <img src={coverUrl} alt={song.title} /> : <div className="player-cover-fallback">♪</div>}
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="player-title">{song.title}</div>
          <div className="player-artist">{song.artist?.username || 'You'}</div>
        </div>
      </div>
      <div className="player-controls">
        <button className="player-btn" onClick={() => idx > 0 && onChangeSong(songs[idx - 1])} disabled={idx === 0}>⏮</button>
        <button className="player-btn player-play" onClick={togglePlay}>{playing ? '⏸' : '▶'}</button>
        <button className="player-btn" onClick={() => idx < songs.length - 1 && onChangeSong(songs[idx + 1])} disabled={idx === songs.length - 1}>⏭</button>
        <div className="player-progress">
          <span className="player-time">{fmt(current)}</span>
          <input type="range" min={0} max={100} value={duration ? (current / duration) * 100 : 0}
            onChange={e => { if (audioRef.current) audioRef.current.currentTime = (e.target.value / 100) * duration }}
            className="player-slider" />
          <span className="player-time">{fmt(duration)}</span>
        </div>
      </div>
      <div className="player-volume">
        <button className="player-btn" onClick={() => setMuted(m => !m)}>
          {muted || volume === 0 ? '🔇' : volume < 0.5 ? '🔉' : '🔊'}
        </button>
        <input type="range" min={0} max={1} step={0.01} value={muted ? 0 : volume}
          onChange={e => { setVolume(Number(e.target.value)); setMuted(false) }}
          className="player-slider volume-slider" />
        <button className="player-btn player-close" onClick={onClose} title="Close player">✕</button>
      </div>
    </div>
  )
}