import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react'

const config = {
  CLEAN: {
    className: 'risk-badge risk-clean',
    label: 'CLEAN',
    icon: CheckCircle2,
    prefix: '✓ CLEAN',
  },
  SUSPICIOUS: {
    className: 'risk-badge risk-suspicious',
    label: 'SUSPICIOUS',
    icon: AlertTriangle,
    prefix: '⚠ SUSPICIOUS',
  },
  HIGH_RISK: {
    className: 'risk-badge risk-high',
    label: 'HIGH RISK',
    icon: ShieldAlert,
    prefix: '🚨 HIGH RISK',
  },
}

export default function RiskBadge({ score = 0, status = 'CLEAN' }) {
  const view = config[status] ?? config.CLEAN
  const Icon = view.icon

  return (
    <span className={view.className}>
      <Icon size={16} />
      {`${view.prefix} — ${Math.round(score)}/100`}
    </span>
  )
}
