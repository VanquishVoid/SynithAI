import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ShieldCheck, X } from 'lucide-react'
import { BASE } from '../config'
import '../styles/GoogleListener.css'

let sdk
function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id)
  if (!sdk) sdk = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => resolve(window.google.accounts.id)
    script.onerror = () => { sdk = null; reject(new Error('Google did not load.')) }
    document.head.appendChild(script)
  })
  return sdk
}

function GoogleDialog({ close, onSession }) {
  const dialog = useRef(null)
  const target = useRef(null)
  const controller = useRef(null)
  const [status, setStatus] = useState('Loading Google sign-in…')
  const [credential, setCredential] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = useCallback(async (token, password, signal) => {
    setBusy(true)
    setStatus('Checking your account…')
    try {
      const res = await fetch(BASE + '/api/auth/google', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: token, password }), signal
      })
      const data = await res.json()
      if (signal.aborted) return
      if (res.ok) return onSession(data)
      if (data.code === 'LINK_REQUIRED') setCredential(token)
      setStatus(data.message || 'Please try again.')
    } catch {
      if (!signal.aborted) setStatus('Could not connect. Please try again.')
    } finally {
      if (!signal.aborted) setBusy(false)
    }
  }, [onSession])

  useEffect(() => {
    const modal = dialog.current
    modal.showModal()
    const request = new AbortController()
    controller.current = request
    const { signal } = request

    async function setup() {
      const res = await fetch(BASE + '/api/auth/google/config', { signal })
      if (!res.ok) throw new Error()
      const { clientId } = await res.json()
      if (!clientId) {
        setStatus('Google sign-in isn’t configured yet. Use email and password for now.')
        return
      }
      const googleId = await loadGoogle()
      if (signal.aborted) return
      googleId.initialize({
        client_id: clientId,
        auto_select: false,
        ux_mode: 'popup',
        callback: ({ credential }) => {
          if (!signal.aborted && credential) submit(credential, undefined, signal)
        }
      })
      googleId.renderButton(target.current, {
        theme: 'outline', type: 'standard', size: 'large', text: 'continue_with',
        shape: 'pill', width: Math.min(360, target.current.clientWidth)
      })
      setStatus('')
    }
    setup().catch(() => {
      if (!signal.aborted) setStatus('Google sign-in is unavailable. Try again or use email and password.')
    })
    return () => {
      request.abort()
      modal.close()
    }
  }, [submit])

  return (
    <dialog className="google-dialog" aria-labelledby="google-title" ref={dialog} onCancel={close}>
      <button type="button" className="google-close" aria-label="Close Google sign-in" onClick={close}><X size={21}/></button>
      <div className="google-aura"><img src="/synith-mark.svg" alt="" /></div>
      <h2 id="google-title">{credential ? 'Link your account' : 'Connect with Google'}</h2>
      {!credential && <p>Choose your account on Google. Synith AI uses your name and verified email to sign you in or create a listener account.</p>}
      <div className="google-privacy"><ShieldCheck size={18} />No access to your inbox or contacts</div>
      <div ref={target} className="google-target" hidden={!!credential || busy} />
      {status && <p role="status">{status}</p>}
      {credential && <form onSubmit={event => {
        event.preventDefault()
        submit(credential, event.currentTarget.elements.password.value, controller.current.signal)
      }}>
        <label htmlFor="link-password">Synith AI password</label>
        <input type="password" required id="link-password" name="password" autoComplete="current-password" />
        <button className="orbit-submit" disabled={busy}>Link and sign in</button>
      </form>}
      <button type="button" className="google-cancel" onClick={close}>Back to email sign-in</button>
    </dialog>
  )
}

export default function GoogleListener({ disabled, onSession }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="google-option">
      <button type="button" className="google-open" disabled={disabled} onClick={() => setOpen(true)}
        aria-haspopup="dialog">Continue with Google <ArrowUpRight size={18}/></button>
      <div className="google-divider">or use email</div>
      {open && <GoogleDialog close={() => setOpen(false)} onSession={onSession} />}
    </div>
  )
}
