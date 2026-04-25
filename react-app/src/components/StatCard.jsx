import { useEffect, useState } from 'react'

export default function StatCard({ icon: Icon, label, value, suffix = '' }) {
  const numericValue = Number(value ?? 0)
  const [displayValue, setDisplayValue] = useState(0)

  useEffect(() => {
    let frame = 0
    const start = performance.now()
    const duration = 900

    function tick(now) {
      const progress = Math.min(1, (now - start) / duration)
      setDisplayValue(Number((numericValue * progress).toFixed(suffix === '%' ? 1 : 0)))
      if (progress < 1) {
        frame = requestAnimationFrame(tick)
      }
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [numericValue, suffix])

  return (
    <article className="stat-card">
      <div className="stat-label">
        {Icon ? <Icon size={18} /> : null}
        <span>{label}</span>
      </div>
      <h3 className="stat-value">
        {displayValue}
        {suffix}
      </h3>
    </article>
  )
}
