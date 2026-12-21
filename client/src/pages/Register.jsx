import { BASE } from '../config'
import { useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { AccountRoles, PasswordPair } from './AccountFields'

export default function Register() {
  const [params, setParams] = useSearchParams()
  const artist = params.get('role') === 'artist'
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [created, setCreated] = useState(false)
  const login = artist ? '/login?role=artist' : '/login'

  async function handleSubmit(e) {
    e.preventDefault()
    if (password !== confirm) return setError('Passwords do not match.')
    const fields = new FormData(e.currentTarget)
    const username = fields.get('username').trim()
    if (!username) return setError('Enter a username.')
    setLoading(true)
    try {
      const res = await fetch(BASE + '/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email: fields.get('email').trim(), password, role: artist ? 'artist' : 'user' })
      })
      const data = await res.json()
      if (!res.ok) return setError(data.message || 'Registration failed.')
      setCreated(true)
      setPassword('')
      setConfirm('')
    } catch {
      setError('Cannot connect to the server. Please try again.')
    } finally { setLoading(false) }
  }

  return (
    <section className="orbit-login orbit-register" aria-labelledby="join-title">
      <div className="orbit-content">
        <div className="orbit-kicker">Registration</div>
        {created ? <>
          <h1 id="join-title">You’re <em>in.</em></h1>
          <p role="status">{artist ? 'Sign in to complete your artist application.' : 'Your account is ready. Sign in to start listening.'}</p>
          <Link className="orbit-submit" to={artist ? login + '&apply=1' : login}>Sign in <ArrowRight /></Link>
        </> : <>
          <h1 id="join-title">Join <em>Synith.</em></h1>
          <AccountRoles artist={artist} disabled={loading}
            onChange={value => setParams(value ? { role: 'artist' } : {}, { replace: true })} />
          {artist && <small>After signing in, submit your artist application for review.</small>}
          <form onSubmit={handleSubmit} onInput={() => setError('')}>
            <label htmlFor="username">Username</label>
            <input id="username" name="username" autoComplete="username" placeholder="Your username" required />
            <label htmlFor="email">Email address</label>
            <input id="email" name="email" type="email" autoComplete="email" placeholder="you@email.com" required />
            <PasswordPair password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} />
            {error && <p role="alert">{error}</p>}
            <button className="orbit-submit" disabled={loading || Boolean(confirm && password !== confirm)}>
              {loading ? 'Creating account…' : 'Create account'} <ArrowRight size={22} />
            </button>
          </form>
          <footer>Already have an account? <Link to={login}>Sign in</Link></footer>
        </>}
      </div>
    </section>
  )
}
