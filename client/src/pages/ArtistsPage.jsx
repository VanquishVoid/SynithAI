import { useNavigate } from 'react-router-dom'
import Navbar from './Navbar'
import '../styles/LandingPage.css'

const ARTISTS = [
  { name: 'Nova Reign',       genre: 'Alternative R&B', listeners: '4.2M', verified: true  },
  { name: 'The Hollow Keys',  genre: 'Indie Rock',       listeners: '1.8M', verified: true  },
  { name: 'Elysia Park',      genre: 'K-Pop / Pop',      listeners: '9.1M', verified: true  },
  { name: 'Dusk Protocol',    genre: 'Electronic / Lo-Fi',listeners: '2.5M', verified: false },
  { name: 'Mara Voss',        genre: 'Acoustic Soul',    listeners: '870K', verified: true  },
  { name: 'Solstice',         genre: 'Hip Hop',          listeners: '6.3M', verified: true  },
]

const GENRES = ['All', 'R&B', 'Indie', 'Pop', 'Electronic', 'Hip Hop', 'Acoustic']

export default function ArtistsPage() {
  const navigate = useNavigate()

  return (
    <>
      <div className="hero-bg" />
      <Navbar />

      <main className="ip-root">

        {/* ── PAGE HERO ── */}
        <section className="ip-hero">
          <div className="ip-hero__inner">
            <span className="ip-eyebrow">&nbsp; Voices Behind the Music &nbsp;</span>
            <h1 className="ip-heading">Artists <span className="ip-heading--accent">You'll Love</span></h1>
            <p className="ip-lead">Follow your favorites, discover rising stars, and connect with the artists behind every beat.</p>
          </div>
        </section>

        <div className="ip-divider" />

        {/* ── GENRE FILTER ── */}
        <section className="ip-section">
          <div className="ip-filters">
            {GENRES.map((g, i) => (
              <button
                key={i}
                className={`ip-pill${i === 0 ? ' ip-pill--active' : ''}`}
                onClick={() => navigate('/Register')}
              >
                {g}
              </button>
            ))}
          </div>

          <header className="ip-section__hd">
            <h2 className="ip-section__title">Trending Artists</h2>
            <span className="ip-section__meta">{ARTISTS.length} artists</span>
          </header>

          <div className="ip-artist-grid">
            {ARTISTS.map((artist, i) => (
              <div className="ip-artist-card" key={i} onClick={() => navigate('/Register')}>
                <div className="ip-artist-card__avatar">
                  <span className="ip-artist-card__initials">
                    {artist.name.split(' ').map(w => w[0]).join('').slice(0, 2)}
                  </span>
                  {artist.verified && <span className="ip-artist-card__badge">✓</span>}
                </div>
                <div className="ip-artist-card__info">
                  <h3 className="ip-artist-card__name">{artist.name}</h3>
                  <p className="ip-artist-card__genre">{artist.genre}</p>
                  <p className="ip-artist-card__listeners">{artist.listeners} monthly listeners</p>
                </div>
                <button className="ip-follow-btn" onClick={e => { e.stopPropagation(); navigate('/Register') }}>
                  Follow
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* ── CTA ── */}
        <section className="ip-cta-block">
          <div className="ip-cta-block__inner">
            <h2 className="ip-cta-block__title">Are you an artist?</h2>
            <p className="ip-cta-block__sub">Share your music with millions of listeners. Apply to join Synith AI as a creator.</p>
            <button className="btn-primary" onClick={() => navigate('/artist/apply')}>Apply as Artist</button>
          </div>
        </section>

      </main>
    </>
  )
}