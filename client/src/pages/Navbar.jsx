import { Link, useNavigate, useLocation } from 'react-router-dom'

export default function Navbar() {
  const navigate = useNavigate()
  const location = useLocation()
  return (
    <nav className="landing-nav">
      <Link className="logo" to="/">
        <img src="/synith-mark.svg" width="44" height="44" alt="" />
        Synith AI
      </Link>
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
