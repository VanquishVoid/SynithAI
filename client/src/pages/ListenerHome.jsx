import { createElement, useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  AudioLines,
  ChevronDown,
  Compass,
  Heart,
  House,
  LibraryBig,
  Mic,
  Music2,
  Pause,
  Play,
  Plus,
  Search,
  Square,
} from 'lucide-react'
import { BASE } from '../config'
import RubyLoop from './RubyLoop'

export function Cover({ item }) {
  const path = item?.coverPath || item?.tracks?.find((t) => t.song?.coverPath)?.song.coverPath
  const [missing, setMissing] = useState(null)
  return path && path !== missing ? (
    <img
      alt=""
      className="record-art"
      src={BASE + '/uploads/covers/' + encodeURIComponent(path)}
      onError={() => setMissing(path)}
    />
  ) : (
    <span className="record-art empty-art">
      <Music2 />
    </span>
  )
}

export function Avatar({ user }) {
  return user.avatarPath ? (
    <img
      alt=""
      className="studio-avatar"
      src={BASE + '/uploads/avatars/' + encodeURIComponent(user.avatarPath)}
    />
  ) : (
    <span className="studio-avatar" aria-hidden="true">
      {user.username
        ?.trim()
        .split(/\s+/)
        .map((s) => s[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()}
    </span>
  )
}

const sections = [
  ['home', 'Home', House],
  ['browse', 'Discover', Compass],
  ['library', 'Library', LibraryBig],
  ['mood', 'Voice DJ', AudioLines],
]

export function ListenerNav({ user, active, go, playlists, open, create }) {
  return (
    <aside className="studio-nav">
      <button className="studio-brand" onClick={() => go('home')}>
        <img src="/synith-mark.svg" alt="" />
        Synith AI
      </button>
      <nav aria-label="Music">
        {sections.map(([id, label, Icon]) => (
          <button key={id} aria-current={active === id ? 'page' : undefined} onClick={() => go(id)}>
            {createElement(Icon)}
            {label}
          </button>
        ))}
      </nav>
      <div className="studio-playlists">
        <div>
          My playlists
          <button aria-label="Create playlist" onClick={create}>
            <Plus size={21} />
          </button>
        </div>
        {playlists.map((pl) => (
          <button key={pl.id} onClick={() => open(pl)}>
            <Cover item={pl} />
            <span>{pl.name}</span>
          </button>
        ))}
        {!playlists.length && <button onClick={create}>Create a playlist</button>}
      </div>
      <button className="studio-person" onClick={() => go('profile')}>
        <Avatar user={user} />
        <span>{user.username}</span>
        <ChevronDown size={18} />
      </button>
    </aside>
  )
}

export function MusicSearch({ songs, albums, playlists, onPlay, open, artist, search }) {
  const [term, setTerm] = useState('')
  const query = term.trim().toLowerCase()
  const match = (s) => s?.toLowerCase().includes(query)
  const artists = [...new Set(songs.map((song) => song.artist?.username))].filter(match)
  const results = [
    ...songs
      .filter((s) => match(s.title))
      .slice(0, 4)
      .map((s) => [s.title, s.artist?.username, () => onPlay(s), s]),
    ...artists.slice(0, 2).map((a) => [a, 'Artist', () => artist(a)]),
    ...albums
      .filter((a) => match(a.title) || match(a.artist?.username))
      .slice(0, 3)
      .map((a) => [a.title, 'Album', () => open(a), a]),
    ...playlists
      .filter((p) => match(p.name))
      .slice(0, 2)
      .map((p) => [p.name, 'Playlist', () => open(p), p]),
  ]
  function choose(action) {
    action()
    setTerm('')
  }
  return (
    <form
      className="studio-search"
      role="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setTerm('')
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setTerm('')
      }}
      onSubmit={(e) => {
        e.preventDefault()
        if (query) choose(results[0]?.[2] || (() => search(term)))
      }}
    >
      <Search size={22} />
      <input
        type="search"
        aria-label="Search music"
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        placeholder="Search songs, artists, albums"
      />
      {query && (
        <div className="studio-results">
          {results.map(([title, sub, action, item], i) => (
            <button type="button" key={i} onClick={() => choose(action)}>
              <Cover item={item} />
              <span>{title}</span>
              <small>{sub}</small>
            </button>
          ))}
          {!results.length && <p role="status">No matches. Try another title or artist.</p>}
        </div>
      )}
    </form>
  )
}

function DJRequest({ onRequest }) {
  const [value, setValue] = useState('')
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState('')
  const voice = useRef(null)
  useEffect(() => () => voice.current?.abort(), [])
  function listen() {
    if (recording) {
      voice.current?.stop()
      return
    }
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Speech) {
      setError('Voice input is unavailable here. Type a request instead.')
      return
    }
    const recognition = new Speech()
    voice.current = recognition
    recognition.onresult = (e) => setValue(e.results[0][0].transcript.slice(0, 160))
    recognition.onerror = () => setError('Couldn’t hear you. Type a request or check microphone access.')
    recognition.onend = () => setRecording(false)
    try {
      recognition.start()
      setRecording(true)
      setError('')
    } catch {
      recognition.onerror()
    }
  }
  return (
    <form
      className="dj-request"
      onSubmit={(e) => {
        e.preventDefault()
        onRequest(value.trim())
      }}
    >
      <div>
        <input
          maxLength={160}
          aria-label="Voice DJ request"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={recording ? 'Listening…' : 'What do you feel like hearing?'}
        />
        <button
          type="button"
          title="Dictate using your browser’s voice service"
          aria-label={recording ? 'Stop listening' : 'Dictate a request'}
          aria-pressed={recording}
          onClick={listen}
        >
          {recording ? <Square size={18} /> : <Mic size={23} />}
        </button>
        <button aria-label="Open Voice DJ" disabled={recording}>
          <ArrowRight size={22} />
        </button>
      </div>
      {error && <small role="status">{error}</small>}
    </form>
  )
}

const formatTime = (value) =>
  value ? Math.floor(value / 60) + ':' + String(Math.floor(value) % 60).padStart(2, '0') : '–:––'

export function ListenerHome({
  introSwitch,
  user,
  songs,
  history,
  onPlay,
  liked,
  onLike,
  request,
  currentSong,
  isPlaying,
  onArtistClick,
  onRightClick,
}) {
  const recent = history.map((id) => songs.find((s) => s.id === id)).filter(Boolean)
  const picks = recent.length ? recent.slice(0, 5) : songs.slice(0, 5)
  const ranked = [...songs].sort((a, b) => b.plays - a.plays)
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'
  const active = (s) => currentSong?.id === s.id && isPlaying
  return (
    <div className="studio-home">
      <section className="dj-hero">
        <RubyLoop />
        <div className="dj-greeting">
          <span>
            <AudioLines size={26} />
            Voice DJ
            {introSwitch}
          </span>
          <h1>
            Good {greeting}, <em>{user.username?.trim().split(/\s+/)[0]}.</em>
          </h1>
          <DJRequest onRequest={request} />
        </div>
      </section>
      {!songs.length ? (
        <p role="status">No releases yet. Check back soon.</p>
      ) : (
        <>
          <h2>{recent.length ? 'Recently played' : 'Start listening'}</h2>
          <div className="record-row">
            {picks.map((s) => (
              <article key={s.id}>
                <button
                  className="record-start"
                  onClick={() => onPlay(s)}
                  onContextMenu={(e) => onRightClick(e, s)}
                  aria-label={(active(s) ? 'Pause ' : 'Play ') + s.title}
                >
                  <Cover item={s} />
                  <span className="record-icon">{active(s) ? <Pause /> : <Play />}</span>
                  <strong>{s.title}</strong>
                </button>
                <button className="record-artist" onClick={() => onArtistClick(s.artist?.username)}>
                  {s.artist?.username}
                </button>
              </article>
            ))}
          </div>
          <h2>Top charts</h2>
          <ol className="studio-charts">
            {ranked.slice(0, 4).map((s, i) => (
              <li key={s.id}>
                <button
                  className="chart-play"
                  onClick={() => onPlay(s, ranked)}
                  onContextMenu={(e) => onRightClick(e, s)}
                  title={(active(s) ? 'Pause ' : 'Play ') + s.title}
                >
                  <span>{active(s) ? <AudioLines size={19} /> : i + 1}</span>
                  <Cover item={s} />
                  <span>
                    <strong>{s.title}</strong>
                    <small>{s.artist?.username}</small>
                  </span>
                  <span className="action-name">{active(s) ? 'Pause' : 'Play'}</span>
                </button>
                <button
                  className="chart-heart"
                  aria-label={'Like ' + s.title}
                  aria-pressed={liked.includes(s.id)}
                  onClick={() => onLike(s.id)}
                >
                  <Heart size={21} />
                </button>
                <time>{formatTime(s.duration)}</time>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}
