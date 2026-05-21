import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import '../styles/Dashboard.css'
import '../styles/Player.css'

const NAV = [
  { icon: '⊞', label: 'Home', view: 'home' },
  { icon: '♪', label: 'Browse', view: 'browse' },
  { icon: '✦', label: 'For You', view: 'foryou' },
  { icon: '◑', label: 'Mood', view: 'mood' },
  { icon: '♡', label: 'Library', view: 'library' },
  { icon: '◎', label: 'Profile', view: 'profile' },
  { icon: '★', label: 'Subscription', view: 'subscription' },
]
const BASE = 'http://localhost:5000'
const authHdr = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` })
const FREE_DAILY_LIMIT = 20
const FREE_SKIP_LIMIT = 6

function getInitials(name) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase()
  }
  return name.slice(0, 2).toUpperCase()
}

/* ════════════════════════════════════════════════════════
   VOICE DJ — Fixed version
   Fixes:
   1. Voices loaded via Promise so speak() always has them
   2. Toast hide uses setTimeout fallback (Chrome utter.onend bug)
════════════════════════════════════════════════════════ */
function useVoiceDJ(isPremium) {
  const [toast, setToast] = useState({ visible: false, message: '' })
  const voicesRef = useRef([])
  const timerRef = useRef(null)

  // Load voices once — works across browsers
  useEffect(() => {
    if (!window.speechSynthesis) return

    function loadVoices() {
      const v = window.speechSynthesis.getVoices()
      if (v.length) {
        voicesRef.current = v
      }
    }

    // Try immediately (Firefox returns them sync)
    loadVoices()

    // Chrome fires onvoiceschanged async — capture then
    window.speechSynthesis.onvoiceschanged = () => {
      loadVoices()
    }

    return () => {
      window.speechSynthesis.onvoiceschanged = null
    }
  }, [])

  const speak = useCallback((song) => {
    if (!isPremium) return
    if (!window.speechSynthesis) return

    // Cancel any previous utterance + pending hide timer
    window.speechSynthesis.cancel()
    if (timerRef.current) clearTimeout(timerRef.current)

    const intros = [
      `Next up — ${song.title} by ${song.artist?.username || 'the artist'}.`,
      `You're listening to ${song.title}.`,
      `Here's ${song.title} from ${song.artist?.username || 'the artist'} — enjoy.`,
      `Playing now: ${song.title}.`,
      `${song.artist?.username || 'This artist'} brings you ${song.title}.`,
    ]
    const line = intros[Math.floor(Math.random() * intros.length)]

    // Show toast immediately so the user sees it even before speech starts
    setToast({ visible: true, message: line })

    const utter = new SpeechSynthesisUtterance(line)
    utter.rate = 0.92
    utter.pitch = 1.05
    utter.volume = 0.85
    utter.lang = 'en-US'

    // Pick a natural-sounding voice if available
    const preferred = voicesRef.current.find(v =>
      /samantha|daniel|karen|moira|alex|google us|zira/i.test(v.name)
    )
    if (preferred) utter.voice = preferred

    // Estimate speech duration: ~120 words/min at rate 0.92
    // chars ÷ 5 = words, words ÷ (120 * 0.92) * 60000 ms
    const estimatedMs = Math.max(2000, (line.length / 5 / (120 * utter.rate)) * 60000)

    function hideToast() {
      setToast(t => ({ ...t, visible: false }))
    }

    // Primary: onend event
    utter.onend = () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      // Small delay so toast lingers a beat after speech ends
      timerRef.current = setTimeout(hideToast, 800)
    }

    // Fallback: Chrome sometimes never fires onend — use estimated duration
    timerRef.current = setTimeout(() => {
      hideToast()
    }, estimatedMs + 1200)

    // Slight delay before speaking so audio player has a moment to start
    setTimeout(() => {
      window.speechSynthesis.speak(utter)
    }, 300)

  }, [isPremium])

  // Cancel on unmount
  useEffect(() => () => {
    window.speechSynthesis?.cancel()
    if (timerRef.current) clearTimeout(timerRef.current)
  }, [])

  return { speak, toast }
}

/* ════════════════════════════════════════════════════════
   SEARCHABLE SELECT
════════════════════════════════════════════════════════ */
function SearchableSelect({ options, value, onChange, placeholder = 'Search genre...' }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const ref = useRef(null)
  const filtered = query.trim()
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
  const playPct = Math.min(100, (usage.dailyPlays / usage.dailyLimit) * 100)
  const skipPct = Math.min(100, (usage.skipsUsed / usage.skipLimit) * 100)
  const playWarn = usage.playsRemaining <= 5
  const skipWarn = usage.skipsRemaining <= 2
  const playOut = usage.playsRemaining === 0
  const skipOut = usage.skipsRemaining === 0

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
          {isDaily ? 'Daily limit reached' : 'No skips left today'}
        </div>
        <div className="limit-modal-desc">
          {isDaily
            ? `Verified Listeners can stream ${FREE_DAILY_LIMIT} songs per day. Upgrade to Elite for unlimited plays.`
            : `Verified Listeners get ${FREE_SKIP_LIMIT} skips per day. Elite members skip without limits.`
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
   PREMIUM FEATURE MODAL — for Shuffle & Loop
════════════════════════════════════════════════════════ */
function PremiumFeatureModal({ feature, onUpgrade, onClose }) {
  const isShuf = feature === 'shuffle'
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal limit-modal" onClick={e => e.stopPropagation()}>
        <div className="limit-modal-icon">{isShuf ? '🔀' : '🔁'}</div>
        <div className="limit-modal-title">
          {isShuf ? 'Shuffle is Elite-only' : 'Loop is Elite-only'}
        </div>
        <div className="limit-modal-desc">
          {isShuf
            ? 'Verified Listeners play in default order. Upgrade to Elite for full shuffle control over your queue.'
            : 'Looping tracks is an Elite feature. Upgrade to replay your favorites on demand with loop-one or loop-all.'}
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
        {[1, 2, 3, 4, 5].map(i => <div key={i} className="voice-dj-bar" />)}
      </div>
    </div>
  )
}

function NotificationToast({ toast }) {
  return (
    <div className={`notif-toast ${toast.visible ? 'visible' : ''} type-${toast.type}`}>
      <div className="notif-icon">
        {toast.type === 'success' ? '✓' : toast.type === 'error' ? '✕' : 'ℹ'}
      </div>
      <div className="notif-message">{toast.message}</div>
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
  return '📢'
}

/* ════════════════════════════════════════════════════════
   MAIN DASHBOARD
════════════════════════════════════════════════════════ */
export default function UserDashboard() {
  const navigate = useNavigate()
  const location = useLocation()

  const [view, setView] = useState('home')
  const [user, setUser] = useState(null)
  const [songs, setSongs] = useState([])
  const [albums, setAlbums] = useState([])
  const [playlist, setPlaylist] = useState([])
  const [publicPlaylists, setPublicPlaylists] = useState([])
  const [currentSong, setCurrentSong] = useState(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentQueue, setCurrentQueue] = useState([])
  const [liked, setLiked] = useState([])
  const [savedPlaylists, setSavedPlaylists] = useState([])
  const [subStatus, setSubStatus] = useState('free')
  const [subEndsAt, setSubEndsAt] = useState(null)
  const [ctxMenu, setCtxMenu] = useState(null)
  const [usage, setUsage] = useState(null)
  const [limitModal, setLimitModal] = useState(null)
  const [premiumModal, setPremiumModal] = useState(null)
  const [openPlaylistReq, setOpenPlaylistReq] = useState(null)
  const [openPlaylistSource, setOpenPlaylistSource] = useState(null)
  const [browseState, setBrowseState] = useState({ search: '', genre: '', type: 'songs' })
  const [artistProfile, setArtistProfile] = useState(null)
  const [loadingArtist, setLoadingArtist] = useState(false)
  const [artistProfileSource, setArtistProfileSource] = useState(null)
  const [isFollowing, setIsFollowing] = useState(false)
  const [notificationsEnabled, setNotificationsEnabled] = useState(false)
  const [followingList, setFollowingList] = useState([])
  const [notifications, setNotifications] = useState([])
  const [showNotifCenter, setShowNotifCenter] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)



  const [isShuffled, setIsShuffled] = useState(false)
  const [loopMode, setLoopMode] = useState('none') // 'none' | 'all' | 'one'

  const isPremium = subStatus === 'premium'
  const { speak, toast: djToast } = useVoiceDJ(isPremium)
  const [notif, setNotif] = useState({ visible: false, message: '', type: 'info' })
  const notifTimerRef = useRef(null)

  const showNotif = useCallback((message, type = 'info') => {
    if (notifTimerRef.current) clearTimeout(notifTimerRef.current)
    setNotif({ visible: true, message, type })
    notifTimerRef.current = setTimeout(() => {
      setNotif(prev => ({ ...prev, visible: false }))
    }, 3000)
  }, [])

  useEffect(() => {
    if (!isPremium) {
      setIsShuffled(false)
      setLoopMode('none')
    }
  }, [isPremium])

  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (!stored) { navigate('/login'); return }
    const parsed = JSON.parse(stored)
    if (parsed.role !== 'user') { navigate('/login'); return }
    setUser(parsed)
    loadSongs()
    loadAlbums()
    loadPlaylist()
    loadPublicPlaylists()
    loadSubStatus()
    loadUsage()
    loadLibrary()
    loadFollowingList()
    loadNotifications()
    if (location.state?.upgraded) {

      setView('subscription')
      navigate(location.pathname, { replace: true, state: {} })
    }
  }, [navigate]) // eslint-disable-line

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [view, openPlaylistReq, artistProfile])

  useEffect(() => {
    const close = () => setCtxMenu(null)
    window.addEventListener('click', close)
    return () => window.removeEventListener('click', close)
  }, [])

  async function loadSongs() {
    try {
      const res = await fetch(`${BASE}/api/songs/approved`, { headers: authHdr() })
      if (res.ok) setSongs(await res.json())
    } catch { }
  }

  async function loadPlaylist() {
    try {
      const res = await fetch(`${BASE}/api/playlist/my`, { headers: authHdr() })
      if (res.ok) setPlaylist(await res.json())
    } catch { }
  }

  async function loadAlbums() {
    try {
      const res = await fetch(`${BASE}/api/albums/published`, { headers: authHdr() })
      if (res.ok) setAlbums(await res.json())
    } catch { }
  }

  async function loadPublicPlaylists() {
    try {
      const res = await fetch(`${BASE}/api/playlist/public`, { headers: authHdr() })
      if (res.ok) setPublicPlaylists(await res.json())
    } catch { }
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
    } catch { }
  }

  async function loadUsage() {
    try {
      const res = await fetch(`${BASE}/api/songs/my-usage`, { headers: authHdr() })
      if (res.ok) setUsage(await res.json())
    } catch { }
  }

  async function loadLibrary() {
    try {
      const [lRes, sRes] = await Promise.all([
        fetch(`${BASE}/api/library/likes`, { headers: authHdr() }),
        fetch(`${BASE}/api/library/saved`, { headers: authHdr() })
      ])
      if (lRes.ok) setLiked(await lRes.json())
      if (sRes.ok) {
        const data = await sRes.json()
        setSavedPlaylists([...data.albums, ...data.playlists])
      }
    } catch { }
  }

  async function loadFollowingList() {
    try {
      const res = await fetch(`${BASE}/api/artist/following/all`, { headers: authHdr() })
      if (res.ok) setFollowingList(await res.json())
    } catch { }
  }

  async function loadNotifications() {
    try {
      const res = await fetch(`${BASE}/api/auth/notifications`, { headers: authHdr() })
      if (res.ok) {
        const data = await res.json()
        setNotifications(data)
        setUnreadCount(data.filter(n => !n.isRead).length)
      }
    } catch { }
  }

  async function markRead(id) {
    try {
      const res = await fetch(`${BASE}/api/auth/notifications/${id}/read`, {
        method: 'PUT', headers: authHdr()
      })
      if (res.ok) {
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n))
        setUnreadCount(prev => Math.max(0, prev - 1))
      }
    } catch { }
  }

  async function dismissNotification(id) {
    try {
      const res = await fetch(`${BASE}/api/auth/notifications/${id}`, {
        method: 'DELETE', headers: authHdr()
      })
      if (res.ok) {
        const notifToRemove = notifications.find(n => n.id === id)
        setNotifications(prev => prev.filter(n => n.id !== id))
        if (notifToRemove && !notifToRemove.isRead) {
          setUnreadCount(prev => Math.max(0, prev - 1))
        }
      }
    } catch { }
  }

  async function clearAllNotifications() {
    try {
      const res = await fetch(`${BASE}/api/auth/notifications`, {
        method: 'DELETE', headers: authHdr()
      })
      if (res.ok) {
        setNotifications([])
        setUnreadCount(0)
        showNotif('All notifications cleared', 'success')
      }
    } catch { }
  }

  async function markAllRead() {
    try {
      const res = await fetch(`${BASE}/api/auth/notifications/read-all`, {
        method: 'PUT', headers: authHdr()
      })
      if (res.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, isRead: true })))
        setUnreadCount(0)
        showNotif('All notifications marked as read', 'success')
      }
    } catch { }
  }


  async function loadArtistProfile(username) {
    if (!username) return
    // Flatten navigation: if coming from a playlist view, skip it when going back
    const source = view === 'playlist' ? (openPlaylistSource || 'home') : view
    setArtistProfileSource(source)
    setLoadingArtist(true)
    setView('artist-profile')
    try {
      const res = await fetch(`${BASE}/api/auth/artist/${encodeURIComponent(username)}`, { headers: authHdr() })
      if (res.ok) {
        const data = await res.json()
        setArtistProfile(data)

        // Also fetch follow status
        const fRes = await fetch(`${BASE}/api/artist/${data.artist.id}/follow-status`, { headers: authHdr() })
        if (fRes.ok) {
          const fData = await fRes.json()
          setIsFollowing(fData.isFollowing)
          setNotificationsEnabled(fData.notifications || false)
        }
      } else {
        setArtistProfile(null)
      }
    } catch {
      setArtistProfile(null)
    } finally {
      setLoadingArtist(false)
    }

  }

  async function playSong(song, queue) {
    if (currentSong?.id === song.id) {
      setIsPlaying(!isPlaying)
      return
    }

    try {
      const res = await fetch(`${BASE}/api/songs/${song.id}/play`, {
        method: 'POST', headers: authHdr()
      })
      const data = await res.json()
      if (res.status === 403 && data.code === 'DAILY_LIMIT') {
        setLimitModal('DAILY_LIMIT')
        return
      }
      if (!isPremium) loadUsage()
    } catch { }

    let resolvedQueue = queue || songs
    if (!isPremium) {
      const others = resolvedQueue.filter(s => s.id !== song.id)
      const shuffled = [...others].sort(() => Math.random() - 0.5)
      resolvedQueue = [song, ...shuffled]
    }

    setCurrentSong(song)
    setCurrentQueue(resolvedQueue)
    setIsPlaying(true)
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
          skipsUsed: data.skipsUsed,
          skipsRemaining: Math.max(0, FREE_SKIP_LIMIT - data.skipsUsed),
        } : prev)
      } catch { }
    }

    playSong(queue[targetIdx], queue)
  }

  function handleShuffleToggle() {
    if (!isPremium) { setPremiumModal('shuffle'); return }
    setIsShuffled(s => !s)
  }

  function handleLoopToggle() {
    if (!isPremium) { setPremiumModal('loop'); return }
    setLoopMode(m => m === 'none' ? 'all' : m === 'all' ? 'one' : 'none')
  }

  async function toggleLike(songId) {
    try {
      const res = await fetch(`${BASE}/api/library/likes/${songId}`, {
        method: 'POST', headers: authHdr()
      })
      if (res.ok) {
        const data = await res.json()
        setLiked(prev => data.liked ? [...prev, songId] : prev.filter(id => id !== songId))
        showNotif(data.liked ? 'Added to Liked Songs' : 'Removed from Liked Songs', data.liked ? 'success' : 'info')
      }
    } catch { }
  }

  async function toggleSavePlaylist(id, type = 'playlist') {
    const endpoint = type === 'album' ? `save-album/${id}` : `save-playlist/${id}`
    try {
      const res = await fetch(`${BASE}/api/library/${endpoint}`, {
        method: 'POST', headers: authHdr()
      })
      if (res.ok) {
        const data = await res.json()
        setSavedPlaylists(prev => data.saved ? [...prev, id] : prev.filter(i => i !== id))
        showNotif(data.saved ? 'Saved to library' : 'Removed from library', data.saved ? 'success' : 'info')
      }
    } catch { }
  }

  async function toggleFollow(artistId) {
    try {
      const method = isFollowing ? 'DELETE' : 'POST'
      const res = await fetch(`${BASE}/api/artist/${artistId}/follow`, {
        method, headers: authHdr()
      })
      if (res.ok) {
        const data = await res.json()
        setIsFollowing(!isFollowing)
        if (!isFollowing) {
          // If we just followed, we default notifications to true
          setNotificationsEnabled(true)
        } else {
          setNotificationsEnabled(false)
        }
        if (artistProfile && artistProfile.artist.id === artistId) {
          setArtistProfile(prev => ({
            ...prev,
            followerCount: isFollowing ? prev.followerCount - 1 : prev.followerCount + 1
          }))
        }
        loadFollowingList()
        showNotif(data.message, isFollowing ? 'info' : 'success')
      }

    } catch (err) {
      showNotif('Failed to update follow status', 'error')
    }
  }

  async function toggleNotifications(artistId) {
    try {
      const res = await fetch(`${BASE}/api/artist/${artistId}/notifications`, {
        method: 'PUT', headers: authHdr()
      })
      if (res.ok) {
        const data = await res.json()
        setNotificationsEnabled(data.notifications)
        showNotif(data.message, 'success')
      }
    } catch {
      showNotif('Failed to update notification settings', 'error')
    }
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
  const initials = (user.username || 'U').slice(0, 2).toUpperCase()
  const avatarUrl = user.avatarPath ? `${BASE}/uploads/avatars/${user.avatarPath}` : null
  const likedSongs = songs.filter(s => liked.includes(s.id))

  return (
    <div className={`dash-shell ${isPremium ? 'is-premium' : ''}`}>

      <VoiceDJToast toast={djToast} />
      <NotificationToast toast={notif} />

      {limitModal && (
        <LimitModal
          type={limitModal}
          onUpgrade={() => setView('subscription')}
          onClose={() => setLimitModal(null)}
        />
      )}

      {premiumModal && (
        <PremiumFeatureModal
          feature={premiumModal}
          onUpgrade={() => setView('subscription')}
          onClose={() => setPremiumModal(null)}
        />
      )}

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
          showNotif={showNotif}
        />
      )}

      <aside className="sidebar" style={{
        paddingBottom: currentSong ? 112 : 24,
        transition: 'padding-bottom 0.4s cubic-bezier(0.4, 0, 0.2, 1)'
      }}>
        <div className="sidebar-logo">
          <div className="sidebar-logo-row">
            <div>
              <span className="logo-text">Synith AI</span>
              <span className="role-badge user">Verified Listener</span>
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
          {NAV.map(n => {
            let effectiveView = view;
            if (effectiveView === 'playlist' && openPlaylistSource && openPlaylistSource !== 'playlist') {
              effectiveView = openPlaylistSource;
            }
            if (effectiveView === 'artist-profile' && artistProfileSource) {
              effectiveView = artistProfileSource;
            }

            const isActive = (n.view === effectiveView);

            return (
              <button key={n.view} className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => {
                  setOpenPlaylistSource(null);
                  if (n.view === 'playlist') {
                    setOpenPlaylistReq(null);
                  }
                  setView(n.view);
                }}>
                <span className="nav-icon">{n.icon}</span>
                {n.label}
                {n.view === 'subscription' && isPremium && (
                  <span style={{ marginLeft: 'auto', fontSize: 12 }}>👑</span>
                )}
              </button>
            )
          })}
        </nav>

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
            {isPremium && <span className="badge badge-elite">👑 Elite</span>}
            {!isPremium && usage && (
              <span className={`usage-topbar-pill ${usage.playsRemaining === 0 ? 'usage-out' : usage.playsRemaining <= 5 ? 'usage-warn' : ''}`}>
                🎵 {usage.playsRemaining} plays left today
              </span>
            )}
            <div style={{ position: 'relative' }}>
              <button className="topbar-btn" onClick={() => setShowNotifCenter(!showNotifCenter)} title="Notifications">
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
                          onClick={() => { markRead(n.id); if (n.link) loadArtistProfile(n.link.split('/').pop()); setShowNotifCenter(false); }}>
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
            <span className="topbar-greeting">Welcome, <span>{user.username}</span></span>
          </div>
        </header>

        {!isPremium && (
          <UsageBar usage={usage} onUpgrade={() => setView('subscription')} />
        )}

        <div className="dash-content">
          {view === 'home' && (
            <HomeView songs={songs} albums={albums} liked={liked} onPlay={playSong} onLike={toggleLike}
              currentSong={currentSong} isPlaying={isPlaying} isPremium={isPremium}
              onUpgrade={() => setView('subscription')} onRightClick={handleRightClick} usage={usage}
              onOpenAlbum={(alb) => { setOpenPlaylistSource(view); setView('playlist'); setOpenPlaylistReq(alb); }}
              onArtistClick={loadArtistProfile}
              savedPlaylists={savedPlaylists} onSavePlaylist={toggleSavePlaylist} />
          )}
          {view === 'browse' && (
            <BrowseView songs={songs} publicPlaylists={publicPlaylists} albums={albums} liked={liked} onPlay={playSong} onLike={toggleLike}
              savedPlaylists={savedPlaylists} onSavePlaylist={toggleSavePlaylist}
              currentSong={currentSong} isPlaying={isPlaying} onRightClick={handleRightClick}
              onOpenPlaylist={(pl) => { setOpenPlaylistSource(view); setView('playlist'); setOpenPlaylistReq(pl); }}
              onArtistClick={loadArtistProfile}
              browseState={browseState} setBrowseState={setBrowseState} />
          )}
          {view === 'library' && (
            <LibraryView songs={likedSongs} liked={liked} onPlay={playSong} onLike={toggleLike}
              publicPlaylists={publicPlaylists} albums={albums} savedPlaylists={savedPlaylists} onSavePlaylist={toggleSavePlaylist}
              onOpenPlaylist={(pl) => { setOpenPlaylistSource(view); setView('playlist'); setOpenPlaylistReq(pl); }}
              currentSong={currentSong} isPlaying={isPlaying} onRightClick={handleRightClick}
              onArtistClick={loadArtistProfile}
              userPlaylists={playlist} onRefreshPlaylists={() => { loadPlaylist(); loadPublicPlaylists(); }}
              following={followingList} />

          )}
          {view === 'playlist' && (
            <PlaylistView playlist={playlist} songs={songs} onRefresh={loadPlaylist}
              onPlay={playSong} currentSong={currentSong} isPlaying={isPlaying} liked={liked}
              publicPlaylists={publicPlaylists} savedPlaylists={savedPlaylists} onSavePlaylist={toggleSavePlaylist}
              onLike={toggleLike} onRightClick={handleRightClick}
              user={user}
              showNotif={showNotif}
              onArtistClick={loadArtistProfile}
              externalPlaylist={openPlaylistReq} onClearExternal={() => setOpenPlaylistReq(null)}
              onBack={() => {
                if (openPlaylistSource) { setView(openPlaylistSource); setOpenPlaylistSource(null) }
              }} />
          )}
          {view === 'profile' && (
            <ProfileView user={user} followingCount={followingList.length} onLogout={logout} isPremium={isPremium}
              onManageSub={() => setView('subscription')} onProfileUpdate={handleProfileUpdate} />
          )}

          {view === 'subscription' && (
            <SubscriptionView isPremium={isPremium} subEndsAt={subEndsAt} onStatusChange={loadSubStatus} />
          )}
          {view === 'foryou' && (
            <ForYouView isPremium={isPremium} onUpgrade={() => setView('subscription')} songs={songs} liked={liked}
              onPlay={playSong} onLike={toggleLike} currentSong={currentSong} isPlaying={isPlaying}
              onRightClick={handleRightClick} onArtistClick={loadArtistProfile} />
          )}
          {view === 'mood' && (
            <MoodView isPremium={isPremium} onUpgrade={() => setView('subscription')} songs={songs} liked={liked}
              onPlay={playSong} onLike={toggleLike} currentSong={currentSong} isPlaying={isPlaying}
              onRightClick={handleRightClick} onArtistClick={loadArtistProfile} />
          )}
          {view === 'artist-profile' && (
            <ArtistProfileView
              profile={artistProfile}
              loading={loadingArtist}
              isFollowing={isFollowing}
              onToggleFollow={toggleFollow}
              notificationsEnabled={notificationsEnabled}
              onToggleNotifications={toggleNotifications}
              onPlay={playSong}

              onLike={toggleLike}
              liked={liked}
              currentSong={currentSong}
              isPlaying={isPlaying}
              onOpenAlbum={(alb) => { setOpenPlaylistSource(view); setView('playlist'); setOpenPlaylistReq(alb); }}
              onBack={() => {
                if (artistProfileSource) { setView(artistProfileSource); setArtistProfileSource(null) }
                else setView('home')
              }}
            />
          )}
        </div>
      </div>

      {currentSong && (
        <PlayerBar
          song={currentSong}
          playing={isPlaying}
          setPlaying={setIsPlaying}
          songs={currentQueue.length ? currentQueue : songs}
          onChangeSong={s => playSong(s, currentQueue)}
          onSkip={(dir, idx, q) => handleSkip(dir, idx, q)}
          onClose={() => setCurrentSong(null)}
          liked={liked}
          onLike={toggleLike}
          isPremium={isPremium}
          isShuffled={isShuffled}
          loopMode={loopMode}
          onShuffleToggle={handleShuffleToggle}
          onLoopToggle={handleLoopToggle}
          usage={usage}
          onLimitHit={setLimitModal}
          onUpgrade={() => setView('subscription')}
        />
      )}
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   CONTEXT MENU
════════════════════════════════════════════════════════ */
function ContextMenu({ x, y, song, playlist, liked, onPlay, onLike, onClose, onPlaylistChange, showNotif }) {
  const [sub, setSub] = useState(false)
  const [adding, setAdding] = useState(null)
  const [feedback, setFeedback] = useState('')
  const menuX = Math.min(x, window.innerWidth - 230)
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
        showNotif(`Added to ${data.playlistName || 'playlist'}`, 'success')
        onPlaylistChange()
        onClose()
      }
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
function SongCard({ song, onPlay, onLike, liked, isPlaying, onRightClick, onArtistClick }) {
  const coverUrl = song.coverPath ? `${BASE}/uploads/covers/${song.coverPath}` : null
  return (
    <div className={`song-card ${isPlaying ? 'playing' : ''}`}
      onClick={() => onPlay(song)}
      onContextMenu={e => onRightClick && onRightClick(e, song)}>
      <div className="song-cover">
        {coverUrl ? <img src={coverUrl} alt={song.title} /> : <div className="song-cover-placeholder">♪</div>}
        <div className="song-play-overlay">{isPlaying ? '⏸' : '▶'}</div>
        <button className={`song-like-btn ${liked ? 'liked' : ''}`}
          onClick={e => { e.stopPropagation(); onLike(song.id) }}>
          {liked ? '♥' : '♡'}
        </button>
      </div>
      <div className="song-info">
        <div className="song-title">{song.title}</div>
        <div className="song-artist" onClick={e => {
          if (onArtistClick && song.artist?.username) {
            e.stopPropagation()
            onArtistClick(song.artist.username)
          }
        }} style={{ cursor: onArtistClick ? 'pointer' : 'default' }}>
          {song.artist?.username || 'Unknown'}
        </div>
        {song.genre && <div className="song-genre">{song.genre}</div>}
      </div>
      <div className="song-ctx-hint">Right-click for options</div>
    </div>
  )
}

/* ─── ALBUM CARD ─── */
function AlbumCard({ album, onClick, onArtistClick, onSave, isSaved }) {
  const coverUrl = album.coverPath ? `${BASE}/uploads/covers/${album.coverPath}` : null
  const trackCount = (album.tracks || []).length
  return (
    <div className="song-card album-card" onClick={onClick}>
      <div className="song-cover">
        {coverUrl ? <img src={coverUrl} alt={album.title} /> : <div className="song-cover-placeholder">💿</div>}
        <div className="song-play-overlay">📂</div>
        {onSave && (
          <button className={`playlist-card-save ${isSaved ? 'liked' : ''}`}
            onClick={e => { e.stopPropagation(); onSave(album.id); }}
            title={isSaved ? "Remove from Library" : "Save to Library"}>
            {isSaved ? '♥' : '♡'}
          </button>
        )}
      </div>
      <div className="song-info">
        <div className="song-title">{album.title}</div>
        <div className="song-artist" onClick={e => {
          if (onArtistClick && album.artist?.username) {
            e.stopPropagation()
            onArtistClick(album.artist.username)
          }
        }} style={{ cursor: onArtistClick ? 'pointer' : 'default' }}>
          {album.artist?.username || 'Artist'}
        </div>
        <div className="song-genre">{trackCount} track{trackCount !== 1 ? 's' : ''}</div>
      </div>
    </div>
  )
}

/* ─── HOME ─── */
function HomeView({
  songs, albums, liked, onPlay, onLike, currentSong, isPlaying,
  isPremium, onUpgrade, onRightClick, usage, onOpenAlbum, onArtistClick,
  savedPlaylists, onSavePlaylist
}) {
  const recent = [...songs].slice(0, 6)
  const popular = [...songs].sort((a, b) => (b.plays || 0) - (a.plays || 0)).slice(0, 6)
  const allPopular = [...songs]
    .filter(s => (s.plays || 0) >= 10)
    .sort((a, b) => (b.plays || 0) - (a.plays || 0))
    .slice(0, 50)

  const topStreamedAlbum = {
    id: 'top-streamed-album',
    title: 'Most Streamed Songs',
    artist: { username: 'Synith AI Charts' },
    tracks: allPopular.map((s, i) => ({
      id: `ts-${s.id}`,
      songId: s.id,
      song: s,
      trackNo: i + 1
    })),
    coverPath: 'top_streamed.jpg'
  }

  return (
    <>
      <div className="welcome-banner fade-up">
        <div>
          <div className="welcome-title">
            {isPremium
              ? <>Welcome back, <span className="gold">Elite</span> member.</>
              : <>What do you want to <span className="red">listen</span> today?</>
            }
          </div>
          <div className="welcome-sub">
            {isPremium
              ? '👑 Voice DJ · Unlimited plays · Full navigation · Infinite skips · Shuffle & Loop'
              : `${songs.length} songs available · ${usage ? usage.playsRemaining : FREE_DAILY_LIMIT} plays remaining today`
            }
          </div>
        </div>
        <div style={{ fontSize: 48, opacity: 0.4 }}>{isPremium ? '👑' : '🎧'}</div>
      </div>

      {!isPremium && (
        <div className="sub-upsell-banner fade-up-1">
          <div>
            <div className="sub-upsell-title">👑 Upgrade to Elite</div>
            <div className="sub-upsell-desc">Unlimited plays · Full control · Voice DJ · Infinite skips · Shuffle & Loop · Elite glow UI</div>
          </div>
          <button className="btn btn-premium" onClick={onUpgrade}>See Plans →</button>
        </div>
      )}

      {songs.length === 0 && albums.length === 0 ? (
        <div className="card fade-up-1">
          <div className="empty-state">
            <div className="empty-icon">🎵</div>
            <div className="empty-title">No releases yet</div>
            <div className="empty-desc">Check back once artists upload music and admin approves it.</div>
          </div>
        </div>
      ) : (
        <>
          {albums.length > 0 && (
            <div className="fade-up-1" style={{ marginBottom: 32 }}>
              <div className="section-header"><span className="section-title">💿 New Albums</span></div>
              <div className="songs-grid">
                {albums.slice(0, 6).map(a => (
                  <AlbumCard key={a.id} album={a} onClick={() => onOpenAlbum(a)} onArtistClick={onArtistClick}
                    onSave={() => onSavePlaylist(a.id, 'album')} isSaved={savedPlaylists.includes(a.id)} />
                ))}
              </div>
            </div>
          )}

          <div className="fade-up-1" style={{ marginBottom: 32 }}>
            <div className="section-header"><span className="section-title">🏆 Top Charts</span></div>
            <div className="songs-grid">
              <AlbumCard
                album={topStreamedAlbum}
                onClick={() => onOpenAlbum(topStreamedAlbum)}
              />
            </div>
          </div>

          <div className="fade-up-2">
            <div className="section-header"><span className="section-title">🔥 New Releases</span></div>
            <div className="songs-grid">
              {recent.map(s => (
                <SongCard key={s.id} song={s} onPlay={onPlay} onLike={onLike}
                  liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id && isPlaying}
                  onRightClick={onRightClick} onArtistClick={onArtistClick} />
              ))}
            </div>
          </div>
          <div className="fade-up-3">
            <div className="section-header"><span className="section-title">📈 Most Played</span></div>
            <div className="songs-grid">
              {popular.map(s => (
                <SongCard key={s.id} song={s} onPlay={onPlay} onLike={onLike}
                  liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id && isPlaying}
                  onRightClick={onRightClick} onArtistClick={onArtistClick} />
              ))}
            </div>
          </div>
        </>
      )}
    </>
  )
}

/* ─── BROWSE ─── */
function BrowseView({ songs, publicPlaylists, albums, liked, onPlay, onLike, savedPlaylists, onSavePlaylist, currentSong, isPlaying, onRightClick, onOpenPlaylist, browseState, setBrowseState, onArtistClick }) {
  const { search, genre, type } = browseState
  const setSearch = (v) => setBrowseState(s => ({ ...s, search: v }))
  const setGenre = (v) => setBrowseState(s => ({ ...s, genre: v }))
  const setType = (v) => setBrowseState(s => ({ ...s, type: v }))

  const genres = [...new Set([
    ...songs.map(s => s.genre).filter(Boolean),
    ...(albums || []).map(a => a.genre).filter(Boolean)
  ])].sort()

  const filteredSongs = songs.filter(s =>
    (!search || s.title.toLowerCase().includes(search.toLowerCase()) ||
      (s.artist?.username || '').toLowerCase().includes(search.toLowerCase())) &&
    (!genre || s.genre === genre)
  )

  const filteredPlaylists = (publicPlaylists || []).filter(p =>
  (!search || p.name.toLowerCase().includes(search.toLowerCase()) ||
    (p.owner?.username || '').toLowerCase().includes(search.toLowerCase()))
  )

  const filteredAlbums = (albums || []).filter(a =>
    (!search || a.title?.toLowerCase().includes(search.toLowerCase()) ||
      (a.owner?.username || '').toLowerCase().includes(search.toLowerCase())) &&
    (!genre || a.genre === genre)
  )

  function handlePlayPlaylist(pl) {
    const tracks = (pl.tracks || []).sort((a, b) => a.position - b.position)
    const trackSongs = tracks.map(t => {
      if (!t.song) return null
      return { ...t.song, coverPath: t.song.coverPath || pl.coverPath }
    }).filter(Boolean)
    if (trackSongs.length > 0) onPlay(trackSongs[0], trackSongs)
  }

  function handlePlayAlbum(album) {
    const tracks = (album.tracks || []).sort((a, b) => (a.trackNo || 0) - (b.trackNo || 0))
    const trackSongs = tracks.map(t => {
      if (!t.song) return null
      return { ...t.song, coverPath: t.song.coverPath || album.coverPath }
    }).filter(Boolean)
    if (trackSongs.length > 0) onPlay(trackSongs[0], trackSongs)
  }

  return (
    <>
      <div className="fade-up browse-filter-row" style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
        <input
          className="form-input"
          placeholder={type === 'songs' ? 'Search songs or artists...' : type === 'albums' ? 'Search albums or artists...' : 'Search playlists...'}
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ flex: 1, minWidth: 200 }}
        />
        {(type === 'songs' || type === 'albums') && (
          <div style={{ width: 220, flexShrink: 0 }}>
            <SearchableSelect options={genres} value={genre} onChange={setGenre} placeholder="Filter by genre..." />
          </div>
        )}
        <div style={{ display: 'flex', background: 'rgba(255,255,255,0.05)', borderRadius: 8, padding: 4 }}>
          <button
            className={`btn ${type === 'songs' ? 'btn-red' : 'btn-ghost'}`}
            style={{ padding: '6px 16px', fontSize: 13, borderRadius: 6, fontWeight: type === 'songs' ? 600 : 400 }}
            onClick={() => setType('songs')}
          >Songs</button>
          <button
            className={`btn ${type === 'albums' ? 'btn-red' : 'btn-ghost'}`}
            style={{ padding: '6px 16px', fontSize: 13, borderRadius: 6, fontWeight: type === 'albums' ? 600 : 400 }}
            onClick={() => setType('albums')}
          >Albums</button>
          <button
            className={`btn ${type === 'playlists' ? 'btn-red' : 'btn-ghost'}`}
            style={{ padding: '6px 16px', fontSize: 13, borderRadius: 6, fontWeight: type === 'playlists' ? 600 : 400 }}
            onClick={() => setType('playlists')}
          >Playlists</button>
        </div>
      </div>

      {type === 'songs' && (
        filteredSongs.length === 0 ? (
          <div className="card fade-up"><div className="empty-state">
            <div className="empty-icon">🔍</div>
            <div className="empty-title">{songs.length === 0 ? 'No songs yet' : 'No results'}</div>
            <div className="empty-desc">{songs.length === 0 ? 'Check back later.' : 'Try a different search.'}</div>
          </div></div>
        ) : (
          <div className="songs-grid fade-up-1">
            {filteredSongs.map(s => (
              <SongCard key={s.id} song={s} onPlay={onPlay} onLike={onLike}
                liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id && isPlaying}
                onRightClick={onRightClick} onArtistClick={onArtistClick} />
            ))}
          </div>
        )
      )}

      {type === 'albums' && (
        filteredAlbums.length === 0 ? (
          <div className="card fade-up"><div className="empty-state">
            <div className="empty-icon">💿</div>
            <div className="empty-title">{(albums || []).length === 0 ? 'No albums yet' : 'No results'}</div>
            <div className="empty-desc">{(albums || []).length === 0 ? 'Check back once artists publish albums.' : 'Try a different search or genre.'}</div>
          </div></div>
        ) : (
          <div className="browse-albums-scroll fade-up-1">
            {filteredAlbums.map(album => {
              const cUrl = album.coverPath ? `${BASE}/uploads/covers/${album.coverPath}` : null
              const trackCount = (album.tracks || []).length
              const artistAvatar = album.artist?.avatarPath ? `${BASE}/uploads/avatars/${album.artist.avatarPath}` : null
              const artistInitials = getInitials(album.artist?.username || 'A')
              return (
                <div key={album.id} className="browse-album-card" onClick={() => onOpenPlaylist(album)}>
                  <div className="browse-album-cover" style={{ backgroundImage: cUrl ? `url(${cUrl})` : undefined }}>
                    {!cUrl && <span className="browse-album-cover-placeholder">💿</span>}
                    <div className="browse-album-play" onClick={e => { e.stopPropagation(); handlePlayAlbum(album); }}>▶</div>
                    <button className={`playlist-card-save ${savedPlaylists.includes(album.id) ? 'liked' : ''}`}
                      onClick={e => { e.stopPropagation(); onSavePlaylist(album.id, 'album'); }}
                      title={savedPlaylists.includes(album.id) ? "Remove from Library" : "Save to Library"}>
                      {savedPlaylists.includes(album.id) ? '♥' : '♡'}
                    </button>
                  </div>
                  <div className="browse-album-info">
                    <div className="browse-album-title">{album.title}</div>
                    <div className="browse-album-artist-row">
                      {artistAvatar ? (
                        <img src={artistAvatar} alt="" className="browse-album-artist-avatar" />
                      ) : (
                        <div className="browse-album-artist-avatar">{artistInitials}</div>
                      )}
                      <span className="browse-album-artist-name" onClick={e => {
                        if (onArtistClick && album.artist?.username) {
                          e.stopPropagation()
                          onArtistClick(album.artist.username)
                        }
                      }} style={{ cursor: onArtistClick ? 'pointer' : 'default' }}>
                        {album.artist?.username || 'Unknown'}
                      </span>
                    </div>
                    <div className="browse-album-meta">
                      {album.genre && <span>{album.genre}</span>}
                      {album.genre && trackCount > 0 && <span>·</span>}
                      {trackCount > 0 && <span>{trackCount} song{trackCount !== 1 ? 's' : ''}</span>}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )
      )}

      {type === 'playlists' && (
        filteredPlaylists.length === 0 ? (
          <div className="card fade-up"><div className="empty-state">
            <div className="empty-icon">≡</div>
            <div className="empty-title">{(publicPlaylists || []).length === 0 ? 'No public playlists yet' : 'No results'}</div>
            <div className="empty-desc">{(publicPlaylists || []).length === 0 ? 'Wait for users to create some!' : 'Try a different search.'}</div>
          </div></div>
        ) : (
          <div className="browse-albums-scroll fade-up-1">
            {filteredPlaylists.map(pl => {
              const count = (pl.tracks || []).length
              const firstTrackCover = (pl.tracks || []).find(t => t.song?.coverPath)?.song?.coverPath
              const effectiveCover = pl.coverPath || firstTrackCover || null
              const coverUrl = effectiveCover ? `${BASE}/uploads/covers/${effectiveCover}` : null
              const ownerAvatar = pl.owner?.avatarPath ? `${BASE}/uploads/avatars/${pl.owner.avatarPath}` : null
              const ownerInitials = getInitials(pl.owner?.username || 'U')
              return (
                <div key={pl.id} className="browse-album-card" onClick={() => onOpenPlaylist(pl)}>
                  <div className="browse-album-cover" style={{ backgroundImage: coverUrl ? `url(${coverUrl})` : undefined }}>
                    {!coverUrl && <span className="browse-album-cover-placeholder">≡</span>}
                    <div className="browse-album-play" onClick={e => { e.stopPropagation(); handlePlayPlaylist(pl); }}>▶</div>
                    <button className={`playlist-card-save ${savedPlaylists.includes(pl.id) ? 'liked' : ''}`}
                      onClick={e => { e.stopPropagation(); onSavePlaylist(pl.id); }}
                      title={savedPlaylists.includes(pl.id) ? "Remove from Library" : "Save to Library"}>
                      {savedPlaylists.includes(pl.id) ? '♥' : '♡'}
                    </button>
                  </div>
                  <div className="browse-album-info">
                    <div className="browse-album-title">{pl.name}</div>
                    <div className="browse-album-artist-row">
                      {ownerAvatar ? (
                        <img src={ownerAvatar} alt="" className="browse-album-artist-avatar" />
                      ) : (
                        <div className="browse-album-artist-avatar">{ownerInitials}</div>
                      )}
                      <span className="browse-album-artist-name" onClick={e => {
                        if (onArtistClick && pl.owner?.username) {
                          e.stopPropagation()
                          onArtistClick(pl.owner.username)
                        }
                      }} style={{ cursor: onArtistClick ? 'pointer' : 'default' }}>
                        {pl.owner?.username || 'Unknown'}
                      </span>
                    </div>
                    <div className="browse-album-meta">
                      <span>Playlist</span>
                      <span>·</span>
                      <span>{count} song{count !== 1 ? 's' : ''}</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )
      )}
    </>
  )
}

/* ─── LIBRARY ─── */
function LibraryView({ songs, liked, onPlay, onLike, publicPlaylists, albums, savedPlaylists, onSavePlaylist, onOpenPlaylist, currentSong, isPlaying, onRightClick, onArtistClick, userPlaylists, onRefreshPlaylists, following }) {

  const [mode, setMode] = useState('list')
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [newVis, setNewVis] = useState('private')
  const [newCover, setNewCover] = useState(null)
  const [coverPreview, setCoverPreview] = useState(null)
  const coverInputRef = useRef()
  const [creating, setCreating] = useState(false)
  const [msg, setMsg] = useState(null)

  const followedPlaylists = (publicPlaylists || []).filter(pl => savedPlaylists.includes(pl.id))
  const followedAlbums = (albums || []).filter(alb => savedPlaylists.includes(alb.id))

  function handlePlayPlaylist(pl) {
    const tracks = (pl.tracks || []).sort((a, b) => a.position - b.position)
    const trackSongs = tracks.map(t => {
      if (!t.song) return null
      return { ...t.song, coverPath: t.song.coverPath || pl.coverPath }
    }).filter(Boolean)
    if (trackSongs.length > 0) {
      onPlay(trackSongs[0], trackSongs)
    }
  }

  function handlePlayAlbum(album) {
    const tracks = (album.tracks || []).sort((a, b) => (a.trackNo || 0) - (b.trackNo || 0))
    const trackSongs = tracks.map(t => {
      if (!t.song) return null
      return { ...t.song, coverPath: t.song.coverPath || album.coverPath }
    }).filter(Boolean)
    if (trackSongs.length > 0) onPlay(trackSongs[0], trackSongs)
  }

  const renderItem = (item, isAlbum) => {
    const tracks = item.tracks || []
    const count = tracks.length
    const albumCover = isAlbum ? item.coverPath : null
    const playlistCover = !isAlbum ? item.coverPath : null
    const firstTrackCover = tracks.find(t => t.song?.coverPath)?.song?.coverPath
    const firstCover = playlistCover || albumCover || firstTrackCover || null
    const coverUrl = firstCover ? `${BASE}/uploads/covers/${firstCover}` : null
    const ownerName = isAlbum ? (item.artist?.username || 'Artist') : (item.owner?.username || 'Unknown')

    return (
      <div key={item.id} className="playlist-row" onClick={() => onOpenPlaylist(item)}>
        <div className="playlist-row-cover" style={{
          backgroundImage: coverUrl ? `url(${coverUrl})` : undefined,
          backgroundSize: 'cover', backgroundPosition: 'center', position: 'relative'
        }}>
          {!coverUrl && <span style={{ fontSize: 22, opacity: 0.3 }}>{isAlbum ? '💿' : '≡'}</span>}
          <button className={`playlist-card-save ${savedPlaylists.includes(item.id) ? 'liked' : ''}`}
            title={savedPlaylists.includes(item.id) ? "Remove from Library" : "Save to Library"}
            onClick={e => { e.stopPropagation(); onSavePlaylist(item.id, isAlbum ? 'album' : 'playlist') }}>
            {savedPlaylists.includes(item.id) ? '♥' : '♡'}
          </button>
        </div>
        <div className="playlist-row-info">
          <div className="playlist-row-name">
            {item.name || item.title}{isAlbum ? ' ' : ''}
            {isAlbum && <span className="library-badge">Album</span>}
          </div>
          <div className="playlist-row-meta">
            By <span onClick={e => {
              if (onArtistClick && ownerName !== 'Unknown' && ownerName !== 'Artist') {
                e.stopPropagation()
                onArtistClick(ownerName)
              }
            }} style={{ cursor: 'pointer', fontWeight: 600 }}>{ownerName}</span> · {count} song{count !== 1 ? 's' : ''}
          </div>
          {item.description && <div className="playlist-row-desc">{item.description}</div>}
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <button className="btn btn-ghost" style={{ padding: '7px 14px', fontSize: 12, flexShrink: 0 }}
            onClick={e => { e.stopPropagation(); isAlbum ? handlePlayAlbum(item) : handlePlayPlaylist(item) }}>▶ Play</button>
        </div>
      </div>
    )
  }

  async function createPlaylist(e) {
    e.preventDefault()
    if (!newName.trim()) return
    setCreating(true); setMsg(null)
    try {
      const fd = new FormData()
      fd.append('name', newName.trim())
      fd.append('description', newDesc)
      fd.append('visibility', newVis)
      if (newCover) fd.append('cover', newCover)

      const res = await fetch(`${BASE}/api/playlist`, {
        method: 'POST',
        headers: authHdr(),
        body: fd,
      })
      const data = await res.json()
      if (res.ok) {
        setMsg({ type: 'success', text: 'Playlist created!' })
        setNewName(''); setNewDesc(''); setNewVis('private'); setNewCover(null); setCoverPreview(null)
        if (onRefreshPlaylists) onRefreshPlaylists()
        setTimeout(() => { setMode('list'); setMsg(null) }, 1200)
      } else { setMsg({ type: 'error', text: data.message || 'Failed.' }) }
    } catch { setMsg({ type: 'error', text: 'Network error.' }) }
    finally { setCreating(false) }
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
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <div className="playlist-edit-cover" onClick={() => coverInputRef.current.click()} style={{
              width: 100, height: 100, borderRadius: 8, background: 'var(--bg-card)',
              cursor: 'pointer', overflow: 'hidden', position: 'relative', display: 'flex',
              alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border-subtle)', flexShrink: 0
            }}>
              {coverPreview ? <img src={coverPreview} alt="preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ fontSize: 28, opacity: 0.2 }}>≡</span>}
              <div className="profile-avatar-overlay" style={{ opacity: coverPreview ? 0 : 1 }}>📷</div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Playlist Cover (Optional)</div>
              <button className="btn btn-ghost" type="button" style={{ fontSize: 11, padding: '5px 10px' }} onClick={() => coverInputRef.current.click()}>Upload Photo</button>
            </div>
            <input type="file" ref={coverInputRef} style={{ display: 'none' }} accept="image/*" onChange={e => {
              const f = e.target.files[0]
              if (f) {
                setNewCover(f)
                setCoverPreview(URL.createObjectURL(f))
              }
            }} />
          </div>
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
          {msg && <div style={{
            padding: '10px 14px', borderRadius: 8, fontSize: 13,
            background: msg.type === 'success' ? 'rgba(80,200,120,0.1)' : 'rgba(231,76,60,0.1)',
            color: msg.type === 'success' ? '#4cca7a' : '#ff6b6b',
            border: `1px solid ${msg.type === 'success' ? 'rgba(80,200,120,0.25)' : 'rgba(231,76,60,0.25)'}`
          }}>{msg.text}</div>}
          <button className="btn btn-red" type="submit" disabled={creating} style={{ alignSelf: 'flex-start' }}>
            {creating ? 'Creating...' : '+ Create Playlist'}
          </button>
        </form>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
      <section>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div className="section-title">My Playlists</div>
          <button className="btn btn-red" onClick={() => setMode('create')}>+ New Playlist</button>
        </div>
        {(!userPlaylists || userPlaylists.length === 0) ? (
          <div className="card fade-up"><div className="empty-state">
            <div className="empty-icon">≡</div>
            <div className="empty-title">No playlists yet</div>
            <div className="empty-desc">Create a playlist, then right-click any song to add it.</div>
          </div></div>
        ) : (
          <div className="playlist-list fade-up">
            {userPlaylists.map(pl => {
              const count = (pl.tracks || []).length
              const firstTrackCover = (pl.tracks || []).find(t => t.song?.coverPath)?.song?.coverPath
              const effectiveCover = pl.coverPath || firstTrackCover || null
              const coverUrl = effectiveCover ? `${BASE}/uploads/covers/${effectiveCover}` : null
              return (
                <div key={pl.id} className="playlist-row" onClick={() => onOpenPlaylist(pl)}>
                  <div className="playlist-row-cover" style={{ backgroundImage: coverUrl ? `url(${coverUrl})` : undefined, backgroundSize: 'cover', backgroundPosition: 'center', position: 'relative' }}>
                    {!coverUrl && <span style={{ fontSize: 22, opacity: 0.3 }}>≡</span>}
                  </div>
                  <div className="playlist-row-info">
                    <div className="playlist-row-name">{pl.name}</div>
                    <div className="playlist-row-meta">{count} song{count !== 1 ? 's' : ''} · {pl.visibility}</div>
                    {pl.description && <div className="playlist-row-desc">{pl.description}</div>}
                  </div>
                  <button className="btn btn-ghost" style={{ marginLeft: 'auto', padding: '7px 14px', fontSize: 12, flexShrink: 0 }}>Open →</button>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {following && following.length > 0 && (
        <section className="fade-up">
          <div className="section-header"><span className="section-title">Artists You Follow</span></div>
          <div className="artists-grid-small">
            {following.map(art => {
              const avatar = art.avatarPath ? `${BASE}/uploads/avatars/${art.avatarPath}` : null
              const inits = getInitials(art.username || 'A')
              return (
                <div key={art.id} className="artist-card-small" onClick={() => onArtistClick(art.username)}>
                  <div className="artist-avatar-small" style={{ backgroundImage: avatar ? `url(${avatar})` : undefined }}>
                    {!avatar && <span style={{ fontSize: 24, opacity: 0.3 }}>{inits}</span>}
                  </div>
                  <div className="artist-name-small">{art.username}</div>
                  <div className="artist-meta-small">Artist</div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      <section>

        <div className="section-header fade-up"><span className="section-title">♥ Liked Songs</span></div>
        {songs.length === 0 ? (
          <div className="card fade-up"><div className="empty-state">
            <div className="empty-icon">♡</div>
            <div className="empty-title">No liked songs</div>
            <div className="empty-desc">Tap the heart on any song to save it here.</div>
          </div></div>
        ) : (
          <div className="playlist-list fade-up-1">
            {songs.map(s => {
              const coverUrl = s.coverPath ? `${BASE}/uploads/covers/${s.coverPath}` : null
              const isCurrentlyPlaying = currentSong?.id === s.id && isPlaying
              return (
                <div key={s.id} className={`playlist-row${currentSong?.id === s.id ? ' playing' : ''}`}
                  onClick={() => onPlay(s, songs)}
                  onContextMenu={e => onRightClick && onRightClick(e, s)}>
                  <div className="playlist-row-cover" style={{
                    backgroundImage: coverUrl ? `url(${coverUrl})` : undefined,
                    backgroundSize: 'cover', backgroundPosition: 'center', position: 'relative'
                  }}>
                    {!coverUrl && <span style={{ fontSize: 22, opacity: 0.3 }}>♪</span>}
                    <div style={{
                      position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      opacity: 0, transition: 'opacity 0.2s', borderRadius: 'inherit',
                      fontSize: 18
                    }} className="playlist-row-play-overlay">
                      {isCurrentlyPlaying ? '⏸' : '▶'}
                    </div>
                  </div>
                  <div className="playlist-row-info">
                    <div className="playlist-row-name">{s.title}</div>
                    <div className="playlist-row-meta">
                      <span style={{ cursor: onArtistClick ? 'pointer' : 'default', fontWeight: 600 }}
                        onClick={e => {
                          if (onArtistClick && s.artist?.username) {
                            e.stopPropagation()
                            onArtistClick(s.artist.username)
                          }
                        }}>
                        {s.artist?.username || 'Unknown'}
                      </span>
                      {s.genre && <> · <span style={{
                        background: 'rgba(231,76,60,0.1)', border: '1px solid rgba(231,76,60,0.2)',
                        borderRadius: 4, padding: '1px 6px', fontSize: 10
                      }}>{s.genre}</span></>}
                    </div>
                  </div>
                  <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <button className={`song-like-btn ${liked.includes(s.id) ? 'liked' : ''}`}
                      style={{ position: 'static', opacity: 1, width: 32, height: 32 }}
                      onClick={e => { e.stopPropagation(); onLike(s.id) }}
                      title={liked.includes(s.id) ? 'Unlike' : 'Like'}>
                      {liked.includes(s.id) ? '♥' : '♡'}
                    </button>
                    <button className="btn btn-ghost"
                      style={{ padding: '7px 14px', fontSize: 12 }}
                      onClick={e => { e.stopPropagation(); onPlay(s, songs) }}>
                      {isCurrentlyPlaying ? '⏸' : '▶'} {isCurrentlyPlaying ? 'Pause' : 'Play'}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <section>
        <div className="section-header fade-up"><span className="section-title">💿 Saved Albums</span></div>
        {followedAlbums.length === 0 ? (
          <div className="card fade-up"><div className="empty-state">
            <div className="empty-icon">💿</div>
            <div className="empty-title">No saved albums</div>
            <div className="empty-desc">Save albums from the browse page to see them here.</div>
          </div></div>
        ) : (
          <div className="playlist-list fade-up-1">
            {followedAlbums.map(alb => renderItem(alb, true))}
          </div>
        )}
      </section>

      <section>
        <div className="section-header fade-up"><span className="section-title">≡ Saved Playlists</span></div>
        {followedPlaylists.length === 0 ? (
          <div className="card fade-up"><div className="empty-state">
            <div className="empty-icon">≡</div>
            <div className="empty-title">No saved playlists</div>
            <div className="empty-desc">Browse public playlists and save them to your library.</div>
          </div></div>
        ) : (
          <div className="playlist-list fade-up-1">
            {followedPlaylists.map(pl => renderItem(pl, false))}
          </div>
        )}
      </section>
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   PLAYLIST VIEW
════════════════════════════════════════════════════════ */
function PlaylistView({ playlist, songs, onRefresh, onPlay, currentSong, isPlaying, liked, onLike, onRightClick, publicPlaylists, savedPlaylists, onSavePlaylist, externalPlaylist, onClearExternal, onBack, user, onArtistClick, showNotif }) {
  const [selected, setSelected] = useState(null)
  const [showAddSongs, setShowAddSongs] = useState(false)
  const [showEdit, setShowEdit] = useState(false)

  useEffect(() => {
    if (externalPlaylist) {
      setSelected(externalPlaylist)
      if (onClearExternal) onClearExternal()
    }
  }, [externalPlaylist, onClearExternal])

  async function deletePlaylist(pl) {
    if (!confirm(`Delete "${pl.name}"?`)) return
    try {
      await fetch(`${BASE}/api/playlist/${pl.id}`, { method: 'DELETE', headers: authHdr() })
      onRefresh()
      if (selected?.id === pl.id) {
        if (onBack) onBack()
      }
    } catch { }
  }

  async function removeSong(playlistId, songId) {
    try {
      await fetch(`${BASE}/api/playlist/${playlistId}/songs/${songId}`, { method: 'DELETE', headers: authHdr() })
      onRefresh()
    } catch { }
  }

  async function handleSaveEdit(e, formData) {
    e.preventDefault()
    try {
      const fd = new FormData()
      fd.append('name', formData.name)
      fd.append('description', formData.description)
      fd.append('visibility', formData.visibility)
      if (formData.cover) fd.append('cover', formData.cover)

      const res = await fetch(`${BASE}/api/playlist/${selected.id}`, {
        method: 'PUT',
        headers: authHdr(), // No Content-Type for FormData
        body: fd,
      })
      if (res.ok) {
        showNotif('Playlist updated', 'success')
        setShowEdit(false)
        onRefresh()
      } else {
        const data = await res.json()
        showNotif(data.message || 'Update failed', 'error')
      }
    } catch {
      showNotif('Network error', 'error')
    }
  }

  if (!selected) return null

  const pl = playlist.find(p => p.id === selected.id) || selected
  const isAlbum = !!pl.artistId || !!pl.artist
  const isOwner = !isAlbum && playlist.some(p => p.id === pl.id)
  const tracks = (pl.tracks || []).sort((a, b) => (a.position || a.trackNo) - (b.position || b.trackNo))
  const trackSongs = tracks.map(t => {
    if (!t.song) return null
    return { ...t.song, coverPath: t.song.coverPath || pl.coverPath }
  }).filter(Boolean)
  const trackIds = tracks.map(t => t.songId || t.song?.id)

  const firstCover = tracks.find(t => t.song?.coverPath)?.song?.coverPath
  const effectiveCover = pl.coverPath || firstCover
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {showAddSongs && isOwner && (
        <AddSongsBrowser songs={songs} trackIds={trackIds} playlistId={pl.id}
          onClose={() => setShowAddSongs(false)}
          onAdded={() => { onRefresh() }}
          onArtistClick={onArtistClick}
          showNotif={showNotif} />
      )}
      {showEdit && isOwner && (
        <EditPlaylistModal
          playlist={pl}
          onClose={() => setShowEdit(false)}
          onSave={handleSaveEdit}
        />
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button className="btn btn-ghost" style={{ padding: '7px 14px', fontSize: 12 }}
          onClick={() => { setSelected(null); if (onBack) onBack() }}>← Back</button>
      </div>
      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div className="playlist-view-cover" style={{
          width: 190, height: 190, borderRadius: 12, overflow: 'hidden',
          boxShadow: '0 8px 24px rgba(0,0,0,0.5)', background: 'var(--bg-card)',
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          {effectiveCover ? (
            <img src={`${BASE}/uploads/covers/${effectiveCover}`}
              alt={pl.name || pl.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <span style={{ fontSize: 64, opacity: 0.2 }}>{isAlbum ? '💿' : '≡'}</span>
          )}
        </div>
        <div style={{ flex: 1, minWidth: 300 }}>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, marginBottom: 8, opacity: 0.7 }}>{isAlbum ? 'ALBUM' : 'PLAYLIST'}</div>
          <h1 style={{ fontSize: 48, margin: '0 0 12px 0', lineHeight: 1 }}>{pl.name || pl.title}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="badge badge-pending" style={{ fontSize: 10 }}>{isAlbum ? (pl.genre || 'Album') : pl.visibility}</span>
            <span style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
              By <strong style={{ cursor: onArtistClick ? 'pointer' : 'default' }} onClick={() => {
                const artistName = isAlbum ? (pl.artist?.username) : (pl.owner?.username)
                if (onArtistClick && artistName) onArtistClick(artistName)
              }}>{isAlbum ? (pl.artist?.username || 'Artist') : (pl.owner?.username || user?.username || 'User')}</strong>
              {tracks.length > 0 && ` · ${tracks.length} song${tracks.length !== 1 ? 's' : ''}`}
            </span>
          </div>
          {isOwner && (
            <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
              <button className="btn btn-red" style={{ fontSize: 12, padding: '7px 14px' }}
                onClick={() => setShowAddSongs(true)}>+ Add Songs</button>
              <button className="btn btn-ghost" style={{ fontSize: 12, padding: '7px 14px' }}
                onClick={() => setShowEdit(true)}>✎ Edit Details</button>
              <button className="btn btn-reject" style={{ padding: '6px 12px', fontSize: 12 }}
                onClick={() => deletePlaylist(pl)}>🗑 Delete</button>
            </div>
          )}
        </div>
      </div>
      {pl.description && <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{pl.description}</p>}
      <div className="card fade-up">
        <div className="card-title"><span>🎵 Tracks ({tracks.length})</span></div>
        {tracks.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">♪</div>
            <div className="empty-title">Empty playlist</div>
            {isOwner ? (
              <>
                <div className="empty-desc">Click <strong>+ Add Songs</strong> above, or right-click any song.</div>
                <button className="btn btn-red" style={{ marginTop: 8 }} onClick={() => setShowAddSongs(true)}>+ Add Songs</button>
              </>
            ) : (
              <div className="empty-desc">This playlist has no songs yet.</div>
            )}
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              {trackSongs.length > 0 && (
                <button className="btn btn-red"
                  onClick={() => onPlay(trackSongs.some(s => s.id === currentSong?.id) ? currentSong : trackSongs[0], trackSongs)}>
                  {isPlaying && trackSongs.some(s => s.id === currentSong?.id) ? '⏸ Pause' : '▶ Play All'}
                </button>
              )}
              {selected.userId !== user?.id && selected.id !== 'top-streamed-album' && (
                <button className={`player-like ${savedPlaylists.includes(selected.id) ? 'liked' : ''}`}
                  style={{ fontSize: 24 }}
                  title={savedPlaylists.includes(selected.id) ? "Remove from Library" : "Add to Library"}
                  onClick={() => onSavePlaylist(selected.id, isAlbum ? 'album' : 'playlist')}>
                  {savedPlaylists.includes(selected.id) ? '♥' : '♡'}
                </button>
              )}
            </div>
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
                        {currentSong?.id === s.id ? (
                          <span style={{ color: '#e74c3c' }}>{isPlaying ? '⏸' : '▶'}</span>
                        ) : (
                          i + 1
                        )}
                      </td>
                      <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{s.title}</td>
                      <td style={{ cursor: onArtistClick ? 'pointer' : 'default' }} onClick={e => {
                        if (onArtistClick && s.artist?.username) {
                          e.stopPropagation()
                          onArtistClick(s.artist.username)
                        }
                      }}>
                        {s.artist?.username || 'Unknown'}
                      </td>
                      <td>{s.genre || '—'}</td>
                      <td onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <button className={`player-like ${liked.includes(s.id) ? 'liked' : ''}`}
                            style={{ fontSize: 14 }} onClick={() => onLike(s.id)}>
                            {liked.includes(s.id) ? '♥' : '♡'}
                          </button>
                          {isOwner && (
                            <button className="btn btn-reject" style={{ padding: '4px 8px', fontSize: 11 }}
                              onClick={() => removeSong(pl.id, s.id)}>Remove</button>
                          )}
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

/* ════════════════════════════════════════════════════════
   ADD SONGS BROWSER
════════════════════════════════════════════════════════ */
function AddSongsBrowser({ songs, trackIds, playlistId, onClose, onAdded, onArtistClick, showNotif }) {
  const [search, setSearch] = useState('')
  const [genre, setGenre] = useState('')
  const [adding, setAdding] = useState(null)
  const [added, setAdded] = useState([])
  const [errors, setErrors] = useState({})
  const genres = [...new Set(songs.map(s => s.genre).filter(Boolean))]
  const available = songs.filter(s =>
    !trackIds.includes(s.id) && !added.includes(s.id) &&
    (!search || s.title.toLowerCase().includes(search.toLowerCase()) ||
      (s.artist?.username || '').toLowerCase().includes(search.toLowerCase())) &&
    (!genre || s.genre === genre)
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
      if (res.ok) {
        showNotif(`Added to ${data.playlistName || 'playlist'}`, 'success')
        setAdded(p => [...p, song.id])
        onAdded()
      } else setErrors(p => ({ ...p, [song.id]: data.message || 'Failed' }))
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
                    <div className="add-song-meta" onClick={e => {
                      if (onArtistClick && s.artist?.username) {
                        e.stopPropagation()
                        onArtistClick(s.artist.username)
                      }
                    }} style={{ cursor: onArtistClick ? 'pointer' : 'default' }}>
                      {s.artist?.username || '—'}{s.genre ? ` · ${s.genre}` : ''}
                    </div>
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

/* ════════════════════════════════════════════════════════
    EDIT PLAYLIST MODAL
 ════════════════════════════════════════════════════════ */
function EditPlaylistModal({ playlist, onClose, onSave }) {
  const [formData, setFormData] = useState({
    name: playlist.name || '',
    description: playlist.description || '',
    visibility: playlist.visibility || 'private',
    cover: null
  })
  const [preview, setPreview] = useState(playlist.coverPath ? `${BASE}/uploads/covers/${playlist.coverPath}` : null)
  const fileRef = useRef()

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div className="modal-title">✎ Edit Playlist</div>
          <button className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: 12 }} onClick={onClose}>✕</button>
        </div>
        <form onSubmit={e => onSave(e, formData)} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
            <div className="playlist-edit-cover" onClick={() => fileRef.current.click()} style={{
              width: 120, height: 120, borderRadius: 8, background: 'var(--bg-card)',
              cursor: 'pointer', overflow: 'hidden', position: 'relative', display: 'flex',
              alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border-subtle)'
            }}>
              {preview ? <img src={preview} alt="preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ fontSize: 32, opacity: 0.2 }}>≡</span>}
              <div className="profile-avatar-overlay" style={{ opacity: preview ? 0 : 1 }}>📷</div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Playlist Cover</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>JPG, PNG or GIF. Max 5MB.</div>
              <button className="btn btn-ghost" type="button" style={{ fontSize: 11, padding: '5px 10px' }} onClick={() => fileRef.current.click()}>Change Photo</button>
            </div>
            <input type="file" ref={fileRef} style={{ display: 'none' }} accept="image/*" onChange={e => {
              const f = e.target.files[0]
              if (f) {
                setFormData({ ...formData, cover: f })
                setPreview(URL.createObjectURL(f))
              }
            }} />
          </div>
          <div className="form-group">
            <label className="form-label">Name</label>
            <input className="form-input" value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-textarea" value={formData.description}
              onChange={e => setFormData({ ...formData, description: e.target.value })}
              placeholder="Give your playlist a description..." style={{ minHeight: 80 }} />
          </div>
          <div className="form-group">
            <label className="form-label">Visibility</label>
            <select className="form-select" value={formData.visibility}
              onChange={e => setFormData({ ...formData, visibility: e.target.value })}>
              <option value="private">🔒 Private</option>
              <option value="public">🌐 Public</option>
            </select>
          </div>
          <div className="modal-actions" style={{ marginTop: 8 }}>
            <button className="btn btn-ghost" type="button" onClick={onClose}>Cancel</button>
            <button className="btn btn-red" type="submit">Save Changes</button>
          </div>
        </form>
      </div>
    </div>
  )
}

/* ─── PROFILE ─── */
function ProfileView({ user, followingCount, onLogout, isPremium, onManageSub, onProfileUpdate }) {

  const fileRef = useRef()
  const initials = getInitials(user.username || 'U')
  const avatarUrl = user.avatarPath ? `${BASE}/uploads/avatars/${user.avatarPath}` : null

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

  useEffect(() => {
    setUsername(user.username || '')
    setBio(user.bio || '')
  }, [user.username, user.bio])

  const likedCount = JSON.parse(localStorage.getItem('synith_liked') || '[]').length
  const memberSince = user.createdAt ? new Date(user.createdAt) : null
  const memberMonths = memberSince
    ? Math.max(1, Math.round((Date.now() - memberSince.getTime()) / (1000 * 60 * 60 * 24 * 30)))
    : 0

  async function uploadAvatar(file) {
    setAvatarSaving(true)
    try {
      const fd = new FormData()
      fd.append('avatar', file)
      const res = await fetch(`${BASE}/api/auth/profile`, { method: 'PUT', headers: authHdr(), body: fd })
      const data = await res.json()
      if (res.ok) onProfileUpdate(data.user)
    } catch { }
    finally { setAvatarSaving(false) }
  }

  async function saveInfo() {
    setInfoSaving(true); setInfoMsg(null)
    try {
      const fd = new FormData()
      fd.append('username', username.trim())
      fd.append('bio', bio.trim())
      const res = await fetch(`${BASE}/api/auth/profile`, { method: 'PUT', headers: authHdr(), body: fd })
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
        headers: { 'Content-Type': 'application/json', ...authHdr() },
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
        <div className="profile-hero-bg"
          style={isPremium ? { background: 'linear-gradient(135deg,rgba(184,134,11,0.3) 0%,rgba(212,160,23,0.15) 50%,transparent 100%)' } : undefined} />
        <div className="profile-avatar-wrap">
          <div className="profile-avatar"
            style={isPremium ? { borderColor: 'rgba(255,204,68,0.5)', background: 'linear-gradient(135deg,#b8860b,#ffcc44)' } : undefined}
            onClick={() => fileRef.current.click()}>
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
            <span className="badge badge-user">Verified Listener</span>
            {isPremium && <span className="badge badge-elite">👑 Elite</span>}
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
                onChange={e => setUsername(e.target.value)} maxLength={50} placeholder="Your public name" />
              <span style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'right' }}>{username.length}/50</span>
            </div>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Bio</label>
              <textarea className="form-textarea" value={bio}
                onChange={e => setBio(e.target.value)} maxLength={500}
                placeholder="Tell the world a little about yourself…"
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
              { label: 'Account Type', value: 'Verified Listener' },
              { label: 'Plan', value: isPremium ? '👑 Elite' : 'Standard (Free)', gold: isPremium },
              { label: 'Member Since', value: memberSince ? memberSince.toLocaleDateString() : '—' },
            ].map(r => (
              <div className="profile-info-row" key={r.label}>
                <span className="profile-info-label">{r.label}</span>
                <span className="profile-info-value" style={r.gold ? { color: '#ffcc44' } : undefined}>{r.value}</span>
              </div>
            ))}
          </div>
          {!isPremium
            ? <button className="btn btn-premium" style={{ marginTop: 16, width: '100%', justifyContent: 'center' }} onClick={onManageSub}>👑 Upgrade to Elite</button>
            : <button className="btn btn-ghost" style={{ marginTop: 16, width: '100%', justifyContent: 'center', fontSize: 12 }} onClick={onManageSub}>Manage Subscription</button>
          }
        </div>

        <div className="profile-section-card">
          <div className="profile-section-header">
            <span className="profile-section-title">Listening Stats</span>
          </div>
          <div className="stat-grid" style={{ marginTop: 4 }}>
            <div className="stat-card">
              <div className="stat-label">Liked Songs</div>
              <div className="stat-value">{likedCount}</div>
              <div className="stat-sub">in your library</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Following</div>
              <div className="stat-value">{followingCount}</div>
              <div className="stat-sub">verified artists</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Plan</div>
              <div className="stat-value" style={isPremium ? { background: 'linear-gradient(135deg,#d4a017,#ffcc44)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' } : undefined}>
                {isPremium ? 'Elite' : 'Free'}
              </div>
              <div className="stat-sub">{isPremium ? '👑 unlimited' : 'standard tier'}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Months Active</div>
              <div className="stat-value">{memberMonths}</div>
              <div className="stat-sub">since you joined</div>
            </div>
          </div>
          <div style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {[
              { label: 'Playlists', icon: '≡', always: true },
              { label: 'Liked Songs', icon: '♥', always: true },
              { label: 'Voice DJ', icon: '🎙', elite: true },
              { label: 'Lyrics', icon: '🎤', elite: true },
              { label: 'Shuffle & Loop', icon: '🔀', elite: true },
            ].map(f => {
              const active = f.always || (f.elite && isPremium)
              return (
                <span key={f.label} style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '4px 10px', borderRadius: 50,
                  fontSize: 11, fontWeight: 600,
                  background: active ? (f.elite ? 'rgba(255,204,68,0.1)' : 'rgba(231,76,60,0.1)') : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${active ? (f.elite ? 'rgba(255,204,68,0.3)' : 'rgba(231,76,60,0.25)') : 'rgba(255,255,255,0.06)'}`,
                  color: active ? (f.elite ? '#ffcc44' : '#ff6b6b') : 'rgba(255,255,255,0.2)',
                  textDecoration: active ? 'none' : 'line-through',
                  opacity: active ? 1 : 0.5,
                }}>
                  {f.icon} {f.label}
                </span>
              )
            })}
          </div>
        </div>
      </div>

      <div style={{ padding: '0 40px 48px' }}>
        <button className="btn btn-reject" onClick={onLogout}
          style={{ padding: '13px 32px', fontSize: 14, borderRadius: 12 }}>
          ← Log Out
        </button>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   SUBSCRIPTION VIEW
════════════════════════════════════════════════════════ */
function SubscriptionView({ isPremium, subEndsAt, onStatusChange }) {
  const [loading, setLoading] = useState(false)
  const [portalLoading, setPortalLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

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
    { text: 'Stream all approved songs', ok: true },
    { text: 'Like & save songs', ok: true },
    { text: 'Create playlists', ok: true },
    { text: 'Standard audio quality', ok: true },
    { text: '20 songs / day limit', ok: false },
    { text: '6 skips / day limit', ok: false },
    { text: 'No Shuffle & Loop control', ok: false },
    { text: 'No Voice DJ', ok: false },
  ]

  const eliteFeatures = [
    { text: 'Everything in Standard', ok: true },
    { text: 'Unlimited on-demand plays', ok: true },
    { text: 'Unlimited skips', ok: true },
    { text: 'Full song navigation', ok: true },
    { text: 'Shuffle & Loop control', ok: true },
    { text: 'Voice DJ — AI track intros', ok: true },
    { text: 'Elite Glow UI & gold theme', ok: true },
    { text: 'Early access to releases', ok: true },
    { text: 'Priority support', ok: true },
  ]

  return (
    <div className="sub-page fade-up">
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

      <div className="sub-cards-row">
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

      <div className="sub-faq">
        <div className="sub-faq-title">Frequently Asked Questions</div>
        <div className="sub-faq-grid">
          {[
            { q: 'Can I cancel anytime?', a: 'Yes. Cancel from Manage Subscription and keep Elite until billing period ends.' },
            { q: 'What payment methods?', a: 'All major credit and debit cards via Stripe. No hidden fees.' },
            { q: 'Is billing automatic?', a: "Yes, Elite renews monthly. You'll get an email reminder before each charge." },
            { q: 'What is the Voice DJ?', a: "Elite members get an AI-spoken intro for each track using your device's speech engine." },
            { q: 'What is Shuffle & Loop?', a: 'Elite members can randomize their queue with Shuffle, and replay tracks or full queues with Loop (one or all).' },
            { q: 'What happens if I cancel?', a: 'You keep Elite until end of paid period, then revert to Standard (Free).' },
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
   FULLSCREEN NOW PLAYING
════════════════════════════════════════════════════════ */
function FullscreenPlayer({
  song, playing, current, duration, onTogglePlay, onSeek,
  onPrev, onNext, onClose, liked, onLike, isPremium,
  onUpgrade, idx, total, skipsOut, loopMode,
  onArtistClick
}) {
  const coverUrl = song.coverPath ? `${BASE}/uploads/covers/${song.coverPath}` : null
  const fmt = s => (!s || isNaN(s)) ? '0:00' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

  const [lyrics, setLyrics] = useState(null)
  const [lyricsLoading, setLL] = useState(false)
  const [lyricsError, setLE] = useState(false)
  const [activeLine, setActive] = useState(0)
  const lyricsRef = useRef(null)
  const canvasRef = useRef(null)
  const animRef = useRef(null)

  useEffect(() => {
    if (!isPremium) return
    fetchLyrics()
  }, [song.id, isPremium])

  async function fetchLyrics() {
    setLyrics(null); setLL(true); setLE(false)
    const artist = song.artist?.username || song.artist?.name || song.artist || ''
    let title = song.title || ''

    // Clean up title (remove common tags that break lyrics search)
    title = title.replace(/\s*[\(\[].*?(Official|Lyrics|Video|Explicit).*?[\)\]]/gi, '').trim()
    title = title.replace(/\s*feat\..*/gi, '').trim()
    try {
      const res = await fetch(`${BASE}/api/songs/lyrics?artist=${encodeURIComponent(artist)}&title=${encodeURIComponent(title)}`, {
        headers: authHdr(),
      })
      const d = await res.json()
      const cleaned = d?.lyrics?.replace(/\r\n/g, '\n').trim() || ''
      if (res.ok && cleaned.length > 0) {
        setLyrics(cleaned)
        setLE(false)
      } else {
        console.debug('[Lyrics] Not available for', artist, title, res.status, d)
        setLyrics(null)
        setLE(true)
      }
    } catch (err) {
      console.error("Lyrics fetch failed:", err)
      setLyrics(null)
      setLE(true)
    } finally {
      setLL(false)
    }
  }

  const parsedLines = useCallback(() => {
    if (!lyrics) return []
    const lrcRe = /\[(\d{2}):(\d{2})\.(\d{2})\](.*)/
    const lines = lyrics.split('\n').map(l => {
      const m = l.match(lrcRe)
      if (m) return { time: parseInt(m[1]) * 60 + parseFloat(`${m[2]}.${m[3]}`), text: m[4].trim() }
      return { time: null, text: l.trim() }
    }).filter(l => l.text)
    return lines
  }, [lyrics])

  useEffect(() => {
    if (!isPremium || !lyrics) return
    const lines = parsedLines()
    const timed = lines.filter(l => l.time !== null)
    if (timed.length === 0) return
    let idx = 0
    for (let i = 0; i < timed.length; i++) {
      if (current >= timed[i].time) idx = i
    }
    setActive(idx)
  }, [current, isPremium, lyrics, parsedLines])

  useEffect(() => {
    if (lyricsRef.current) {
      const el = lyricsRef.current.querySelector('.lyric-line-active')
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [activeLine])

  useEffect(() => {
    if (isPremium) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    canvas.width = canvas.offsetWidth
    canvas.height = canvas.offsetHeight
    const notes = ['♪', '♫', '♩', '♬', '🎵', '🎶']
    const particles = Array.from({ length: 28 }, () => ({
      x: Math.random() * canvas.width,
      y: canvas.height + Math.random() * 100,
      size: 14 + Math.random() * 18,
      speed: 0.4 + Math.random() * 0.8,
      drift: (Math.random() - 0.5) * 0.6,
      alpha: 0.15 + Math.random() * 0.35,
      note: notes[Math.floor(Math.random() * notes.length)],
      spin: (Math.random() - 0.5) * 0.03,
      angle: Math.random() * Math.PI * 2,
    }))
    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      particles.forEach(p => {
        p.y -= p.speed; p.x += p.drift; p.angle += p.spin
        if (p.y < -40) { p.y = canvas.height + 20; p.x = Math.random() * canvas.width }
        ctx.save()
        ctx.globalAlpha = p.alpha
        ctx.font = `${p.size}px serif`
        ctx.translate(p.x, p.y)
        ctx.rotate(p.angle)
        ctx.fillText(p.note, 0, 0)
        ctx.restore()
      })
      animRef.current = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(animRef.current)
  }, [isPremium, song.id])

  useEffect(() => {
    const h = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])

  const lines = parsedLines()
  const hasTimed = lines.some(l => l.time !== null)

  return (
    <div className={`fs-overlay ${isPremium ? 'is-premium' : ''}`} onClick={onClose}>
      <div className="fs-bg" style={{ backgroundImage: coverUrl ? `url(${coverUrl})` : undefined }} />
      <div className="fs-bg-dim" />
      <div className="fs-modal" onClick={e => e.stopPropagation()}>
        <button className="fs-close" onClick={onClose} title="Close (Esc)">←</button>
        <div className="fs-left">
          <div className={`fs-cover-wrap ${playing ? 'fs-cover-spinning' : ''}`}>
            <div className="fs-cover">
              {coverUrl
                ? <img src={coverUrl} alt={song.title} />
                : <div className="fs-cover-fallback">♪</div>
              }
            </div>
            <div className="fs-vinyl-ring" />
          </div>
          <div className="fs-song-info">
            <div className="fs-song-title">{song.title}</div>
            <div className="fs-song-artist" onClick={() => onArtistClick && onArtistClick(song.artist?.username)} style={{ cursor: 'pointer' }}>
              {song.artist?.username || '—'}
            </div>
            {song.genre && <div className="fs-song-genre">{song.genre}</div>}
          </div>
          <div className="fs-like-row">
            <button className={`fs-like-btn ${liked ? 'liked' : ''}`}
              onClick={() => onLike(song.id)}
              title={liked ? "Remove from Liked Songs" : "Add to Liked Songs"}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
            </button>
            {isPremium && <span className="fs-elite-tag">👑 Elite</span>}
          </div>
          <div className="fs-progress-wrap">
            <input type="range" min={0} max={100}
              value={duration ? (current / duration) * 100 : 0}
              onChange={e => onSeek(e.target.value)}
              className="fs-slider" />
            <div className="fs-times">
              <span>{fmt(current)}</span>
              <span>{fmt(duration)}</span>
            </div>
          </div>
          <div className="fs-controls">
            <button className="fs-btn" onClick={onPrev}
              disabled={(idx === 0 && loopMode === 'none') || skipsOut} title="Previous">⏮</button>
            <button className="fs-btn fs-play" onClick={onTogglePlay}>{playing ? '⏸' : '▶'}</button>
            <button className="fs-btn" onClick={onNext}
              disabled={(idx === total - 1 && loopMode === 'none') || skipsOut} title="Next">⏭</button>
          </div>
          <div className="fs-track-count">{idx + 1} / {total}</div>
        </div>

        <div className="fs-right">
          {isPremium ? (
            <div className="fs-lyrics-panel">
              <div className="fs-lyrics-header">
                <span className="fs-lyrics-title">🎤 Lyrics</span>
                {lyricsLoading && <span className="fs-lyrics-loading">Loading…</span>}
              </div>
              {lyricsLoading && (
                <div className="fs-lyrics-loading-state">
                  {[1, 2, 3, 4, 5].map(i => <div key={i} className="fs-lyric-skeleton" style={{ width: `${50 + Math.random() * 40}%`, animationDelay: `${i * 0.1}s` }} />)}
                </div>
              )}
              {lyricsError && !lyricsLoading && (
                <div className="fs-lyrics-unavail">
                  <div style={{ fontSize: 32, opacity: 0.3 }}>🎤</div>
                  <div>Lyrics not available for this track.</div>
                  <button className="btn btn-ghost" style={{ marginTop: 12, fontSize: 12 }} onClick={fetchLyrics}>↻ Try Again</button>
                  <div style={{ fontSize: 12, opacity: 0.5, marginTop: 12 }}>Try searching on Genius or AZLyrics.</div>
                </div>
              )}
              {lyrics && !lyricsLoading && (
                <div className="fs-lyrics-scroll" ref={lyricsRef}>
                  {lines.map((line, i) => {
                    const isActive = hasTimed ? i === activeLine : false
                    return (
                      <div key={i}
                        className={`fs-lyric-line ${isActive ? 'lyric-line-active' : ''} ${!line.text ? 'lyric-line-gap' : ''}`}>
                        {line.text || '\u00A0'}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="fs-locked-panel">
              <canvas ref={canvasRef} className="fs-particles-canvas" />
              <div className="fs-locked-content">
                <div className="fs-locked-blur-preview">
                  {['Every word you want to know', 'Is right here waiting', 'Sing along to every song', 'Never miss a lyric again', 'Your music, fully unlocked'].map((l, i) => (
                    <div key={i} className="fs-locked-line" style={{ animationDelay: `${i * 0.15}s` }}>{l}</div>
                  ))}
                </div>
                <div className="fs-locked-overlay">
                  <div className="fs-locked-icon">🔒</div>
                  <div className="fs-locked-title">Lyrics are Elite-only</div>
                  <div className="fs-locked-desc">
                    Upgrade to Elite to see real-time lyrics, synced to every beat — plus Voice DJ, unlimited plays, Shuffle & Loop, and more.
                  </div>
                  <button className="btn btn-premium fs-upgrade-btn" onClick={onUpgrade}>
                    👑 Upgrade to Elite — ₱199/mo
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   PLAYER BAR — with Shuffle & Loop
════════════════════════════════════════════════════════ */
function PlayerBar({
  song, songs, playing, setPlaying, onChangeSong, onSkip, onClose, liked, onLike,
  isPremium, isShuffled, loopMode, onShuffleToggle, onLoopToggle,
  usage, onLimitHit, onUpgrade, onArtistClick
}) {
  const audioRef = useRef(null)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.8)
  const [muted, setMuted] = useState(false)
  const [fullscreen, setFS] = useState(false)

  const queue = useMemo(() => {
    if (!isPremium) return songs
    if (!isShuffled) return songs
    const rest = songs.filter(s => s.id !== song.id)
    const shuffled = [...rest].sort(() => Math.random() - 0.5)
    return [song, ...shuffled]
  }, [isShuffled, song.id, songs, isPremium]) // eslint-disable-line

  const idx = queue.findIndex(s => s.id === song.id)

  useEffect(() => {
    if (!audioRef.current || !song) return
    if (playing) {
      audioRef.current.play().catch(() => setPlaying(false))
    } else {
      audioRef.current.pause()
    }
  }, [song.id, playing, setPlaying])

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = muted ? 0 : volume
  }, [volume, muted])

  function handleEnded() {
    if (loopMode === 'one') {
      audioRef.current.currentTime = 0
      audioRef.current.play()
      return
    }
    if (idx < queue.length - 1) {
      onChangeSong(queue[idx + 1])
    } else if (loopMode === 'all') {
      // Loop back to beginning of queue
      const nextSong = queue[0]
      if (nextSong.id === song.id) {
        if (audioRef.current) { audioRef.current.currentTime = 0; audioRef.current.play() }
      } else {
        onChangeSong(nextSong)
      }
    }
  }

  const fmt = s => (!s || isNaN(s)) ? '0:00' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

  function togglePlay() {
    if (!audioRef.current) return
    if (playing) { audioRef.current.pause(); setPlaying(false) }
    else { audioRef.current.play(); setPlaying(true) }
  }

  function handlePrev() {
    if (isPremium) {
      if (loopMode === 'one') {
        if (audioRef.current) { audioRef.current.currentTime = 0; audioRef.current.play() }
        return
      }
      let prevSong = null
      if (idx > 0) prevSong = queue[idx - 1]
      else if (loopMode !== 'none') prevSong = queue[queue.length - 1]

      if (prevSong) {
        if (prevSong.id === song.id) {
          if (audioRef.current) { audioRef.current.currentTime = 0; audioRef.current.play() }
        } else {
          onChangeSong(prevSong)
        }
      }
    } else {
      onSkip('prev', idx, queue)
    }
  }

  function handleNext() {
    if (isPremium) {
      if (loopMode === 'one') {
        if (audioRef.current) { audioRef.current.currentTime = 0; audioRef.current.play() }
        return
      }
      let nextSong = null
      if (idx < queue.length - 1) nextSong = queue[idx + 1]
      else if (loopMode !== 'none') nextSong = queue[0]

      if (nextSong) {
        if (nextSong.id === song.id) {
          if (audioRef.current) { audioRef.current.currentTime = 0; audioRef.current.play() }
        } else {
          onChangeSong(nextSong)
        }
      }
    } else {
      onSkip('next', idx, queue)
    }
  }

  const coverUrl = song.coverPath ? `${BASE}/uploads/covers/${song.coverPath}` : null
  const skipsOut = !isPremium && usage?.skipsRemaining === 0

  const loopTitle =
    loopMode === 'none' ? 'Loop: Off — click to enable'
      : loopMode === 'all' ? 'Loop: All — click for Loop One'
        : 'Loop: One — click to disable'

  const eliteBadge = (
    <span style={{
      position: 'absolute', top: -4, right: -4,
      width: 13, height: 13, borderRadius: '50%',
      background: '#d4a017', color: '#000',
      fontSize: 7, fontWeight: 800,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      lineHeight: 1, pointerEvents: 'none',
    }}>★</span>
  )

  return (
    <div className="player-bar-wrapper">
      {fullscreen && (
        <FullscreenPlayer
          song={song} playing={playing} current={current} duration={duration}
          onTogglePlay={togglePlay}
          onSeek={val => { if (audioRef.current) audioRef.current.currentTime = (val / 100) * duration }}
          onPrev={handlePrev} onNext={handleNext}
          onClose={() => setFS(false)}
          liked={liked.includes(song.id)} onLike={onLike} isPremium={isPremium}
          onUpgrade={() => { setFS(false); onUpgrade() }}
          idx={idx} total={queue.length} skipsOut={skipsOut}
          loopMode={loopMode}
        />
      )}

      <audio ref={audioRef}
        src={`${BASE}/api/songs/stream/${song.filePath}`}
        loop={loopMode === 'one'}
        onTimeUpdate={e => setCurrent(e.target.currentTime)}
        onLoadedMetadata={e => setDuration(e.target.duration)}
        onEnded={handleEnded}
      />

      {!fullscreen && (
        <div className={`player-bar ${isPremium ? 'player-bar-premium' : ''}`}>
          <div className="player-info">
            <div className="player-cover player-cover-clickable" onClick={() => setFS(true)} title="Open full screen">
              {coverUrl ? <img src={coverUrl} alt={song.title} /> : <div className="player-cover-fallback">♪</div>}
              <div className="player-cover-expand">⛶</div>
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="player-title">{song.title}</div>
              <div className="player-artist" onClick={() => onArtistClick && onArtistClick(song.artist?.username)} style={{ cursor: 'pointer' }}>
                {song.artist?.username || '—'}
              </div>
            </div>
            <button className={`player-like ${liked.includes(song.id) ? 'liked' : ''}`} onClick={() => onLike(song.id)}>
              {liked.includes(song.id) ? '♥' : '♡'}
            </button>
          </div>

          <div className="player-controls">
            {/* Shuffle */}
            <button
              className="player-btn"
              onClick={onShuffleToggle}
              title={isPremium
                ? (isShuffled ? 'Shuffle: On — click to disable' : 'Shuffle: Off — click to enable')
                : 'Shuffle — Elite only'}
              style={{
                position: 'relative', fontSize: 15,
                color: isPremium ? (isShuffled ? '#e74c3c' : 'rgba(255,255,255,0.35)') : 'rgba(255,255,255,0.18)',
                borderBottom: isPremium && isShuffled ? '2px solid #e74c3c' : '2px solid transparent',
                borderRadius: 0,
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
                <polyline points="16 3 21 3 21 8" />
                <line x1="4" y1="20" x2="21" y2="3" />
                <polyline points="21 16 21 21 16 21" />
                <line x1="15" y1="15" x2="21" y2="21" />
                <line x1="4" y1="4" x2="9" y2="9" />
              </svg>
              {!isPremium && eliteBadge}
            </button>

            <button className="player-btn" onClick={handlePrev}
              disabled={(idx === 0 && loopMode === 'none') || skipsOut}
              title={skipsOut ? 'No skips remaining' : 'Previous'}>⏮</button>

            <button className="player-btn player-play" onClick={togglePlay}>{playing ? '⏸' : '▶'}</button>

            <button className="player-btn" onClick={handleNext}
              disabled={(idx === queue.length - 1 && loopMode === 'none') || (skipsOut && !isPremium)}
              title={skipsOut ? 'No skips remaining — upgrade to Elite' : 'Next'}>⏭</button>

            {/* Loop */}
            <button
              className="player-btn"
              onClick={onLoopToggle}
              title={isPremium ? loopTitle : 'Loop — Elite only'}
              style={{
                position: 'relative', fontSize: 15,
                color: isPremium ? (loopMode !== 'none' ? '#e74c3c' : 'rgba(255,255,255,0.35)') : 'rgba(255,255,255,0.18)',
                borderBottom: isPremium && loopMode !== 'none' ? '2px solid #e74c3c' : '2px solid transparent',
                borderRadius: 0,
              }}
            >
              {loopMode === 'one' ? (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
                  <path d="M17 2.1l4 4-4 4" />
                  <path d="M3 12.2v-2a4 4 0 0 1 4-4h12.8M7 21.9l-4-4 4-4" />
                  <path d="M21 11.8v2a4 4 0 0 1-4 4H4.2" />
                  <text x="9" y="16" fill="currentColor" stroke="none" fontSize="10" fontWeight="bold" fontFamily="sans-serif">1</text>
                </svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
                  <polyline points="17 1 21 5 17 9" />
                  <path d="M3 11V9a4 4 0 0 1 4-4h14" />
                  <polyline points="7 23 3 19 7 15" />
                  <path d="M21 13v2a4 4 0 0 1-4 4H3" />
                </svg>
              )}
              {!isPremium && eliteBadge}
            </button>

            <div className="player-progress">
              <span className="player-time">{fmt(current)}</span>
              <input type="range" min={0} max={100}
                value={duration ? (current / duration) * 100 : 0}
                onChange={e => { if (audioRef.current) audioRef.current.currentTime = (e.target.value / 100) * duration }}
                className="player-slider" />
              <span className="player-time">{fmt(duration)}</span>
            </div>
          </div>

          <div className="player-volume">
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
      )}
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   ARTIST PROFILE VIEW
════════════════════════════════════════════════════════ */
function ArtistProfileView({
  profile, loading, isFollowing, onToggleFollow, notificationsEnabled, onToggleNotifications, onPlay, onLike, liked, currentSong, isPlaying, onOpenAlbum, onBack
}) {

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24, padding: '40px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, animation: 'pulse 1.5s infinite' }}>
          <div style={{ width: 120, height: 120, borderRadius: '50%', background: 'rgba(255,255,255,0.05)' }} />
          <div style={{ flex: 1 }}>
            <div style={{ height: 40, width: '40%', background: 'rgba(255,255,255,0.05)', borderRadius: 8, marginBottom: 12 }} />
            <div style={{ height: 20, width: '60%', background: 'rgba(255,255,255,0.05)', borderRadius: 6 }} />
          </div>
        </div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="card" style={{ padding: 48, textAlign: 'center' }}>
        <div className="empty-icon">👤</div>
        <div className="empty-title">Artist not found</div>
        <button className="btn btn-ghost" onClick={onBack} style={{ marginTop: 16 }}>← Go Back</button>
      </div>
    )
  }

  const { artist, songs, albums, playlists } = profile
  const avatarUrl = artist.avatarPath ? `${BASE}/uploads/avatars/${artist.avatarPath}` : null
  const initials = getInitials(artist.username || 'A')
  const isApprovedArtist = artist.artistStatus === 'approved'

  return (
    <div className="artist-profile-view fade-up">
      <div style={{ marginBottom: 24 }}>
        <button className="btn btn-ghost" onClick={onBack} style={{ padding: '7px 14px', fontSize: 12 }}>← Back</button>
      </div>

      <div style={{ display: 'flex', gap: 32, alignItems: 'center', flexWrap: 'wrap', marginBottom: 48 }}>
        <div style={{
          width: 160, height: 160, borderRadius: '50%', overflow: 'hidden',
          border: '3px solid var(--border-red)', background: 'var(--bg-card)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
        }}>
          {avatarUrl ? (
            <img src={avatarUrl} alt={artist.username} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <span style={{ fontSize: 64, fontWeight: 700, opacity: 0.2 }}>{initials}</span>
          )}
        </div>
        <div style={{ flex: 1, minWidth: 300 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <span className="badge badge-artist">
              {isApprovedArtist ? 'Verified Artist' : 'Verified Listener'}
            </span>
          </div>
          <h1 style={{ fontSize: 56, margin: '0 0 12px 0', lineHeight: 1, fontFamily: 'var(--font-display)', letterSpacing: 1 }}>{artist.username}</h1>
          {artist.bio && <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.6, maxWidth: 600 }}>{artist.bio}</p>}

          <div style={{ display: 'flex', gap: 12, marginTop: 24, alignItems: 'center' }}>
            {isApprovedArtist && (
              <button
                className={`btn ${isFollowing ? 'btn-ghost' : 'btn-primary'}`}
                onClick={() => onToggleFollow(artist.id)}
                style={{ padding: '10px 24px', borderRadius: 20, fontWeight: 700 }}
              >
                {isFollowing ? 'Unfollow' : 'Follow'}
              </button>
            )}
            {isApprovedArtist && isFollowing && (
              <button
                className={`btn ${notificationsEnabled ? 'btn-red' : 'btn-ghost'}`}
                onClick={() => onToggleNotifications(artist.id)}
                style={{
                  width: 42, height: 42, borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 18, padding: 0
                }}
                title={notificationsEnabled ? "Disable notifications" : "Enable notifications"}
              >
                {notificationsEnabled ? '🔔' : '🔕'}
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 24, marginTop: 24 }}>
            {isApprovedArtist && (
              <div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#fff' }}>{profile.followerCount || 0}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1 }}>Followers</div>
              </div>
            )}
            {isApprovedArtist && (
              <div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#fff' }}>{songs.length}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1 }}>Tracks</div>
              </div>
            )}
            <div>
              <div style={{ fontSize: 20, fontWeight: 700, color: '#fff' }}>{isApprovedArtist ? albums.length : (playlists || []).length}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1 }}>{isApprovedArtist ? 'Albums' : 'Playlists'}</div>
            </div>
          </div>
        </div>

      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 48 }}>
        {isApprovedArtist && songs.length > 0 && (
          <section>
            <div className="section-header"><span className="section-title">Popular Tracks</span></div>
            <div className="songs-grid">
              {songs.map(s => (
                <SongCard key={s.id} song={s} onPlay={onPlay} onLike={onLike}
                  liked={liked.includes(s.id)} isPlaying={currentSong?.id === s.id && isPlaying} />
              ))}
            </div>
          </section>
        )}

        {isApprovedArtist && albums.length > 0 && (
          <section>
            <div className="section-header"><span className="section-title">Discography</span></div>
            <div className="songs-grid">
              {albums.map(a => (
                <AlbumCard key={a.id} album={a} onClick={() => onOpenAlbum(a)} />
              ))}
            </div>
          </section>
        )}

        {(playlists || []).length > 0 && (
          <section>
            <div className="section-header"><span className="section-title">Public Playlists</span></div>
            <div className="browse-albums-scroll">
              {playlists.map(pl => {
                const count = (pl.tracks || []).length
                const firstTrackCover = (pl.tracks || []).find(t => t.song?.coverPath)?.song?.coverPath
                const effectiveCover = pl.coverPath || firstTrackCover || null
                const coverUrl = effectiveCover ? `${BASE}/uploads/covers/${effectiveCover}` : null
                return (
                  <div key={pl.id} className="browse-album-card" onClick={() => onOpenAlbum(pl)}>
                    <div className="browse-album-cover" style={{ backgroundImage: coverUrl ? `url(${coverUrl})` : undefined }}>
                      {!coverUrl && <span className="browse-album-cover-placeholder">≡</span>}
                    </div>
                    <div className="browse-album-info">
                      <div className="browse-album-title">{pl.name}</div>
                      <div className="browse-album-meta">
                        <span>Playlist</span>
                        <span>·</span>
                        <span>{count} song{count !== 1 ? 's' : ''}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   PREMIUM GATE FOR AI FEATURES
   ════════════════════════════════════════════════════════ */
function PremiumGate({ title, description, onUpgrade }) {
  return (
    <div className="premium-gate-container fade-up">
      <div className="premium-gate-card">
        <div className="premium-gate-icon">👑</div>
        <h2 className="premium-gate-title">{title} is an Elite Feature</h2>
        <p className="premium-gate-desc">{description}</p>
        <button className="btn btn-premium premium-gate-btn" onClick={onUpgrade}>
          👑 Upgrade to Elite
        </button>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   FOR YOU VIEW (AI Recommendations)
   ════════════════════════════════════════════════════════ */
function ForYouView({ isPremium, onUpgrade, songs, liked, onPlay, onLike, currentSong, isPlaying, onRightClick, onArtistClick }) {
  const [loading, setLoading] = useState(false)
  const [hasGenerated, setHasGenerated] = useState(false)
  const [recs, setRecs] = useState([])
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  const fetchRecommendations = useCallback(async () => {
    if (!isPremium) return
    setLoading(true)
    setError('')
    try {
      let likedSongIds = liked
      if (!likedSongIds || likedSongIds.length === 0) {
        const stored = localStorage.getItem('synith_liked')
        if (stored) {
          try {
            likedSongIds = JSON.parse(stored)
          } catch (e) {}
        }
      }

      const res = await fetch(`${BASE}/api/ai/for-you`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHdr()
        },
        body: JSON.stringify({
          likedSongIds,
          allSongs: songs
        })
      })

      if (res.ok) {
        const data = await res.json()
        setRecs(data.songs || [])
        setReason(data.reason || '')
        setHasGenerated(true)
      } else {
        const data = await res.json().catch(() => ({}))
        setError(data.message || 'Failed to fetch recommendations.')
      }
    } catch (err) {
      console.error(err)
      setError('AI error')
    } finally {
      setLoading(false)
    }
  }, [isPremium, songs, liked])

  if (!isPremium) {
    return (
      <PremiumGate
        title="Personalized 'For You' Queue"
        description="Let Synith AI analyze your favorite genres and artist tastes to craft a customized queue just for you."
        onUpgrade={onUpgrade}
      />
    )
  }

  return (
    <div className="fade-up">
      {loading ? (
        <div className="skeleton-grid">
          {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
            <div key={i} className="skeleton-card">
              <div className="skeleton-cover" />
              <div className="skeleton-text title" style={{ animationDelay: `${i * 0.1}s` }} />
              <div className="skeleton-text artist" style={{ animationDelay: `${i * 0.15}s` }} />
              <div className="skeleton-text genre" style={{ animationDelay: `${i * 0.2}s` }} />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-icon">⚠️</div>
            <div className="empty-title">AI Recommendation Error</div>
            <div className="empty-desc">{error}</div>
            <button className="btn btn-red" onClick={fetchRecommendations} style={{ marginTop: 16 }}>Retry</button>
          </div>
        </div>
      ) : !hasGenerated ? (
        <div className="ai-sphere-container fade-up">
          <div className="ai-sphere-wrap" onClick={fetchRecommendations}>
            <div className="ai-sphere-glow-layer" />
            <div className="ai-sphere-ring ring-1" />
            <div className="ai-sphere-ring ring-2" />
            <div className="ai-sphere-core">
              <span className="ai-sphere-symbol">✦</span>
            </div>
          </div>
          <h3 className="ai-sphere-heading">Tap to Invoke Synith AI</h3>
          <p className="ai-sphere-subtitle">
            Let Gemini analyze your listening history, favorite artists, and genre tags to curate a personalized 8-track streaming queue.
          </p>
          <button className="btn btn-premium ai-sphere-btn" onClick={fetchRecommendations}>
            ✦ Curate My Sound
          </button>
        </div>
      ) : (
        <>
          {reason && (
            <div className="welcome-banner ai-reason-banner fade-up">
              <div>
                <div className="welcome-title">{reason}</div>
                <div className="welcome-sub">✦ Curated by Synith AI Gemini Engine</div>
              </div>
              <div style={{ fontSize: 40, opacity: 0.45 }}>✦</div>
            </div>
          )}

          <div className="ai-refresh-row">
            <button className="btn btn-ghost" onClick={fetchRecommendations} disabled={loading} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              ↻ Regenerate
            </button>
          </div>

          {recs.length === 0 ? (
            <div className="card">
              <div className="empty-state">
                <div className="empty-icon">🎵</div>
                <div className="empty-title">No recommendations yet</div>
                <div className="empty-desc">Make sure you have liked some songs first, or try refreshing.</div>
              </div>
            </div>
          ) : (
            <div className="songs-grid fade-up-1">
              {recs.map(s => (
                <SongCard
                  key={s.id}
                  song={s}
                  onPlay={(song) => onPlay(song, recs)}
                  onLike={onLike}
                  liked={liked.includes(s.id)}
                  isPlaying={currentSong?.id === s.id && isPlaying}
                  onRightClick={onRightClick}
                  onArtistClick={onArtistClick}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   MOOD VIEW (AI Mood-Based Queue Builder)
   ════════════════════════════════════════════════════════ */
const MOODS = [
  { id: 'Chill', emoji: '☕', title: 'Chill', desc: 'Relaxing, laid-back acoustic and lo-fi tracks.' },
  { id: 'Hype', emoji: '🔥', title: 'Hype', desc: 'Upbeat, high-energy pop, rap, and indie rock.' },
  { id: 'Focus', emoji: '📚', title: 'Focus', desc: 'Instrumental, ambient, and gentle focus tracks.' },
  { id: 'Heartbreak', emoji: '💔', title: 'Heartbreak', desc: 'Emotional, sad ballads and heartbreak lyrics.' },
  { id: 'Late Night', emoji: '🌙', title: 'Late Night', desc: 'Moody, deep, and atmospheric evening tunes.' },
  { id: 'OPM Vibes', emoji: '🇵🇭', title: 'OPM Vibes', desc: 'Heartfelt independent OPM pop and folk.' }
]

function MoodView({ isPremium, onUpgrade, songs, liked, onPlay, onLike, currentSong, isPlaying, onRightClick, onArtistClick }) {
  const [selectedMood, setSelectedMood] = useState(null)
  const [loading, setLoading] = useState(false)
  const [recs, setRecs] = useState([])
  const [error, setError] = useState('')

  const fetchMoodQueue = async (mood) => {
    setSelectedMood(mood)
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${BASE}/api/ai/mood-queue`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHdr()
        },
        body: JSON.stringify({
          mood,
          allSongs: songs
        })
      })

      if (res.ok) {
        const data = await res.json()
        setRecs(data.songs || [])
      } else {
        const data = await res.json().catch(() => ({}))
        setError(data.message || 'Failed to generate mood queue.')
      }
    } catch (err) {
      console.error(err)
      setError('AI error')
    } finally {
      setLoading(false)
    }
  }

  if (!isPremium) {
    return (
      <PremiumGate
        title="Mood-Based Queue Builder"
        description="Let Synith AI build the perfect soundscape for your mood. Click any mood to generate a custom 10-song playlist instantly."
        onUpgrade={onUpgrade}
      />
    )
  }

  return (
    <div className="fade-up">
      <div className="section-header" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', margin: '20px 0 10px' }}>
        <span className="section-title ai-sphere-heading" style={{ fontSize: '28px', marginBottom: 6 }}>SELECT YOUR VIBE</span>
      </div>
      
      <div className="mood-badges-container">
        {MOODS.map(m => {
          const isActive = selectedMood === m.id
          return (
            <div
              key={m.id}
              className={`mood-badge-wrap ${isActive ? 'mood-badge-wrap-active' : ''}`}
              onClick={() => fetchMoodQueue(m.id)}
            >
              <div className="mood-badge-circle">
                <span>{m.emoji}</span>
              </div>
              <div className="mood-badge-label">{m.title}</div>
            </div>
          )
        })}
      </div>

      {selectedMood && (
        <div className="mood-active-desc-wrap fade-up">
          <p className="mood-active-desc-text">
            “{MOODS.find(m => m.id === selectedMood)?.desc}”
          </p>
        </div>
      )}

      {selectedMood && (
        <div style={{ marginTop: 20 }} className="fade-up">
          <div className="section-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="section-title">
              {MOODS.find(m => m.id === selectedMood)?.emoji} {selectedMood} Queue
            </span>
            {loading && <div className="fs-lyrics-loading">Generating queue...</div>}
          </div>

          {loading ? (
            <div className="skeleton-grid">
              {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="skeleton-card">
                  <div className="skeleton-cover" />
                  <div className="skeleton-text title" style={{ animationDelay: `${i * 0.1}s` }} />
                  <div className="skeleton-text artist" style={{ animationDelay: `${i * 0.15}s` }} />
                  <div className="skeleton-text genre" style={{ animationDelay: `${i * 0.2}s` }} />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="card">
              <div className="empty-state">
                <div className="empty-icon">⚠️</div>
                <div className="empty-title">AI Error</div>
                <div className="empty-desc">{error}</div>
              </div>
            </div>
          ) : recs.length === 0 ? (
            <div className="card">
              <div className="empty-state">
                <div className="empty-icon">🎵</div>
                <div className="empty-title">No matching songs</div>
                <div className="empty-desc">Try picking a different mood or upload more tracks to the catalog.</div>
              </div>
            </div>
          ) : (
            <div className="songs-grid fade-up-1">
              {recs.map(s => (
                <SongCard
                  key={s.id}
                  song={s}
                  onPlay={(song) => onPlay(song, recs)}
                  onLike={onLike}
                  liked={liked.includes(s.id)}
                  isPlaying={currentSong?.id === s.id && isPlaying}
                  onRightClick={onRightClick}
                  onArtistClick={onArtistClick}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}