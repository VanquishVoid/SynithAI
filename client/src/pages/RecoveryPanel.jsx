import { ArrowLeft, ArrowRight, Check, LockKeyhole, LockKeyholeOpen, Mail } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function RecoveryPanel({ reset, message, error, disabled, loading, onSubmit, children }) {
  const Icon = reset ? (message ? LockKeyholeOpen : LockKeyhole) : (message ? Check : Mail)
  return (
    <section className="orbit-login orbit-recovery" aria-labelledby="recovery-title">
      <Icon key={Icon.displayName} aria-hidden="true" className="halo-icon" strokeWidth={1} />
      <div className="orbit-content">
        <h1 id="recovery-title">
          {message ? (reset ? <>Password <em>updated.</em></> : <>Check your <em>inbox.</em></>)
            : (reset ? <>Reset <em>password.</em></> : <>Forgot <em>password?</em></>)}
        </h1>
        {message ? <p role="status">{message}</p> : <>
          <p>{reset ? 'Choose a new password for your account.' : 'Enter your account email and we’ll send you a reset link.'}</p>
          <form onSubmit={onSubmit}>
            {children}
            {error && <p role="alert">{error}</p>}
            <button className="orbit-submit" disabled={loading || disabled}>
              {loading ? 'Please wait…' : reset ? 'Update password' : 'Send reset link'} <ArrowRight size={22} />
            </button>
          </form>
          {reset && error && <footer><Link to="/forgot-password">Request a new link</Link></footer>}
        </>}
        <footer><Link to="/login"><ArrowLeft size={18} /> Back to sign in</Link></footer>
      </div>
    </section>
  )
}
