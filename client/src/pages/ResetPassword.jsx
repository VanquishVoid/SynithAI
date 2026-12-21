import { BASE } from '../config'
import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import RecoveryPanel from './RecoveryPanel'
import { PasswordPair } from './AccountFields'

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
      } else {
        setError(data.message || 'An error occurred. Please try again.')
      }
    } catch {
      setError('Failed to connect to the server.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!message) return
    const timeout = setTimeout(() => navigate('/login', { replace: true }), 3000)
    return () => clearTimeout(timeout)
  }, [message, navigate])

  return (
    <RecoveryPanel reset message={message} loading={loading} onSubmit={handleSubmit}
      disabled={Boolean(confirmPassword && newPassword !== confirmPassword)} error={error}>
      <PasswordPair reset password={newPassword} confirm={confirmPassword}
        onPassword={setNewPassword} onConfirm={setConfirmPassword} />
    </RecoveryPanel>
  )
}
