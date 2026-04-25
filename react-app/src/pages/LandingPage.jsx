import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { FEATURE_CARDS, ROLE_CARDS, SUPPLY_CHAIN_STEPS } from '../lib/constants.js'
import { DEMO_STATS_FALLBACK } from '../lib/constants.js'
import { useTraceChain } from '../context/TraceChainContext.jsx'
import StatCard from '../components/StatCard.jsx'
import PageTitle from '../components/PageTitle.jsx'
import heroImg from '../assets/hero.png'

function ParticleField() {
  return (
    <div className="particles" aria-hidden="true">
      {Array.from({ length: 18 }).map((_, index) => (
        <span
          key={index}
          className="particle"
          style={{
            left: `${(index * 13) % 100}%`,
            top: `${(index * 19) % 100}%`,
            animationDelay: `${index * 0.35}s`,
          }}
        />
      ))}
    </div>
  )
}

export default function LandingPage() {
  const { stats } = useTraceChain()
  const resolvedStats = {
    totalBatches: stats.totalBatches || DEMO_STATS_FALLBACK.totalBatches,
    verifiedRate: stats.verifiedRate || DEMO_STATS_FALLBACK.verifiedRate,
    threatsCaught: stats.threatsCaught || DEMO_STATS_FALLBACK.threatsCaught,
    roles: 6,
  }

  return (
    <div className="page-shell landing-shell">
      <PageTitle title="Landing" />
      <ParticleField />
      <div className="hero-panel">
        {/* ── NAV ── */}
        <nav className="hero-nav glass-card">
          <div className="brand">
            <span className="brand-mark">🌿</span>
            <span>TraceChain</span>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <span className="eyebrow" style={{ letterSpacing: '0.1em' }}>DevDragons · Symbiot 2026</span>
            <Link className="button" to="/farmer">
              Enter App →
            </Link>
          </div>
        </nav>

        {/* ── HERO ── */}
        <div className="hero-grid" style={{ alignItems: 'center', marginTop: 8 }}>
          {/* LEFT copy */}
          <motion.section
            className="glass-card hero-copy-card"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <div className="eyebrow" style={{ marginBottom: 14 }}>Ayurvedic Supply Chain · AI + Blockchain</div>
            <h1 className="hero-title">
              From Farm<br />to You.<br />
              <span style={{ color: 'var(--accent)' }}>Verified.</span>
            </h1>
            <p className="hero-copy" style={{ marginTop: 18 }}>
              TraceChain follows every Ayurvedic herb from GPS-tagged harvest to finished product —
              exposing every handoff, anomaly score, and trust verdict through one consumer QR scan.
            </p>

            {/* Supply chain steps */}
            <div className="step-row" style={{ marginTop: 22, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {SUPPLY_CHAIN_STEPS.map((step) => (
                <span key={step} className="step-pill" style={{ padding: '6px 14px', fontSize: '0.8rem' }}>
                  {step}
                </span>
              ))}
            </div>

            {/* Metric strip */}
            <div className="metric-strip" style={{ marginTop: 22 }}>
              <div className="metric-item">
                <h3 style={{ margin: 0, fontSize: '1.8rem', color: 'var(--accent)' }}>{resolvedStats.totalBatches.toLocaleString('en-IN')}</h3>
                <p className="muted-text" style={{ margin: 0, fontSize: '0.82rem' }}>Batches Tracked</p>
              </div>
              <div className="metric-item">
                <h3 style={{ margin: 0, fontSize: '1.8rem', color: 'var(--accent)' }}>{resolvedStats.verifiedRate}%</h3>
                <p className="muted-text" style={{ margin: 0, fontSize: '0.82rem' }}>Verified Flow</p>
              </div>
              <div className="metric-item">
                <h3 style={{ margin: 0, fontSize: '1.8rem', color: 'var(--accent)' }}>{resolvedStats.threatsCaught}</h3>
                <p className="muted-text" style={{ margin: 0, fontSize: '0.82rem' }}>Threats Caught</p>
              </div>
              <div className="metric-item">
                <h3 style={{ margin: 0, fontSize: '1.8rem', color: 'var(--accent)' }}>{resolvedStats.roles}</h3>
                <p className="muted-text" style={{ margin: 0, fontSize: '0.82rem' }}>Roles</p>
              </div>
            </div>
          </motion.section>

          {/* RIGHT — hero visual from reference image */}
          <motion.aside
            className="glass-card hero-side-card"
            initial={{ opacity: 0, x: 28 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 24, padding: '36px 28px' }}
          >
            {/* 3D blockchain visual */}
            <div className="hero-visual-wrap">
              <img
                src={heroImg}
                alt="TraceChain blockchain layer visualization"
                className="hero-3d-img"
              />
              <div className="hero-img-glow" aria-hidden="true" />
            </div>

            <div style={{ textAlign: 'center' }}>
              <div className="eyebrow" style={{ marginBottom: 8 }}>Immutable Ledger</div>
              <p className="timeline-copy" style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.6 }}>
                Every batch is anchored to a cryptographic TX hash. Weight anomalies, timing gaps, and
                temperature abuse are flagged before they reach the consumer.
              </p>
            </div>

            {/* Trust badges */}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
              {['🔗 Blockchain', '🤖 AI Risk', '📍 GPS Verified', '🌿 Ayurvedic'].map((badge) => (
                <span
                  key={badge}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 999,
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    background: 'rgba(0,229,160,0.1)',
                    border: '1px solid rgba(0,229,160,0.25)',
                    color: 'var(--accent)',
                  }}
                >
                  {badge}
                </span>
              ))}
            </div>
          </motion.aside>
        </div>

        {/* ── FEATURES + ROLES ── */}
        <section className="section-stack" style={{ marginTop: 32 }}>
          <div className="stats-grid">
            <StatCard label="Total Batches" value={resolvedStats.totalBatches} />
            <StatCard label="Verified %" value={resolvedStats.verifiedRate} suffix="%" />
            <StatCard label="Threats Caught" value={resolvedStats.threatsCaught} />
            <StatCard label="Roles" value={resolvedStats.roles} />
          </div>

          {/* Feature highlights */}
          <div className="feature-grid">
            {FEATURE_CARDS.map(({ icon: Icon, title, copy }, index) => (
              <motion.article
                key={title}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <div className="stat-label">
                  <Icon size={20} />
                  <span>{title}</span>
                </div>
                <p className="timeline-copy">{copy}</p>
              </motion.article>
            ))}
          </div>

          {/* Role selector */}
          <div className="section-card">
            <div className="eyebrow">Role Selector</div>
            <h2 className="section-title">Operational entry points across the 6-stage chain</h2>
            <div className="role-grid">
              {ROLE_CARDS.map((role) => (
                <Link key={role.title} className="role-card" to={role.to} style={{ padding: 20, textDecoration: 'none', display: 'block' }}>
                  <div style={{ fontSize: '1.8rem', marginBottom: 10 }}>{role.icon}</div>
                  <h3 style={{ margin: '0 0 6px' }}>{role.title}</h3>
                  <p className="timeline-copy" style={{ margin: 0 }}>{role.copy}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </div>

      <footer className="page-footer">
        TraceChain © 2026 | DevDragons | SYMBIOT VVCE | PSID: SYMBO206
      </footer>
    </div>
  )
}
