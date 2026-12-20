import useServices from '../useServices'
import { BASE } from '../config'
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import "../styles/Auth.css";

export default function Login() {
  const { services } = useServices()
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(searchParams.get("registered") === "true" ? "Account created! You can sign in now." : "");
  const [loading, setLoading] = useState(false);
  const [requiresVerification, setRequiresVerification] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError("");
    setRequiresVerification(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.requiresVerification) {
          setRequiresVerification(true);
        }
        throw new Error(data.message || "Login failed.");
      }

      // Save token + user info to localStorage
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      localStorage.setItem("role", data.user.role);

      // Redirect based on role
      const role = data.user.role;

      if (role === "admin") {
        navigate("/admin");
      } else if (role === "artist") {
        navigate("/artist");
      } else {
        navigate("/home");
      }

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="auth-root">
      <div className="auth-bg">
        <div className="auth-orb orb1" />
        <div className="auth-orb orb2" />
        <div className="auth-orb orb3" />
        {["♪", "♫", "♩", "♬", "♭", "♮"].map((note, i) => (
          <span key={i} className={`auth-note note-${i}`}>{note}</span>
        ))}
      </div>

      <div className="auth-card">
        <Link to="/" className="auth-logo">
          <span className="logo-dot" />
          Synith <span>AI</span>
        </Link>

        <h1 className="auth-title">Welcome Back</h1>
        <p className="auth-subtitle">Sign in to continue listening</p>

        {success && <div className="auth-success">{success}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="field-group">
            <label>Email Address</label>
            <div className="input-wrap">
              <span className="input-icon">✉</span>
              <input
                type="email"
                name="email"
                placeholder="you@email.com"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="field-group">
            <label>Password</label>
            <div className="input-wrap">
              <span className="input-icon">🔒</span>
              <input
                type="password"
                name="password"
                placeholder="Your password"
                value={formData.password}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="forgot-row">
            <Link to="/forgot-password" className="forgot-link">Forgot password?</Link>
          </div>

          {error && (
            <div className="auth-error" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <span>{error}</span>
              {requiresVerification && services && !services.mail && <p>Email delivery is temporarily unavailable.</p>}
              {requiresVerification && services?.mail && (
                <button 
                  type="button" 
                  onClick={async () => {
                    setLoading(true);
                    try {
                      const res = await fetch(`${BASE}/api/auth/resend-verification`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ email: formData.email }),
                      });
                      const data = await res.json();
                      if (res.ok) {
                        setSuccess(data.message);
                        setError("");
                        setRequiresVerification(false);
                      } else {
                        setError(data.message || "Failed to resend.");
                      }
                    } catch {
                      setError("Failed to connect.");
                    } finally {
                      setLoading(false);
                    }
                  }}
                  style={{
                    background: 'transparent',
                    border: '1px solid rgba(229,57,53,0.5)',
                    color: '#ff7b7b',
                    padding: '6px 12px',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    marginTop: '4px'
                  }}
                >
                  Resend Verification Email
                </button>
              )}
            </div>
          )}

          <button type="submit" className="auth-btn" disabled={loading}>
            {loading ? <span className="btn-spinner" /> : "Sign In"}
          </button>
        </form>

        <p className="auth-switch">
          Don't have an account?{" "}
          <Link to="/register">Sign up free</Link>
        </p>
      </div>
    </div>
  );
}