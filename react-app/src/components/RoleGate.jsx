import { useState } from 'react'
import PageTitle from './PageTitle.jsx'
import { useRoleAccess } from '../context/RoleAccessContext.jsx'
import { useToast } from '../context/ToastContext.jsx'

export default function RoleGate({ roleKey, children }) {
  const { isUnlocked, login, getRole } = useRoleAccess()
  const { addToast } = useToast()
  const role = getRole(roleKey)
  const [id, setId] = useState('')
  const [passkey, setPasskey] = useState('')

  if (isUnlocked(roleKey)) {
    return children
  }

  function handleSubmit(event) {
    event.preventDefault()
    const result = login(roleKey, id, passkey)
    if (!result.ok) {
      addToast({ type: 'error', title: 'Access denied', message: result.message })
      return
    }
    addToast({ type: 'success', title: 'Access granted', message: `${role.label} section unlocked.` })
  }

  return (
    <div className="page-shell">
      <PageTitle title={`${role.label} Access`} />
      <main className="app-content">
        <div className="section-card">
          <div className="eyebrow">Role Access</div>
          <h1 className="page-title">{role.label}</h1>
          <p className="page-subtitle">
            This section is protected. Enter the assigned role ID and passkey to continue.
          </p>
          <form className="form-grid" onSubmit={handleSubmit} style={{ maxWidth: 560, marginTop: 18 }}>
            <label className="field-group">
              <span className="field-label">Role ID</span>
              <input className="text-input" value={id} onChange={(e) => setId(e.target.value.toUpperCase())} />
            </label>
            <label className="field-group">
              <span className="field-label">Passkey</span>
              <input className="text-input" type="password" value={passkey} onChange={(e) => setPasskey(e.target.value)} />
            </label>
            <button className="button" type="submit">
              Unlock Section
            </button>
          </form>
        </div>
      </main>
    </div>
  )
}
