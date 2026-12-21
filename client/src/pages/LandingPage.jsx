import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { animate, stagger } from 'animejs'
import { mountGlass } from './rubyGlass'
import '../styles/RubyHero.css'
import '../styles/OrbitLogin.css'

const moods = ['Calm', 'Focus', 'Energy', 'Dreamy']

export default function LandingPage({ children, scene = 'home' }) {
  const [params] = useSearchParams()
  const artist = scene === 'register' && params.get('role') === 'artist'
  const login = Boolean(children)
  const [selected, select] = useState(1)
  const canvas = useRef(null)
  const glass = useRef(null)

  useEffect(() => {
    const scene = mountGlass(canvas.current)
    glass.current = scene
    const intro = !matchMedia('(prefers-reduced-motion: reduce)').matches &&
      animate('.ruby-intro', {
        opacity: [0, 1], y: [18, 0], delay: stagger(85),
        duration: 740, ease: 'outQuart'
      })
    return () => {
      if (intro) intro.revert()
      scene.dispose()
    }
  }, [])

  useEffect(() => {
    glass.current.setScene(scene, artist)
  }, [scene, artist])

  return (
    <main data-scene={scene} className={login ? 'ruby-page is-login' : 'ruby-page'}>
      <div className="ruby-hero">
        <nav aria-label="Main" className="ruby-nav">
          <Link to="/" className="ruby-brand">
            <img src="/synith-mark.svg" alt="" />Synith AI
          </Link>
          <div className="ruby-links" inert={login}>
            <Link to="/discover">Discover</Link>
            <Link to="/artists">For artists</Link>
            <Link to="/plans">Plans</Link>
          </div>
          <div className="ruby-account" inert={login}>
            <Link to="/login">Log in</Link>
            <Link to="/register">Sign up</Link>
          </div>
        </nav>
        <header inert={login}>
          <h1 className="ruby-intro">In your <em>element.</em></h1>
          <p className="ruby-intro">Pick a mood. Let Synith AI build the playlist.</p>
        </header>
        <div className="ruby-stage">
          <canvas ref={canvas} aria-hidden="true" />
          <Link inert={login} className="ruby-start ruby-intro" to="/register">
            <svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true">
              <path fill="currentColor" d="M2 1L17 10 2 19Z" />
            </svg>
            Start listening
          </Link>
        </div>
        <div inert={login} className="ruby-moods ruby-intro" role="group" aria-label="Choose a mood">
          {moods.map((name, i) => (
            <button key={name} aria-pressed={selected === i} onClick={() => {
              select(i)
              glass.current.setMood(i)
            }}>
              <span aria-hidden="true">0{i + 1}</span> {name}
            </button>
          ))}
        </div>
      </div>
      {children}
    </main>
  )
}
