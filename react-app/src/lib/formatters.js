function safeDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function pad(num) {
  return String(num).padStart(2, '0')
}

export function formatDateTime(value) {
  if (!value) return 'Unavailable'
  const date = safeDate(value)
  if (!date) return 'Unavailable'

  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function formatDate(value) {
  if (!value) return 'Unavailable'
  const date = safeDate(value)
  if (!date) return 'Unavailable'

  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

export function formatWeight(value) {
  return `${Number(value ?? 0).toFixed(2)} kg`
}

export function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0))
}

export function formatCoords(lat, long) {
  if (lat === undefined || long === undefined || lat === null || long === null) {
    return 'Unavailable'
  }

  const latDir = Number(lat) >= 0 ? 'N' : 'S'
  const longDir = Number(long) >= 0 ? 'E' : 'W'
  return `${Math.abs(Number(lat)).toFixed(4)}° ${latDir}, ${Math.abs(Number(long)).toFixed(4)}° ${longDir}`
}

export function shortenHash(hash) {
  if (!hash) return 'Unavailable'
  if (hash.length <= 18) return hash
  return `${hash.slice(0, 8)}...${hash.slice(-6)}`
}

export function average(values) {
  const valid = values.filter((value) => Number.isFinite(value))
  if (!valid.length) return 0
  return valid.reduce((sum, value) => sum + value, 0) / valid.length
}

export function batchIdFromNumber(number) {
  return `AYU-2026-${String(number).padStart(4, '0')}`
}

export function generateBatchId() {
  return batchIdFromNumber(Math.floor(Math.random() * 9000 + 1000))
}

export function generateTxHash() {
  const digits = Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16))
  return `0x${digits.join('')}`
}

export function daysBetween(start, end = new Date()) {
  if (!start) return 0
  const startDate = safeDate(start)
  const endDate = safeDate(end)
  if (!startDate || !endDate) return 0

  startDate.setHours(0, 0, 0, 0)
  endDate.setHours(0, 0, 0, 0)

  const oneDay = 1000 * 60 * 60 * 24
  return Math.max(0, Math.round((endDate - startDate) / oneDay))
}

export function toIsoDate(value) {
  const date = safeDate(value)
  if (!date) return ''
  return date.toISOString().slice(0, 10)
}

export function buildGoogleMapsLink(lat, long) {
  return `https://www.google.com/maps?q=${lat},${long}`
}

export function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  URL.revokeObjectURL(link.href)
}
