import { BASE } from '../config'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import '../styles/Auth.css'

export default function ResetPassword() {
  const navigate = useNavigate()
  const { token } = useParams()

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setMessage('')
    setError('')

    if (newPassword !== confirmPassword) {
      return setError('Passwords do not match.')
    }
    if (newPassword.length < 6) {
      return setError('Password must be at least 6 characters.')
    }

    setLoading(true)

    try {
      const res = await fetch(`${BASE}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword })
      })
      const data = await res.json()

      if (res.ok) {
        setMessage('Password reset successfully! Redirecting to login...')
        setNewPassword('')
        setConfirmPassword('')
        setTimeout(() => navigate('/login'), 3000)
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

        <h1 className="auth-title">Reset Password</h1>
        <p className="auth-subtitle">Choose a strong new password for your account.</p>

        {error && <div className="auth-error">{error}</div>}
        {message && <div className="auth-success">{message}</div>}

        {!message && (
          <form onSubmit={handleSubmit} className="auth-form">
            <div className="field-group">
              <label>New Password</label>
              <div className="input-wrap">
                <span className="input-icon">🔒</span>
                <input
                  type="password"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  required
                />
              </div>
            </div>

            <div className="field-group">
              <label>Confirm New Password</label>
              <div className="input-wrap">
                <span className="input-icon">🔒</span>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="Repeat your new password"
                  required
                />
              </div>
            </div>

            <button type="submit" className="auth-btn" disabled={loading}>
              {loading ? <span className="btn-spinner" /> : 'Reset Password'}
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
