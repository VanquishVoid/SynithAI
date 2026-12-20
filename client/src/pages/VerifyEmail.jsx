import { BASE } from '../config'
import { useState, useEffect, useRef } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import '../styles/Auth.css'

export default function VerifyEmail() {
  const { token } = useParams()
  const navigate = useNavigate()
  const [status, setStatus] = useState('loading') // loading | success | error
  const [message, setMessage] = useState('')
  const hasFetched = useRef(false)

  useEffect(() => {
    if (hasFetched.current) return
    hasFetched.current = true

    async function verify() {
      try {
        const res = await fetch(`${BASE}/api/auth/verify-email`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token })
        })
        const data = await res.json()
        if (res.ok) {
          setStatus('success')
          setMessage(data.message)
          setTimeout(() => navigate('/login', { replace: true }), 3500)
        } else {
          setStatus('error')
          setMessage(data.message || 'Verification failed.')
        }
      } catch {
        setStatus('error')
        setMessage('Failed to connect to the server.')
      }
    }

    verify()
  }, [token, navigate])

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

      <div className="auth-card" style={{ textAlign: 'center' }}>
        <Link to="/" className="auth-logo" style={{ margin: '0 auto 2rem' }}>
          <span className="logo-dot" />
          Synith <span>AI</span>
        </Link>

        {status === 'loading' && (
          <>
            <h1 className="auth-title">Verifying...</h1>
            <p className="auth-subtitle">Please wait while we check your verification link.</p>
            <div className="btn-spinner" style={{ borderColor: 'rgba(255,255,255,0.1)', borderTopColor: '#e53935', width: 40, height: 40, margin: '2rem auto' }} />
          </>
        )}

        {status === 'success' && (
          <>
            <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🎉</div>
            <h1 className="auth-title">Email Verified!</h1>
            <p className="auth-subtitle">Thank you for verifying your email address.</p>
            <div className="auth-success">{message} Redirecting...</div>
          </>
        )}

        {status === 'error' && (
          <>
            <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>⚠️</div>
            <h1 className="auth-title">Verification Failed</h1>
            <p className="auth-subtitle">We couldn't verify your email address.</p>
            <div className="auth-error">{message}</div>
            <button className="auth-btn" onClick={() => navigate('/login')} style={{ marginTop: '2rem' }}>
              Continue
            </button>
          </>
        )}
      </div>
    </div>
  )
}
