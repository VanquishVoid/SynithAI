import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import '../styles/Auth.css'

export default function Register() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', email: '', password: '', confirmPassword: '' })
  const [isArtist, setIsArtist] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showWelcome, setShowWelcome] = useState(false)
  const [regData, setRegData] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.'); return
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.'); return
    }
    setLoading(true)
    try {
      const res = await fetch('http://localhost:5000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: form.username,
          email: form.email,
          password: form.password,
          role: isArtist ? 'artist' : 'user'
        })
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Registration failed.'); setLoading(false); return }

      setRegData(data)
      setShowWelcome(true)

      // Redirect after a short delay
      setTimeout(() => {
        if (!localStorage.getItem('token')) { // Only if not already set by button click
          localStorage.setItem('token', data.token)
          localStorage.setItem('user', JSON.stringify(data.user))
          if (isArtist) {
            navigate('/artist/apply')
          } else {
            navigate('/home')
          }
        }
      }, 3500)
    } catch {
      setError('Cannot connect to server. Make sure the backend is running.')
    } finally { setLoading(false) }
  }

  return (
    <div className="auth-root">
      <div className="auth-bg">
        <div className="auth-orb orb1"></div>
        <div className="auth-orb orb2"></div>
        <div className="auth-orb orb3"></div>
        {[...Array(6)].map((_, i) => (
          <div key={i} className={`auth-note note-${i}`}>♫</div>
        ))}
      </div>

      <div className="auth-card">
        <Link to="/" className="auth-logo">
          <div className="logo-dot"></div>
          Synith <span>AI</span>
        </Link>

        <h1 className="auth-title">Create Account</h1>
        <p className="auth-subtitle">Join and start listening today</p>

        {/* ── Role Toggle ── */}
        <div className="role-toggle-wrap">
          <button
            type="button"
            className={`role-toggle-btn ${!isArtist ? 'active' : ''}`}
            onClick={() => setIsArtist(false)}
          >
            🎧 Listener
          </button>
          <button
            type="button"
            className={`role-toggle-btn ${isArtist ? 'active' : ''}`}
            onClick={() => setIsArtist(true)}
          >
            🎤 Artist
          </button>
        </div>

        {/* Artist info hint */}
        {isArtist && (
          <div className="artist-hint">
            After registering, you'll fill out a short artist application form for admin review.
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="field-group">
            <label>Username</label>
            <div className="input-wrap">
              <span className="input-icon">👤</span>
              <input
                placeholder="yourname"
                value={form.username}
                onChange={e => setForm(p => ({ ...p, username: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="field-group">
            <label>Email Address</label>
            <div className="input-wrap">
              <span className="input-icon">✉️</span>
              <input
                type="email"
                placeholder="you@email.com"
                value={form.email}
                onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="field-group">
            <label>Password</label>
            <div className="input-wrap">
              <span className="input-icon">🔒</span>
              <input
                type="password"
                placeholder="Min. 6 characters"
                value={form.password}
                onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="field-group">
            <label>Confirm Password</label>
            <div className="input-wrap">
              <span className="input-icon">🛡️</span>
              <input
                type="password"
                placeholder="Repeat password"
                value={form.confirmPassword}
                onChange={e => setForm(p => ({ ...p, confirmPassword: e.target.value }))}
                required
              />
            </div>
          </div>

          {error && <div className="auth-error">{error}</div>}

          <button className="auth-btn" type="submit" disabled={loading}>
            {loading
              ? <span className="btn-spinner"></span>
              : isArtist ? '🎤 Register & Apply as Artist' : 'Create Account'
            }
          </button>
        </form>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>

      {/* ── Welcome Overlay ── */}
      {showWelcome && (
        <div className="welcome-overlay">
          <div className="welcome-content">
            <div className="welcome-icon">{isArtist ? '🎤' : '🎧'}</div>
            <h2 className="welcome-title">
              {isArtist ? `Welcome, ${form.username}!` : 'Welcome to Synith AI'}
            </h2>
            <p className="welcome-text">
              {isArtist 
                ? "You're one step away from sharing your music. Let's set up your artist profile."
                : "Your account has been created successfully. Ready to explore the future of music?"
              }
            </p>
            <div className="welcome-loader">
              <div className="loader-bar"></div>
            </div>
            <button 
              className="welcome-btn"
              onClick={() => {
                localStorage.setItem('token', regData.token)
                localStorage.setItem('user', JSON.stringify(regData.user))
                navigate(isArtist ? '/artist/apply' : '/home')
              }}
            >
              Get Started
            </button>
          </div>
        </div>
      )}
    </div>
  )
}