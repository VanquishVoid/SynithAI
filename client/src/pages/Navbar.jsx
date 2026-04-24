import { useEffect, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'

export default function Navbar() {
  const navigate = useNavigate()
  const location = useLocation()
  const [scrolled, setScrolled] = useState(false)
 
  // Add solid background once user scrolls past 10px
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <nav className="landing-nav">
      <span className="logo" onClick={() => navigate('/')}>Synith AI</span>
      <ul className="nav-links">
        <li>
          <Link
            to="/discover"
            className={location.pathname === '/discover' ? 'nav-active' : ''}
          >
            Discover
          </Link>
        </li>
        <li>
          <Link
            to="/artists"
            className={location.pathname === '/artists' ? 'nav-active' : ''}
          >
            Artists
          </Link>
        </li>
        <li>
          <Link
            to="/plans"
            className={location.pathname === '/plans' ? 'nav-active' : ''}
          >
            Plans
          </Link>
        </li>
        <li>
          <Link
            to="/about"
            className={location.pathname === '/about' ? 'nav-active' : ''}
          >
            About
          </Link>
        </li>
      </ul>
      <button className="nav-cta" onClick={() => navigate('/Login')}>
        Log In
      </button>
    </nav>
  )
}