import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import '../styles/Dashboard.css'
import '../styles/Player.css'

const NAV = [
  { icon: '⊞', label: 'Home',         view: 'home'         },
  { icon: '♪', label: 'Browse',       view: 'browse'       },
  { icon: '♡', label: 'Library',      view: 'library'      },
  { icon: '◎', label: 'Profile',      view: 'profile'      },
  { icon: '★', label: 'Subscription', view: 'subscription' },
]
const BASE = "http://localhost:5000";

export default function UserDashboard() {
  const navigate = useNavigate()
  // ── FIX #1: read router location.state to detect post-payment redirect ──
  const location = useLocation()

  const [view, setView]               = useState('home')
  const [user, setUser]               = useState(null)
  const [songs, setSongs]             = useState([])
  const [currentSong, setCurrentSong] = useState(null)
  const [liked, setLiked]             = useState([])
  const [subStatus, setSubStatus]     = useState('free')
  const [subEndsAt, setSubEndsAt]     = useState(null)

  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (!stored) { navigate('/login'); return }
    const parsed = JSON.parse(stored)
    if (parsed.role !== 'user') { navigate('/login'); return }
    setUser(parsed)
    loadSongs()
    setLiked(JSON.parse(localStorage.getItem('synith_liked') || '[]'))

    // Always fetch fresh sub status from server on mount
    loadSubStatus()

    // ── FIX #2: if coming back from a successful payment, open subscription
    //    view so the user immediately sees their active Premium plan ──
    if (location.state?.upgraded) {
      setView('subscription')
      // Clear the state so a page refresh doesn't re-trigger this
      navigate(location.pathname, { replace: true, state: {} })
    }
  }, [navigate]) // eslint-disable-line react-hooks/exhaustive-deps

  async function loadSongs() {
    try {
      const res = await fetch(`${BASE}/api/songs/approved`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      if (res.ok) setSongs(await res.json())
    } catch {}
  }

  async function loadSubStatus() {
    try {
      const res = await fetch(`${BASE}/api/stripe/status`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      if (res.ok) {
        const data = await res.json()
        setSubStatus(data.status)
        setSubEndsAt(data.endsAt)

        // ── FIX #3: sync localStorage AND the active user state together ──
        const stored = JSON.parse(localStorage.getItem('user') || '{}')
        const updatedUser = { ...stored, subscriptionStatus: data.status }
        localStorage.setItem('user', JSON.stringify(updatedUser))
        setUser(updatedUser)
      }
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
      const next = prev.includes(songId)
        ? prev.filter(i => i !== songId)
        : [...prev, songId]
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
  const isPremium  = subStatus === 'premium'

  return (
    <div className="dash-shell">
      <aside className="sidebar" style={{ paddingBottom: currentSong ? 88 : 24 }}>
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
              {n.view === 'subscription' && isPremium && (
                <span style={{ marginLeft: 'auto', fontSize: 12 }}>👑</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="user-info" style={{ cursor: 'pointer' }} onClick={() => setView('profile')}>
            <div className="user-avatar">{initials}</div>
            <div>
              <div className="user-name">{user.username}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                {isPremium
                  ? <span style={{ fontSize: 10, color: '#ffcc44', fontWeight: 600 }}>👑 PREMIUM</span>
                  : <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{user.email}</span>
                }
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className="dash-main" style={{ marginBottom: currentSong ? 88 : 0 }}>
        <header className="topbar">
          <span className="topbar-title">{NAV.find(n => n.view === view)?.label}</span>
          <div className="topbar-right">
            {isPremium && (
              <span className="badge" style={{ background: 'rgba(255,204,68,0.12)', color: '#ffcc44', border: '1px solid rgba(255,204,68,0.3)', fontSize: 11 }}>
                👑 Premium
              </span>
            )}
            <span className="topbar-greeting">Welcome, <span>{user.username}</span></span>
          </div>
        </header>

        <div className="dash-content">
          {view === 'home'         && <HomeView    songs={songs}      liked={liked} onPlay={playSong} onLike={toggleLike} currentSong={currentSong} isPremium={isPremium} onUpgrade={() => setView('subscription')} />}
          {view === 'browse'       && <BrowseView  songs={songs}      liked={liked} onPlay={playSong} onLike={toggleLike} currentSong={currentSong} />}
          {view === 'library'      && <LibraryView songs={likedSongs} liked={liked} onPlay={playSong} onLike={toggleLike} currentSong={currentSong} />}
          {view === 'profile'      && <ProfileView user={user} onLogout={logout} isPremium={isPremium} onManageSub={() => setView('subscription')} />}
          {view === 'subscription' && <SubscriptionView isPremium={isPremium} subEndsAt={subEndsAt} onStatusChange={loadSubStatus} />}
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
        {coverUrl
          ? <img src={coverUrl} alt={song.title} />
          : <div className="song-cover-placeholder">♪</div>
        }
        <div className="song-play-overlay">{isPlaying ? '⏸' : '▶'}</div>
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

/* ─── HOME ─── */
function HomeView({ songs, liked, onPlay, onLike, currentSong, isPremium, onUpgrade }) {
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

      {!isPremium && (
        <div className="sub-upsell-banner fade-up-1">
          <div>
            <div className="sub-upsell-title">👑 Upgrade to Premium</div>
            <div className="sub-upsell-desc">No ads · High-quality audio · Offline listening · Early access to new releases</div>
          </div>
          <button className="btn btn-premium" onClick={onUpgrade}>See Plans →</button>
        </div>
      )}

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
          <div className="fade-up-2">
            <div className="section-header"><span className="section-title">🔥 New Releases</span></div>
            <div className="songs-grid">
              {recent.map(s => <SongCard key={s.id} song={s} onPlay={onPlay} onLike={onLike} liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id} />)}
            </div>
          </div>
          <div className="fade-up-3">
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

/* ─── PROFILE ─── */
function ProfileView({ user, onLogout, isPremium, onManageSub }) {
  const fileRef                           = useRef()
  const [avatarPreview, setAvatarPreview] = useState(null)
  const [bio, setBio]                     = useState(user.bio || '')
  const [editBio, setEditBio]             = useState(false)
  const initials = (user.username || 'U').slice(0, 2).toUpperCase()

  return (
    <div className="profile-page fade-up">
      <div className="profile-hero">
        <div className="profile-hero-bg" />
        <div className="profile-avatar-wrap">
          <div className="profile-avatar" onClick={() => fileRef.current.click()}>
            {avatarPreview
              ? <img src={avatarPreview} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
              : <span className="profile-avatar-initials">{initials}</span>
            }
            <div className="profile-avatar-overlay">📷</div>
          </div>
          <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files[0]; if (f) setAvatarPreview(URL.createObjectURL(f)) }} />
          <div className="profile-avatar-hint">Click to change photo</div>
        </div>
        <div className="profile-hero-info">
          <h1 className="profile-username">{user.username}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="badge badge-user">Listener</span>
            {isPremium && (
              <span className="badge" style={{ background: 'rgba(255,204,68,0.12)', color: '#ffcc44', border: '1px solid rgba(255,204,68,0.3)' }}>
                👑 Premium
              </span>
            )}
          </div>
          <p className="profile-email">{user.email}</p>
          <p className="profile-since">Member since {user.createdAt ? new Date(user.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long' }) : '—'}</p>
        </div>
      </div>

      <div className="profile-grid">
        <div className="profile-section-card">
          <div className="profile-section-header">
            <span className="profile-section-title">About Me</span>
            <button className="btn btn-ghost" style={{ fontSize: 12, padding: '5px 12px' }} onClick={() => setEditBio(e => !e)}>
              {editBio ? '✓ Save' : '✎ Edit'}
            </button>
          </div>
          {editBio
            ? <textarea className="form-textarea" placeholder="Write something about yourself..." value={bio} onChange={e => setBio(e.target.value)} style={{ minHeight: 100 }} />
            : <p className="profile-bio-text">{bio || <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>No bio yet.</span>}</p>
          }
        </div>

        <div className="profile-section-card">
          <div className="profile-section-header">
            <span className="profile-section-title">Account Details</span>
          </div>
          <div className="profile-info-rows">
            {[
              { label: 'Username',     value: user.username },
              { label: 'Email',        value: user.email },
              { label: 'Account Type', value: 'Listener' },
              { label: 'Plan',         value: isPremium ? '👑 Premium' : 'Free' },
              { label: 'Member Since', value: user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—' },
            ].map(r => (
              <div className="profile-info-row" key={r.label}>
                <span className="profile-info-label">{r.label}</span>
                <span className="profile-info-value">{r.value}</span>
              </div>
            ))}
          </div>
          {!isPremium && (
            <button className="btn btn-premium" style={{ marginTop: 16, width: '100%', justifyContent: 'center' }} onClick={onManageSub}>
              👑 Upgrade to Premium
            </button>
          )}
          {isPremium && (
            <button className="btn btn-ghost" style={{ marginTop: 16, width: '100%', justifyContent: 'center', fontSize: 12 }} onClick={onManageSub}>
              Manage Subscription
            </button>
          )}
        </div>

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

      <div style={{ padding: '0 32px 48px' }}>
        <button className="btn btn-reject" onClick={onLogout} style={{ padding: '13px 32px', fontSize: 14, borderRadius: 12 }}>
          ← Log Out
        </button>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════
    SUBSCRIPTION VIEW
═══════════════════════════════════════════════════ */
function SubscriptionView({ isPremium, subEndsAt, onStatusChange }) {
  const [loading, setLoading]             = useState(false)
  const [portalLoading, setPortalLoading] = useState(false)
  const [error, setError]                 = useState('')
  const [refreshing, setRefreshing]       = useState(false)

  async function handleRefresh() {
    setRefreshing(true)
    await onStatusChange()
    setRefreshing(false)
  }

  async function handleUpgrade() {
    // ── FIX #4: Hard guard — don't even call the API if already premium ──
    if (isPremium) return

    setLoading(true)
    setError('')

    try {
      const res = await fetch(`${BASE}/api/stripe/create-checkout-session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({}),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || data.message || 'Failed to start checkout.')
        return
      }

      if (data.url) window.location.href = data.url
    } catch {
      setError('Cannot connect to server. Make sure backend is running on Port 5000.')
    } finally {
      setLoading(false)
    }
  }

  async function handlePortal() {
    setPortalLoading(true)
    setError('')
    try {
      const res = await fetch(`${BASE}/api/stripe/portal`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Failed to open portal.'); return }
      window.location.href = data.url
    } catch {
      setError('Cannot connect to server.')
    } finally {
      setPortalLoading(false)
    }
  }

  return (
    <div className="sub-page fade-up">
      <div className="sub-header">
        <div className="sub-header-title">
          {isPremium ? '👑 Your Premium Plan' : 'Choose Your Plan'}
        </div>
        <div className="sub-header-sub">
          {isPremium
            ? "You're enjoying the full Synith AI experience."
            : 'Upgrade to unlock the best of Synith AI.'}
        </div>
      </div>

      <div className="sub-plans-grid">
        {/* FREE */}
        <div className={`sub-plan-card ${!isPremium ? 'sub-plan-current' : ''}`}>
          <div className="sub-plan-label">FREE</div>
          <div className="sub-plan-price">₱0 <span>/mo</span></div>
          <ul className="sub-plan-features">
            {[
              { text: 'Stream all approved songs',   ok: true  },
              { text: 'Like & save songs',           ok: true  },
              { text: 'Standard audio quality',      ok: true  },
              { text: 'Ads between songs',           ok: false },
              { text: 'High-quality audio',          ok: false },
              { text: 'No ads',                      ok: false },
              { text: 'Offline listening',           ok: false },
              { text: 'Early access to releases',    ok: false },
            ].map(f => (
              <li key={f.text} className={f.ok ? 'feat-yes' : 'feat-no'}>
                <span>{f.ok ? '✓' : '✗'}</span>{f.text}
              </li>
            ))}
          </ul>
          <div className="sub-plan-cta">
            {!isPremium
              ? <div className="sub-current-badge">✓ Current Plan</div>
              : <div className="sub-current-badge" style={{ opacity: 0.4 }}>Basic</div>
            }
          </div>
        </div>

        {/* PREMIUM */}
        <div className={`sub-plan-card sub-plan-premium ${isPremium ? 'sub-plan-current' : ''}`}>
          <div className="sub-plan-badge">MOST POPULAR</div>
          <div className="sub-plan-label" style={{ color: '#ffcc44' }}>👑 PREMIUM</div>
          <div className="sub-plan-price">₱199 <span>/mo</span></div>
          <ul className="sub-plan-features">
            {[
              { text: 'Everything in Free',          ok: true },
              { text: 'High-quality audio',          ok: true },
              { text: 'No ads',                      ok: true },
              { text: 'Offline listening',           ok: true },
              { text: 'Early access to releases',    ok: true },
              { text: 'Priority support',            ok: true },
            ].map(f => (
              <li key={f.text} className="feat-yes feat-gold">
                <span>✓</span>{f.text}
              </li>
            ))}
          </ul>
          <div className="sub-plan-cta">
            {isPremium ? (
              <div>
                <div className="sub-current-badge sub-current-premium">👑 Active Plan</div>
                {subEndsAt && (
                  <p className="sub-renews-text">
                    Renews {new Date(subEndsAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                  </p>
                )}
                <button
                  className="btn btn-ghost"
                  style={{ marginTop: 12, width: '100%', justifyContent: 'center', fontSize: 13 }}
                  onClick={handlePortal}
                  disabled={portalLoading}
                >
                  {portalLoading ? 'Opening...' : 'Manage / Cancel Subscription'}
                </button>
                <button
                  className="btn btn-ghost"
                  style={{ marginTop: 8, width: '100%', justifyContent: 'center', fontSize: 12, opacity: 0.7 }}
                  onClick={handleRefresh}
                  disabled={refreshing}
                >
                  {refreshing ? 'Checking...' : '↻ Refresh Status'}
                </button>
              </div>
            ) : (
              // ── FIX #5: disabled + visually distinct when already loading ──
              <button
                className="btn btn-premium sub-upgrade-btn"
                onClick={handleUpgrade}
                disabled={loading || isPremium}
                style={isPremium ? { opacity: 0.4, cursor: 'not-allowed' } : {}}
              >
                {loading ? 'Redirecting to checkout...' : '👑 Upgrade to Premium'}
              </button>
            )}
          </div>
        </div>
      </div>

      {error && <div className="sub-error">{error}</div>}

      <div className="sub-faq">
        <div className="sub-faq-title">Frequently Asked Questions</div>
        <div className="sub-faq-grid">
          {[
            { q: 'Can I cancel anytime?',    a: 'Yes. Cancel from the Manage Subscription page and you keep Premium until the end of your billing period.' },
            { q: 'What payment methods?',     a: 'All major credit and debit cards via Stripe. No hidden fees.' },
            { q: 'Is billing automatic?',     a: "Yes, Premium renews monthly. You'll get an email reminder before each charge." },
            { q: 'What happens if I cancel?', a: 'You keep Premium until the end of your paid period, then automatically drop to Free.' },
          ].map(item => (
            <div className="sub-faq-item" key={item.q}>
              <div className="sub-faq-q">{item.q}</div>
              <div className="sub-faq-a">{item.a}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ─── PLAYER BAR ─── */
function PlayerBar({ song, songs, onChangeSong, onClose, liked, onLike }) {
  const audioRef                = useRef(null)
  const [playing, setPlaying]   = useState(false)
  const [current, setCurrent]   = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume]     = useState(0.8)
  const [muted, setMuted]       = useState(false)
  const idx = songs.findIndex(s => s.id === song.id)

  useEffect(() => {
    if (!audioRef.current) return
    audioRef.current.load()
    audioRef.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
  }, [song.id])

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = muted ? 0 : volume
  }, [volume, muted])

  const fmt = s => (!s || isNaN(s)) ? '0:00' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

  function togglePlay() {
    if (!audioRef.current) return
    if (playing) { audioRef.current.pause(); setPlaying(false) }
    else         { audioRef.current.play();  setPlaying(true)  }
  }

  const coverUrl = song.coverPath ? `${BASE}/uploads/covers/${song.coverPath}` : null

  return (
    <div className="player-bar">
      <audio
        ref={audioRef}
        src={`${BASE}/api/songs/stream/${song.filePath}`}
        onTimeUpdate={e => setCurrent(e.target.currentTime)}
        onLoadedMetadata={e => setDuration(e.target.duration)}
        onEnded={() => { if (idx < songs.length - 1) onChangeSong(songs[idx + 1]) }}
      />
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
      <div className="player-controls">
        <button className="player-btn" onClick={() => idx > 0 && onChangeSong(songs[idx - 1])} disabled={idx === 0}>⏮</button>
        <button className="player-btn player-play" onClick={togglePlay}>{playing ? '⏸' : '▶'}</button>
        <button className="player-btn" onClick={() => idx < songs.length - 1 && onChangeSong(songs[idx + 1])} disabled={idx === songs.length - 1}>⏭</button>
        <div className="player-progress">
          <span className="player-time">{fmt(current)}</span>
          <input
            type="range" min={0} max={100}
            value={duration ? (current / duration) * 100 : 0}
            onChange={e => { if (audioRef.current) audioRef.current.currentTime = (e.target.value / 100) * duration }}
            className="player-slider"
          />
          <span className="player-time">{fmt(duration)}</span>
        </div>
      </div>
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
        <button className="player-btn player-close" onClick={onClose} title="Close player">✕</button>
      </div>
    </div>
  )
}