import { useState } from 'react'
import { useCatalog } from '../useCatalog'
import { useNavigate } from 'react-router-dom'
import Navbar from './Navbar'
import '../styles/LandingPage.css'

export default function ArtistsPage() {
  const navigate = useNavigate()

  const { songs, artists, message } = useCatalog()
  const [genre, setGenre] = useState('All')
  const genres = ['All', ...new Set(songs.map(s => s.genre).filter(Boolean))]
  const byArtist = new Map()
  for (const song of songs) {
    if (!byArtist.has(song.artistId)) byArtist.set(song.artistId, [])
    byArtist.get(song.artistId).push(song.genre)
  }
  const visible = artists.map(a => {
    const tracks = byArtist.get(a.id) || []
    return { name: a.username, genres: [...new Set(tracks.filter(Boolean))], tracks: tracks.length }
  }).filter(a => genre === 'All' || a.genres.includes(genre))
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
            {genres.map((g, i) => (
              <button
                key={i}
                className={`ip-pill${g === genre ? ' ip-pill--active' : ''}`}
                onClick={() => setGenre(g)}
              >
                {g}
              </button>
            ))}
          </div>

          <header className="ip-section__hd">
            <h2 className="ip-section__title">Artists</h2>
            <span className="ip-section__meta">{visible.length} {visible.length === 1 ? 'artist' : 'artists'}</span>
          </header>

          {!visible.length && <p role="status">{message || "No artists yet."}</p>}
          <div className="ip-artist-grid">
            {visible.map((artist, i) => (
              <div className="ip-artist-card" key={i} onClick={() => navigate('/Register')}>
                <div className="ip-artist-card__avatar">
                  <span className="ip-artist-card__initials">
                    {artist.name.split(' ').map(w => w[0]).join('').slice(0, 2)}
                  </span>
                  {<span className="ip-artist-card__badge">✓</span>}
                </div>
                <div className="ip-artist-card__info">
                  <h3 className="ip-artist-card__name">{artist.name}</h3>
                  <p className="ip-artist-card__genre">{artist.genres.join(' · ')}</p>
                  <p className="ip-artist-card__listeners">{artist.tracks} {artist.tracks === 1 ? 'track' : 'tracks'}</p>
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
            <p className="ip-cta-block__sub">Share your music with listeners. Apply to join Synith AI as a creator.</p>
            <button className="btn-primary" onClick={() => navigate('/Register')}>Apply as Artist</button>
          </div>
        </section>

      </main>
    </>
  )
}