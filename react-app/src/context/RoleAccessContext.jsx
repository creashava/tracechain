/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useState } from 'react'

const STORAGE_KEY = 'tracechain-role-access'

export const ROLE_ACCESS = {
  farmer: { label: 'Farmer / Wild Collector', id: 'FRM-001', passkey: 'farm@123' },
  collector: { label: 'Collector', id: 'COL-101', passkey: 'collect@123' },
  processor: { label: 'Processor', id: 'PRC-071', passkey: 'process@123' },
  manufacturer: { label: 'Manufacturer', id: 'MFG-501', passkey: 'manufacture@123' },
  admin: { label: 'Admin', id: 'ADM-001', passkey: 'admin@123' },
}

const RoleAccessContext = createContext(null)

function readStoredRoles() {
  try {
    return JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}')
  } catch {
    return {}
  }
}

export function RoleAccessProvider({ children }) {
  const [unlockedRoles, setUnlockedRoles] = useState(() => readStoredRoles())

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(unlockedRoles))
  }, [unlockedRoles])

  function login(roleKey, id, passkey) {
    const target = ROLE_ACCESS[roleKey]
    if (!target) return { ok: false, message: 'Unknown role.' }
    if (id.trim().toUpperCase() !== target.id || passkey !== target.passkey) {
      return { ok: false, message: 'Invalid ID or passkey for this section.' }
    }

    setUnlockedRoles((current) => ({ ...current, [roleKey]: true }))
    return { ok: true }
  }

  function logout(roleKey) {
    setUnlockedRoles((current) => ({ ...current, [roleKey]: false }))
  }

  const value = useMemo(
    () => ({
      unlockedRoles,
      isUnlocked: (roleKey) => Boolean(unlockedRoles[roleKey]),
      login,
      logout,
      getRole: (roleKey) => ROLE_ACCESS[roleKey],
    }),
    [unlockedRoles],
  )

  return <RoleAccessContext.Provider value={value}>{children}</RoleAccessContext.Provider>
}

export function useRoleAccess() {
  const context = useContext(RoleAccessContext)
  if (!context) {
    throw new Error('useRoleAccess must be used within RoleAccessProvider')
  }
  return context
}
