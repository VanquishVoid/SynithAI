import { useNavigate } from 'react-router-dom'
import Navbar from './Navbar'
import '../styles/LandingPage.css'

const STATS = [
  { num: '100+',  label: 'Songs Available'  },
  { num: '100+', label: 'Active Listeners'  },
  { num: '3',  label: 'Artists Onboard'  },
  { num: '99.9%', label: 'Uptime'            },
]

const VALUES = [
  { icon: '🎵', title: 'Music First',      desc: 'Every decision we make is guided by what creates the best listening experience.' },
  { icon: '🤖', title: 'AI-Powered',       desc: 'Our recommendation engine learns your taste and evolves with you over time.'      },
  { icon: '🌍', title: 'Artist-Friendly',  desc: 'We believe artists deserve fair pay and real visibility. Period.'                 },
  { icon: '🔐', title: 'Privacy Respect',  desc: 'Your listening data is yours. We never sell it. We never will.'                  },
]

const TEAM = [
  { name: 'Juff Estremos',  role: 'Co-founder & CEO',    emoji: '👨🏻‍💼' },
  { name: 'Lurinylle Ardiente',  role: 'Co-founder & CTO',        emoji: '🤖' },
  { name: 'Louis Cabalan',  role: 'Co-founder & COO',     emoji: '💼' },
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