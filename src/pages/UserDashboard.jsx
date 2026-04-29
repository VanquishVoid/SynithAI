import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../styles/Dashboard.css'
import '../styles/Player.css'

const NAV = [
  { icon: '⊞', label: 'Home',         view: 'home'         },
  { icon: '♪', label: 'Browse',       view: 'browse'       },
  { icon: '♡', label: 'Library',      view: 'library'      },
  { icon: '◎', label: 'Profile',      view: 'profile'      },
  { icon: '★', label: 'Subscription', view: 'subscription' },
]
const BASE = 'http://localhost:5000'

export default function UserDashboard() {
  const navigate = useNavigate()
  const [view, setView]               = useState('home')
  const [user, setUser]               = useState(null)
  const [songs, setSongs]             = useState([])
  const [currentSong, setCurrentSong] = useState(null)
  const [liked, setLiked]             = useState([])

  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (!stored) { navigate('/login'); return }
    const parsed = JSON.parse(stored)
    if (parsed.role !== 'user') { navigate('/login'); return }
    setUser(parsed)
    loadSongs()
    setLiked(JSON.parse(localStorage.getItem('synith_liked') || '[]'))
  }, [navigate])

  async function loadSongs() {
    try {
      const res = await fetch(`${BASE}/api/songs/approved`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      if (res.ok) setSongs(await res.json())
    } catch {}
  }

  function playSong(song) {
    setCurrentSong(song)
    fetch(`${BASE}/api/songs/${song.id}/play`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    }).catch(() => {})
  }

  function toggleLike(songId) {
    setLiked(prev => {
      const next = prev.includes(songId) ? prev.filter(i => i !== songId) : [...prev, songId]
      localStorage.setItem('synith_liked', JSON.stringify(next))
      return next
    })
  }

  function logout() {
    localStorage.clear()
    navigate('/')
  }

  if (!user) return null
  const initials   = (user.username || 'U').slice(0, 2).toUpperCase()
  const likedSongs = songs.filter(s => liked.includes(s.id))

  return (
    // ── Key fix: sidebar height accounts for player bar ──
    <div className="dash-shell">
      <aside className="sidebar" style={{ paddingBottom: currentSong ? 88 : 24 }}>
        <div className="sidebar-logo">
          <span className="logo-text">Synith AI</span>
          <span className="role-badge user">Listener</span>
        </div>
        <nav className="sidebar-nav">
          {NAV.map(n => (
            <button key={n.view} className={`nav-item ${view === n.view ? 'active' : ''}`}
              onClick={() => setView(n.view)}>
              <span className="nav-icon">{n.icon}</span>{n.label}
            </button>
          ))}
        </nav>

        {/* ── User chip at bottom of sidebar (no logout here) ── */}
        <div className="sidebar-footer">
          <div className="user-info" style={{ cursor: 'pointer' }} onClick={() => setView('profile')}>
            <div className="user-avatar">{initials}</div>
            <div>
              <div className="user-name">{user.username}</div>
              <div className="user-email" style={{ fontSize: 10 }}>{user.email}</div>
            </div>
          </div>
        </div>
      </aside>

      <div className="dash-main" style={{ marginBottom: currentSong ? 88 : 0 }}>
        <header className="topbar">
          <span className="topbar-title">{NAV.find(n => n.view === view)?.label}</span>
          <div className="topbar-right">
            <span className="topbar-greeting">Welcome, <span>{user.username}</span></span>
          </div>
        </header>

        <div className="dash-content">
          {view === 'home'         && <HomeView    songs={songs}      liked={liked} onPlay={playSong} onLike={toggleLike} currentSong={currentSong} />}
          {view === 'browse'       && <BrowseView  songs={songs}      liked={liked} onPlay={playSong} onLike={toggleLike} currentSong={currentSong} />}
          {view === 'library'      && <LibraryView songs={likedSongs} liked={liked} onPlay={playSong} onLike={toggleLike} currentSong={currentSong} />}
          {view === 'profile'      && <ProfileView user={user} onLogout={logout} />}
          {view === 'subscription' && <SubscriptionView />}
        </div>
      </div>

      {currentSong && (
        <PlayerBar
          song={currentSong}
          songs={songs}
          onChangeSong={setCurrentSong}
          onClose={() => setCurrentSong(null)}
          liked={liked}
          onLike={toggleLike}
        />
      )}
    </div>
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
        <div className="song-artist">{song.artist?.username || 'Unknown'}</div>
        {song.genre && <div className="song-genre">{song.genre}</div>}
      </div>
      <button className={`song-like-btn ${liked ? 'liked' : ''}`}
        onClick={e => { e.stopPropagation(); onLike(song.id) }}>
        {liked ? '♥' : '♡'}
      </button>
    </div>
  )
}

/* ─── HOME ─── */
function HomeView({ songs, liked, onPlay, onLike, currentSong }) {
  const recent  = [...songs].slice(0, 6)
  const popular = [...songs].sort((a, b) => (b.plays || 0) - (a.plays || 0)).slice(0, 6)
  return (
    <>
      <div className="welcome-banner fade-up">
        <div>
          <div className="welcome-title">What do you want to <span className="red">listen</span> today?</div>
          <div className="welcome-sub">{songs.length} song{songs.length !== 1 ? 's' : ''} available</div>
        </div>
        <div style={{ fontSize: 48, opacity: 0.4 }}>🎧</div>
      </div>
      {songs.length === 0 ? (
        <div className="card fade-up-1">
          <div className="empty-state">
            <div className="empty-icon">🎵</div>
            <div className="empty-title">No songs yet</div>
            <div className="empty-desc">Check back once artists upload music and the admin approves it.</div>
          </div>
        </div>
      ) : (
        <>
          <div className="fade-up-1">
            <div className="section-header"><span className="section-title">🔥 New Releases</span></div>
            <div className="songs-grid">
              {recent.map(s => <SongCard key={s.id} song={s} onPlay={onPlay} onLike={onLike} liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id} />)}
            </div>
          </div>
          <div className="fade-up-2">
            <div className="section-header"><span className="section-title">📈 Most Played</span></div>
            <div className="songs-grid">
              {popular.map(s => <SongCard key={s.id} song={s} onPlay={onPlay} onLike={onLike} liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id} />)}
            </div>
          </div>
        </>
      )}
    </>
  )
}

/* ─── BROWSE ─── */
function BrowseView({ songs, liked, onPlay, onLike, currentSong }) {
  const [search, setSearch] = useState('')
  const [genre, setGenre]   = useState('')
  const genres   = [...new Set(songs.map(s => s.genre).filter(Boolean))]
  const filtered = songs.filter(s =>
    (!search || s.title.toLowerCase().includes(search.toLowerCase()) || (s.artist?.username || '').toLowerCase().includes(search.toLowerCase())) &&
    (!genre  || s.genre === genre)
  )
  return (
    <>
      <div className="fade-up" style={{ display: 'flex', gap: 12, marginBottom: 8 }}>
        <input className="form-input" placeholder="Search songs or artists..." value={search} onChange={e => setSearch(e.target.value)} />
        <select className="form-select" value={genre} onChange={e => setGenre(e.target.value)} style={{ minWidth: 140 }}>
          <option value="">All Genres</option>
          {genres.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
      </div>
      {filtered.length === 0 ? (
        <div className="card fade-up"><div className="empty-state">
          <div className="empty-icon">🔍</div>
          <div className="empty-title">{songs.length === 0 ? 'No songs yet' : 'No results'}</div>
          <div className="empty-desc">{songs.length === 0 ? 'Check back later.' : 'Try a different search.'}</div>
        </div></div>
      ) : (
        <div className="songs-grid fade-up-1">
          {filtered.map(s => <SongCard key={s.id} song={s} onPlay={onPlay} onLike={onLike} liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id} />)}
        </div>
      )}
    </>
  )
}

/* ─── LIBRARY ─── */
function LibraryView({ songs, liked, onPlay, onLike, currentSong }) {
  return (
    <>
      <div className="section-header fade-up"><span className="section-title">♥ Liked Songs</span></div>
      {songs.length === 0 ? (
        <div className="card fade-up"><div className="empty-state">
          <div className="empty-icon">♡</div>
          <div className="empty-title">No liked songs</div>
          <div className="empty-desc">Tap the heart on any song to save it here.</div>
        </div></div>
      ) : (
        <div className="songs-grid fade-up-1">
          {songs.map(s => <SongCard key={s.id} song={s} onPlay={onPlay} onLike={onLike} liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id} />)}
        </div>
      )}
    </>
  )
}

/* ═══════════════════════════════════════════════════
   FULL-PAGE PROFILE VIEW
═══════════════════════════════════════════════════ */
function ProfileView({ user, onLogout }) {
  const fileRef                         = useRef()
  const [avatarPreview, setAvatarPreview] = useState(null)
  const [bio, setBio]                   = useState(user.bio || '')
  const [editBio, setEditBio]           = useState(false)
  const initials = (user.username || 'U').slice(0, 2).toUpperCase()

  function handleAvatarChange(e) {
    const f = e.target.files[0]
    if (!f) return
    setAvatarPreview(URL.createObjectURL(f))
    // TODO: upload avatar to backend when endpoint is ready
  }

  return (
    <div className="profile-page fade-up">

      {/* ── HERO BANNER ── */}
      <div className="profile-hero">
        <div className="profile-hero-bg" />

        {/* Avatar */}
        <div className="profile-avatar-wrap">
          <div className="profile-avatar" onClick={() => fileRef.current.click()}>
            {avatarPreview
              ? <img src={avatarPreview} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
              : <span className="profile-avatar-initials">{initials}</span>
            }
            <div className="profile-avatar-overlay">📷</div>
          </div>
          <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarChange} />
          <div className="profile-avatar-hint">Click to change photo</div>
        </div>

        {/* Name + badge */}
        <div className="profile-hero-info">
          <h1 className="profile-username">{user.username}</h1>
          <span className="badge badge-user">Listener</span>
          <p className="profile-email">{user.email}</p>
          <p className="profile-since">Member since {user.createdAt ? new Date(user.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long' }) : '—'}</p>
        </div>
      </div>

      {/* ── CONTENT GRID ── */}
      <div className="profile-grid">

        {/* BIO */}
        <div className="profile-section-card">
          <div className="profile-section-header">
            <span className="profile-section-title">About Me</span>
            <button className="btn btn-ghost" style={{ fontSize: 12, padding: '5px 12px' }}
              onClick={() => setEditBio(e => !e)}>
              {editBio ? 'Save' : '✎ Edit'}
            </button>
          </div>
          {editBio ? (
            <textarea
              className="form-textarea"
              placeholder="Write something about yourself..."
              value={bio}
              onChange={e => setBio(e.target.value)}
              style={{ minHeight: 100 }}
            />
          ) : (
            <p className="profile-bio-text">
              {bio || <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>No bio yet. Click Edit to add one.</span>}
            </p>
          )}
        </div>

        {/* ACCOUNT INFO */}
        <div className="profile-section-card">
          <div className="profile-section-header">
            <span className="profile-section-title">Account Details</span>
          </div>
          <div className="profile-info-rows">
            {[
              { label: 'Username',     value: user.username  },
              { label: 'Email',        value: user.email     },
              { label: 'Account Type', value: 'Listener'     },
              { label: 'Member Since', value: user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—' },
            ].map(r => (
              <div className="profile-info-row" key={r.label}>
                <span className="profile-info-label">{r.label}</span>
                <span className="profile-info-value">{r.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* PLAYLISTS — placeholder */}
        <div className="profile-section-card profile-placeholder-card">
          <div className="profile-section-header">
            <span className="profile-section-title">My Playlists</span>
            <span className="profile-coming-soon">Coming Soon</span>
          </div>
          <div className="profile-placeholder-body">
            <div className="profile-placeholder-icon">🎵</div>
            <div className="profile-placeholder-text">Playlist creation is on its way.</div>
          </div>
        </div>

        {/* FAVOURITE ALBUMS — placeholder */}
        <div className="profile-section-card profile-placeholder-card">
          <div className="profile-section-header">
            <span className="profile-section-title">Favourite Albums</span>
            <span className="profile-coming-soon">Coming Soon</span>
          </div>
          <div className="profile-placeholder-body">
            <div className="profile-placeholder-icon">💿</div>
            <div className="profile-placeholder-text">Save albums you love here.</div>
          </div>
        </div>

      </div>

      {/* ── LOGOUT ── */}
      <div style={{ padding: '0 32px 48px' }}>
        <button className="btn btn-reject" onClick={onLogout}
          style={{ padding: '13px 32px', fontSize: 14, borderRadius: 12 }}>
          ← Log Out
        </button>
      </div>

    </div>
  )
}

/* ─── SUBSCRIPTION ─── */
function SubscriptionView() {
  const plans = [
    { name: 'FREE', price: '₱0', period: '/mo', accent: '#fff', ghost: true, cta: 'Current Plan', features: ['Stream all public songs', 'Standard audio quality', 'Ads between songs'] },
    { name: 'PREMIUM', price: '₱199', period: '/mo', accent: '#ff6b6b', ghost: false, cta: 'Upgrade to Premium', features: ['Everything in Free', 'High-quality audio', 'No ads', 'Offline listening', 'Early access'] },
  ]
  return (
    <div className="fade-up" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="section-header"><span className="section-title">Choose a Plan</span></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 16 }}>
        {plans.map(plan => (
          <div key={plan.name} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16, border: plan.ghost ? undefined : '1px solid var(--border-red)' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, letterSpacing: 1, color: plan.accent }}>{plan.name}</div>
            <div style={{ fontSize: 32, fontWeight: 700 }}>{plan.price}<span style={{ fontSize: 13, fontWeight: 400, color: 'var(--text-muted)' }}>{plan.period}</span></div>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {plan.features.map(f => (
                <li key={f} style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'flex', gap: 8 }}>
                  <span style={{ color: plan.ghost ? '#4cca7a' : '#ff6b6b' }}>✓</span>{f}
                </li>
              ))}
            </ul>
            <button className={`btn ${plan.ghost ? 'btn-ghost' : 'btn-red'}`} style={{ marginTop: 'auto' }}>{plan.cta}</button>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ─── PLAYER BAR ─── */
function PlayerBar({ song, songs, onChangeSong, onClose, liked, onLike }) {
  const audioRef              = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume]   = useState(0.8)
  const [muted, setMuted]     = useState(false)
  const idx = songs.findIndex(s => s.id === song.id)

  useEffect(() => {
    if (!audioRef.current) return
    audioRef.current.load()
    audioRef.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
  }, [song.id])

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = muted ? 0 : volume
  }, [volume, muted])

  const fmt = s => (!s || isNaN(s)) ? '0:00' : `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`

  function togglePlay() {
    if (!audioRef.current) return
    if (playing) { audioRef.current.pause(); setPlaying(false) }
    else         { audioRef.current.play();  setPlaying(true)  }
  }

  const coverUrl = song.coverPath ? `${BASE}/uploads/covers/${song.coverPath}` : null

  return (
    <div className="player-bar">
      <audio ref={audioRef}
        src={`${BASE}/api/songs/stream/${song.filePath}`}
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
          <div className="player-artist">{song.artist?.username || '—'}</div>
        </div>
        <button className={`player-like ${liked.includes(song.id) ? 'liked' : ''}`} onClick={() => onLike(song.id)}>
          {liked.includes(song.id) ? '♥' : '♡'}
        </button>
      </div>

      <div className="player-controls">
        <button className="player-btn" onClick={() => idx > 0 && onChangeSong(songs[idx-1])} disabled={idx === 0}>⏮</button>
        <button className="player-btn player-play" onClick={togglePlay}>{playing ? '⏸' : '▶'}</button>
        <button className="player-btn" onClick={() => idx < songs.length-1 && onChangeSong(songs[idx+1])} disabled={idx === songs.length-1}>⏭</button>
        <div className="player-progress">
          <span className="player-time">{fmt(current)}</span>
          <input type="range" min={0} max={100} value={duration ? (current/duration)*100 : 0}
            onChange={e => { if (audioRef.current) audioRef.current.currentTime = (e.target.value/100)*duration }}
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