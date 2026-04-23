import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../styles/LandingPage.css'

const TYPEWRITER_TEXTS = [
  'Listen to songs right now.',
  'Discover artists you\'ll love.',
  'Your mood, your playlist.',
  'AI-powered music, just for you.',
  'Stream. Vibe. Repeat.',
]

const MARQUEE_ITEMS = [
  'Trending Now', 'Top Hits 2025', 'Chill Vibes', 'New Releases',
  'Indie Picks', 'Hip Hop Bangers', 'K-Pop Charts', 'Acoustic Sessions',
  'Late Night R&B', 'Lo-Fi Focus',
]

const MUSIC_NOTES = ['♪', '♫', '♩', '♬']

// ─── Typewriter Hook ───────────────────────────────────────────
function useTypewriter(texts) {
  const [displayed, setDisplayed] = useState('')
  const stateRef = useRef({ textIdx: 0, charIdx: 0, deleting: false })

  useEffect(() => {
    let timeout

    function tick() {
      const { textIdx, charIdx, deleting } = stateRef.current
      const current = texts[textIdx]

      if (!deleting && charIdx <= current.length) {
        setDisplayed(current.slice(0, charIdx))
        stateRef.current.charIdx++
        timeout = setTimeout(tick, 55)
      } else if (!deleting && charIdx > current.length) {
        timeout = setTimeout(() => {
          stateRef.current.deleting = true
          tick()
        }, 1800)
      } else if (deleting && charIdx >= 0) {
        setDisplayed(current.slice(0, charIdx))
        stateRef.current.charIdx--
        timeout = setTimeout(tick, 28)
      } else {
        stateRef.current.deleting = false
        stateRef.current.charIdx = 0
        stateRef.current.textIdx = (textIdx + 1) % texts.length
        timeout = setTimeout(tick, 400)
      }
    }

    tick()
    return () => clearTimeout(timeout)
  }, [texts])

  return displayed
}

// ─── Main Component ────────────────────────────────────────────
export default function LandingPage() {
  const navigate = useNavigate()
  const typed = useTypewriter(TYPEWRITER_TEXTS)

  // Generate particles data once
  const particles = useRef(
    Array.from({ length: 22 }, (_, i) => ({
      id: i,
      size: Math.random() * 60 + 10,
      left: Math.random() * 100,
      duration: Math.random() * 12 + 8,
      delay: Math.random() * 10,
    }))
  ).current

  // Generate waveform bars data once
  const bars = useRef(
    Array.from({ length: 90 }, (_, i) => ({
      id: i,
      height: Math.random() * 55 + 10,
      duration: Math.random() * 0.8 + 0.4,
      delay: Math.random() * 1,
    }))
  ).current

  // Double marquee items for seamless loop
  const marqueeItems = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS, ...MARQUEE_ITEMS, ...MARQUEE_ITEMS]

  // Floating notes data
  const notes = [
    { id: 1, note: '♪', left: '15%', bottom: '20%', duration: '4s', delay: '0s' },
    { id: 2, note: '♫', left: '30%', bottom: '30%', duration: '5.5s', delay: '1.5s' },
    { id: 3, note: '♩', left: '70%', bottom: '15%', duration: '4.8s', delay: '0.8s' },
    { id: 4, note: '♬', left: '55%', bottom: '40%', duration: '6s', delay: '2.2s' },
  ]

  return (
    <>
      {/* Animated background */}
      <div className="hero-bg" />

      {/* Floating particles */}
      <div className="particles">
        {particles.map(p => (
          <div
            key={p.id}
            className="particle"
            style={{
              width: p.size,
              height: p.size,
              left: `${p.left}%`,
              animationDuration: `${p.duration}s`,
              animationDelay: `${p.delay}s`,
            }}
          />
        ))}
      </div>

      {/* Floating music notes */}
      {notes.map(n => (
        <div
          key={n.id}
          className="music-note"
          style={{
            left: n.left,
            bottom: n.bottom,
            animationDuration: n.duration,
            animationDelay: n.delay,
          }}
        >
          {n.note}
        </div>
      ))}

      {/* Bottom waveform decoration */}
      <div className="waveform">
        {bars.map(b => (
          <div
            key={b.id}
            className="bar"
            style={{
              height: b.height,
              animationDuration: `${b.duration}s`,
              animationDelay: `${b.delay}s`,
            }}
          />
        ))}
      </div>

      {/* Vinyl record decoration */}
      <div className="vinyl" />

      {/* ─── NAVBAR ─── */}
      <nav className="landing-nav">
        <span className="logo">Synith AI</span>
        <ul className="nav-links">
          <li><Link to="/login">Discover</Link></li>
          <li><Link to="/login">Artists</Link></li>
          <li><Link to="/login">Plans</Link></li>
          <li><Link to="/login">About</Link></li>
        </ul>
        <button className="nav-cta" onClick={() => navigate('/Login')}>
          Log In
        </button>
      </nav>

      {/* ─── HERO ─── */}
      <section className="hero">
        <div className="hero-eyebrow">Your personal music universe</div>

        <h1 className="hero-title">
          <span className="highlight">What music</span>
          <br />
          do you want to
          <br />
          listen today?
        </h1>

        <div className="hero-subtitle-wrap">
          <div className="hero-subtitle">
            <span>{typed}</span>
            <span className="cursor" />
          </div>
        </div>

        <div className="hero-actions">
          <button className="btn-primary" onClick={() => navigate('/Register')}>
            ▶ Try Now
          </button>
          <button className="btn-secondary" onClick={() => navigate('/Register')}>
            Explore Free
          </button>
        </div>

        {/* Scrolling marquee */}
        <div className="marquee-wrap">
          <div className="marquee-track">
            {marqueeItems.map((item, i) => (
              <div className="marquee-item" key={i}>
                <span className="marquee-dot" />
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}