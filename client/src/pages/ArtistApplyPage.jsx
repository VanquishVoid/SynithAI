import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import '../styles/ArtistApply.css'

const GENRES = [
  'Pop','R&B / Soul','Hip Hop','Rock','Electronic / EDM','Jazz','Classical',
  'Indie','Lo-Fi','K-Pop','OPM / Filipino','Reggae','Folk / Acoustic','Others'
]

const STEPS = [
  { num: 1, label: 'Identity'  },
  { num: 2, label: 'Your Music' },
  { num: 3, label: 'Socials'  },
  { num: 4, label: 'Statement' },
]

const EMPTY = {
  realName:'', artistName:'', bio:'', genre:'', country:'',
  facebookUrl:'', youtubeUrl:'', soundcloudUrl:'', reason:''
}

export default function ArtistApplyPage() {
  const navigate = useNavigate()
  const [step, setStep]     = useState(1)
  const [form, setForm]     = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted]   = useState(false)
  const [serverMsg, setServerMsg]   = useState('')

  useEffect(() => {
    fetchPreviousApp()
  }, [])

  async function fetchPreviousApp() {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('http://localhost:5000/api/artist/apply/status', {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (res.ok) {
        const data = await res.json()
        if (data) {
          // Pre-fill form with old data so it's easier to fix/reapply
          setForm({
            realName:      data.realName      || '',
            artistName:    data.artistName    || '',
            bio:           data.bio           || '',
            genre:         data.genre         || '',
            country:       data.country       || '',
            facebookUrl:   data.facebookUrl   || '',
            youtubeUrl:    data.youtubeUrl    || '',
            soundcloudUrl: data.soundcloudUrl || '',
            reason:        data.reason        || ''
          })
        }
      }
    } catch (err) { console.error("Fetch previous app error:", err) }
  }

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }))

  function validate(s) {
    const e = {}
    if (s === 1) {
      if (!form.realName.trim())   e.realName   = 'Required'
      if (!form.artistName.trim()) e.artistName = 'Required'
    }
    if (s === 2) {
      if (!form.bio.trim())   e.bio   = 'Required'
      if (!form.genre)        e.genre = 'Select a genre'
    }
    if (s === 4) {
      if (form.reason.trim().length < 40) e.reason = 'Please write at least 40 characters'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function next() {
    if (validate(step)) setStep(s => s + 1)
  }

  function back() { setStep(s => s - 1) }

  async function handleSubmit() {
    if (!validate(4)) return
    setSubmitting(true)
    setServerMsg('')
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('http://localhost:5000/api/artist/apply', {
        method: 'POST',
        headers: { 'Content-Type':'application/json', Authorization:`Bearer ${token}` },
        body: JSON.stringify(form)
      })
      const data = await res.json()
      if (res.ok) {
        // Update stored user to reflect pending status
        const stored = JSON.parse(localStorage.getItem('user') || '{}')
        localStorage.setItem('user', JSON.stringify({ ...stored, role:'artist', artistStatus:'pending' }))
        setSubmitted(true)
      } else {
        setServerMsg(data.message || 'Submission failed.')
      }
    } catch {
      setServerMsg('Cannot reach server. Make sure the backend is running.')
    } finally {
      setSubmitting(false)
    }
  }

  // ─── SUCCESS SCREEN ───────────────────────────────────────
  if (submitted) {
    return (
      <div className="apply-page">
        <div className="apply-bg" />
        <div className="apply-success">
          <div className="success-icon">🎙</div>
          <h2>Application Submitted!</h2>
          <p>Your artist application is now under review. An admin will verify your information and get back to you soon.</p>
          <p className="success-sub">You'll see your status update on your dashboard.</p>
          <button className="apply-btn-primary" onClick={() => navigate('/artist')}>
            Go to Dashboard
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="apply-page">
      <div className="apply-bg" />

      <div className="apply-container">
        {/* Header */}
        <div className="apply-header">
          <Link to="/" className="apply-logo">Synith AI</Link>
          <h1 className="apply-title">
            {localStorage.getItem('user') && JSON.parse(localStorage.getItem('user')).artistStatus === 'rejected' 
              ? 'Update Your Application' 
              : 'Become an Artist'}
          </h1>
          <p className="apply-subtitle">
            {localStorage.getItem('user') && JSON.parse(localStorage.getItem('user')).artistStatus === 'rejected'
              ? 'Review your details, address the admin notes, and resubmit your application.'
              : 'Fill out this form so our team can verify your identity and musical background.'}
          </p>
        </div>

        {/* Step indicator */}
        <div className="apply-steps">
          {STEPS.map(s => (
            <div key={s.num} className={`step-item ${step === s.num ? 'active' : step > s.num ? 'done' : ''}`}>
              <div className="step-circle">
                {step > s.num ? '✓' : s.num}
              </div>
              <span className="step-label">{s.label}</span>
            </div>
          ))}
          <div className="step-line">
            <div className="step-line-fill" style={{ width: `${((step-1)/3)*100}%` }} />
          </div>
        </div>

        {/* Form card */}
        <div className="apply-card">

          {/* ── STEP 1: IDENTITY ── */}
          {step === 1 && (
            <div className="apply-step-content">
              <div className="step-heading">
                <span className="step-num">01</span>
                <div>
                  <h3>Your Identity</h3>
                  <p>Tell us who you are. This information is kept private and used only for verification.</p>
                </div>
              </div>

              <div className="apply-fields">
                <div className="apply-field">
                  <label>Legal / Real Name <span className="req">*</span></label>
                  <input
                    placeholder="e.g. Juan dela Cruz"
                    value={form.realName}
                    onChange={e => set('realName', e.target.value)}
                    className={errors.realName ? 'error' : ''}
                  />
                  {errors.realName && <span className="field-error">{errors.realName}</span>}
                </div>

                <div className="apply-field">
                  <label>Artist / Stage Name <span className="req">*</span></label>
                  <input
                    placeholder="The name your fans know you by"
                    value={form.artistName}
                    onChange={e => set('artistName', e.target.value)}
                    className={errors.artistName ? 'error' : ''}
                  />
                  {errors.artistName && <span className="field-error">{errors.artistName}</span>}
                </div>

                <div className="apply-field">
                  <label>Country / Region</label>
                  <input
                    placeholder="e.g. Philippines"
                    value={form.country}
                    onChange={e => set('country', e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 2: MUSIC ── */}
          {step === 2 && (
            <div className="apply-step-content">
              <div className="step-heading">
                <span className="step-num">02</span>
                <div>
                  <h3>Your Music</h3>
                  <p>Tell us about your sound and what genre best represents your music.</p>
                </div>
              </div>

              <div className="apply-fields">
                <div className="apply-field">
                  <label>Primary Genre <span className="req">*</span></label>
                  <div className="genre-grid">
                    {GENRES.map(g => (
                      <button
                        key={g}
                        type="button"
                        className={`genre-chip ${form.genre === g ? 'selected' : ''}`}
                        onClick={() => set('genre', g)}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                  {errors.genre && <span className="field-error">{errors.genre}</span>}
                </div>

                <div className="apply-field">
                  <label>Artist Bio <span className="req">*</span></label>
                  <textarea
                    placeholder="Describe your musical journey, influences, and what makes your sound unique..."
                    rows={5}
                    value={form.bio}
                    onChange={e => set('bio', e.target.value)}
                    className={errors.bio ? 'error' : ''}
                  />
                  {errors.bio && <span className="field-error">{errors.bio}</span>}
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 3: SOCIALS ── */}
          {step === 3 && (
            <div className="apply-step-content">
              <div className="step-heading">
                <span className="step-num">03</span>
                <div>
                  <h3>Social Profiles</h3>
                  <p>Optional but helpful for verification. At least one is recommended.</p>
                </div>
              </div>

              <div className="apply-fields">
                {[
                  { key:'facebookUrl',   icon:'f', label:'Facebook Page URL',    placeholder:'https://facebook.com/yourpage' },
                  { key:'youtubeUrl',    icon:'▶', label:'YouTube Channel URL',  placeholder:'https://youtube.com/@yourchannel' },
                  { key:'soundcloudUrl', icon:'☁', label:'SoundCloud Profile URL',placeholder:'https://soundcloud.com/yourprofile' },
                ].map(({ key, icon, label, placeholder }) => (
                  <div className="apply-field social-field" key={key}>
                    <label>{label}</label>
                    <div className="social-input-wrap">
                      <span className="social-icon">{icon}</span>
                      <input
                        placeholder={placeholder}
                        value={form[key]}
                        onChange={e => set(key, e.target.value)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── STEP 4: STATEMENT ── */}
          {step === 4 && (
            <div className="apply-step-content">
              <div className="step-heading">
                <span className="step-num">04</span>
                <div>
                  <h3>Artist Statement</h3>
                  <p>This is your chance to tell us why you want to join Synith AI.</p>
                </div>
              </div>

              <div className="apply-fields">
                <div className="apply-field">
                  <label>Why do you want to be on Synith AI? <span className="req">*</span></label>
                  <textarea
                    placeholder="Tell us your goals as an artist, what you plan to upload, and why you'd be a great addition to the platform..."
                    rows={7}
                    value={form.reason}
                    onChange={e => set('reason', e.target.value)}
                    className={errors.reason ? 'error' : ''}
                  />
                  <div className="char-count" style={{ color: form.reason.length >= 40 ? '#4cca7a' : 'var(--text-muted)' }}>
                    {form.reason.length} characters {form.reason.length < 40 && `(${40 - form.reason.length} more needed)`}
                  </div>
                  {errors.reason && <span className="field-error">{errors.reason}</span>}
                </div>

                {/* Summary */}
                <div className="apply-summary">
                  <div className="summary-title">Application Summary</div>
                  <div className="summary-row"><span>Artist Name</span><strong>{form.artistName || '—'}</strong></div>
                  <div className="summary-row"><span>Genre</span><strong>{form.genre || '—'}</strong></div>
                  <div className="summary-row"><span>Country</span><strong>{form.country || '—'}</strong></div>
                </div>
              </div>

              {serverMsg && (
                <div className="apply-error">{serverMsg}</div>
              )}
            </div>
          )}

          {/* Navigation */}
          <div className="apply-nav">
            {step > 1 && (
              <button className="apply-btn-ghost" onClick={back}>← Back</button>
            )}
            {step < 1 && <div />}

            {step < 4 ? (
              <button className="apply-btn-primary" onClick={next}>Continue →</button>
            ) : (
              <button className="apply-btn-primary" onClick={handleSubmit} disabled={submitting}>
                {submitting ? 'Submitting...' : '🎙 Submit Application'}
              </button>
            )}
          </div>
        </div>

        <p className="apply-footer-note">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  )
}