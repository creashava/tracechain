import { Component } from 'react'

export default class AppErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message ?? 'Unexpected UI error.' }
  }

  handleReset = () => {
    window.location.reload()
  }

  handleClearLocal = () => {
    window.localStorage.removeItem('tracechain-v2-demo-store')
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="page-shell">
          <main className="app-content">
            <div className="section-card">
              <div className="eyebrow">Recovery Mode</div>
              <h1 className="page-title">TraceChain hit a render issue</h1>
              <p className="page-subtitle">
                The app is staying visible instead of falling into a blank screen. You can reload safely or clear local
                cached demo data if an older batch shape caused the issue.
              </p>
              <div className="journey-summary" style={{ marginTop: 18 }}>
                <strong>Error:</strong> {this.state.message}
              </div>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 18 }}>
                <button className="button" onClick={this.handleReset} type="button">
                  Reload App
                </button>
                <button className="ghost-button" onClick={this.handleClearLocal} type="button">
                  Clear Local Cache
                </button>
              </div>
            </div>
          </main>
        </div>
      )
    }

    return this.props.children
  }
}
