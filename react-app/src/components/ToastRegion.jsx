import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { useToast } from '../context/ToastContext.jsx'

const iconMap = {
  success: CheckCircle2,
  error: AlertTriangle,
  warning: AlertTriangle,
  info: Info,
}

export default function ToastRegion() {
  const { toasts } = useToast()

  return (
    <div className="toast-region">
      <AnimatePresence>
        {toasts.map((toast) => {
          const Icon = iconMap[toast.type] ?? Info
          return (
            <motion.div
              key={toast.id}
              className="toast-card"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.25 }}
            >
              <div className="toast-title">
                <Icon size={18} style={{ verticalAlign: 'text-bottom', marginRight: 8 }} />
                {toast.title}
              </div>
              <div className="muted-text">{toast.message}</div>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
