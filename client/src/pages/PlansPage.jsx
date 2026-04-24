import { useNavigate } from 'react-router-dom'
import Navbar from './Navbar'
import '../styles/LandingPage.css'

const PLANS = [
  {
    name: 'Free',
    price: '₱0',
    period: 'forever',
    tag: null,
    features: ['Stream up to 40 songs/day', 'AI mood recommendations', 'Explore all genres', 'Limited skips', 'Ads supported', ],
    cta: 'Start Free',
    primary: false,
  },
  {
    name: 'Premium',
    price: '₱199',
    period: 'per month',
    tag: 'MOST POPULAR',
    features: ['Unlimited streaming', 'Full AI playlist engine', 'Offline listening', 'No ads, ever', 'HD audio quality', 'Priority support'],
    cta: 'Get Premium',
    primary: true,
  },
  {
    name: 'Artist Pro',
    price: '₱299',
    period: 'per month',
    tag: 'FOR CREATORS',
    features: ['Everything in Premium', 'Upload & distribute music', 'Listener analytics dashboard', 'Artist profile page', 'Early access to features', 'Dedicated artist support'],
    cta: 'Go Pro',
    primary: false,
  },
]

const FAQS = [
  { q: 'Can I cancel anytime?',           a: 'Yes. Cancel your plan at any time with no fees or penalties.' },
  { q: 'Is there a student discount?',    a: 'We offer 50% off Premium for verified students. Apply via your dashboard.' },
  { q: 'What payment methods are accepted?', a: 'GCash, PayMaya, credit/debit cards, and bank transfer.' },
]

export default function PlansPage() {
  const navigate = useNavigate()

  return (
    <>
      <div className="hero-bg" />
      <Navbar />

      <main className="ip-root">

        {/* ── PAGE HERO ── */}
        <section className="ip-hero">
          <div className="ip-hero__inner">
            <span className="ip-eyebrow">&nbsp; Pricing & Plans &nbsp;</span>
            <h1 className="ip-heading">Pick Your <span className="ip-heading--accent">Vibe</span></h1>
            <p className="ip-lead">Start free and upgrade whenever you're ready. No hidden charges.</p>
          </div>
        </section>

        <div className="ip-divider" />

        {/* ── PLANS ── */}
        <section className="ip-section">
          <div className="ip-plans-grid">
            {PLANS.map((plan, i) => (
              <div className={`ip-plan-card${plan.primary ? ' ip-plan-card--featured' : ''}`} key={i}>
                {plan.tag && <span className="ip-plan-card__tag">{plan.tag}</span >}
                <h3 className="ip-plan-card__name">{plan.name}</h3>
                <div className="ip-plan-card__price">
                  <span className="ip-plan-card__amount">{plan.price}</span>
                  <span className="ip-plan-card__period">/{plan.period}</span>
                </div>
                <div className="ip-plan-card__divider" />
                <ul className="ip-plan-card__features">
                  {plan.features.map((f, j) => (
                    <li key={j} className="ip-plan-card__feature">
                      <span className="ip-plan-card__check">✓</span>{f}
                    </li>
                  ))}
                </ul>
                <button
                  className={plan.primary ? 'btn-primary ip-plan-card__cta' : 'btn-secondary ip-plan-card__cta'}
                  onClick={() => navigate('/Register')}
                >
                  {plan.cta}
                </button>
              </div>
            ))}
          </div>
        </section>

        <div className="ip-divider" />

        {/* ── FAQ ── */}
        <section className="ip-section ip-section--narrow">
          <header className="ip-section__hd">
            <h2 className="ip-section__title">Frequently Asked Questions</h2>
          </header>
          <div className="ip-faq-list">
            {FAQS.map((faq, i) => (
              <div className="ip-faq-item" key={i}>
                <h4 className="ip-faq-item__q">{faq.q}</h4>
                <p className="ip-faq-item__a">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>

      </main>
    </>
  )
}