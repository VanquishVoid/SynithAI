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
    const savedLikes = JSON.parse(localStorage.getItem('synith_liked') || '[]')
    setLiked(savedLikes)
  }, [navigate])

  async function loadSongs() {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`${BASE}/api/songs/approved`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (res.ok) setSongs(await res.json())
    } catch {}
  }

  function playSong(song) {
    setCurrentSong(song)
    const token = localStorage.getItem('token')
    fetch(`${BASE}/api/songs/${song.id}/play`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}` }
    }).catch(() => {})
  }

  function closePlayer() {
    setCurrentSong(null)
  }

  function toggleLike(songId) {
    setLiked(prev => {
      const next = prev.includes(songId)
        ? prev.filter(id => id !== songId)
        : [...prev, songId]
      localStorage.setItem('synith_liked', JSON.stringify(next))
      return next
    })
  }

  function logout() {
    localStorage.removeItem('user')
    localStorage.removeItem('token')
    localStorage.removeItem('synith_liked')
    navigate('/')
  }

  if (!user) return null
  const initials   = (user.username || 'U').slice(0, 2).toUpperCase()
  const likedSongs = songs.filter(s => liked.includes(s.id))

  return (
    <div className="dash-shell" style={{ paddingBottom: currentSong ? 88 : 0 }}>
      {/* ─── SIDEBAR ─── */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <span className="logo-text">Synith AI</span>
          <span className="role-badge user">Listener</span>
        </div>
        <nav className="sidebar-nav">
          {NAV.map(n => (
            <button
              key={n.view}
              className={`nav-item ${view === n.view ? 'active' : ''}`}
              onClick={() => setView(n.view)}
            >
              <span className="nav-icon">{n.icon}</span>
              {n.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer" style={{ paddingBottom: currentSong ? 92 : 0 }}>
          <div className="user-info">
            <div className="user-avatar">{initials}</div>
            <div>
              <div className="user-name">{user.username}</div>
              <div className="user-email">{user.email}</div>
            </div>
          </div>
          {/* Logout is always visible in sidebar — not blocked by player */}
          <button className="logout-btn" onClick={logout}>← Log out</button>
        </div>
      </aside>

      {/* ─── MAIN ─── */}
      <div className="dash-main">
        <header className="topbar">
          <span className="topbar-title">
            {NAV.find(n => n.view === view)?.label}
          </span>
          <div className="topbar-right">
            <span className="topbar-greeting">
              Welcome, <span>{user.username}</span>
            </span>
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

      {/* ─── BOTTOM PLAYER ─── */}
      {currentSong && (
        <PlayerBar
          song={currentSong}
          songs={songs}
          onChangeSong={setCurrentSong}
          onClose={closePlayer}
          liked={liked}
          onLike={toggleLike}
        />
      )}
    </div>
  )
}

/* ─── SONG CARD ─── */
function SongCard({ song, onPlay, onLike, liked, isPlaying }) {
  // Always build the full URL — backend stores just the filename
  const coverUrl = song.coverPath
    ? `${BASE}/uploads/covers/${song.coverPath}`
    : null

  return (
    <div className={`song-card ${isPlaying ? 'playing' : ''}`} onClick={() => onPlay(song)}>
      <div className="song-cover">
        {coverUrl
          ? <img src={coverUrl} alt={song.title} />
          : <div className="song-cover-placeholder">♪</div>
        }
        <div className="song-play-overlay">
          {isPlaying ? '⏸' : '▶'}
        </div>
      </div>
      <div className="song-info">
        <div className="song-title">{song.title}</div>
        <div className="song-artist">{song.artist?.username || 'Unknown'}</div>
        {song.genre && <div className="song-genre">{song.genre}</div>}
      </div>
      <button
        className={`song-like-btn ${liked ? 'liked' : ''}`}
        onClick={e => { e.stopPropagation(); onLike(song.id) }}
      >
        {liked ? '♥' : '♡'}
      </button>
    </div>
  )
}

/* ─── HOME VIEW ─── */
function HomeView({ songs, liked, onPlay, onLike, currentSong }) {
  const recent  = [...songs].slice(0, 6)
  const popular = [...songs].sort((a, b) => (b.plays || 0) - (a.plays || 0)).slice(0, 6)

  return (
    <>
      <div className="welcome-banner fade-up">
        <div>
          <div className="welcome-title">
            What do you want to <span className="red">listen</span> today?
          </div>
          <div className="welcome-sub">
            {songs.length} song{songs.length !== 1 ? 's' : ''} available · Updated regularly
          </div>
        </div>
        <div style={{ fontSize: 48, opacity: 0.4 }}>🎧</div>
      </div>

      {songs.length === 0 ? (
        <div className="card fade-up-1">
          <div className="empty-state">
            <div className="empty-icon">🎵</div>
            <div className="empty-title">No songs yet</div>
            <div className="empty-desc">
              Check back once artists upload music and the admin approves it.
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="fade-up-1">
            <div className="section-header">
              <span className="section-title">🔥 New Releases</span>
            </div>
            <div className="songs-grid">
              {recent.map(s => (
                <SongCard
                  key={s.id} song={s} onPlay={onPlay} onLike={onLike}
                  liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id}
                />
              ))}
            </div>
          </div>

          <div className="fade-up-2">
            <div className="section-header">
              <span className="section-title">📈 Most Played</span>
            </div>
            <div className="songs-grid">
              {popular.map(s => (
                <SongCard
                  key={s.id} song={s} onPlay={onPlay} onLike={onLike}
                  liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id}
                />
              ))}
            </div>
          </div>
        </>
      )}
    </>
  )
}

/* ─── BROWSE VIEW ─── */
function BrowseView({ songs, liked, onPlay, onLike, currentSong }) {
  const [search, setSearch] = useState('')
  const [genre, setGenre]   = useState('')
  const genres   = [...new Set(songs.map(s => s.genre).filter(Boolean))]
  const filtered = songs.filter(s =>
    (!search || s.title.toLowerCase().includes(search.toLowerCase()) ||
      (s.artist?.username || '').toLowerCase().includes(search.toLowerCase())) &&
    (!genre || s.genre === genre)
  )

  return (
    <>
      <div className="fade-up" style={{ display: 'flex', gap: 12, marginBottom: 8 }}>
        <input
          className="form-input"
          placeholder="Search songs or artists..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select
          className="form-select"
          value={genre}
          onChange={e => setGenre(e.target.value)}
          style={{ minWidth: 140 }}
        >
          <option value="">All Genres</option>
          {genres.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card fade-up">
          <div className="empty-state">
            <div className="empty-icon">🔍</div>
            <div className="empty-title">
              {songs.length === 0 ? 'No songs yet' : 'No results found'}
            </div>
            <div className="empty-desc">
              {songs.length === 0
                ? 'Check back once artists upload music.'
                : 'Try a different search term or genre.'}
            </div>
          </div>
        </div>
      ) : (
        <div className="songs-grid fade-up-1">
          {filtered.map(s => (
            <SongCard
              key={s.id} song={s} onPlay={onPlay} onLike={onLike}
              liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id}
            />
          ))}
        </div>
      )}
    </>
  )
}

/* ─── LIBRARY VIEW ─── */
function LibraryView({ songs, liked, onPlay, onLike, currentSong }) {
  return (
    <>
      <div className="section-header fade-up">
        <span className="section-title">♥ Liked Songs</span>
      </div>
      {songs.length === 0 ? (
        <div className="card fade-up">
          <div className="empty-state">
            <div className="empty-icon">♡</div>
            <div className="empty-title">No liked songs</div>
            <div className="empty-desc">Tap the heart on any song to save it here.</div>
          </div>
        </div>
      ) : (
        <div className="songs-grid fade-up-1">
          {songs.map(s => (
            <SongCard
              key={s.id} song={s} onPlay={onPlay} onLike={onLike}
              liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id}
            />
          ))}
        </div>
      )}
    </>
  )
}

/* ─── PROFILE VIEW ─── (logout lives here too) */
function ProfileView({ user, onLogout }) {
  const initials = (user.username || 'U').slice(0, 2).toUpperCase()

  return (
    <div className="card fade-up" style={{ maxWidth: 480 }}>
      <div className="card-title">◎ My Profile</div>

      {/* Avatar + name */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 28 }}>
        <div style={{
          width: 64, height: 64, borderRadius: '50%',
          background: 'linear-gradient(135deg, var(--red-core), var(--red-bright))',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: 700, fontSize: 22,
        }}>
          {initials}
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: 16 }}>{user.username}</div>
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>{user.email}</div>
          <span className="badge badge-user" style={{ marginTop: 6, display: 'inline-flex' }}>
            Listener
          </span>
        </div>
      </div>

      {/* Info rows */}
      {[
        { label: 'Account Type', value: 'Listener' },
        { label: 'Email',        value: user.email  },
        { label: 'Member Since', value: user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—' },
      ].map(r => (
        <div key={r.label} style={{
          display: 'flex', justifyContent: 'space-between',
          padding: '12px 0', borderBottom: '1px solid var(--border-subtle)',
        }}>
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{r.label}</span>
          <span style={{ fontSize: 13, fontWeight: 500 }}>{r.value}</span>
        </div>
      ))}

      {/* Logout button inside profile — always reachable */}
      <button
        className="btn btn-reject"
        onClick={onLogout}
        style={{ marginTop: 28, width: '100%', justifyContent: 'center', padding: '12px' }}
      >
        ← Log Out
      </button>
    </div>
  )
}

/* ─── SUBSCRIPTION VIEW ─── */
function SubscriptionView() {
  const plans = [
    {
      name: 'FREE', price: '₱0', period: '/mo',
      accent: '#fff', ghost: true, cta: 'Current Plan',
      features: ['Explore all genres', 'Limited skips', 'Ads supported', 'Standard audio quality', 'Stream all public songs'],
    },
    {
      name: 'PREMIUM', price: '₱199', period: '/mo',
      accent: '#ff6b6b', ghost: false, cta: 'Upgrade to Premium',
      features: ['Unlimited streaming', 'Offline listening', 'No ads, ever', 'HD audio quality', 'Priority support'],
    },
  ]

  return (
    <div className="fade-up" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="section-header">
        <span className="section-title">Choose a Plan</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 16 }}>
        {plans.map(plan => (
          <div
            key={plan.name}
            className="card"
            style={{ display: 'flex', flexDirection: 'column', gap: 16, border: plan.ghost ? undefined : '1px solid var(--border-red)' }}
          >
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, letterSpacing: 1, color: plan.accent }}>
              {plan.name}
            </div>
            <div style={{ fontSize: 32, fontWeight: 700 }}>
              {plan.price}
              <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--text-muted)' }}>{plan.period}</span>
            </div>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {plan.features.map(f => (
                <li key={f} style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'flex', gap: 8 }}>
                  <span style={{ color: plan.ghost ? '#4cca7a' : '#ff6b6b' }}>✓</span>
                  {f}
                </li>
              ))}
            </ul>
            <button className={`btn ${plan.ghost ? 'btn-ghost' : 'btn-red'}`} style={{ marginTop: 'auto' }}>
              {plan.cta}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ─── PLAYER BAR ─── */
function PlayerBar({ song, songs, onChangeSong, onClose, liked, onLike }) {
  const audioRef            = useRef(null)
  const [playing, setPlaying]   = useState(false)
  const [current, setCurrent]   = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume]     = useState(0.8)
  const [muted, setMuted]       = useState(false)

  const idx = songs.findIndex(s => s.id === song.id)

  // Auto-play when song changes
  useEffect(() => {
    if (!audioRef.current) return
    audioRef.current.load()
    audioRef.current.play()
      .then(() => setPlaying(true))
      .catch(() => setPlaying(false))
  }, [song.id])

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = muted ? 0 : volume
  }, [volume, muted])

  function fmt(s) {
    if (!s || isNaN(s)) return '0:00'
    return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
  }

  function togglePlay() {
    if (!audioRef.current) return
    if (playing) { audioRef.current.pause(); setPlaying(false) }
    else         { audioRef.current.play();  setPlaying(true)  }
  }

  function seek(e) {
    if (audioRef.current) audioRef.current.currentTime = (e.target.value / 100) * duration
  }

  function prev() { if (idx > 0) onChangeSong(songs[idx - 1]) }
  function next() { if (idx < songs.length - 1) onChangeSong(songs[idx + 1]) }

  // Build cover URL
  const coverUrl = song.coverPath ? `${BASE}/uploads/covers/${song.coverPath}` : null

  return (
    <div className="player-bar">
      <audio
        ref={audioRef}
        src={`${BASE}/api/songs/stream/${song.filePath}`}
        onTimeUpdate={e => setCurrent(e.target.currentTime)}
        onLoadedMetadata={e => setDuration(e.target.duration)}
        onEnded={next}
      />

      {/* Song info left */}
      <div className="player-info">
        <div className="player-cover">
          {coverUrl
            ? <img src={coverUrl} alt={song.title} />
            : <div className="player-cover-fallback">♪</div>
          }
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="player-title">{song.title}</div>
          <div className="player-artist">{song.artist?.username || '—'}</div>
        </div>
        <button
          className={`player-like ${liked.includes(song.id) ? 'liked' : ''}`}
          onClick={() => onLike(song.id)}
        >
          {liked.includes(song.id) ? '♥' : '♡'}
        </button>
      </div>

      {/* Center controls + progress */}
      <div className="player-controls">
        <button className="player-btn" onClick={prev} disabled={idx === 0}>⏮</button>
        <button className="player-btn player-play" onClick={togglePlay}>
          {playing ? '⏸' : '▶'}
        </button>
        <button className="player-btn" onClick={next} disabled={idx === songs.length - 1}>⏭</button>
        <div className="player-progress">
          <span className="player-time">{fmt(current)}</span>
          <input
            type="range" min={0} max={100}
            value={duration ? (current / duration) * 100 : 0}
            onChange={seek}
            className="player-slider"
          />
          <span className="player-time">{fmt(duration)}</span>
        </div>
      </div>

      {/* Volume + close */}
      <div className="player-volume">
        <button className="player-btn" onClick={() => setMuted(m => !m)}>
          {muted || volume === 0 ? '🔇' : volume < 0.5 ? '🔉' : '🔊'}
        </button>
        <input
          type="range" min={0} max={1} step={0.01}
          value={muted ? 0 : volume}
          onChange={e => { setVolume(Number(e.target.value)); setMuted(false) }}
          className="player-slider volume-slider"
        />
        {/* ── CLOSE BUTTON — stops the player entirely ── */}
        <button
          className="player-btn player-close"
          onClick={onClose}
          title="Stop & close player"
        >
          ✕
        </button>
      </div>
    </div>
  )
}