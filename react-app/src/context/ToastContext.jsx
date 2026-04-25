/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState } from 'react'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  function dismissToast(id) {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }

  function addToast({ type = 'success', title, message, duration = 4000 }) {
    const id = crypto.randomUUID()
    setToasts((current) => [...current, { id, type, title, message }])
    window.setTimeout(() => dismissToast(id), duration)
    return id
  }

  return <ToastContext.Provider value={{ toasts, addToast, dismissToast }}>{children}</ToastContext.Provider>
}

export function useToast() {
  const context = useContext(ToastContext)

  if (!context) {
    throw new Error('useToast must be used within ToastProvider')
  }

  return context
}
