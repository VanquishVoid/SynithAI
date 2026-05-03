import { useNavigate } from 'react-router-dom'
import Navbar from './Navbar'
import '../styles/LandingPage.css'

const CATEGORIES = [
  { icon: '🔥', label: 'Trending Now',      count: '1.2k tracks' },
  { icon: '🌙', label: 'Late Night R&B',    count: '840 tracks'  },
  { icon: '⚡', label: 'Hip Hop Bangers',   count: '2.3k tracks' },
  { icon: '🌿', label: 'Lo-Fi Focus',       count: '670 tracks'  },
  { icon: '🎸', label: 'Indie Picks',       count: '980 tracks'  },
  { icon: '🌸', label: 'K-Pop Charts',      count: '1.5k tracks' },
  { icon: '🎹', label: 'Acoustic Sessions', count: '430 tracks'  },
  { icon: '✨', label: 'New Releases',      count: '3.1k tracks' },
]

const FEATURED = [
  { title: 'Top Hits 2025',      desc: 'The biggest songs of the year, curated for you.',         tag: 'POPULAR' },
  { title: 'Chill Vibes',        desc: 'Soft beats to wind down and relax anytime.',               tag: 'CHILL'   },
  { title: 'AI Picks For You',   desc: 'Smart recommendations based on your listening habits.',    tag: 'AI'      },
]

export default function DiscoverPage() {
  const navigate = useNavigate()

  return (
    <>
      <div className="hero-bg" />
      <Navbar />

      <main className="ip-root">

        {/* ── PAGE HERO ── */}
        <section className="ip-hero">
          <div className="ip-hero__inner">
            <span className="ip-eyebrow">&nbsp; Browse Everything &nbsp;</span>
            <h1 className="ip-heading">Discover <span className="ip-heading--accent">Music</span></h1>
            <p className="ip-lead">Explore curated genres, trending playlists, and AI-powered picks made just for you.</p>

            {/* Search */}
            <div className="ip-search">
              <span className="ip-search__icon">🔍</span>
              <input className="ip-search__input" type="text" placeholder="Search songs, artists, or moods…" />
              <button className="btn-primary ip-search__btn" onClick={() => navigate('/Register')}>Search</button>
            </div>
          </div>
        </section>

        {/* ── DIVIDER ── */}
        <div className="ip-divider" />

        {/* ── FEATURED ── */}
        <section className="ip-section">
          <header className="ip-section__hd">
            <h2 className="ip-section__title">Featured Playlists</h2>
            <span className="ip-section__meta">{FEATURED.length} playlists</span>
          </header>
          <div className="ip-featured-grid">
            {FEATURED.map((item, i) => (
              <div className="ip-feat-card" key={i} onClick={() => navigate('/Register')}>
                <div className="ip-feat-card__art">
                  <span className="ip-feat-card__play">▶</span>
                  <span className="ip-feat-card__tag">{item.tag}</span>
                </div>
                <div className="ip-feat-card__body">
                  <h3 className="ip-feat-card__title">{item.title}</h3>
                  <p className="ip-feat-card__desc">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── CATEGORIES ── */}
        <section className="ip-section">
          <header className="ip-section__hd">
            <h2 className="ip-section__title">Browse by Category</h2>
            <span className="ip-section__meta">{CATEGORIES.length} genres</span>
          </header>
          <div className="ip-cat-grid">
            {CATEGORIES.map((cat, i) => (
              <div className="ip-cat-card" key={i} onClick={() => navigate('/Register')}>
                <span className="ip-cat-card__icon">{cat.icon}</span>
                <span className="ip-cat-card__label">{cat.label}</span>
                <span className="ip-cat-card__count">{cat.count}</span>
              </div>
            ))}
          </div>
        </section>

      </main>
    </>
  )
}