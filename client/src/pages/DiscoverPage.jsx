import { useState } from 'react'
import { useCatalog } from '../useCatalog'
import { useNavigate } from 'react-router-dom'
import Navbar from './Navbar'
import '../styles/LandingPage.css'

export default function DiscoverPage() {
  const navigate = useNavigate()

  const { songs, artists, message } = useCatalog()
  const [query, setQuery] = useState('')
  const names = new Map(artists.map(a => [a.id, a.username]))
  const featured = songs.map(song => ({
    title: song.title, tag: song.genre || 'Single', desc: names.get(song.artistId) || 'Independent artist'
  })).filter(item => [item.title, item.tag, item.desc].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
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
            <p className="ip-lead">Browse the latest approved releases. Sign up to listen.</p>

            {/* Search */}
            <div className="ip-search">
              <span className="ip-search__icon">🔍</span>
              <input value={query} onChange={e => setQuery(e.target.value)} className="ip-search__input" type="text" placeholder="Search songs, artists, or genres…" />
              <button className="btn-primary ip-search__btn" onClick={() => setQuery('')}>Clear</button>
            </div>
          </div>
        </section>

        {/* ── DIVIDER ── */}
        <div className="ip-divider" />

        {/* ── FEATURED ── */}
        <section className="ip-section">
          <header className="ip-section__hd">
            <h2 className="ip-section__title">FEATURED</h2>
            <span className="ip-section__meta">{featured.length} {featured.length === 1 ? 'track' : 'tracks'}</span>
          </header>
          {!featured.length && <p role="status">{message || "No matching tracks."}</p>}
          <div className="ip-featured-grid">
            {featured.map((item, i) => (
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

      </main>
    </>
  )
}