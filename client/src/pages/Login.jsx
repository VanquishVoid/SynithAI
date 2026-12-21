import { lazy, Suspense } from 'react'
import useServices from '../useServices'
import { BASE } from '../config'
import { useCallback, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { AccountRoles } from './AccountFields'

const GoogleListener = lazy(() => import('./GoogleListener'))

export default function Login() {
  const { services } = useServices()
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [artist, setArtist] = useState(searchParams.get('role') === 'artist')
  const [visible, setVisible] = useState(false)
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [error, setError] = useState(searchParams.get('expired') === '1' ? 'Session expired. Please sign in again.' : '');
  const [success, setSuccess] = useState(searchParams.get("registered") === "true" ? "Account created! You can sign in now." : "");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError("");
    setSuccess("");
  };

  async function resend(event) {
    if (!event.currentTarget.form.elements.email.reportValidity()) return;
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/auth/resend-verification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: formData.email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Please try again later.");
      setSuccess(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const finishLogin = useCallback((data) => {
    // Save token + user info to localStorage
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));
    localStorage.setItem("role", data.user.role);

    // Redirect based on role
    const role = data.user.role;

    if (role === "admin") {
      navigate("/admin");
    } else if (role === "artist") {
      navigate(artist && searchParams.get('apply') === '1' ? '/artist/apply' : '/artist');
    } else {
      navigate("/home");
    }
  }, [artist, navigate, searchParams])

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Login failed.");
      }

      finishLogin(data)
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="orbit-login" aria-labelledby="orbit-title">
      <div className="orbit-content">
        <h1 id="orbit-title">Welcome <em>back.</em></h1>
        <p aria-live="polite">{artist ? 'Sign in to manage your music' : 'Sign in to continue listening'}</p>
        <AccountRoles artist={artist} onChange={setArtist} disabled={loading} />
        {!artist && <Suspense fallback={null}><GoogleListener disabled={loading} onSession={finishLogin} /></Suspense>}
        {success && <p role="status">{success}</p>}
        <form onSubmit={handleSubmit}>
          <label htmlFor="orbit-email">Email address</label>
          <input id="orbit-email" type="email" name="email" autoComplete="email"
            placeholder="you@email.com" value={formData.email} onChange={handleChange} required />
          <label htmlFor="orbit-password">Password</label>
          <div className="orbit-password">
            <input id="orbit-password" type={visible ? 'text' : 'password'} name="password"
              autoComplete="current-password" placeholder="Enter your password"
              value={formData.password} onChange={handleChange} required />
            <button type="button" aria-label={visible ? 'Hide password' : 'Show password'}
              onClick={() => setVisible(!visible)}>
              {visible ? <EyeOff size={21} /> : <Eye size={21} />}
            </button>
          </div>
          <div className="orbit-help">
            <Link to="/forgot-password">Forgot password?</Link>
            {services?.mail && <button type="button" disabled={loading} onClick={resend}>
              Resend verification email
            </button>}
          </div>
          {error && <p role="alert">{error}</p>}
          <button type="submit" disabled={loading} className="orbit-submit">
            {loading ? 'Please wait…' : 'Sign in'} <ArrowRight size={22} />
          </button>
        </form>
        <footer>Don’t have an account?{' '}
          <Link to={artist ? '/register?role=artist' : '/register'}>
            {artist ? 'Join as an artist' : 'Sign up free'}
          </Link>
        </footer>
      </div>
    </section>
  )
}
