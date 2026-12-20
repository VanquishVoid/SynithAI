import { useEffect, useMemo, useRef, useState } from 'react'
import { BASE } from '../config'

const sources = { artist: 'Artist', 'lyrics.ovh': 'lyrics.ovh', lrclib: 'LRCLIB' }

function parseLines(text, duration) {
  const lines = []
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line || /^\[(ar|al|ti|by|length|offset|re|ve):/i.test(line)) continue
    const tags = line.match(/^(?:\[\d{1,3}:[0-5]\d(?:\.\d{1,3})?\])+/)?.[0]
    if (!tags) {
      lines.push({ time: null, text: line })
      continue
    }
    const words = line.slice(tags.length).trim()
    for (const match of tags.matchAll(/\[(\d+):([\d.]+)\]/g)) {
      const time = Number(match[1]) * 60 + Number(match[2])
      if (duration && time >= duration) continue
      lines.push({ time, text: words })
    }
  }
  if (lines.every(line => line.time !== null)) lines.sort((a,b) => a.time - b.time)
  return lines
}

// Read the audio clock directly. Only re-render when the active cue changes.
function useActiveLine(audioRef, lines) {
  const [active, setActive] = useState(-1)
  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !lines.some(line => line.time !== null)) return
    let frame, previous
    function update() {
      cancelAnimationFrame(frame)
      // A paused seek can settle a few microseconds short of its LRC timestamp.
      const now = Math.round(audio.currentTime * 1000) / 1000
      const index = lines.findLastIndex(line => line.time !== null && line.time <= now)
      if (index !== previous) {
        previous = index
        setActive(index)
      }
      if (!audio.paused && !audio.ended) frame = requestAnimationFrame(update)
    }
    const events = ['playing', 'seeking', 'seeked', 'pause', 'ended']
    for (const event of events) audio.addEventListener(event, update)
    frame = requestAnimationFrame(update)
    return () => {
      cancelAnimationFrame(frame)
      for (const event of events) audio.removeEventListener(event, update)
    }
  }, [audioRef, lines])
  return active
}

// The player keys this panel by song ID so old lyrics disappear immediately.
export default function LyricsPanel({ songId, audioRef, duration }) {
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const scroll = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(BASE + '/api/songs/lyrics?songId=' + encodeURIComponent(songId), {
          headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
          signal: controller.signal
        })
        const data = await response.json()
        if (!controller.signal.aborted) setResult(response.ok ? data : { error: true })
      } catch {
        if (!controller.signal.aborted) setResult({ error: true })
      }
    }
    // Skip transient tracks during rapid navigation and development remounts.
    const timer = setTimeout(load, 100)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [songId, attempt])

  const lines = useMemo(() => parseLines(result?.lyrics || '', duration), [result?.lyrics, duration])
  const active = useActiveLine(audioRef, lines)
  const timed = lines.some(line => line.time !== null && line.text)
  const [following, setFollowing] = useState(true)
  function jumpTo(time) {
    const audio = audioRef.current
    if (!audio || !Number.isFinite(audio.duration)) return
    setFollowing(true)
    audio.currentTime = time
  }

  useEffect(() => {
    const panel = scroll.current
    if (!panel || !following) return
    if (active < 0) {
      panel.scrollTop = 0
      return
    }
    const line = panel.querySelector('[aria-current="true"]')
    if (line && panel.scrollHeight > panel.clientHeight) {
      const offset = line.getBoundingClientRect().top - panel.getBoundingClientRect().top
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      panel.scrollBy({ top: offset - (panel.clientHeight - line.clientHeight) / 2, behavior: reduced ? 'instant' : 'smooth' })
    }
  }, [active, following])

  return (
    <div className="fs-lyrics-panel" aria-busy={!result}>
      <div className="fs-lyrics-header">
        <span className="fs-lyrics-title">🎤 Lyrics</span>
        <span className="fs-lyrics-loading" role="status">
          {result ? [timed && 'Synced', sources[result.source]].filter(Boolean).join(' · ') : 'Loading…'}
        </span>
        {timed && !following && (
          <button className="fs-follow" onClick={() => setFollowing(true)}>Follow</button>
        )}
      </div>
      {result?.partial && <div className="fs-lyrics-note">Partial recording{duration > 0 && ` · ${Math.floor(duration / 60)}:${String(Math.floor(duration % 60)).padStart(2, '0')} available`}</div>}
      {!result ? (
        <div className="fs-lyrics-loading-state" aria-hidden="true">
          {[70, 88, 64, 80, 55].map((width, i) => (
            <div key={width} className="fs-lyric-skeleton" style={{ width: width + '%', animationDelay: i * 0.1 + 's' }} />
          ))}
        </div>
      ) : lines.length ? (
        <div className="fs-lyrics-scroll" ref={scroll} tabIndex={0} aria-label="Song lyrics" role="region"
          onWheel={() => timed && setFollowing(false)}
          onTouchMove={() => timed && setFollowing(false)}
          onKeyDown={event => {
            if (timed && ['Tab', 'PageUp', 'PageDown', 'ArrowUp', 'ArrowDown'].includes(event.key)) setFollowing(false)
          }}>
          {lines.map((line, i) => {
            if (line.time === null) return <div key={i} className="fs-lyric-line">{line.text}</div>
            if (!line.text) return null
            return (
              <button key={i} type="button" className={'fs-lyric-line' + (i === active ? ' lyric-line-active' : '')}
                aria-current={i === active ? 'true' : undefined} onClick={() => jumpTo(line.time)}>
                {line.text}
              </button>
            )
          })}
        </div>
      ) : (
        <div className="fs-lyrics-unavail">
          <div role="status">{result.error ? 'Couldn’t load lyrics.' : 'Lyrics are unavailable in the player.'}</div>
          {result.geniusUrl && (
            <a className="btn btn-premium" href={result.geniusUrl} target="_blank" rel="noopener noreferrer">
              View on Genius ↗
            </a>
          )}
          <button className="btn btn-ghost" onClick={() => { setResult(null); setAttempt(n => n + 1) }}>
            ↻ Try Again
          </button>
        </div>
      )}
    </div>
  )
}
