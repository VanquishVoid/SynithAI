import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

const BASE = 'http://localhost:5000'

const MAX_ATTEMPTS  = 10
const POLL_INTERVAL = 2000

export default function SubscriptionSuccess() {
  const navigate = useNavigate()
  const [status, setStatus]     = useState('loading')
  const [attempt, setAttempt]   = useState(0)
  const [dotCount, setDotCount] = useState(1)

  // Animated dots
  useEffect(() => {
    if (status !== 'loading') return
    const id = setInterval(() => setDotCount(d => (d % 3) + 1), 600)
    return () => clearInterval(id)
  }, [status])

  useEffect(() => {
    let cancelled = false

            async function pollForPremium() {
        const token = localStorage.getItem('token');
        // Get the session_id from the browser URL
        const queryParams = new URLSearchParams(window.location.search);
        const sessionId = queryParams.get('session_id');

        if (!token) { navigate('/login'); return; }

        for (let i = 0; i < MAX_ATTEMPTS; i++) {
            if (cancelled) return;

            // Small delay before first check, then poll
            await new Promise(r => setTimeout(r, i === 0 ? 1000 : POLL_INTERVAL));
            setAttempt(i + 1);

            try {
            // Send the sessionId as a query param!
            const res = await fetch(`${BASE}/api/stripe/status?session_id=${sessionId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (!res.ok) continue;

            const data = await res.json();

            if (data.status === 'premium') {
                const stored = JSON.parse(localStorage.getItem('user') || '{}');
                localStorage.setItem('user', JSON.stringify({
                ...stored,
                subscriptionStatus: 'premium',
                subscriptionEndsAt: data.endsAt,
                }));

                if (!cancelled) {
                setStatus('done');
                setTimeout(() => {
                    if (!cancelled) navigate('/home', { replace: true });
                }, 2000);
                }
                return;
            }
            } catch (e) {
            console.error("Polling error", e);
            }
        }
        if (!cancelled) setStatus('timeout');
        }
    pollForPremium()
    return () => { cancelled = true }
  }, [navigate])

  const dots = '.'.repeat(dotCount)

  return (
    <div style={{
      minHeight: '100vh',
      background: '#0a0a0a',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: "'Outfit', sans-serif",
    }}>
      <div style={{
        background: '#111',
        border: `1px solid ${
          status === 'done'    ? 'rgba(255,204,68,0.35)' :
          status === 'error'   ? 'rgba(255,107,107,0.25)' :
          status === 'timeout' ? 'rgba(255,204,68,0.2)' :
          'rgba(80,200,120,0.25)'
        }`,
        borderRadius: 20,
        padding: '48px 40px',
        maxWidth: 440,
        width: '100%',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 16,
        transition: 'border-color 0.4s ease',
      }}>

        {/* LOADING */}
        {status === 'loading' && (
          <>
            <div style={{ fontSize: 48 }}>⏳</div>
            <div style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 32, color: '#fff', letterSpacing: 1 }}>
              Confirming{dots}
            </div>
            <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 14, lineHeight: 1.6 }}>
              Verifying your payment with Stripe.
              <br />
              <span style={{ color: 'rgba(255,255,255,0.25)', fontSize: 12 }}>
                Attempt {attempt}/{MAX_ATTEMPTS} — this usually takes a few seconds.
              </span>
            </p>
            <div style={{ width: '100%', height: 3, background: 'rgba(255,255,255,0.06)', borderRadius: 99, overflow: 'hidden', marginTop: 8 }}>
              <div style={{
                height: '100%',
                width: `${(attempt / MAX_ATTEMPTS) * 100}%`,
                background: 'linear-gradient(90deg, #f5a623, #ffcc44)',
                borderRadius: 99,
                transition: 'width 0.4s ease',
              }} />
            </div>
          </>
        )}

        {/* SUCCESS */}
        {status === 'done' && (
          <>
            <div style={{ fontSize: 56, animation: 'pop 0.4s ease' }}>👑</div>
            <div style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 36, color: '#ffcc44', letterSpacing: 1 }}>
              Welcome to Premium!
            </div>
            <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14, lineHeight: 1.6 }}>
              Your subscription is active. Enjoy high-quality audio,
              no ads, and early access to new releases.
            </p>
            <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: 12 }}>
              Redirecting you back in a moment...
            </p>
          </>
        )}

        {/* TIMEOUT */}
        {status === 'timeout' && (
          <>
            <div style={{ fontSize: 48 }}>⏰</div>
            <div style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 30, color: '#ffcc44', letterSpacing: 1 }}>
              Taking Longer Than Usual
            </div>
            <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: 14, lineHeight: 1.7 }}>
              Your payment was received but the upgrade is still processing.
              Wait a minute then check your subscription status on the dashboard.
            </p>
            <p style={{ color: 'rgba(255,255,255,0.25)', fontSize: 12 }}>
              If it doesn't update in 5 minutes, contact support.
            </p>
            <button onClick={() => navigate('/home', { replace: true })} style={btnStyle('#f5a623')}>
              Go to Dashboard
            </button>
          </>
        )}

        {/* ERROR */}
        {status === 'error' && (
          <>
            <div style={{ fontSize: 48 }}>⚠️</div>
            <div style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 32, color: '#ff6b6b', letterSpacing: 1 }}>
              Something Went Wrong
            </div>
            <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 14, lineHeight: 1.6 }}>
              We couldn't verify your payment status. If your card was charged,
              your Premium will activate shortly. Check your subscription page.
            </p>
            <button onClick={() => navigate('/home', { replace: true })} style={btnStyle('#e74c3c')}>
              Go to Dashboard
            </button>
          </>
        )}
      </div>

      <style>{`
        @keyframes pop {
          0%   { transform: scale(0.5); opacity: 0; }
          70%  { transform: scale(1.15); }
          100% { transform: scale(1);   opacity: 1; }
        }
      `}</style>
    </div>
  )
}

function btnStyle(color) {
  return {
    marginTop: 8,
    padding: '12px 32px',
    background: color,
    color: color === '#f5a623' ? '#0a0a0a' : '#fff',
    border: 'none',
    borderRadius: 50,
    cursor: 'pointer',
    fontSize: 14,
    fontWeight: 600,
    fontFamily: "'Outfit', sans-serif",
  }
}