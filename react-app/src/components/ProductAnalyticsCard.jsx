import { HERB_PROFILES } from '../lib/constants.js'

function polygonPoints(radius, count, centerX, centerY) {
  return Array.from({ length: count }, (_, index) => {
    const angle = (-Math.PI / 2) + (index * Math.PI * 2) / count
    const x = centerX + Math.cos(angle) * radius
    const y = centerY + Math.sin(angle) * radius
    return `${x},${y}`
  }).join(' ')
}

function valuePoints(data, maxRadius, centerX, centerY) {
  return data
    .map((point, index) => {
      const angle = (-Math.PI / 2) + (index * Math.PI * 2) / data.length
      const radius = (point.value / 100) * maxRadius
      const x = centerX + Math.cos(angle) * radius
      const y = centerY + Math.sin(angle) * radius
      return `${x},${y}`
    })
    .join(' ')
}

export default function ProductAnalyticsCard({
  herbName,
  productName,
  daysSinceHarvest,
  sourceType,
  moisture = 10,
  pesticide = false,
  organic = false
}) {
  const profile = HERB_PROFILES[herbName] ?? HERB_PROFILES.Ashwagandha
  const freshnessScore = Math.max(15, 100 - daysSinceHarvest * 8)
  const moistureVal = Number(moisture)

  const adjustedRadar = profile.radar.map((point) => {
    let val = point.value

    if (point.metric === 'Freshness') {
      val = freshnessScore
      if (moistureVal > 15) val -= 15
    }

    if (point.metric === 'Potency') {
      if (moistureVal > 20) val -= 30
      else if (moistureVal > 12) val -= 12
      if (pesticide) val -= 20
    }

    if (point.metric === 'Risk') {
      val = Math.min(95, point.value + Math.max(0, daysSinceHarvest - 4) * 4)
      if (pesticide) val += 35
      if (moistureVal > 15) val += 15
    }

    if (point.metric === 'Handling') {
      if (organic) val = Math.min(100, val + 20)
      if (sourceType === 'WILD') val -= 15
    }

    if (point.metric === 'Traceability') {
      val = 98 // High by default because we are using TraceChain
    }

    return { ...point, value: Math.max(5, Math.min(100, val)) }
  })

  const centerX = 120
  const centerY = 110
  const maxRadius = 72

  return (
    <div className="profile-card">
      <div className="profile-header">
        <div>
          <div className="profile-title">{productName || herbName}</div>
          <div className="profile-subtitle">{profile.latinName}</div>
        </div>
        <div className="mini-pill status-active">{sourceType === 'WILD' ? 'Wild Source' : 'Farm Source'}</div>
      </div>

      <div className="profile-grid">
        <div className="profile-panel">
          <div className="profile-label">Personal Data</div>
          <div className="profile-data"><strong>Herb:</strong> {herbName}</div>
          <div className="profile-data"><strong>Medicinal part:</strong> {profile.medicinalPart}</div>
          <div className="profile-data"><strong>Target product:</strong> {productName || profile.products[0]}</div>
          <div className="profile-data"><strong>Ideal freshness window:</strong> {profile.maxFreshDays} days</div>
          <div className="profile-data"><strong>Harvest rule:</strong> {profile.harvestWindow}</div>
          <div className="profile-data"><strong>Current age:</strong> {daysSinceHarvest} days since harvest</div>
        </div>

        <div className="profile-radar">
          <div className="profile-label">Quality Radar</div>
          <div className="radar-shell">
            <svg viewBox="0 0 240 220" className="radar-svg" role="img" aria-label={`${herbName} quality radar`}>
              {[1, 0.75, 0.5, 0.25].map((scale) => (
                <polygon
                  key={scale}
                  points={polygonPoints(maxRadius * scale, adjustedRadar.length, centerX, centerY)}
                  fill="none"
                  stroke="rgba(148,163,184,0.18)"
                />
              ))}
              {adjustedRadar.map((point, index) => {
                const angle = (-Math.PI / 2) + (index * Math.PI * 2) / adjustedRadar.length
                const x = centerX + Math.cos(angle) * maxRadius
                const y = centerY + Math.sin(angle) * maxRadius
                const labelX = centerX + Math.cos(angle) * (maxRadius + 24)
                const labelY = centerY + Math.sin(angle) * (maxRadius + 24)
                return (
                  <g key={point.metric}>
                    <line x1={centerX} y1={centerY} x2={x} y2={y} stroke="rgba(148,163,184,0.22)" />
                    <text x={labelX} y={labelY} fill="#cbd5e1" fontSize="10" textAnchor="middle">
                      {point.metric}
                    </text>
                  </g>
                )
              })}
              <polygon points={valuePoints(adjustedRadar, maxRadius, centerX, centerY)} fill="rgba(30,58,138,0.45)" stroke="#10B981" strokeWidth="2" />
              {adjustedRadar.map((point, index) => {
                const angle = (-Math.PI / 2) + (index * Math.PI * 2) / adjustedRadar.length
                const radius = (point.value / 100) * maxRadius
                const x = centerX + Math.cos(angle) * radius
                const y = centerY + Math.sin(angle) * radius
                return <circle key={`${point.metric}-dot`} cx={x} cy={y} r="3.5" fill="#10B981" />
              })}
            </svg>
          </div>
        </div>
      </div>

      <div className="profile-footer">
        <div className="profile-label">Fraud Hotspots</div>
        <ul className="reason-list">
          {profile.riskWindows.map((risk) => (
            <li key={risk}>{risk}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}
