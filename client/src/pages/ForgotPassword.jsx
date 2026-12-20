import useServices from '../useServices'
import { BASE } from '../config'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import '../styles/Auth.css'

export default function ForgotPassword() {
  const { services } = useServices()

  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setMessage('')
    setError('')
    setLoading(true)

    try {
      const res = await fetch(`${BASE}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      })
      const data = await res.json()
      if (res.ok) {
        setMessage(data.message)
      } else {
        setError(data.message || 'An error occurred. Please try again.')
      }
    } catch {
      setError('Failed to connect to the server.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-root">
      <div className="auth-bg">
        <div className="auth-orb orb1" />
        <div className="auth-orb orb2" />
        <div className="auth-orb orb3" />
        {['♪', '♫', '♩', '♬', '♭', '♮'].map((note, i) => (
          <span key={i} className={`auth-note note-${i}`}>{note}</span>
        ))}
      </div>

      <div className="auth-card">
        <Link to="/" className="auth-logo">
          <span className="logo-dot" />
          Synith <span>AI</span>
        </Link>

        <h1 className="auth-title">Forgot Password?</h1>
        <p className="auth-subtitle">Enter your email and we'll send you a reset link.</p>

        {services && !services.mail && <div role="status" className="auth-error">Password reset emails are temporarily unavailable.</div>}
          {error && <div className="auth-error">{error}</div>}
        {message && <div className="auth-success">{message}</div>}

        {!message && (
          <form onSubmit={handleSubmit} className="auth-form">
            <div className="field-group">
              <label>Email Address</label>
              <div className="input-wrap">
                <span className="input-icon">✉</span>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@email.com"
                  required
                />
              </div>
            </div>

            <button type="submit" className="auth-btn" disabled={loading || !services?.mail}>
              {loading ? <span className="btn-spinner" /> : 'Send Reset Link'}
            </button>
          </form>
        )}

        <p className="auth-switch" style={{ marginTop: message ? '1.5rem' : undefined }}>
          Remembered it?{' '}
          <Link to="/login">Back to Sign In</Link>
        </p>
      </div>
    </div>
  )
}
