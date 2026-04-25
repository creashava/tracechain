import { NavLink } from 'react-router-dom'
import { Home } from 'lucide-react'
import { NAV_LINKS } from '../lib/constants.js'
import { useRoleAccess } from '../context/RoleAccessContext.jsx'

export default function Sidebar({ roleLabel, roleKey }) {
  const { logout } = useRoleAccess()

  return (
    <aside className="sidebar">
      <div className="sidebar-stack">
        <div className="sidebar-card" style={{ padding: 18 }}>
          <div className="brand">
            <span className="brand-mark">TC</span>
            <div>
              <div>TraceChain</div>
              <div className="muted-text" style={{ fontSize: '0.85rem' }}>
                {roleLabel}
              </div>
            </div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="TraceChain">
          {NAV_LINKS.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`} to={to}>
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          {roleKey ? (
            <button className="ghost-button" onClick={() => logout(roleKey)} style={{ width: '100%', marginBottom: 12 }} type="button">
              Lock This Section
            </button>
          ) : null}
          <NavLink className="sidebar-link" to="/">
            <Home size={18} />
            <span>Back to Home</span>
          </NavLink>
        </div>
      </div>
    </aside>
  )
}
