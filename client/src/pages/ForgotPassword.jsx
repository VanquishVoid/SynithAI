import useServices from '../useServices'
import { BASE } from '../config'
import { useState } from 'react'
import RecoveryPanel from './RecoveryPanel'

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
    <RecoveryPanel message={message} loading={loading} disabled={!services?.mail}
      onSubmit={handleSubmit} error={error}>
      <label htmlFor="recovery-email">Email address</label>
      <input id="recovery-email" type="email" autoComplete="email" placeholder="you@email.com"
        value={email} onChange={e => setEmail(e.target.value)} required />
      {services && !services.mail && <p role="alert">Password reset emails are temporarily unavailable.</p>}
    </RecoveryPanel>
  )
}
