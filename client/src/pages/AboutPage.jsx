import { useNavigate } from 'react-router-dom'
import Navbar from './Navbar'
import '../styles/LandingPage.css'

const STATS = [
  { num: '12M+',  label: 'Songs Available'  },
  { num: '800K+', label: 'Active Listeners'  },
  { num: '25K+',  label: 'Artists Onboard'  },
  { num: '99.9%', label: 'Uptime'            },
]

const VALUES = [
  { icon: '🎵', title: 'Music First',      desc: 'Every decision we make is guided by what creates the best listening experience.' },
  { icon: '🤖', title: 'AI-Powered',       desc: 'Our recommendation engine learns your taste and evolves with you over time.'      },
  { icon: '🌍', title: 'Artist-Friendly',  desc: 'We believe artists deserve fair pay and real visibility. Period.'                 },
  { icon: '🔐', title: 'Privacy Respect',  desc: 'Your listening data is yours. We never sell it. We never will.'                  },
]

const TEAM = [
  { name: 'Alyx Reyes',  role: 'Founder & CEO',    emoji: '🎧' },
  { name: 'Marcus Tan',  role: 'Head of AI',        emoji: '🤖' },
  { name: 'Pia Santos',  role: 'Lead Designer',     emoji: '🎨' },
  { name: 'Leon Cruz',   role: 'Engineering Lead',  emoji: '⚙️' },
]

export default function AboutPage() {
  const navigate = useNavigate()

  return (
    <>
      <div className="hero-bg" />
      <Navbar />

      <main className="ip-root">

        {/* ── PAGE HERO ── */}
        <section className="ip-hero">
          <div className="ip-hero__inner">
            <span className="ip-eyebrow">&nbsp; Our Story &nbsp;</span>
            <h1 className="ip-heading">Built for <span className="ip-heading--accent">Music Lovers</span></h1>
            <p className="ip-lead">Synith AI was born from a simple belief — everyone deserves a music experience that truly understands them.</p>
          </div>
        </section>

        <div className="ip-divider" />

        {/* ── STATS ── */}
        <section className="ip-section">
          <div className="ip-stats-bar">
            {STATS.map((s, i) => (
              <div className="ip-stats-bar__item" key={i}>
                <span className="ip-stats-bar__num">{s.num}</span>
                <span className="ip-stats-bar__label">{s.label}</span>
              </div>
            ))}
          </div>
        </section>

        <div className="ip-divider" />

        {/* ── MISSION QUOTE ── */}
        <section className="ip-section ip-section--narrow ip-section--center">
          <div className="ip-quote">
            <div className="ip-quote__mark">"</div>
            <p className="ip-quote__text">
              We're not just building a streaming platform. We're building a music universe
              that grows with you — powered by AI that actually listens.
            </p>
          </div>
        </section>

        <div className="ip-divider" />

        {/* ── VALUES ── */}
        <section className="ip-section">
          <header className="ip-section__hd">
            <h2 className="ip-section__title">What We Stand For</h2>
          </header>
          <div className="ip-values-grid">
            {VALUES.map((v, i) => (
              <div className="ip-value-card" key={i}>
                <span className="ip-value-card__icon">{v.icon}</span>
                <h3 className="ip-value-card__title">{v.title}</h3>
                <p className="ip-value-card__desc">{v.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="ip-divider" />

        {/* ── TEAM ── */}
        <section className="ip-section">
          <header className="ip-section__hd">
            <h2 className="ip-section__title">The Team</h2>
            <span className="ip-section__meta">{TEAM.length} members</span>
          </header>
          <div className="ip-team-grid">
            {TEAM.map((m, i) => (
              <div className="ip-team-card" key={i}>
                <div className="ip-team-card__avatar">{m.emoji}</div>
                <h3 className="ip-team-card__name">{m.name}</h3>
                <p className="ip-team-card__role">{m.role}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── CTA ── */}
        <section className="ip-cta-block">
          <div className="ip-cta-block__inner">
            <h2 className="ip-cta-block__title">Ready to join the universe?</h2>
            <p className="ip-cta-block__sub">Thousands of listeners are already discovering music they love. Start yours today.</p>
            <button className="btn-primary" onClick={() => navigate('/Register')}>▶ Try Synith AI Free</button>
          </div>
        </section>

      </main>
    </>
  )
}