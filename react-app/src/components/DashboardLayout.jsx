import Sidebar from './Sidebar.jsx'

export default function DashboardLayout({ roleLabel, roleKey, title, subtitle, actions, children }) {
  return (
    <div className="page-shell">
      <div className="dashboard-shell">
        <Sidebar roleKey={roleKey} roleLabel={roleLabel} />
        <main className="app-content">
          <header className="page-header">
            <div>
              <div className="eyebrow">TraceChain v2.0</div>
              <h1 className="page-title">{title}</h1>
              <p className="page-subtitle">{subtitle}</p>
            </div>
            {actions ? <div>{actions}</div> : null}
          </header>
          <div className="section-stack">{children}</div>
        </main>
      </div>
    </div>
  )
}
