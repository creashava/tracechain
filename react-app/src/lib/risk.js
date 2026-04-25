import { average } from './formatters.js'

export function getRiskStatus(score) {
  if (score >= 75) return 'HIGH_RISK'
  if (score >= 45) return 'SUSPICIOUS'
  return 'CLEAN'
}

// ──────────────────────────────────────────
// COLLECTOR / AGGREGATOR STAGE
// ──────────────────────────────────────────
export function calculateTransitRisk({
  distanceKm,
  transitTimeHours,
  newWeightKg,
  originalWeightKg,
  storageTempC,
  qualityCheck,
  collectionPointType,
  visualQualityScore,
  humidityPct,
  rejectedBatchesCount,
  hour = new Date().getHours(),
}) {
  let score = 10
  const reasons = []
  const safeTime = Math.max(Number(transitTimeHours || 0), 0.1)
  const speed = Number(distanceKm || 0) / safeTime
  const weightChangePct =
    originalWeightKg > 0
      ? ((Number(newWeightKg || 0) - Number(originalWeightKg || 0)) / Number(originalWeightKg)) * 100
      : 0

  // GPS teleportation / impossible speed
  if (speed > 200) {
    score += 60
    reasons.push(`Impossible transit speed: ${speed.toFixed(1)} km/h — GPS spoofing likely`)
  } else if (speed > 120) {
    score += 25
    reasons.push(`Elevated transit speed: ${speed.toFixed(1)} km/h`)
  }

  // Weight increase = adulteration / mixing
  if (weightChangePct > 15) {
    score += 45
    reasons.push(`Weight INCREASED by ${weightChangePct.toFixed(1)}% — possible adulteration detected`)
  } else if (weightChangePct > 5) {
    score += 20
    reasons.push(`Weight increased by ${weightChangePct.toFixed(1)}% — minor anomaly detected`)
  }

  // Temperature abuse
  if (Number(storageTempC || 0) > 38) {
    score += 30
    reasons.push(`Storage temperature abuse: ${Number(storageTempC).toFixed(1)}°C — herb degradation risk`)
  } else if (Number(storageTempC || 0) > 30) {
    score += 12
    reasons.push(`Elevated storage temperature: ${Number(storageTempC).toFixed(1)}°C`)
  }

  // Humidity check
  if (Number(humidityPct || 0) > 75) {
    score += 15
    reasons.push(`High humidity at collection (${humidityPct}%): fungal/mold growth risk`)
  }

  // Quality check failed
  if (qualityCheck === 'fail') {
    score += 35
    reasons.push('Quality check FAILED at aggregation point')
  }

  // Collection Point Type risk
  if (collectionPointType === 'Forest Depot') {
    score += 10
    reasons.push('Originating from Forest Depot (higher consolidation risk)')
  }

  // Visual Quality assessment
  if (Number(visualQualityScore || 5) <= 2) {
    score += 20
    reasons.push('Poor visual quality score (color/smell/texture) — suspicious material')
  }

  // Upstream rejections
  if (Number(rejectedBatchesCount || 0) > 0) {
    reasons.push(`${rejectedBatchesCount} upstream batch(es) rejected at this intake — flagging for further review`)
  }

  // Midnight / suspicious-hours entry
  if (hour < 5) {
    score += 20
    reasons.push(`Batch logged at ${hour}:00 AM — suspicious off-hours activity`)
  }

  const bounded = Math.min(100, score)
  return {
    score: bounded,
    status: getRiskStatus(bounded),
    reasons,
    speedKmph: speed,
    weightChangePct,
  }
}

// ──────────────────────────────────────────
// PROCESSOR STAGE
// ──────────────────────────────────────────

// Minimum processing durations per process type (hours)
export const PROCESS_MIN_DURATION = {
  sun_drying: 48,
  mechanical_drying: 12,
  steam_extraction: 6,
  cold_press: 8,
  grinding: 2,
}

export function getProcessMinDuration(processType) {
  return PROCESS_MIN_DURATION[processType] ?? 4
}

export function calculateProcessingRisk({
  processType,
  processingTimeHours,
  inputWeightKg,
  outputWeightKg,
  temperatureC,
  moistureContentPct,
}) {
  let score = 12
  const reasons = []
  const minDuration = getProcessMinDuration(processType)

  // HARD FLAG: output cannot exceed input — impossible weight gain
  if (Number(outputWeightKg || 0) > Number(inputWeightKg || 0)) {
    score += 70
    reasons.push(
      `IMPOSSIBLE: Output weight (${Number(outputWeightKg).toFixed(2)} kg) EXCEEDS input (${Number(inputWeightKg).toFixed(2)} kg) — adulteration / material addition confirmed`,
    )
  }

  // Process-type minimum duration check
  if (Number(processingTimeHours || 0) < minDuration) {
    const flag =
      processType === 'sun_drying'
        ? `Sun drying requires ≥${minDuration} hrs minimum. ${Number(processingTimeHours).toFixed(2)} hrs logged — impossible shortcut`
        : processType === 'steam_extraction'
          ? `Steam extraction requires ≥${minDuration} hrs minimum. ${Number(processingTimeHours).toFixed(2)} hrs — quality compromised`
          : `${processType} requires ≥${minDuration} hrs. Only ${Number(processingTimeHours).toFixed(2)} hrs recorded`
    score += 35
    reasons.push(flag)
  }

  // Temperature too high (active compound degradation)
  if (Number(temperatureC || 0) > 60) {
    score += 30
    reasons.push(`Extreme temperature: ${Number(temperatureC).toFixed(1)}°C — active compounds likely destroyed`)
  } else if (Number(temperatureC || 0) > 45) {
    score += 15
    reasons.push(`Elevated temperature: ${Number(temperatureC).toFixed(1)}°C — compound degradation risk`)
  }

  // Moisture validation
  if (processType === 'sun_drying' || processType === 'mechanical_drying') {
    if (Number(moistureContentPct || 0) > 12) {
      score += 20
      reasons.push(`Moisture content ${Number(moistureContentPct).toFixed(1)}% after drying — inadequate drying process`)
    }
  }

  const bounded = Math.min(100, score)
  return {
    score: bounded,
    status: getRiskStatus(bounded),
    reasons,
  }
}

// ──────────────────────────────────────────
// MANUFACTURER STAGE
// ──────────────────────────────────────────

// Real AYUSH license format: e.g. "Rej/G/M/1/2024" or "MH/G/M/4561/2023"
// Pattern: <StateCode>/<G or P>/<M or H>/number/year
const AYUSH_LICENSE_REGEX = /^[A-Z][A-Za-z]{0,2}\/[GP]\/[MH]\/\d+\/20\d{2}$/

export function validateAyushLicense(license) {
  return AYUSH_LICENSE_REGEX.test((license ?? '').trim())
}

export function calculateManufacturerRisk({
  ayushLicenseNumber,
  manufacturingDate,
  expiryDate,
  heavyMetalTest,
  microbialTest,
  potencyTest,
  inputBatchRiskScores = [],
}) {
  let score = 5
  const reasons = []

  // AYUSH license format validation
  if (!ayushLicenseNumber || !validateAyushLicense(ayushLicenseNumber)) {
    score += 40
    reasons.push(
      `AYUSH license "${ayushLicenseNumber}" failed format validation. Expected format: Rej/G/M/1/2024`,
    )
  }

  // Expiry date check — must be 12+ months from manufacture
  if (manufacturingDate && expiryDate) {
    const mfgMs = new Date(manufacturingDate).getTime()
    const expMs = new Date(expiryDate).getTime()
    const diffMonths = (expMs - mfgMs) / (1000 * 60 * 60 * 24 * 30)
    if (diffMonths < 12) {
      score += 25
      reasons.push(`Expiry date is only ${Math.round(diffMonths)} months from manufacture date — standard is ≥12 months`)
    }
  }

  // Quality test failures
  if (heavyMetalTest === 'fail') {
    score += 45
    reasons.push('Heavy metal test FAILED — batch unsafe for consumption')
  } else if (!heavyMetalTest || heavyMetalTest === 'pending') {
    score += 15
    reasons.push('Heavy metal test result missing — unverifiable batch')
  }

  if (microbialTest === 'fail') {
    score += 35
    reasons.push('Microbial contamination test FAILED — batch unsafe')
  } else if (!microbialTest || microbialTest === 'pending') {
    score += 10
    reasons.push('Microbial test result missing')
  }

  if (potencyTest === 'fail') {
    score += 20
    reasons.push('Potency test FAILED — active compounds below required threshold')
  }

  // Multiple input batches with very different risk scores → weighted average shown
  if (inputBatchRiskScores.length > 1) {
    const spread = Math.max(...inputBatchRiskScores) - Math.min(...inputBatchRiskScores)
    if (spread > 30) {
      score += 10
      reasons.push(`Input batches have widely varying risk scores (spread: ${spread.toFixed(0)} pts) — mixed quality materials`)
    }
  }

  const bounded = Math.min(100, score)
  return {
    score: bounded,
    status: getRiskStatus(bounded),
    reasons,
  }
}

// ──────────────────────────────────────────
// OVERALL RISK (CONSUMER VIEW)
// Weighted formula: collector×0.40 + processor×0.35 + manufacturer×0.25
// ──────────────────────────────────────────
export function calculateOverallRisk(chain) {
  const collectorScore = chain?.transitLog?.riskScore ?? null
  const processorScore = chain?.processingLog?.riskScore ?? null
  const manufacturerScore = chain?.manufacturingLog?.manufacturerRiskScore ?? chain?.manufacturingLog?.cumulativeRiskScore ?? null

  const reasons = [
    ...(chain?.transitLog?.reasons ?? []),
    ...(chain?.processingLog?.reasons ?? []),
    ...(chain?.manufacturingLog?.riskReasons ?? []),
  ]

  let value
  if (collectorScore !== null && processorScore !== null && manufacturerScore !== null) {
    value = Math.round(collectorScore * 0.40 + processorScore * 0.35 + manufacturerScore * 0.25)
  } else if (collectorScore !== null && processorScore !== null) {
    value = Math.round(collectorScore * 0.53 + processorScore * 0.47)
  } else if (collectorScore !== null) {
    value = Math.round(collectorScore)
  } else {
    value = Math.round(average([collectorScore, processorScore, manufacturerScore].filter((s) => s !== null)))
  }

  const status =
    chain?.batch?.status === 'QUARANTINED' || chain?.batch?.status === 'CONFIRMED_FRAUD'
      ? 'HIGH_RISK'
      : getRiskStatus(isNaN(value) ? 0 : value)

  return { score: isNaN(value) ? 0 : value, status, reasons }
}
