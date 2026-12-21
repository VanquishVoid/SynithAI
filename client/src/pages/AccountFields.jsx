import { useState } from 'react'
import { Eye, EyeOff, Headphones, Mic2 } from 'lucide-react'

export function AccountRoles({ artist, onChange, disabled }) {
  return (
    <div className="orbit-roles" role="group" aria-label="Account type">
      <button type="button" aria-pressed={!artist} disabled={disabled} onClick={() => onChange(false)}>
        <Headphones size={17} />Listener
      </button>
      <button type="button" aria-pressed={artist} disabled={disabled} onClick={() => onChange(true)}>
        <Mic2 size={17} />Artist
      </button>
    </div>
  )
}

function Secret({ label, name, value, onChange, placeholder, invalid, hint }) {
  const [visible, setVisible] = useState(false)
  return (
    <>
      <label htmlFor={name}>{label}</label>
      <div className="orbit-password">
        <input id={name} name={name} type={visible ? 'text' : 'password'}
          value={value} onChange={e => onChange(e.target.value)}
          autoComplete="new-password" placeholder={placeholder} minLength={6}
          aria-invalid={invalid} aria-describedby={hint} required />
        <button type="button" aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
          onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>
    </>
  )
}

export function PasswordPair({ password, confirm, onPassword, onConfirm, reset }) {
  const mismatch = Boolean(confirm && confirm !== password)
  const short = Boolean(password && password.length < 6)
  const variety = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/].filter(re => re.test(password)).length
  const score = short ? 1 : password.length >= 14 && variety >= 3 ? 4
    : password.length >= 10 && variety >= 2 ? 3 : 2
  return (
    <>
      <Secret label={reset ? 'New password' : 'Password'} name="password"
        value={password} onChange={onPassword} placeholder="At least 6 characters"
        invalid={short} hint={password ? 'password-hint' : undefined} />
      {password && (
        <small className="orbit-meter" id="password-hint" aria-live="polite">
          <meter min="0" max="4" value={score} low="2" high="3" optimum="4" />
          {['', 'Use at least 6 characters', 'Weak', 'Fair', 'Strong'][score]}
        </small>
      )}
      <Secret label="Confirm password" name="confirmPassword" value={confirm}
        onChange={onConfirm} placeholder="Repeat password" invalid={mismatch}
        hint={confirm ? 'confirm-hint' : undefined} />
      {confirm && <small id="confirm-hint" aria-live="polite">
        {mismatch ? 'Passwords do not match.' : 'Passwords match.'}
      </small>}
    </>
  )
}
