import { BASE } from '../config'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'


export default function SubscriptionSuccess() {
  const navigate = useNavigate()
  const [status, setStatus] = useState(() => new URLSearchParams(window.location.search).get('session_id') ? 'loading' : 'error') // loading | done | error

  useEffect(() => {
    const sessionId = new URLSearchParams(window.location.search).get('session_id')
    const token     = localStorage.getItem('token')

    if (!token)     { navigate('/login'); return }
    if (!sessionId) return
    let retries = 0
    let timer
    const controller = new AbortController()

    async function confirmPayment() {
      try {
        // Call verify-session — this directly checks Stripe and updates the DB.
        // This is the fix: we don't rely on the webhook timing anymore.
        const res = await fetch(`${BASE}/api/stripe/verify-session`, {
          method: 'POST', signal: controller.signal,
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ sessionId }),
        })

        const data = await res.json()

        if (res.ok && data.status === 'premium') {
          // Sync localStorage so the dashboard shows Premium immediately
          const stored = JSON.parse(localStorage.getItem('user') || '{}')
          localStorage.setItem('user', JSON.stringify({
            ...stored,
            subscriptionStatus: 'premium',
            subscriptionEndsAt: data.endsAt,
          }))
          setStatus('done')
          // Navigate with state so dashboard opens subscription tab
          timer = setTimeout(() => navigate('/home', { state: { upgraded: true }, replace: true }), 2500)
        } else if (data.status === 'pending' && retries++ < 3) {
          // Payment pending (very rare) — retry once after 3s
          timer = setTimeout(confirmPayment, 3000)
        } else {
          setStatus('error')
        }
      } catch (err) {
        if (controller.signal.aborted) return
        console.error('verify-session error:', err)
        setStatus('error')
      }
    }

    confirmPayment()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [navigate])

  return (
    <div style={{
      minHeight: '100vh', background: '#0a0a0a',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: "'Outfit', sans-serif",
    }}>
      <div style={{
        background: '#111',
        border: `1px solid ${status === 'done' ? 'rgba(255,204,68,0.35)' : status === 'error' ? 'rgba(255,107,107,0.25)' : 'rgba(80,200,120,0.25)'}`,
        borderRadius: 20, padding: '48px 40px', maxWidth: 440, width: '100%',
        textAlign: 'center', display: 'flex', flexDirection: 'column',
        alignItems: 'center', gap: 16, transition: 'border-color 0.4s',
      }}>

        {status === 'loading' && (
          <>
            <div style={{ fontSize: 48 }}>⏳</div>
            <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 32, color: '#fff', letterSpacing: 1 }}>
              Confirming Payment...
            </div>
            <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 14, lineHeight: 1.6 }}>
              Verifying your payment with Stripe. This takes just a second.
            </p>
            {/* Animated bar */}
            <div style={{ width: '100%', height: 3, background: 'rgba(255,255,255,0.06)', borderRadius: 99, overflow: 'hidden', marginTop: 8 }}>
              <div style={{ height: '100%', width: '60%', background: 'linear-gradient(90deg,#f5a623,#ffcc44)', borderRadius: 99, animation: 'pulse 1.5s ease-in-out infinite' }} />
            </div>
          </>
        )}

        {status === 'done' && (
          <>
            <div style={{ fontSize: 56 }}>👑</div>
            <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 36, color: '#ffcc44', letterSpacing: 1 }}>
              Welcome to Premium!
            </div>
            <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14, lineHeight: 1.6 }}>
              Your subscription is now active. Enjoy unlimited plays, mood queues, and Voice DJ.
            </p>
            <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: 12 }}>Redirecting you back in a moment...</p>
          </>
        )}

        {status === 'error' && (
          <>
            <div style={{ fontSize: 48 }}>⚠️</div>
            <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 32, color: '#ff6b6b', letterSpacing: 1 }}>
              Verification Failed
            </div>
            <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 14, lineHeight: 1.6 }}>
              If your card was charged, your Premium will activate within a few minutes. Check the Subscription page on your dashboard.
            </p>
            <button onClick={() => navigate('/home', { replace: true })} style={{
              marginTop: 8, padding: '12px 32px',
              background: 'linear-gradient(135deg,#c0392b,#e74c3c)',
              color: '#fff', border: 'none', borderRadius: 50,
              cursor: 'pointer', fontSize: 14, fontFamily: "'Outfit',sans-serif",
            }}>
              Go to Dashboard
            </button>
          </>
        )}
      </div>

      <style>{`
        @keyframes pulse {
          0%,100% { opacity:1; transform:scaleX(1); }
          50%      { opacity:0.7; transform:scaleX(1.1); }
        }
      `}</style>
    </div>
  )
}