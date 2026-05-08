import { useEffect, useRef, useState, useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import '../styles/Dashboard.css'
import '../styles/Player.css'

const NAV = [
  { icon: '⊞', label: 'Home',         view: 'home'         },
  { icon: '♪', label: 'Browse',       view: 'browse'       },
  { icon: '♡', label: 'Library',      view: 'library'      },
  { icon: '≡', label: 'Playlist',     view: 'playlist'     },
  { icon: '◎', label: 'Profile',      view: 'profile'      },
  { icon: '★', label: 'Subscription', view: 'subscription' },
]
const BASE            = 'http://localhost:5000'
const authHdr         = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` })
const FREE_DAILY_LIMIT = 20
const FREE_SKIP_LIMIT  = 6

/* ════════════════════════════════════════════════════════
   VOICE DJ — Web Speech API for Premium users
   Speaks an intro line when a new song starts
════════════════════════════════════════════════════════ */
function useVoiceDJ(isPremium) {
  const [toast, setToast]     = useState({ visible: false, message: '' })
  const cancelRef             = useRef(null)

  const speak = useCallback((song) => {
    if (!isPremium) return
    if (!window.speechSynthesis) return

    window.speechSynthesis.cancel()

    const intros = [
      `Next up — ${song.title} by ${song.artist?.username || 'the artist'}.`,
      `You're listening to ${song.title}.`,
      `Here's ${song.title} from ${song.artist?.username || 'the artist'} — enjoy.`,
      `Playing now: ${song.title}.`,
      `${song.artist?.username || 'This artist'} brings you ${song.title}.`,
    ]
    const line = intros[Math.floor(Math.random() * intros.length)]

    setToast({ visible: true, message: line })

    const utter      = new SpeechSynthesisUtterance(line)
    utter.rate       = 0.92
    utter.pitch      = 1.05
    utter.volume     = 0.85

    // Try to pick a natural-sounding voice
    const voices     = window.speechSynthesis.getVoices()
    const preferred  = voices.find(v => /samantha|daniel|karen|moira|alex/i.test(v.name))
    if (preferred) utter.voice = preferred

    utter.onend = () => {
      setTimeout(() => setToast(t => ({ ...t, visible: false })), 800)
    }

    cancelRef.current = () => window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utter)
  }, [isPremium])

  // Clean up on unmount
  useEffect(() => () => window.speechSynthesis?.cancel(), [])

  return { speak, toast }
}

/* ════════════════════════════════════════════════════════
   SEARCHABLE SELECT
════════════════════════════════════════════════════════ */
function SearchableSelect({ options, value, onChange, placeholder = 'Search genre...' }) {
  const [open, setOpen]   = useState(false)
  const [query, setQuery] = useState('')
  const ref               = useRef(null)
  const filtered          = query.trim()
    ? options.filter(o => o.toLowerCase().includes(query.toLowerCase()))
    : options

  useEffect(() => {
    function h(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  return (
    <div className="searchable-select" ref={ref}>
      <div className={`searchable-select-trigger ${open ? 'open' : ''} ${value ? 'has-value' : ''}`}
        onClick={() => setOpen(o => !o)}>
        <span className="searchable-select-value">
          {value || <span className="searchable-select-placeholder">{placeholder}</span>}
        </span>
        <div className="searchable-select-icons">
          {value && (
            <button className="searchable-select-clear"
              onClick={e => { e.stopPropagation(); onChange(''); setQuery('') }}>✕</button>
          )}
          <span className="searchable-select-chevron">{open ? '▲' : '▼'}</span>
        </div>
      </div>
      {open && (
        <div className="searchable-select-dropdown">
          <div className="searchable-select-search">
            <input type="text" value={query} onChange={e => setQuery(e.target.value)}
              placeholder="Type to filter..." autoFocus onClick={e => e.stopPropagation()} />
          </div>
          <div className="searchable-select-list">
            {filtered.length === 0 ? (
              <div className="searchable-select-empty">No genres match "{query}"</div>
            ) : (
              <>
                <button className={`searchable-select-option ${value === '' ? 'selected' : ''}`}
                  onClick={() => { onChange(''); setQuery(''); setOpen(false) }}>
                  <span className="searchable-select-option-dot" />All Genres
                </button>
                {filtered.map(opt => (
                  <button key={opt}
                    className={`searchable-select-option ${value === opt ? 'selected' : ''}`}
                    onClick={() => { onChange(opt); setQuery(''); setOpen(false) }}>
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

/* ════════════════════════════════════════════════════════
   USAGE BAR
════════════════════════════════════════════════════════ */
function UsageBar({ usage, onUpgrade }) {
  if (!usage || usage.isPremium) return null
  const playPct  = Math.min(100, (usage.dailyPlays  / usage.dailyLimit)  * 100)
  const skipPct  = Math.min(100, (usage.skipsUsed   / usage.skipLimit)   * 100)
  const playWarn = usage.playsRemaining <= 5
  const skipWarn = usage.skipsRemaining <= 2
  const playOut  = usage.playsRemaining === 0
  const skipOut  = usage.skipsRemaining === 0

  return (
    <div className={`usage-bar ${playOut || skipOut ? 'usage-bar-warning' : ''}`}>
      <div className="usage-bar-items">
        <div className="usage-bar-item">
          <div className="usage-bar-label">
            <span>🎵 Daily Plays</span>
            <span className={playOut ? 'usage-out' : playWarn ? 'usage-warn' : 'usage-ok'}>
              {playOut ? 'Limit reached' : `${usage.playsRemaining} left`}
            </span>
          </div>
          <div className="usage-track">
            <div className="usage-fill"
              style={{ width: `${playPct}%`, background: playOut ? '#e74c3c' : playWarn ? '#ffaa44' : '#4cca7a' }} />
          </div>
        </div>
        <div className="usage-bar-item">
          <div className="usage-bar-label">
            <span>⏭ Skips / Day</span>
            <span className={skipOut ? 'usage-out' : skipWarn ? 'usage-warn' : 'usage-ok'}>
              {skipOut ? 'Limit reached' : `${usage.skipsRemaining} left`}
            </span>
          </div>
          <div className="usage-track">
            <div className="usage-fill"
              style={{ width: `${skipPct}%`, background: skipOut ? '#e74c3c' : skipWarn ? '#ffaa44' : '#4cca7a' }} />
          </div>
        </div>
      </div>
      <button className="btn btn-premium usage-upgrade-btn" onClick={onUpgrade}>
        👑 Go Elite
      </button>
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   LIMIT MODAL
════════════════════════════════════════════════════════ */
function LimitModal({ type, onUpgrade, onClose }) {
  const isDaily = type === 'DAILY_LIMIT'
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal limit-modal" onClick={e => e.stopPropagation()}>
        <div className="limit-modal-icon">{isDaily ? '🎵' : '⏭'}</div>
        <div className="limit-modal-title">
          {isDaily ? "Daily limit reached" : "No skips left today"}
        </div>
        <div className="limit-modal-desc">
          {isDaily
            ? `Free listeners can stream ${FREE_DAILY_LIMIT} songs per day. Upgrade to Elite for unlimited plays.`
            : `Free listeners get ${FREE_SKIP_LIMIT} skips per day. Elite members skip without limits.`
          }
        </div>
        <div className="limit-modal-actions">
          <button className="btn btn-premium" onClick={() => { onUpgrade(); onClose() }}>
            👑 Upgrade to Elite
          </button>
          <button className="btn btn-ghost" onClick={onClose}>Maybe Later</button>
        </div>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   VOICE DJ TOAST
════════════════════════════════════════════════════════ */
function VoiceDJToast({ toast }) {
  return (
    <div className={`voice-dj-toast ${toast.visible ? 'visible' : ''}`}>
      <div className="voice-dj-icon">🎙</div>
      <div className="voice-dj-text">
        <span className="voice-dj-label">Voice DJ</span>
        <span className="voice-dj-message">{toast.message}</span>
      </div>
      <div className="voice-dj-wave">
        {[1,2,3,4,5].map(i => <div key={i} className="voice-dj-bar" />)}
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   MAIN DASHBOARD
════════════════════════════════════════════════════════ */
export default function UserDashboard() {
  const navigate = useNavigate()
  const location = useLocation()

  const [view, setView]                 = useState('home')
  const [user, setUser]                 = useState(null)
  const [songs, setSongs]               = useState([])
  const [playlist, setPlaylist]         = useState([])
  const [currentSong, setCurrentSong]   = useState(null)
  const [currentQueue, setCurrentQueue] = useState([])
  const [liked, setLiked]               = useState([])
  const [subStatus, setSubStatus]       = useState('free')
  const [subEndsAt, setSubEndsAt]       = useState(null)
  const [ctxMenu, setCtxMenu]           = useState(null)
  const [usage, setUsage]               = useState(null)
  const [limitModal, setLimitModal]     = useState(null)
  const [shuffleMode, setShuffleMode]   = useState(false)

  const isPremium = subStatus === 'premium'
  const { speak, toast: djToast }       = useVoiceDJ(isPremium)

  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (!stored) { navigate('/login'); return }
    const parsed = JSON.parse(stored)
    if (parsed.role !== 'user') { navigate('/login'); return }
    setUser(parsed)
    loadSongs()
    loadPlaylist()
    loadSubStatus()
    loadUsage()
    setLiked(JSON.parse(localStorage.getItem('synith_liked') || '[]'))
    if (location.state?.upgraded) {
      setView('subscription')
      navigate(location.pathname, { replace: true, state: {} })
    }
  }, [navigate]) // eslint-disable-line

  useEffect(() => {
    if (subStatus !== 'premium') setShuffleMode(true)
    else setShuffleMode(false)
  }, [subStatus])

  useEffect(() => {
    const close = () => setCtxMenu(null)
    window.addEventListener('click', close)
    return () => window.removeEventListener('click', close)
  }, [])

  async function loadSongs() {
    try {
      const res = await fetch(`${BASE}/api/songs/approved`, { headers: authHdr() })
      if (res.ok) setSongs(await res.json())
    } catch {}
  }

  async function loadPlaylist() {
    try {
      const res = await fetch(`${BASE}/api/playlist/my`, { headers: authHdr() })
      if (res.ok) setPlaylist(await res.json())
    } catch {}
  }

  async function loadSubStatus() {
    try {
      const res = await fetch(`${BASE}/api/stripe/status`, { headers: authHdr() })
      if (res.ok) {
        const data = await res.json()
        setSubStatus(data.status)
        setSubEndsAt(data.endsAt)
        const stored  = JSON.parse(localStorage.getItem('user') || '{}')
        const updated = { ...stored, subscriptionStatus: data.status }
        localStorage.setItem('user', JSON.stringify(updated))
        setUser(updated)
      }
    } catch {}
  }

  async function loadUsage() {
    try {
      const res = await fetch(`${BASE}/api/songs/my-usage`, { headers: authHdr() })
      if (res.ok) setUsage(await res.json())
    } catch {}
  }

  async function playSong(song, queue) {
    try {
      const res = await fetch(`${BASE}/api/songs/${song.id}/play`, {
        method: 'POST', headers: authHdr()
      })
      const data = await res.json()

      if (res.status === 403 && data.code === 'DAILY_LIMIT') {
        setLimitModal('DAILY_LIMIT')
        return
      }

      if (!isPremium && data.dailyPlays !== undefined) {
        setUsage(prev => prev ? {
          ...prev,
          dailyPlays:     data.dailyPlays,
          playsRemaining: Math.max(0, FREE_DAILY_LIMIT - data.dailyPlays),
        } : prev)
      }
    } catch {}

    let resolvedQueue = queue || songs
    if (!isPremium && shuffleMode) {
      const others  = resolvedQueue.filter(s => s.id !== song.id)
      const shuffled = [...others].sort(() => Math.random() - 0.5)
      resolvedQueue  = [song, ...shuffled]
    }

    setCurrentSong(song)
    setCurrentQueue(resolvedQueue)

    // Voice DJ intro for premium users
    speak(song)
  }

  async function handleSkip(direction, currentIdx, queue) {
    const targetIdx = direction === 'next' ? currentIdx + 1 : currentIdx - 1
    if (targetIdx < 0 || targetIdx >= queue.length) return

    if (!isPremium) {
      try {
        const res = await fetch(`${BASE}/api/songs/${currentSong?.id}/skip`, {
          method: 'POST', headers: authHdr()
        })
        const data = await res.json()

        if (res.status === 403 && data.code === 'SKIP_LIMIT') {
          setLimitModal('SKIP_LIMIT')
          return
        }

        setUsage(prev => prev ? {
          ...prev,
          skipsUsed:      data.skipsUsed,
          skipsRemaining: Math.max(0, FREE_SKIP_LIMIT - data.skipsUsed),
        } : prev)
      } catch {}
    }

    playSong(queue[targetIdx], queue)
  }

  function toggleLike(songId) {
    setLiked(prev => {
      const next = prev.includes(songId) ? prev.filter(i => i !== songId) : [...prev, songId]
      localStorage.setItem('synith_liked', JSON.stringify(next))
      return next
    })
  }

  function handleProfileUpdate(updatedUser) {
    const merged = { ...user, ...updatedUser }
    setUser(merged)
    localStorage.setItem('user', JSON.stringify(merged))
  }

  function logout() { localStorage.clear(); navigate('/') }

  function handleRightClick(e, song) {
    e.preventDefault(); e.stopPropagation()
    setCtxMenu({ x: e.clientX, y: e.clientY, song })
  }

  if (!user) return null
  const initials   = (user.username || 'U').slice(0, 2).toUpperCase()
  const avatarUrl  = user.avatarPath ? `${BASE}/uploads/avatars/${user.avatarPath}` : null
  const likedSongs = songs.filter(s => liked.includes(s.id))

  return (
    <div className={`dash-shell ${isPremium ? 'is-premium' : ''}`}>

      {/* Voice DJ Toast */}
      <VoiceDJToast toast={djToast} />

      {/* Limit modal */}
      {limitModal && (
        <LimitModal
          type={limitModal}
          onUpgrade={() => setView('subscription')}
          onClose={() => setLimitModal(null)}
        />
      )}

      {/* Context menu */}
      {ctxMenu && (
        <ContextMenu
          x={ctxMenu.x} y={ctxMenu.y}
          song={ctxMenu.song}
          playlist={playlist}
          liked={liked}
          onPlay={() => { playSong(ctxMenu.song); setCtxMenu(null) }}
          onLike={() => { toggleLike(ctxMenu.song.id); setCtxMenu(null) }}
          onClose={() => setCtxMenu(null)}
          onPlaylistChange={loadPlaylist}
        />
      )}

      <aside className="sidebar" style={{ paddingBottom: currentSong ? 88 : 24 }}>
        <div className="sidebar-logo">
          <div className="sidebar-logo-row">
            <div>
              <span className="logo-text">Synith AI</span>
              <span className="role-badge user">Listener</span>
            </div>
            <button className="sidebar-avatar-btn" onClick={() => setView('profile')} title="My Profile">
              {avatarUrl
                ? <img src={avatarUrl} alt="avatar" className="sidebar-avatar-img" />
                : <span className="sidebar-avatar-initials">{initials}</span>
              }
              {isPremium && <span className="sidebar-avatar-crown">👑</span>}
            </button>
          </div>
        </div>

        <nav className="sidebar-nav">
          {NAV.map(n => (
            <button key={n.view} className={`nav-item ${view === n.view ? 'active' : ''}`}
              onClick={() => setView(n.view)}>
              <span className="nav-icon">{n.icon}</span>
              {n.label}
              {n.view === 'subscription' && isPremium && (
                <span style={{ marginLeft: 'auto', fontSize: 12 }}>👑</span>
              )}
            </button>
          ))}
        </nav>

        {/* Usage bar in sidebar for free users */}
        {!isPremium && usage && (
          <div className="sidebar-usage">
            <div className="sidebar-usage-row">
              <span>🎵 {usage.playsRemaining}/{usage.dailyLimit} plays</span>
              <span>⏭ {usage.skipsRemaining}/{usage.skipLimit} skips</span>
            </div>
            <div className="usage-track" style={{ marginTop: 6 }}>
              <div className="usage-fill"
                style={{
                  width: `${(usage.dailyPlays / usage.dailyLimit) * 100}%`,
                  background: usage.playsRemaining === 0 ? '#e74c3c' : usage.playsRemaining <= 5 ? '#ffaa44' : '#4cca7a'
                }} />
            </div>
            <button className="btn btn-premium"
              style={{ marginTop: 10, width: '100%', justifyContent: 'center', fontSize: 11, padding: '7px' }}
              onClick={() => setView('subscription')}>
              👑 Go Elite
            </button>
          </div>
        )}

        {/* Elite badge in sidebar */}
        {isPremium && (
          <div style={{ padding: '12px 14px 0', borderTop: '1px solid rgba(255,204,68,0.1)', marginTop: 'auto', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', background: 'rgba(255,204,68,0.06)', borderRadius: 10, border: '1px solid rgba(255,204,68,0.15)' }}>
              <span style={{ fontSize: 16 }}>👑</span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#ffcc44', letterSpacing: 1 }}>ELITE MEMBER</div>
                <div style={{ fontSize: 10, color: 'rgba(255,204,68,0.5)', marginTop: 1 }}>Voice DJ · Unlimited</div>
              </div>
            </div>
          </div>
        )}
      </aside>

      <div className="dash-main" style={{ marginBottom: currentSong ? 88 : 0 }}>
        <header className="topbar">
          <span className="topbar-title">{NAV.find(n => n.view === view)?.label}</span>
          <div className="topbar-right">
            {isPremium && (
              <span className="badge badge-elite">👑 Elite</span>
            )}
            {!isPremium && usage && (
              <span className={`usage-topbar-pill ${usage.playsRemaining === 0 ? 'usage-out' : usage.playsRemaining <= 5 ? 'usage-warn' : ''}`}>
                🎵 {usage.playsRemaining} plays left today
              </span>
            )}
            <span className="topbar-greeting">Welcome, <span>{user.username}</span></span>
          </div>
        </header>

        {/* Full-width usage bar for free users */}
        {!isPremium && (
          <UsageBar usage={usage} onUpgrade={() => setView('subscription')} />
        )}

        <div className="dash-content">
          {view === 'home'         && (
            <HomeView songs={songs} liked={liked} onPlay={playSong} onLike={toggleLike}
              currentSong={currentSong} isPremium={isPremium}
              onUpgrade={() => setView('subscription')} onRightClick={handleRightClick} usage={usage} />
          )}
          {view === 'browse'       && (
            <BrowseView songs={songs} liked={liked} onPlay={playSong} onLike={toggleLike}
              currentSong={currentSong} onRightClick={handleRightClick} />
          )}
          {view === 'library'      && (
            <LibraryView songs={likedSongs} liked={liked} onPlay={playSong} onLike={toggleLike}
              currentSong={currentSong} onRightClick={handleRightClick} />
          )}
          {view === 'playlist'     && (
            <PlaylistView playlist={playlist} songs={songs} onRefresh={loadPlaylist}
              onPlay={playSong} currentSong={currentSong} liked={liked}
              onLike={toggleLike} onRightClick={handleRightClick} />
          )}
          {view === 'profile'      && (
            <ProfileView user={user} onLogout={logout} isPremium={isPremium}
              onManageSub={() => setView('subscription')} onProfileUpdate={handleProfileUpdate} />
          )}
          {view === 'subscription' && (
            <SubscriptionView isPremium={isPremium} subEndsAt={subEndsAt}
              onStatusChange={loadSubStatus} />
          )}
        </div>
      </div>

      {currentSong && (
        <PlayerBar
          song={currentSong}
          songs={currentQueue.length ? currentQueue : songs}
          onChangeSong={s => playSong(s, currentQueue)}
          onSkip={(dir, idx, q) => handleSkip(dir, idx, q)}
          onClose={() => setCurrentSong(null)}
          liked={liked}
          onLike={toggleLike}
          isPremium={isPremium}
          shuffleMode={shuffleMode}
          usage={usage}
          onLimitHit={setLimitModal}
        />
      )}
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   CONTEXT MENU
════════════════════════════════════════════════════════ */
function ContextMenu({ x, y, song, playlist, liked, onPlay, onLike, onClose, onPlaylistChange }) {
  const [sub, setSub]           = useState(false)
  const [adding, setAdding]     = useState(null)
  const [feedback, setFeedback] = useState('')
  const menuX = Math.min(x, window.innerWidth  - 230)
  const menuY = Math.min(y, window.innerHeight - 320)

  async function addToPlaylist(playlistId) {
    setAdding(playlistId); setFeedback('')
    try {
      const res = await fetch(`${BASE}/api/playlist/${playlistId}/songs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHdr() },
        body: JSON.stringify({ songId: song.id }),
      })
      const data = await res.json()
      if (res.ok) { setFeedback('✓ Added!'); onPlaylistChange(); setTimeout(onClose, 900) }
      else setFeedback(data.message || 'Already in playlist')
    } catch { setFeedback('Network error') }
    finally { setAdding(null) }
  }

  async function createAndAdd() {
    const name = prompt('New playlist name:')
    if (!name?.trim()) return
    try {
      const r1 = await fetch(`${BASE}/api/playlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHdr() },
        body: JSON.stringify({ name: name.trim() }),
      })
      const d1 = await r1.json()
      if (!r1.ok) { setFeedback(d1.message); return }
      onPlaylistChange()
      await addToPlaylist(d1.playlist.id)
    } catch { setFeedback('Network error') }
  }

  return (
    <div className="ctx-menu" style={{ top: menuY, left: menuX }} onClick={e => e.stopPropagation()}>
      <div className="ctx-menu-header">
        <div className="ctx-menu-title">{song.title}</div>
        <div className="ctx-menu-artist">{song.artist?.username || '—'}</div>
      </div>
      <div className="ctx-menu-divider" />
      <button className="ctx-menu-item" onClick={onPlay}><span>▶</span> Play Now</button>
      <button className="ctx-menu-item" onClick={onLike}>
        <span>{liked.includes(song.id) ? '♥' : '♡'}</span>
        {liked.includes(song.id) ? 'Remove from Liked' : 'Add to Liked Songs'}
      </button>
      <div className="ctx-menu-divider" />
      <button className="ctx-menu-item" onClick={e => { e.stopPropagation(); setSub(s => !s) }}>
        <span>≡</span> Add to Playlist
        <span style={{ marginLeft: 'auto', opacity: 0.45, fontSize: 10 }}>{sub ? '▲' : '▼'}</span>
      </button>
      {sub && (
        <div className="ctx-menu-submenu">
          {feedback && <div className={`ctx-menu-feedback ${feedback.startsWith('✓') ? 'ok' : 'err'}`}>{feedback}</div>}
          <button className="ctx-menu-item ctx-menu-item-sm ctx-menu-new" onClick={createAndAdd}>
            <span>+</span> New Playlist
          </button>
          {playlist.length > 0 && <div className="ctx-menu-divider" style={{ margin: '2px 0' }} />}
          {playlist.length === 0 ? (
            <div className="ctx-menu-empty">No playlists yet</div>
          ) : (
            playlist.map(pl => (
              <button key={pl.id} className="ctx-menu-item ctx-menu-item-sm"
                onClick={() => addToPlaylist(pl.id)} disabled={adding === pl.id}>
                <span>≡</span>
                <span style={{ flex: 1, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pl.name}</span>
                <span className="ctx-menu-count">{(pl.tracks || []).length}</span>
                {adding === pl.id && <span style={{ fontSize: 10, opacity: 0.5 }}>...</span>}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}

/* ─── SONG CARD ─── */
function SongCard({ song, onPlay, onLike, liked, isPlaying, onRightClick }) {
  const coverUrl = song.coverPath ? `${BASE}/uploads/covers/${song.coverPath}` : null
  return (
    <div className={`song-card ${isPlaying ? 'playing' : ''}`}
      onClick={() => onPlay(song)}
      onContextMenu={e => onRightClick && onRightClick(e, song)}>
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
        style={{ position: 'absolute', top: 10, right: 10 }}
        onClick={e => { e.stopPropagation(); onLike(song.id) }}>
        {liked ? '♥' : '♡'}
      </button>
      <div className="song-ctx-hint">Right-click for options</div>
    </div>
  )
}

/* ─── HOME ─── */
function HomeView({ songs, liked, onPlay, onLike, currentSong, isPremium, onUpgrade, onRightClick, usage }) {
  const recent  = [...songs].slice(0, 6)
  const popular = [...songs].sort((a, b) => (b.plays || 0) - (a.plays || 0)).slice(0, 6)

  return (
    <>
      <div className="welcome-banner fade-up">
        <div>
          <div className="welcome-title">
            {isPremium
              ? <>Welcome back, <span className="gold">Andrei</span>!</>
              : <>What do you want to <span className="red">listen</span> today?</>
            }
          </div>
          <div className="welcome-sub">
            {isPremium
              ? '👑 Voice DJ · Unlimited plays · Full navigation · Infinite skips'
              : `${songs.length} songs available · Shuffle mode · ${usage ? usage.playsRemaining : FREE_DAILY_LIMIT} plays remaining today`
            }
          </div>
        </div>
        <div style={{ fontSize: 48, opacity: 0.4 }}>{isPremium ? '👑' : '🎧'}</div>
      </div>

      {!isPremium && (
        <div className="sub-upsell-banner fade-up-1">
          <div>
            <div className="sub-upsell-title">👑 Upgrade to Elite</div>
            <div className="sub-upsell-desc">Unlimited plays · Full control · Voice DJ · Infinite skips · Elite glow UI</div>
          </div>
          <button className="btn btn-premium" onClick={onUpgrade}>See Plans →</button>
        </div>
      )}

      {songs.length === 0 ? (
        <div className="card fade-up-1">
          <div className="empty-state">
            <div className="empty-icon">🎵</div>
            <div className="empty-title">No songs yet</div>
            <div className="empty-desc">Check back once artists upload music and admin approves it.</div>
          </div>
        </div>
      ) : (
        <>
          <div className="fade-up-2">
            <div className="section-header"><span className="section-title">🔥 New Releases</span></div>
            <div className="songs-grid">
              {recent.map(s => (
                <SongCard key={s.id} song={s} onPlay={onPlay} onLike={onLike}
                  liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id} onRightClick={onRightClick} />
              ))}
            </div>
          </div>
          <div className="fade-up-3">
            <div className="section-header"><span className="section-title">📈 Most Played</span></div>
            <div className="songs-grid">
              {popular.map(s => (
                <SongCard key={s.id} song={s} onPlay={onPlay} onLike={onLike}
                  liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id} onRightClick={onRightClick} />
              ))}
            </div>
          </div>
        </>
      )}
    </>
  )
}

/* ─── BROWSE ─── */
function BrowseView({ songs, liked, onPlay, onLike, currentSong, onRightClick }) {
  const [search, setSearch] = useState('')
  const [genre, setGenre]   = useState('')
  const genres   = [...new Set(songs.map(s => s.genre).filter(Boolean))]
  const filtered = songs.filter(s =>
    (!search || s.title.toLowerCase().includes(search.toLowerCase()) ||
      (s.artist?.username || '').toLowerCase().includes(search.toLowerCase())) &&
    (!genre  || s.genre === genre)
  )
  return (
    <>
      <div className="fade-up browse-filter-row" style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 4, flexWrap: 'wrap' }}>
        <input className="form-input" placeholder="Search songs or artists..." value={search}
          onChange={e => setSearch(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
        <div style={{ width: 220, flexShrink: 0 }}>
          <SearchableSelect options={genres} value={genre} onChange={setGenre} placeholder="Filter by genre..." />
        </div>
      </div>
      {filtered.length === 0 ? (
        <div className="card fade-up"><div className="empty-state">
          <div className="empty-icon">🔍</div>
          <div className="empty-title">{songs.length === 0 ? 'No songs yet' : 'No results'}</div>
          <div className="empty-desc">{songs.length === 0 ? 'Check back later.' : 'Try a different search.'}</div>
        </div></div>
      ) : (
        <div className="songs-grid fade-up-1">
          {filtered.map(s => (
            <SongCard key={s.id} song={s} onPlay={onPlay} onLike={onLike}
              liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id} onRightClick={onRightClick} />
          ))}
        </div>
      )}
    </>
  )
}

/* ─── LIBRARY ─── */
function LibraryView({ songs, liked, onPlay, onLike, currentSong, onRightClick }) {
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
          {songs.map(s => (
            <SongCard key={s.id} song={s} onPlay={onPlay} onLike={onLike}
              liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id} onRightClick={onRightClick} />
          ))}
        </div>
      )}
    </>
  )
}

/* ════════════════════════════════════════════════════════
   PLAYLIST VIEW
════════════════════════════════════════════════════════ */
function PlaylistView({ playlist, songs, onRefresh, onPlay, currentSong, liked, onLike, onRightClick }) {
  const [mode, setMode]         = useState('list')
  const [selected, setSelected] = useState(null)
  const [newName, setNewName]   = useState('')
  const [newDesc, setNewDesc]   = useState('')
  const [newVis, setNewVis]     = useState('private')
  const [creating, setCreating] = useState(false)
  const [msg, setMsg]           = useState(null)
  const [showAddSongs, setShowAddSongs] = useState(false)

  async function createPlaylist(e) {
    e.preventDefault()
    if (!newName.trim()) return
    setCreating(true); setMsg(null)
    try {
      const res = await fetch(`${BASE}/api/playlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHdr() },
        body: JSON.stringify({ name: newName.trim(), description: newDesc, visibility: newVis }),
      })
      const data = await res.json()
      if (res.ok) {
        setMsg({ type: 'success', text: 'Playlist created!' })
        setNewName(''); setNewDesc(''); setNewVis('private')
        onRefresh()
        setTimeout(() => { setMode('list'); setMsg(null) }, 1200)
      } else { setMsg({ type: 'error', text: data.message || 'Failed.' }) }
    } catch { setMsg({ type: 'error', text: 'Network error.' }) }
    finally { setCreating(false) }
  }

  async function deletePlaylist(pl) {
    if (!confirm(`Delete "${pl.name}"?`)) return
    try {
      await fetch(`${BASE}/api/playlist/${pl.id}`, { method: 'DELETE', headers: authHdr() })
      onRefresh()
      if (selected?.id === pl.id) { setSelected(null); setMode('list') }
    } catch {}
  }

  async function removeSong(playlistId, songId) {
    try {
      await fetch(`${BASE}/api/playlist/${playlistId}/songs/${songId}`, { method: 'DELETE', headers: authHdr() })
      onRefresh()
    } catch {}
  }

  if (mode === 'view' && selected) {
    const pl         = playlist.find(p => p.id === selected.id) || selected
    const tracks     = (pl.tracks || []).sort((a, b) => a.position - b.position)
    const trackSongs = tracks.map(t => t.song).filter(Boolean)
    const trackIds   = tracks.map(t => t.songId || t.song?.id)
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {showAddSongs && (
          <AddSongsBrowser songs={songs} trackIds={trackIds} playlistId={pl.id}
            onClose={() => setShowAddSongs(false)}
            onAdded={() => { onRefresh(); setShowAddSongs(false) }} />
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button className="btn btn-ghost" style={{ padding: '7px 14px', fontSize: 12 }}
            onClick={() => { setMode('list'); setSelected(null) }}>← Back</button>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, letterSpacing: 1 }}>{pl.name}</div>
          <span className="badge badge-pending" style={{ fontSize: 10 }}>{pl.visibility}</span>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            <button className="btn btn-red" style={{ fontSize: 12, padding: '7px 14px' }}
              onClick={() => setShowAddSongs(true)}>+ Add Songs</button>
            <button className="btn btn-reject" style={{ padding: '6px 12px', fontSize: 12 }}
              onClick={() => deletePlaylist(pl)}>🗑 Delete</button>
          </div>
        </div>
        {pl.description && <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{pl.description}</p>}
        <div className="card fade-up">
          <div className="card-title"><span>🎵 Tracks ({tracks.length})</span></div>
          {tracks.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">♪</div>
              <div className="empty-title">Empty playlist</div>
              <div className="empty-desc">Click <strong>+ Add Songs</strong> above, or right-click any song.</div>
              <button className="btn btn-red" style={{ marginTop: 8 }} onClick={() => setShowAddSongs(true)}>+ Add Songs</button>
            </div>
          ) : (
            <>
              <button className="btn btn-red" style={{ marginBottom: 16, alignSelf: 'flex-start' }}
                onClick={() => { if (trackSongs.length) onPlay(trackSongs[0], trackSongs) }}>▶ Play All</button>
              <table className="data-table">
                <thead><tr><th>#</th><th>Song</th><th>Artist</th><th>Genre</th><th></th></tr></thead>
                <tbody>
                  {tracks.map((t, i) => {
                    const s = t.song; if (!s) return null
                    const isPlaying = currentSong?.id === s.id
                    return (
                      <tr key={t.id} style={{ cursor: 'pointer' }}
                        onClick={() => onPlay(s, trackSongs)}
                        onContextMenu={e => onRightClick && onRightClick(e, s)}>
                        <td style={{ color: 'var(--text-muted)', width: 36 }}>
                          {isPlaying ? <span style={{ color: '#e74c3c' }}>▶</span> : i + 1}
                        </td>
                        <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{s.title}</td>
                        <td>{s.artist?.username || '—'}</td>
                        <td>{s.genre || '—'}</td>
                        <td onClick={e => e.stopPropagation()}>
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                            <button className={`player-like ${liked.includes(s.id) ? 'liked' : ''}`}
                              style={{ fontSize: 14 }} onClick={() => onLike(s.id)}>
                              {liked.includes(s.id) ? '♥' : '♡'}
                            </button>
                            <button className="btn btn-reject" style={{ padding: '4px 8px', fontSize: 11 }}
                              onClick={() => removeSong(pl.id, s.id)}>Remove</button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>
    )
  }

  if (mode === 'create') {
    return (
      <div className="card fade-up" style={{ maxWidth: 480 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <button className="btn btn-ghost" style={{ padding: '7px 14px', fontSize: 12 }}
            onClick={() => { setMode('list'); setMsg(null) }}>← Back</button>
          <div className="card-title" style={{ margin: 0 }}>≡ Create Playlist</div>
        </div>
        <form onSubmit={createPlaylist} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-group">
            <label className="form-label">Playlist Name *</label>
            <input className="form-input" placeholder="e.g. Late Night Vibes" value={newName}
              onChange={e => setNewName(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-textarea" placeholder="What's this playlist about?" value={newDesc}
              onChange={e => setNewDesc(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Visibility</label>
            <select className="form-select" value={newVis} onChange={e => setNewVis(e.target.value)}>
              <option value="private">🔒 Private — only you</option>
              <option value="public">🌐 Public — everyone</option>
            </select>
          </div>
          {msg && <div style={{ padding: '10px 14px', borderRadius: 8, fontSize: 13,
            background: msg.type === 'success' ? 'rgba(80,200,120,0.1)' : 'rgba(231,76,60,0.1)',
            color: msg.type === 'success' ? '#4cca7a' : '#ff6b6b',
            border: `1px solid ${msg.type === 'success' ? 'rgba(80,200,120,0.25)' : 'rgba(231,76,60,0.25)'}` }}>{msg.text}</div>}
          <button className="btn btn-red" type="submit" disabled={creating} style={{ alignSelf: 'flex-start' }}>
            {creating ? 'Creating...' : '+ Create Playlist'}
          </button>
        </form>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{playlist.length} playlist{playlist.length !== 1 ? 's' : ''}</div>
        <button className="btn btn-red" onClick={() => setMode('create')}>+ New Playlist</button>
      </div>
      {playlist.length === 0 ? (
        <div className="card fade-up"><div className="empty-state">
          <div className="empty-icon">≡</div>
          <div className="empty-title">No playlists yet</div>
          <div className="empty-desc">Create a playlist, then right-click any song to add it.</div>
          <button className="btn btn-red" style={{ marginTop: 8 }} onClick={() => setMode('create')}>+ Create Playlist</button>
        </div></div>
      ) : (
        <div className="playlist-list fade-up">
          {playlist.map(pl => {
            const count       = (pl.tracks || []).length
            const firstCover  = (pl.tracks || []).find(t => t.song?.coverPath)?.song?.coverPath
            const coverUrl    = firstCover ? `${BASE}/uploads/covers/${firstCover}` : null
            return (
              <div key={pl.id} className="playlist-row" onClick={() => { setSelected(pl); setMode('view') }}>
                <div className="playlist-row-cover" style={{ backgroundImage: coverUrl ? `url(${coverUrl})` : undefined }}>
                  {!coverUrl && <span style={{ fontSize: 22, opacity: 0.3 }}>≡</span>}
                </div>
                <div className="playlist-row-info">
                  <div className="playlist-row-name">{pl.name}</div>
                  <div className="playlist-row-meta">{count} song{count !== 1 ? 's' : ''} · {pl.visibility}</div>
                  {pl.description && <div className="playlist-row-desc">{pl.description}</div>}
                </div>
                <button className="btn btn-ghost" style={{ marginLeft: 'auto', padding: '7px 14px', fontSize: 12, flexShrink: 0 }}
                  onClick={e => { e.stopPropagation(); setSelected(pl); setMode('view') }}>Open →</button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   ADD SONGS BROWSER
════════════════════════════════════════════════════════ */
function AddSongsBrowser({ songs, trackIds, playlistId, onClose, onAdded }) {
  const [search, setSearch] = useState('')
  const [genre, setGenre]   = useState('')
  const [adding, setAdding] = useState(null)
  const [added, setAdded]   = useState([])
  const [errors, setErrors] = useState({})
  const genres = [...new Set(songs.map(s => s.genre).filter(Boolean))]
  const available = songs.filter(s =>
    !trackIds.includes(s.id) && !added.includes(s.id) &&
    (!search || s.title.toLowerCase().includes(search.toLowerCase()) ||
      (s.artist?.username || '').toLowerCase().includes(search.toLowerCase())) &&
    (!genre  || s.genre === genre)
  )

  async function addSong(song) {
    setAdding(song.id); setErrors(p => ({ ...p, [song.id]: null }))
    try {
      const res = await fetch(`${BASE}/api/playlist/${playlistId}/songs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHdr() },
        body: JSON.stringify({ songId: song.id }),
      })
      const data = await res.json()
      if (res.ok) { setAdded(p => [...p, song.id]); onAdded() }
      else setErrors(p => ({ ...p, [song.id]: data.message || 'Failed' }))
    } catch { setErrors(p => ({ ...p, [song.id]: 'Network error' })) }
    finally { setAdding(null) }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 580, maxHeight: '82vh', display: 'flex', flexDirection: 'column', gap: 16 }}
        onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="modal-title">+ Add Songs</div>
          <button className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: 12 }} onClick={onClose}>✕ Close</button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <input className="form-input" placeholder="Search songs or artists..." value={search}
            onChange={e => setSearch(e.target.value)} style={{ flex: 1, minWidth: 200 }} autoFocus />
          <div style={{ width: 220, flexShrink: 0 }}>
            <SearchableSelect options={genres} value={genre} onChange={setGenre} placeholder="Filter by genre..." />
          </div>
        </div>
        {added.length > 0 && <div className="add-songs-count">✓ {added.length} song{added.length !== 1 ? 's' : ''} added</div>}
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {available.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--text-muted)', fontSize: 14 }}>
              {songs.length === 0 ? 'No approved songs available yet.' : search || genre ? 'No songs match.' : 'All songs already in playlist! 🎉'}
            </div>
          ) : (
            available.map(s => {
              const coverUrl = s.coverPath ? `${BASE}/uploads/covers/${s.coverPath}` : null
              return (
                <div key={s.id} className="add-song-row">
                  <div className="add-song-cover" style={{ backgroundImage: coverUrl ? `url(${coverUrl})` : undefined }}>
                    {!coverUrl && <span style={{ opacity: 0.3, fontSize: 18 }}>♪</span>}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="add-song-title">{s.title}</div>
                    <div className="add-song-meta">{s.artist?.username || '—'}{s.genre ? ` · ${s.genre}` : ''}</div>
                    {errors[s.id] && <div style={{ fontSize: 11, color: '#ff6b6b', marginTop: 2 }}>{errors[s.id]}</div>}
                  </div>
                  <button className="btn btn-approve" style={{ padding: '7px 18px', fontSize: 12, flexShrink: 0 }}
                    onClick={() => addSong(s)} disabled={adding === s.id}>
                    {adding === s.id ? '...' : '+ Add'}
                  </button>
                </div>
              )
            })
          )}
        </div>
        <div className="modal-actions"><button className="btn btn-red" onClick={onClose}>Done</button></div>
      </div>
    </div>
  )
}

/* ─── PROFILE ─── */
function ProfileView({ user, onLogout, isPremium, onManageSub, onProfileUpdate }) {
  const fileRef   = useRef()
  const initials  = (user.username || 'U').slice(0, 2).toUpperCase()
  const avatarUrl = user.avatarPath ? `${BASE}/uploads/avatars/${user.avatarPath}` : null
  const [avatarPreview, setAvatarPreview] = useState(null)
  const [username, setUsername]           = useState(user.username || '')
  const [bio, setBio]                     = useState(user.bio || '')
  const [editInfo, setEditInfo]           = useState(false)
  const [saving, setSaving]               = useState(false)
  const [msg, setMsg]                     = useState(null)

  useEffect(() => { setUsername(user.username || ''); setBio(user.bio || '') }, [user.username, user.bio])

  async function saveProfile(newAvatarFile, newUsername, newBio) {
    setSaving(true); setMsg(null)
    try {
      const fd = new FormData()
      if (newAvatarFile) fd.append('avatar', newAvatarFile)
      if (newUsername !== null) fd.append('username', newUsername ?? username)
      if (newBio !== null)      fd.append('bio', newBio ?? bio)
      const res  = await fetch(`${BASE}/api/auth/profile`, { method: 'PUT', headers: authHdr(), body: fd })
      const data = await res.json()
      if (res.ok) {
        setMsg({ type: 'success', text: 'Profile saved!' })
        onProfileUpdate(data.user); setEditInfo(false)
        setTimeout(() => setMsg(null), 3000)
      } else { setMsg({ type: 'error', text: data.message || 'Save failed.' }) }
    } catch { setMsg({ type: 'error', text: 'Network error.' }) }
    finally { setSaving(false) }
  }

  return (
    <div className="profile-page fade-up">
      <div className="profile-hero">
        <div className="profile-hero-bg" style={isPremium ? { background: 'linear-gradient(135deg, rgba(184,134,11,0.3) 0%, rgba(212,160,23,0.15) 50%, transparent 100%)' } : undefined} />
        <div className="profile-avatar-wrap">
          <div className="profile-avatar"
            style={isPremium ? { borderColor: 'rgba(255,204,68,0.5)', background: 'linear-gradient(135deg,#b8860b,#ffcc44)' } : undefined}
            onClick={() => fileRef.current.click()}>
            {(avatarPreview || avatarUrl)
              ? <img src={avatarPreview || avatarUrl} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
              : <span className="profile-avatar-initials">{initials}</span>
            }
            <div className="profile-avatar-overlay">📷</div>
          </div>
          <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files[0]; if (f) { setAvatarPreview(URL.createObjectURL(f)); saveProfile(f, null, null) } }} />
          <div className="profile-avatar-hint">{saving ? 'Saving...' : 'Click to change photo'}</div>
        </div>
        <div className="profile-hero-info">
          <h1 className="profile-username">{user.username}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="badge badge-user">Listener</span>
            {isPremium && <span className="badge badge-elite">👑 Elite</span>}
          </div>
          <p className="profile-email">{user.email}</p>
          <p className="profile-since">Member since {user.createdAt ? new Date(user.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long' }) : '—'}</p>
        </div>
      </div>

      {msg && <div style={{ margin: '0 40px', padding: '12px 18px', borderRadius: 10, fontSize: 13,
        background: msg.type === 'success' ? 'rgba(80,200,120,0.1)' : 'rgba(231,76,60,0.1)',
        color: msg.type === 'success' ? '#4cca7a' : '#ff6b6b',
        border: `1px solid ${msg.type === 'success' ? 'rgba(80,200,120,0.3)' : 'rgba(231,76,60,0.3)'}` }}>{msg.text}</div>}

      <div className="profile-grid">
        <div className="profile-section-card">
          <div className="profile-section-header">
            <span className="profile-section-title">About Me</span>
            {!editInfo
              ? <button className="btn btn-ghost" style={{ fontSize: 12, padding: '5px 12px' }} onClick={() => setEditInfo(true)}>✎ Edit</button>
              : <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-ghost" style={{ fontSize: 12, padding: '5px 12px' }}
                    onClick={() => { setEditInfo(false); setUsername(user.username); setBio(user.bio || '') }}>✕ Cancel</button>
                  <button className="btn btn-red" style={{ fontSize: 12, padding: '5px 14px' }}
                    onClick={() => saveProfile(null, username, bio)} disabled={saving}>
                    {saving ? 'Saving…' : '✓ Save'}
                  </button>
                </div>
            }
          </div>
          {editInfo ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">Display Name</label>
                <input className="form-input" value={username} onChange={e => setUsername(e.target.value)} maxLength={50} />
              </div>
              <div className="form-group">
                <label className="form-label">Bio</label>
                <textarea className="form-textarea" value={bio} onChange={e => setBio(e.target.value)} style={{ minHeight: 100 }} maxLength={500} />
                <span style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'right' }}>{bio.length}/500</span>
              </div>
            </div>
          ) : (
            <p className="profile-bio-text">{bio || <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>No bio yet.</span>}</p>
          )}
        </div>

        <div className="profile-section-card">
          <div className="profile-section-header"><span className="profile-section-title">Account Details</span></div>
          <div className="profile-info-rows">
            {[
              { label: 'Username',     value: user.username },
              { label: 'Email',        value: user.email },
              { label: 'Account Type', value: 'Listener' },
              { label: 'Plan',         value: isPremium ? '👑 Elite' : 'Standard (Free)' },
              { label: 'Member Since', value: user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—' },
            ].map(r => (
              <div className="profile-info-row" key={r.label}>
                <span className="profile-info-label">{r.label}</span>
                <span className="profile-info-value" style={r.label === 'Plan' && isPremium ? { color: '#ffcc44' } : undefined}>{r.value}</span>
              </div>
            ))}
          </div>
          {!isPremium
            ? <button className="btn btn-premium" style={{ marginTop: 16, width: '100%', justifyContent: 'center' }} onClick={onManageSub}>👑 Upgrade to Elite</button>
            : <button className="btn btn-ghost" style={{ marginTop: 16, width: '100%', justifyContent: 'center', fontSize: 12 }} onClick={onManageSub}>Manage Subscription</button>
          }
        </div>

        <div className="profile-section-card profile-placeholder-card">
          <div className="profile-section-header"><span className="profile-section-title">Favourite Albums</span><span className="profile-coming-soon">Coming Soon</span></div>
          <div className="profile-placeholder-body"><div className="profile-placeholder-icon">💿</div><div className="profile-placeholder-text">Save albums you love here.</div></div>
        </div>
        <div className="profile-section-card profile-placeholder-card">
          <div className="profile-section-header"><span className="profile-section-title">Listening Stats</span><span className="profile-coming-soon">Coming Soon</span></div>
          <div className="profile-placeholder-body"><div className="profile-placeholder-icon">📊</div><div className="profile-placeholder-text">Your top songs, genres, and artists.</div></div>
        </div>
      </div>

      <div style={{ padding: '0 32px 48px' }}>
        <button className="btn btn-reject" onClick={onLogout} style={{ padding: '13px 32px', fontSize: 14, borderRadius: 12 }}>← Log Out</button>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   SUBSCRIPTION VIEW — Two-card layout (Standard vs Elite)
════════════════════════════════════════════════════════ */
function SubscriptionView({ isPremium, subEndsAt, onStatusChange }) {
  const [loading, setLoading]             = useState(false)
  const [portalLoading, setPortalLoading] = useState(false)
  const [refreshing, setRefreshing]       = useState(false)
  const [error, setError]                 = useState('')

  async function handleUpgrade() {
    if (isPremium) return
    setLoading(true); setError('')
    try {
      const res = await fetch(`${BASE}/api/stripe/create-checkout-session`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...authHdr() },
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Failed.'); return }
      window.location.href = data.url
    } catch { setError('Cannot connect to server.') }
    finally { setLoading(false) }
  }

  async function handlePortal() {
    setPortalLoading(true); setError('')
    try {
      const res = await fetch(`${BASE}/api/stripe/portal`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...authHdr() },
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Failed.'); return }
      window.location.href = data.url
    } catch { setError('Cannot connect to server.') }
    finally { setPortalLoading(false) }
  }

  const freeFeatures = [
    { text: 'Stream all approved songs',   ok: true  },
    { text: 'Like & save songs',           ok: true  },
    { text: 'Create playlists',            ok: true  },
    { text: 'Standard audio quality',      ok: true  },
    { text: '20 songs / day limit',        ok: false },
    { text: '6 skips / day limit',         ok: false },
    { text: 'Shuffle only — no on-demand', ok: false },
    { text: 'No Voice DJ',                 ok: false },
  ]

  const eliteFeatures = [
    { text: 'Everything in Standard',      ok: true },
    { text: 'Unlimited on-demand plays',   ok: true },
    { text: 'Unlimited skips',             ok: true },
    { text: 'Full song navigation',        ok: true },
    { text: 'Voice DJ — AI track intros',  ok: true },
    { text: 'Elite Glow UI & gold theme',  ok: true },
    { text: 'Early access to releases',    ok: true },
    { text: 'Priority support',            ok: true },
  ]

  return (
    <div className="sub-page fade-up">

      {/* Hero */}
      <div className="sub-hero">
        <span className="sub-hero-eyebrow">Synith AI · Plans</span>
        <h1 className="sub-hero-title">
          Standard <span className="sub-hero-vs">vs</span>{' '}
          <span className="gold-text">Elite</span>
        </h1>
        <p className="sub-hero-sub">
          No ads. No algorithms. Just your music, your way.<br />
          Upgrade once and feel the difference the moment it kicks in.
        </p>
        <div className={`sub-status-pill ${isPremium ? 'premium' : 'free'}`}>
          {isPremium ? '👑 You are on the Elite Plan' : '● You are on the Standard (Free) Plan'}
        </div>
      </div>

      {/* Two-card comparison */}
      <div className="sub-cards-row">

        {/* Standard card */}
        <div className={`sub-plan-card ${!isPremium ? 'sub-plan-card-current' : ''}`}>
          <div className="sub-card-header">
            <div className="sub-card-name">FREE</div>
            <div className="sub-card-price">
              <span className="sub-card-currency">₱</span>
              <span className="sub-card-amount">0</span>
              <span className="sub-card-period">/mo</span>
            </div>
          </div>
          <div className="sub-card-features">
            {freeFeatures.map((f, i) => (
              <div key={i} className={`sub-card-feature ${f.ok ? 'feat-ok' : 'feat-no'}`}>
                <span className="feat-icon">{f.ok ? '✓' : '✕'}</span>
                <span>{f.text}</span>
              </div>
            ))}
          </div>
          <div className="sub-card-cta">
            {!isPremium
              ? <div className="sub-current-label">Basic</div>
              : <div className="sub-current-label sub-current-inactive">Standard</div>
            }
          </div>
        </div>

        {/* Elite card */}
        <div className={`sub-plan-card sub-plan-card-elite ${isPremium ? 'sub-plan-card-current' : ''}`}>
          <div className="sub-card-popular">MOST POPULAR</div>
          <div className="sub-card-header">
            <div className="sub-card-name elite">👑 ELITE</div>
            <div className="sub-card-price">
              <span className="sub-card-currency elite">₱</span>
              <span className="sub-card-amount elite">199</span>
              <span className="sub-card-period elite">/mo</span>
            </div>
          </div>
          <div className="sub-card-features">
            {eliteFeatures.map((f, i) => (
              <div key={i} className="sub-card-feature feat-elite">
                <span className="feat-icon">✓</span>
                <span>{f.text}</span>
              </div>
            ))}
          </div>
          <div className="sub-card-cta">
            {isPremium ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="sub-active-badge">👑 Active — Elite Plan</div>
                {subEndsAt && (
                  <div className="sub-renews">
                    Renews {new Date(subEndsAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                  </div>
                )}
                <button className="sub-manage-link" onClick={handlePortal} disabled={portalLoading}>
                  {portalLoading ? 'Opening...' : 'Manage / Cancel Subscription'}
                </button>
                <button className="sub-manage-link"
                  onClick={async () => { setRefreshing(true); await onStatusChange(); setRefreshing(false) }} disabled={refreshing}>
                  {refreshing ? 'Checking...' : '↻ Refresh Status'}
                </button>
              </div>
            ) : (
              <button className="btn btn-premium sub-cta-btn" onClick={handleUpgrade} disabled={loading}>
                {loading ? 'Redirecting...' : '👑 Upgrade to Elite — ₱199/mo'}
              </button>
            )}
          </div>
        </div>

      </div>

      {error && <div className="sub-error">{error}</div>}

      {/* FAQ */}
      <div className="sub-faq">
        <div className="sub-faq-title">Frequently Asked Questions</div>
        <div className="sub-faq-grid">
          {[
            { q: 'Can I cancel anytime?',     a: 'Yes. Cancel from Manage Subscription and keep Elite until billing period ends.' },
            { q: 'What payment methods?',      a: 'All major credit and debit cards via Stripe. No hidden fees.' },
            { q: 'Is billing automatic?',      a: "Yes, Elite renews monthly. You'll get an email reminder before each charge." },
            { q: 'What is the Voice DJ?',      a: 'Elite members get an AI-spoken intro for each track using your device\'s speech engine.' },
            { q: 'What is Elite Glow UI?',     a: 'Your entire dashboard transforms — golden sidebar, glowing player bar, and an Elite badge.' },
            { q: 'What happens if I cancel?',  a: 'You keep Elite until end of paid period, then revert to Standard (Free).' },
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

/* ════════════════════════════════════════════════════════
   PLAYER BAR
════════════════════════════════════════════════════════ */
function PlayerBar({ song, songs, onChangeSong, onSkip, onClose, liked, onLike, isPremium, shuffleMode, usage, onLimitHit }) {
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

  function handlePrev() {
    if (isPremium) { if (idx > 0) onChangeSong(songs[idx - 1]) }
    else            { onSkip('prev', idx, songs) }
  }

  function handleNext() {
    if (isPremium) { if (idx < songs.length - 1) onChangeSong(songs[idx + 1]) }
    else            { onSkip('next', idx, songs) }
  }

  const coverUrl = song.coverPath ? `${BASE}/uploads/covers/${song.coverPath}` : null
  const skipsOut = !isPremium && usage?.skipsRemaining === 0

  return (
    <div className={`player-bar ${isPremium ? 'player-bar-premium' : ''}`}>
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
        <button className="player-btn" onClick={handlePrev}
          disabled={idx === 0 || skipsOut}
          title={skipsOut ? 'No skips remaining' : 'Previous'}>⏮</button>

        <button className="player-btn player-play" onClick={togglePlay}>{playing ? '⏸' : '▶'}</button>

        <button className="player-btn" onClick={handleNext}
          disabled={idx === songs.length - 1 || skipsOut}
          title={skipsOut ? 'No skips remaining — upgrade to Elite' : 'Next'}>⏭</button>

        <div className="player-progress">
          <span className="player-time">{fmt(current)}</span>
          <input type="range" min={0} max={100} value={duration ? (current / duration) * 100 : 0}
            onChange={e => { if (audioRef.current) audioRef.current.currentTime = (e.target.value / 100) * duration }}
            className="player-slider" />
          <span className="player-time">{fmt(duration)}</span>
        </div>
      </div>

      <div className="player-volume">
        {!isPremium && (
          <span title="Shuffle mode — upgrade to Elite for full control" style={{ fontSize: 16, opacity: 0.45, cursor: 'default' }}>🔀</span>
        )}
        {isPremium && (
          <span title="Voice DJ active" style={{ fontSize: 16, opacity: 0.7, cursor: 'default' }}>🎙</span>
        )}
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