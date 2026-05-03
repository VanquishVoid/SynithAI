import { useNavigate } from 'react-router-dom'

export default function SubscriptionCancel() {
  const navigate = useNavigate()
  return (
    <div style={{
      minHeight: '100vh', background: '#0a0a0a', display: 'flex',
      alignItems: 'center', justifyContent: 'center', fontFamily: "'Outfit', sans-serif",
    }}>
      <div style={{
        background: '#111', border: '1px solid rgba(231,76,60,0.2)',
        borderRadius: 20, padding: '48px 40px', maxWidth: 440, width: '100%',
        textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16,
      }}>
        <div style={{ fontSize: 48 }}>😔</div>
        <div style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 34, color: '#fff', letterSpacing: 1 }}>No worries!</div>
        <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 14, lineHeight: 1.7 }}>
          You didn't complete the checkout. You're still on the Free plan.<br/>
          You can upgrade anytime from your Subscription page.
        </p>
        <div style={{ display: 'flex', gap: 12, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            onClick={() => navigate('/home')}
            style={{ padding: '12px 28px', background: 'transparent', color: 'rgba(255,255,255,0.6)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: 50, cursor: 'pointer', fontSize: 14, fontFamily: "'Outfit', sans-serif" }}
          >
            Back to Dashboard
          </button>
          <button
            onClick={() => { navigate('/home'); setTimeout(() => window.dispatchEvent(new CustomEvent('openSubscription')), 100) }}
            style={{ padding: '12px 28px', background: 'linear-gradient(135deg,#c0392b,#e74c3c)', color: '#fff', border: 'none', borderRadius: 50, cursor: 'pointer', fontSize: 14, fontFamily: "'Outfit', sans-serif" }}
          >
            👑 Try Again
          </button>
        </div>
      </div>
    </div>
  )
}