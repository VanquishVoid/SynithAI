import { useEffect, useRef, useState } from 'react'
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
const BASE = 'http://localhost:5000'
const authHdr = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` })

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
  const [ctxMenu, setCtxMenu]           = useState(null) // { x, y, song }

  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (!stored) { navigate('/login'); return }
    const parsed = JSON.parse(stored)
    if (parsed.role !== 'user') { navigate('/login'); return }
    setUser(parsed)
    loadSongs()
    loadPlaylist()
    loadSubStatus()
    setLiked(JSON.parse(localStorage.getItem('synith_liked') || '[]'))
    if (location.state?.upgraded) {
      setView('subscription')
      navigate(location.pathname, { replace: true, state: {} })
    }
  }, [navigate]) // eslint-disable-line

  // Close context menu on any outside click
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
        const stored = JSON.parse(localStorage.getItem('user') || '{}')
        const updated = { ...stored, subscriptionStatus: data.status }
        localStorage.setItem('user', JSON.stringify(updated))
        setUser(updated)
      }
    } catch {}
  }

  function playSong(song, queue) {
    setCurrentSong(song)
    setCurrentQueue(queue || songs)
    fetch(`${BASE}/api/songs/${song.id}/play`, { method: 'POST', headers: authHdr() }).catch(() => {})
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
    e.preventDefault()
    e.stopPropagation()
    setCtxMenu({ x: e.clientX, y: e.clientY, song })
  }

  if (!user) return null
  const initials   = (user.username || 'U').slice(0, 2).toUpperCase()
  const avatarUrl  = user.avatarPath ? `${BASE}/uploads/avatars/${user.avatarPath}` : null
  const likedSongs = songs.filter(s => liked.includes(s.id))
  const isPremium  = subStatus === 'premium'

  return (
    <div className="dash-shell">

      {/* Global right-click context menu */}
      {ctxMenu && (
        <ContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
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
          {view === 'home'         && <HomeView songs={songs} liked={liked} onPlay={playSong} onLike={toggleLike} currentSong={currentSong} isPremium={isPremium} onUpgrade={() => setView('subscription')} onRightClick={handleRightClick} />}
          {view === 'browse'       && <BrowseView songs={songs} liked={liked} onPlay={playSong} onLike={toggleLike} currentSong={currentSong} onRightClick={handleRightClick} />}
          {view === 'library'      && <LibraryView songs={likedSongs} liked={liked} onPlay={playSong} onLike={toggleLike} currentSong={currentSong} onRightClick={handleRightClick} />}
          {view === 'playlist'     && <PlaylistView playlist={playlist} songs={songs} onRefresh={loadPlaylist} onPlay={playSong} currentSong={currentSong} liked={liked} onLike={toggleLike} onRightClick={handleRightClick} />}
          {view === 'profile'      && <ProfileView user={user} onLogout={logout} isPremium={isPremium} onManageSub={() => setView('subscription')} onProfileUpdate={handleProfileUpdate} />}
          {view === 'subscription' && <SubscriptionView isPremium={isPremium} subEndsAt={subEndsAt} onStatusChange={loadSubStatus} />}
        </div>
      </div>

      {currentSong && (
        <PlayerBar
          song={currentSong}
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

/* ═══════════════════════════════════════════════════
   RIGHT-CLICK CONTEXT MENU
═══════════════════════════════════════════════════ */
function ContextMenu({ x, y, song, playlist, liked, onPlay, onLike, onClose, onPlaylistChange }) {
  const [sub, setSub]         = useState(false)
  const [adding, setAdding]   = useState(null)
  const [feedback, setFeedback] = useState('')

  // Keep menu inside viewport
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
      if (res.ok) {
        setFeedback('✓ Added!')
        onPlaylistChange()
        setTimeout(onClose, 900)
      } else {
        setFeedback(data.message || 'Already in playlist')
      }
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
    <div
      className="ctx-menu"
      style={{ top: menuY, left: menuX }}
      onClick={e => e.stopPropagation()}
    >
      {/* Song header */}
      <div className="ctx-menu-header">
        <div className="ctx-menu-title">{song.title}</div>
        <div className="ctx-menu-artist">{song.artist?.username || '—'}</div>
      </div>

      <div className="ctx-menu-divider" />

      <button className="ctx-menu-item" onClick={onPlay}>
        <span>▶</span> Play Now
      </button>

      <button className="ctx-menu-item" onClick={onLike}>
        <span>{liked.includes(song.id) ? '♥' : '♡'}</span>
        {liked.includes(song.id) ? 'Remove from Liked' : 'Add to Liked Songs'}
      </button>

      <div className="ctx-menu-divider" />

      {/* Add to playlist toggle */}
      <button className="ctx-menu-item" onClick={e => { e.stopPropagation(); setSub(s => !s) }}>
        <span>≡</span> Add to Playlist
        <span style={{ marginLeft: 'auto', opacity: 0.45, fontSize: 10 }}>{sub ? '▲' : '▼'}</span>
      </button>

      {sub && (
        <div className="ctx-menu-submenu">
          {feedback && (
            <div className={`ctx-menu-feedback ${feedback.startsWith('✓') ? 'ok' : 'err'}`}>
              {feedback}
            </div>
          )}

          {/* New playlist shortcut always at top */}
          <button className="ctx-menu-item ctx-menu-item-sm ctx-menu-new" onClick={createAndAdd}>
            <span>+</span> New Playlist
          </button>

          {playlist.length > 0 && <div className="ctx-menu-divider" style={{ margin: '2px 0' }} />}

          {playlist.length === 0 ? (
            <div className="ctx-menu-empty">No playlists yet</div>
          ) : (
            playlist.map(pl => (
              <button
                key={pl.id}
                className="ctx-menu-item ctx-menu-item-sm"
                onClick={() => addToPlaylist(pl.id)}
                disabled={adding === pl.id}
              >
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
    <div
      className={`song-card ${isPlaying ? 'playing' : ''}`}
      onClick={() => onPlay(song)}
      onContextMenu={e => onRightClick && onRightClick(e, song)}
    >
      <div className="song-cover">
        {coverUrl ? <img src={coverUrl} alt={song.title} /> : <div className="song-cover-placeholder">♪</div>}
        <div className="song-play-overlay">{isPlaying ? '⏸' : '▶'}</div>
      </div>
      <div className="song-info">
        <div className="song-title">{song.title}</div>
        <div className="song-artist">{song.artist?.username || 'Unknown'}</div>
        {song.genre && <div className="song-genre">{song.genre}</div>}
      </div>
      <button
        className={`song-like-btn ${liked ? 'liked' : ''}`}
        style={{ position: 'absolute', top: 10, right: 10 }}
        onClick={e => { e.stopPropagation(); onLike(song.id) }}
      >
        {liked ? '♥' : '♡'}
      </button>
      <div className="song-ctx-hint">Right-click for options</div>
    </div>
  )
}

/* ─── HOME ─── */
function HomeView({ songs, liked, onPlay, onLike, currentSong, isPremium, onUpgrade, onRightClick }) {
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
            <div className="sub-upsell-desc">No ads · High-quality audio · Offline listening · Early access</div>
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
              {recent.map(s => <SongCard key={s.id} song={s} onPlay={onPlay} onLike={onLike} liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id} onRightClick={onRightClick} />)}
            </div>
          </div>
          <div className="fade-up-3">
            <div className="section-header"><span className="section-title">📈 Most Played</span></div>
            <div className="songs-grid">
              {popular.map(s => <SongCard key={s.id} song={s} onPlay={onPlay} onLike={onLike} liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id} onRightClick={onRightClick} />)}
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
    (!search || s.title.toLowerCase().includes(search.toLowerCase()) || (s.artist?.username || '').toLowerCase().includes(search.toLowerCase())) &&
    (!genre  || s.genre === genre)
  )
  return (
    <>
      <div className="fade-up" style={{ display: 'flex', gap: 12, marginBottom: 4 }}>
        <input className="form-input" placeholder="Search songs or artists..." value={search} onChange={e => setSearch(e.target.value)} />
        <select className="form-select" value={genre} onChange={e => setGenre(e.target.value)} style={{ minWidth: 140 }}>
          <option value="">All Genres</option>
          {genres.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
      </div>
      <div className="browse-tip fade-up">
        <span>💡</span> Right-click any song to add it to a playlist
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
              liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id}
              onRightClick={onRightClick} />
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
          {songs.map(s => <SongCard key={s.id} song={s} onPlay={onPlay} onLike={onLike} liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id} onRightClick={onRightClick} />)}
        </div>
      )}
    </>
  )
}

/* ═══════════════════════════════════════════════════
   PLAYLIST VIEW
═══════════════════════════════════════════════════ */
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
      } else {
        setMsg({ type: 'error', text: data.message || 'Failed.' })
      }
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

  // ── PLAYLIST DETAIL VIEW ──────────────────────────────────
  if (mode === 'view' && selected) {
    const pl         = playlist.find(p => p.id === selected.id) || selected
    const tracks     = (pl.tracks || []).sort((a, b) => a.position - b.position)
    const trackSongs = tracks.map(t => t.song).filter(Boolean)
    const trackIds   = tracks.map(t => t.songId || t.song?.id)

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

        {showAddSongs && (
          <AddSongsBrowser
            songs={songs}
            trackIds={trackIds}
            playlistId={pl.id}
            onClose={() => setShowAddSongs(false)}
            onAdded={() => { onRefresh(); setShowAddSongs(false) }}
          />
        )}

        {/* Header */}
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
              <div className="empty-desc">Click <strong>+ Add Songs</strong> above, or right-click any song in Browse.</div>
              <button className="btn btn-red" style={{ marginTop: 8 }} onClick={() => setShowAddSongs(true)}>+ Add Songs</button>
            </div>
          ) : (
            <>
              <button className="btn btn-red" style={{ marginBottom: 16, alignSelf: 'flex-start' }}
                onClick={() => { if (trackSongs.length) onPlay(trackSongs[0], trackSongs) }}>
                ▶ Play All
              </button>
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

  // ── CREATE FORM ───────────────────────────────────────────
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
            <input className="form-input" placeholder="e.g. Late Night Vibes" value={newName} onChange={e => setNewName(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-textarea" placeholder="What's this playlist about?" value={newDesc} onChange={e => setNewDesc(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Visibility</label>
            <select className="form-select" value={newVis} onChange={e => setNewVis(e.target.value)}>
              <option value="private">🔒 Private — only you</option>
              <option value="public">🌐 Public — everyone</option>
            </select>
          </div>
          {msg && (
            <div style={{ padding: '10px 14px', borderRadius: 8, fontSize: 13,
              background: msg.type === 'success' ? 'rgba(80,200,120,0.1)' : 'rgba(231,76,60,0.1)',
              color: msg.type === 'success' ? '#4cca7a' : '#ff6b6b',
              border: `1px solid ${msg.type === 'success' ? 'rgba(80,200,120,0.25)' : 'rgba(231,76,60,0.25)'}` }}>
              {msg.text}
            </div>
          )}
          <button className="btn btn-red" type="submit" disabled={creating} style={{ alignSelf: 'flex-start' }}>
            {creating ? 'Creating...' : '+ Create Playlist'}
          </button>
        </form>
      </div>
    )
  }

  // ── PLAYLIST LIST ─────────────────────────────────────────
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          {playlist.length} playlist{playlist.length !== 1 ? 's' : ''}
        </div>
        <button className="btn btn-red" onClick={() => setMode('create')}>+ New Playlist</button>
      </div>

      {playlist.length === 0 ? (
        <div className="card fade-up">
          <div className="empty-state">
            <div className="empty-icon">≡</div>
            <div className="empty-title">No playlists yet</div>
            <div className="empty-desc">
              Create a playlist, then right-click any song in Browse or Home to add it.
            </div>
            <button className="btn btn-red" style={{ marginTop: 8 }} onClick={() => setMode('create')}>
              + Create Playlist
            </button>
          </div>
        </div>
      ) : (
        /* BUG FIX: was .playlist-list — CSS class is .playlist-list (no trailing s) */
        <div className="playlist-list fade-up">
          {playlist.map(pl => {
            const count = (pl.tracks || []).length
            const firstCover = (pl.tracks || []).find(t => t.song?.coverPath)?.song?.coverPath
            const coverUrl = firstCover ? `${BASE}/uploads/covers/${firstCover}` : null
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
                <button className="btn btn-ghost"
                  style={{ marginLeft: 'auto', padding: '7px 14px', fontSize: 12, flexShrink: 0 }}
                  onClick={e => { e.stopPropagation(); setSelected(pl); setMode('view') }}>
                  Open →
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ═══════════════════════════════════════════════════
   ADD SONGS BROWSER MODAL
═══════════════════════════════════════════════════ */
function AddSongsBrowser({ songs, trackIds, playlistId, onClose, onAdded }) {
  const [search, setSearch] = useState('')
  const [genre, setGenre]   = useState('')
  const [adding, setAdding] = useState(null)
  const [added, setAdded]   = useState([])
  const [errors, setErrors] = useState({})
  const genres = [...new Set(songs.map(s => s.genre).filter(Boolean))]

  const available = songs.filter(s =>
    !trackIds.includes(s.id) &&
    !added.includes(s.id) &&
    (!search || s.title.toLowerCase().includes(search.toLowerCase()) || (s.artist?.username || '').toLowerCase().includes(search.toLowerCase())) &&
    (!genre  || s.genre === genre)
  )

  async function addSong(song) {
    setAdding(song.id)
    setErrors(p => ({ ...p, [song.id]: null }))
    try {
      const res = await fetch(`${BASE}/api/playlist/${playlistId}/songs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHdr() },
        body: JSON.stringify({ songId: song.id }),
      })
      const data = await res.json()
      if (res.ok) {
        setAdded(p => [...p, song.id])
        onAdded()
      } else {
        setErrors(p => ({ ...p, [song.id]: data.message || 'Failed' }))
      }
    } catch {
      setErrors(p => ({ ...p, [song.id]: 'Network error' }))
    } finally {
      setAdding(null)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal"
        style={{ maxWidth: 580, maxHeight: '82vh', display: 'flex', flexDirection: 'column', gap: 16 }}
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="modal-title">+ Add Songs</div>
          <button className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: 12 }} onClick={onClose}>✕ Close</button>
        </div>

        {/* Search + genre filter */}
        <div style={{ display: 'flex', gap: 10 }}>
          <input className="form-input" placeholder="Search songs or artists..." value={search}
            onChange={e => setSearch(e.target.value)} style={{ flex: 1 }} autoFocus />
          <select className="form-select" value={genre} onChange={e => setGenre(e.target.value)} style={{ minWidth: 130 }}>
            <option value="">All Genres</option>
            {genres.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>

        {/* Added count */}
        {added.length > 0 && (
          <div className="add-songs-count">
            ✓ {added.length} song{added.length !== 1 ? 's' : ''} added to playlist
          </div>
        )}

        {/* Song list */}
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {available.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--text-muted)', fontSize: 14 }}>
              {songs.length === 0
                ? 'No approved songs available yet.'
                : search || genre
                  ? 'No songs match your search.'
                  : 'All available songs are already in this playlist! 🎉'}
            </div>
          ) : (
            available.map(s => {
              const coverUrl = s.coverPath ? `${BASE}/uploads/covers/${s.coverPath}` : null
              const isAdding = adding === s.id
              const err = errors[s.id]
              return (
                <div key={s.id} className="add-song-row">
                  <div className="add-song-cover"
                    style={{ backgroundImage: coverUrl ? `url(${coverUrl})` : undefined }}>
                    {!coverUrl && <span style={{ opacity: 0.3, fontSize: 18 }}>♪</span>}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="add-song-title">{s.title}</div>
                    <div className="add-song-meta">
                      {s.artist?.username || '—'}{s.genre ? ` · ${s.genre}` : ''}
                    </div>
                    {err && <div style={{ fontSize: 11, color: '#ff6b6b', marginTop: 2 }}>{err}</div>}
                  </div>
                  <button
                    className="btn btn-approve"
                    style={{ padding: '7px 18px', fontSize: 12, flexShrink: 0 }}
                    onClick={() => addSong(s)}
                    disabled={isAdding}
                  >
                    {isAdding ? '...' : '+ Add'}
                  </button>
                </div>
              )
            })
          )}
        </div>

        <div className="modal-actions">
          <button className="btn btn-red" onClick={onClose}>Done</button>
        </div>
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

  useEffect(() => {
    setUsername(user.username || '')
    setBio(user.bio || '')
  }, [user.username, user.bio])

  function handleAvatarChange(e) {
    const f = e.target.files[0]; if (!f) return
    setAvatarPreview(URL.createObjectURL(f))
    saveProfile(f, null, null)
  }

  async function saveProfile(newAvatarFile, newUsername, newBio) {
    setSaving(true); setMsg(null)
    try {
      const fd = new FormData()
      if (newAvatarFile) fd.append('avatar', newAvatarFile)
      if (newUsername !== null) fd.append('username', newUsername ?? username)
      if (newBio !== null)      fd.append('bio', newBio ?? bio)
      const res = await fetch(`${BASE}/api/auth/profile`, {
        method: 'PUT', headers: authHdr(), body: fd,
      })
      const data = await res.json()
      if (res.ok) {
        setMsg({ type: 'success', text: 'Profile saved!' })
        onProfileUpdate(data.user)
        setEditInfo(false)
        setTimeout(() => setMsg(null), 3000)
      } else {
        setMsg({ type: 'error', text: data.message || 'Save failed.' })
      }
    } catch { setMsg({ type: 'error', text: 'Network error.' }) }
    finally { setSaving(false) }
  }

  return (
    <div className="profile-page fade-up">
      <div className="profile-hero">
        <div className="profile-hero-bg" />
        <div className="profile-avatar-wrap">
          <div className="profile-avatar" onClick={() => fileRef.current.click()}>
            {(avatarPreview || avatarUrl)
              ? <img src={avatarPreview || avatarUrl} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
              : <span className="profile-avatar-initials">{initials}</span>
            }
            <div className="profile-avatar-overlay">📷</div>
          </div>
          <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarChange} />
          <div className="profile-avatar-hint">{saving ? 'Saving...' : 'Click to change photo'}</div>
        </div>
        <div className="profile-hero-info">
          <h1 className="profile-username">{user.username}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="badge badge-user">Listener</span>
            {isPremium && <span className="badge" style={{ background: 'rgba(255,204,68,0.12)', color: '#ffcc44', border: '1px solid rgba(255,204,68,0.3)' }}>👑 Premium</span>}
          </div>
          <p className="profile-email">{user.email}</p>
          <p className="profile-since">Member since {user.createdAt ? new Date(user.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long' }) : '—'}</p>
        </div>
      </div>

      {msg && (
        <div style={{ margin: '0 40px', padding: '12px 18px', borderRadius: 10, fontSize: 13,
          background: msg.type === 'success' ? 'rgba(80,200,120,0.1)' : 'rgba(231,76,60,0.1)',
          color: msg.type === 'success' ? '#4cca7a' : '#ff6b6b',
          border: `1px solid ${msg.type === 'success' ? 'rgba(80,200,120,0.3)' : 'rgba(231,76,60,0.3)'}` }}>
          {msg.text}
        </div>
      )}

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
                <input className="form-input" value={username} onChange={e => setUsername(e.target.value)} maxLength={50} placeholder="Your name" />
              </div>
              <div className="form-group">
                <label className="form-label">Bio</label>
                <textarea className="form-textarea" placeholder="Write something about yourself…" value={bio} onChange={e => setBio(e.target.value)} style={{ minHeight: 100 }} maxLength={500} />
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
              { label: 'Plan',         value: isPremium ? '👑 Premium' : 'Free' },
              { label: 'Member Since', value: user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—' },
            ].map(r => (
              <div className="profile-info-row" key={r.label}>
                <span className="profile-info-label">{r.label}</span>
                <span className="profile-info-value">{r.value}</span>
              </div>
            ))}
          </div>
          {!isPremium
            ? <button className="btn btn-premium" style={{ marginTop: 16, width: '100%', justifyContent: 'center' }} onClick={onManageSub}>👑 Upgrade to Premium</button>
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

/* ─── SUBSCRIPTION ─── */
function SubscriptionView({ isPremium, subEndsAt, onStatusChange }) {
  const [loading, setLoading]             = useState(false)
  const [portalLoading, setPortalLoading] = useState(false)
  const [error, setError]                 = useState('')
  const [refreshing, setRefreshing]       = useState(false)

  async function handleUpgrade() {
    if (isPremium) return
    setLoading(true); setError('')
    try {
      // BUG FIX: was /api/stripe/checkout — correct endpoint is /create-checkout-session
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

  return (
    <div className="sub-page fade-up">
      <div className="sub-header">
        <div className="sub-header-title">{isPremium ? '👑 Your Premium Plan' : 'Choose Your Plan'}</div>
        <div className="sub-header-sub">{isPremium ? "You're enjoying the full Synith AI experience." : 'Upgrade to unlock the best of Synith AI.'}</div>
      </div>
      <div className="sub-plans-grid">
        <div className={`sub-plan-card ${!isPremium ? 'sub-plan-current' : ''}`}>
          <div className="sub-plan-label">FREE</div>
          <div className="sub-plan-price">₱0 <span>/mo</span></div>
          <ul className="sub-plan-features">
            {[
              { text: 'Stream all approved songs', ok: true  },
              { text: 'Like & save songs',         ok: true  },
              { text: 'Create playlists',          ok: true  },
              { text: 'Standard audio quality',    ok: true  },
              { text: 'Ads between songs',         ok: false },
              { text: 'High-quality audio',        ok: false },
              { text: 'No ads',                    ok: false },
              { text: 'Offline listening',         ok: false },
            ].map(f => (
              <li key={f.text} className={f.ok ? 'feat-yes' : 'feat-no'}><span>{f.ok ? '✓' : '✗'}</span>{f.text}</li>
            ))}
          </ul>
          <div className="sub-plan-cta">
            {!isPremium ? <div className="sub-current-badge">✓ Current Plan</div> : <div className="sub-current-badge" style={{ opacity: 0.4 }}>Basic</div>}
          </div>
        </div>

        <div className={`sub-plan-card sub-plan-premium ${isPremium ? 'sub-plan-current' : ''}`}>
          <div className="sub-plan-badge">MOST POPULAR</div>
          <div className="sub-plan-label" style={{ color: '#ffcc44' }}>👑 PREMIUM</div>
          <div className="sub-plan-price">₱199 <span>/mo</span></div>
          <ul className="sub-plan-features">
            {[
              { text: 'Everything in Free',       ok: true },
              { text: 'High-quality audio',       ok: true },
              { text: 'No ads',                   ok: true },
              { text: 'Offline listening',        ok: true },
              { text: 'Early access to releases', ok: true },
              { text: 'Priority support',         ok: true },
            ].map(f => (
              <li key={f.text} className="feat-yes feat-gold"><span>✓</span>{f.text}</li>
            ))}
          </ul>
          <div className="sub-plan-cta">
            {isPremium ? (
              <div>
                <div className="sub-current-badge sub-current-premium">👑 Active Plan</div>
                {subEndsAt && <p className="sub-renews-text">Renews {new Date(subEndsAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>}
                <button className="btn btn-ghost" style={{ marginTop: 12, width: '100%', justifyContent: 'center', fontSize: 13 }}
                  onClick={handlePortal} disabled={portalLoading}>
                  {portalLoading ? 'Opening...' : 'Manage / Cancel Subscription'}
                </button>
                <button className="btn btn-ghost" style={{ marginTop: 8, width: '100%', justifyContent: 'center', fontSize: 12, opacity: 0.7 }}
                  onClick={async () => { setRefreshing(true); await onStatusChange(); setRefreshing(false) }} disabled={refreshing}>
                  {refreshing ? 'Checking...' : '↻ Refresh Status'}
                </button>
              </div>
            ) : (
              <button className="btn btn-premium sub-upgrade-btn" onClick={handleUpgrade} disabled={loading || isPremium}>
                {loading ? 'Redirecting...' : '👑 Upgrade to Premium'}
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
            { q: 'Can I cancel anytime?',    a: 'Yes. Cancel from Manage Subscription and keep Premium until billing period ends.' },
            { q: 'What payment methods?',     a: 'All major credit and debit cards via Stripe. No hidden fees.' },
            { q: 'Is billing automatic?',     a: "Yes, Premium renews monthly. You'll get an email reminder before each charge." },
            { q: 'What happens if I cancel?', a: 'You keep Premium until end of paid period, then drop to Free.' },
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