import { useState } from 'react'
import { QrCode, Scan, Camera } from 'lucide-react'
import DashboardLayout from '../components/DashboardLayout.jsx'
import LoadingSpinner from '../components/LoadingSpinner.jsx'
import PageTitle from '../components/PageTitle.jsx'
import BlockchainBadge from '../components/BlockchainBadge.jsx'
import RiskBadge from '../components/RiskBadge.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { useTraceChain } from '../context/TraceChainContext.jsx'
import { FALLBACK_COORDS } from '../lib/constants.js'
import { calculateTransitRisk } from '../lib/risk.js'
import { buildGoogleMapsLink, formatCoords, formatDate, formatWeight } from '../lib/formatters.js'
import { generateDataHash } from '../lib/cryptoUtils.js'

// ── Simulated QR Scanner Component ──────────────────────────────────
function ScannerOverlay({ isOpen, onClose, onDetected }) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)' }}>
      <div className="section-card" style={{ width: '100%', maxWidth: 450, position: 'relative', overflow: 'hidden' }}>
        <button onClick={onClose} className="absolute top-4 right-4 text-white/50 hover:text-white" type="button">✕</button>

        <div className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Scan size={14} className="animate-pulse text-accent" />
          Live Batch Scanner (Simulated)
        </div>

        <div className="qr-shell" style={{ margin: '20px 0', position: 'relative', border: '2px dashed rgba(0,229,160,0.3)', borderRadius: 20 }}>
          {/* Simulated Camera View */}
          <div style={{ height: 260, width: '100%', background: '#0a0d14', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
            <Camera size={48} className="text-slate-700" />
            <div className="muted-text" style={{ fontSize: '0.82rem' }}>Camera initializing...</div>
          </div>

          {/* Scanning Beam */}
          <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: 4, background: 'linear-gradient(90deg, transparent, var(--accent), transparent)', animation: 'scanBeam 2s infinite', boxShadow: '0 0 10px var(--accent)' }} />

          <style>{`
            @keyframes scanBeam {
              0% { top: 0%; }
              50% { top: 100%; }
              100% { top: 0%; }
            }
          `}</style>
        </div>

        <p className="timeline-copy" style={{ textAlign: 'center', marginBottom: 20 }}>
          Align the batch QR code within the frame to automatically verify it on the ledger.
        </p>

        <div className="section-stack">
          <button className="button" onClick={() => onDetected()}>
            Simulate Successful Scan
          </button>
          <button className="ghost-button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

export default function CollectorPage() {
  const { addToast } = useToast()
  const { batches, transitLogs, createTransitLog } = useTraceChain()

  // Scanner state
  const [isScanning, setIsScanning] = useState(false)
  const [scannedBatches, setScannedBatches] = useState([])
  const [loadingRisk, setLoadingRisk] = useState(false)
  const [riskPreview, setRiskPreview] = useState(null)
  const [showWarning, setShowWarning] = useState(false)
  const [bypassWarning, setBypassWarning] = useState(false)

  const [form, setForm] = useState({
    combinedWeightKg: '',
    qualityCheck: 'pass',
    transitTimeHrs: 4,
    distanceKm: 90,
    storageTempC: 25,
    destination: '',
    collectionPointType: 'Farm Gate',
    visualQualityScore: 5,
    humidityPct: 45,
    rejectedBatchesCount: 0,
    gpsLat: FALLBACK_COORDS.lat,
    gpsLong: FALLBACK_COORDS.long,
    notes: '',
  })

  function updateField(key, value) {
    setForm((c) => ({ ...c, [key]: value }))
  }

  // Handle a simulated scan
  function handleDetected() {
    const available = batches.filter(b => !scannedBatches.find(sb => sb.batchId === b.batchId))
    if (available.length === 0) {
      addToast({ type: 'warning', title: 'No unique batches', message: 'All available batches have already been scanned.' })
      setIsScanning(false)
      return
    }

    const batch = available[available.length - 1]
    const nextScanned = [...scannedBatches, batch]
    setScannedBatches(nextScanned)
    setIsScanning(false)

    // Auto-sum weight for better UX
    const totalWeight = nextScanned.reduce((sum, b) => sum + Number(b.weightKg ?? b.quantityKg ?? 0), 0)
    updateField('combinedWeightKg', totalWeight.toFixed(2))
    setRiskPreview(null)
    addToast({ type: 'success', title: `Scan Successful`, message: `Batch ${batch.batchId} added to aggregation list.` })
  }

  function removeBatch(batchId) {
    const next = scannedBatches.filter((b) => b.batchId !== batchId)
    setScannedBatches(next)
    const totalWeight = next.reduce((sum, b) => sum + Number(b.weightKg ?? b.quantityKg ?? 0), 0)
    updateField('combinedWeightKg', totalWeight.toFixed(2))
    setRiskPreview(null)
  }

  function captureGps() {
    if (!navigator.geolocation) {
      updateField('gpsLat', FALLBACK_COORDS.lat)
      updateField('gpsLong', FALLBACK_COORDS.long)
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        updateField('gpsLat', Number(pos.coords.latitude.toFixed(4)))
        updateField('gpsLong', Number(pos.coords.longitude.toFixed(4)))
      },
      () => {
        updateField('gpsLat', FALLBACK_COORDS.lat)
        updateField('gpsLong', FALLBACK_COORDS.long)
      },
    )
  }

  // --- Calculations ---
  const expectedWeight = scannedBatches.reduce((sum, b) => sum + Number(b.weightKg ?? b.quantityKg ?? 0), 0)
  const actualWeight = Number(form.combinedWeightKg || 0)
  const weightVariancePct = expectedWeight > 0 ? ((actualWeight - expectedWeight) / expectedWeight) * 100 : 0

  function getVarianceLevel() {
    const v = Math.abs(weightVariancePct)
    if (v <= 5) return { color: 'var(--accent)', label: 'Normal Verification' }
    if (v <= 15) return { color: 'var(--warning)', label: 'Minor Gap Detected' }
    return { color: 'var(--danger)', label: 'Major Variance - Adulteration Risk' }
  }

  const varInfo = getVarianceLevel()

  function calculateRisk() {
    if (scannedBatches.length === 0) return
    setLoadingRisk(true)
    window.setTimeout(() => {
      const next = calculateTransitRisk({
        distanceKm: Number(form.distanceKm),
        transitTimeHours: Number(form.transitTimeHours),
        newWeightKg: actualWeight,
        originalWeightKg: expectedWeight,
        storageTempC: Number(form.storageTempC),
        qualityCheck: form.qualityCheck,
        collectionPointType: form.collectionPointType,
        visualQualityScore: form.visualQualityScore,
        humidityPct: form.humidityPct,
        rejectedBatchesCount: form.rejectedBatchesCount,
      })
      setRiskPreview(next)
      setLoadingRisk(false)
    }, 1200)
  }

  async function handleSubmit(event) {
    if (event) event.preventDefault()

    if (scannedBatches.length === 0) {
      addToast({ type: 'error', title: 'No batches scanned', message: 'Scan at least one batch QR before submitting.' })
      return
    }

    if (Math.abs(weightVariancePct) > 15 && !bypassWarning) {
      setShowWarning(true)
      return
    }

    const nextRisk =
      riskPreview ??
      calculateTransitRisk({
        distanceKm: Number(form.distanceKm),
        transitTimeHours: Number(form.transitTimeHrs),
        newWeightKg: actualWeight,
        originalWeightKg: expectedWeight,
        storageTempC: Number(form.storageTempC),
        qualityCheck: form.qualityCheck,
        collectionPointType: form.collectionPointType,
        visualQualityScore: form.visualQualityScore,
        humidityPct: form.humidityPct,
        rejectedBatchesCount: form.rejectedBatchesCount,
      })

    try {
      // Create a transit log for each scanned batch
      for (const batch of scannedBatches) {
        const payload = {
          batchId: batch.batchId,
          collectorId: `COL-${String(transitLogs.length + 101).padStart(3, '0')}`,
          transitTimeHours: Number(form.transitTimeHrs),
          distanceKm: Number(form.distanceKm),
          newWeightKg: actualWeight,
          expectedWeightKg: expectedWeight,
          weightVariancePct: Number(weightVariancePct.toFixed(2)),
          numSourceBatches: scannedBatches.length,
          qualityCheck: form.qualityCheck,
          collectionPointType: form.collectionPointType,
          visualQualityScore: form.visualQualityScore,
          humidityPct: form.humidityPct,
          rejectedBatchesCount: form.rejectedBatchesCount,
          storageTempC: Number(form.storageTempC),
          destination: form.destination,
          gpsLat: Number(form.gpsLat),
          gpsLong: Number(form.gpsLong),
          notes: form.notes,
        }
        const dataHash = await generateDataHash(payload)

        await createTransitLog({
          ...payload,
          temperature: Number(form.storageTempC),
          batchesReceived: scannedBatches.map((b) => b.batchId),
          riskScore: nextRisk.score,
          riskStatus: nextRisk.status,
          reasons: nextRisk.reasons,
          speedKmph: nextRisk.speedKmph,
          weightChangePct: nextRisk.weightChangePct,
          dataHash,
        })
      }

      setShowWarning(false)
      setBypassWarning(false)
      addToast({
        type: nextRisk.status === 'HIGH_RISK' ? 'warning' : 'success',
        title: `Collection secured — Risk: ${nextRisk.score}/100`,
        message: `Consolidated ${scannedBatches.length} batches.`,
      })
      setScannedBatches([])
      setRiskPreview(null)
      updateField('combinedWeightKg', '')
    } catch (error) {
      addToast({ type: 'error', title: 'Save failed', message: error.message })
    }
  }

  const recentCollections = transitLogs
    .map((log) => ({
      ...log,
      herbName: batches.find((b) => b.batchId === log.batchId)?.herbName ?? 'Unknown',
    }))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  return (
    <DashboardLayout
      roleLabel="Direct Aggregation Node"
      roleKey="collector"
      title="Intake & Consolidation"
      subtitle="Identify fraud at the source by verifying weight variance and collection conditions."
      actions={<PageTitle title="Collector Terminal" />}
    >
      <ScannerOverlay isOpen={isScanning} onClose={() => setIsScanning(false)} onDetected={handleDetected} />

      <div className="summary-grid">
        <div className="search-panel">
          <div className="eyebrow">1. Batch Intake Scanner</div>
          <button className="button w-full" onClick={() => setIsScanning(true)} type="button" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 16, margin: '16px 0' }}>
            <Scan size={20} />
            Scan Farmer Batch QR
          </button>

          {scannedBatches.length > 0 ? (
            <div className="section-stack">
              <div className="eyebrow">Aggregation Queue ({scannedBatches.length})</div>
              {scannedBatches.map((batch) => (
                <div key={batch.batchId} className="map-card" style={{ display: 'flex', justifyContent: 'space-between', padding: 12 }}>
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--accent)' }}>{batch.batchId}</div>
                    <div className="timeline-copy">{batch.herbName} | {formatWeight(batch.weightKg)}</div>
                  </div>
                  <button className="danger-button" onClick={() => removeBatch(batch.batchId)} type="button" style={{ padding: '4px 8px' }}>✕</button>
                </div>
              ))}
              <div className="metric-item" style={{ background: 'rgba(0,229,160,0.08)', borderRadius: 14, padding: 14 }}>
                <div className="eyebrow">Expected System Weight</div>
                <div style={{ fontWeight: 800, fontSize: '1.4rem', color: 'var(--accent)' }}>{formatWeight(expectedWeight)}</div>
              </div>
            </div>
          ) : (
            <div className="empty-state">Scan batches to start aggregation.</div>
          )}
        </div>

        <form className="form-grid" onSubmit={handleSubmit}>
          {showWarning && (
            <div className="risk-banner" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid var(--danger)', color: '#fecaca', marginBottom: 16 }}>
              <div style={{ fontWeight: 700 }}>⚠ HIGH VARIANCE DETECTED ({weightVariancePct.toFixed(1)}%)</div>
              <div style={{ fontSize: '0.85rem', marginTop: 4 }}>The actual weight deviates significantly from the farmer records. This is a strong indicator of adulteration.</div>
              <button type="button" className="button" style={{ marginTop: 12, background: 'var(--danger)', fontSize: '0.8rem' }} onClick={() => { setBypassWarning(true); setTimeout(() => handleSubmit(), 0); }}>Override & Submit Anyway</button>
            </div>
          )}

          <div className="eyebrow">2. Industrial Intake Logs</div>

          <div className="form-columns">
            <label className="field-group">
              <span className="field-label">Actual Combined Weight (kg)</span>
              <input className="text-input" type="number" step="0.01" value={form.combinedWeightKg} onChange={(e) => updateField('combinedWeightKg', e.target.value)} />
              <div style={{ padding: '6px 12px', borderRadius: 8, background: 'rgba(255,255,255,0.03)', marginTop: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--subtext)' }}>Variance:</span>
                <span style={{ fontWeight: 800, color: varInfo.color, fontSize: '0.9rem' }}>{weightVariancePct > 0 ? '+' : ''}{weightVariancePct.toFixed(2)}%</span>
              </div>
            </label>

            <label className="field-group">
              <span className="field-label">Collection Point Type</span>
              <select className="select-input" value={form.collectionPointType} onChange={(e) => updateField('collectionPointType', e.target.value)}>
                <option value="Farm Gate">🏠 Farm Gate</option>
                <option value="Weekly Mandi">⚖️ Weekly Mandi</option>
                <option value="Forest Depot">🌲 Forest Depot (Higher Risk)</option>
                <option value="Direct Farm Pickup">🚛 Direct Pickup</option>
              </select>
            </label>
          </div>

          <div className="form-columns">
            <label className="field-group">
              <span className="field-label">Visual Quality (1-5)</span>
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button key={star} type="button" onClick={() => updateField('visualQualityScore', star)} style={{ fontSize: '1.4rem', filter: star <= form.visualQualityScore ? 'none' : 'grayscale(1) opacity(0.3)', transition: '0.2s' }}>⭐</button>
                ))}
              </div>
            </label>
            <label className="field-group">
              <span className="field-label">Rejected at Intake</span>
              <input className="text-input" type="number" min="0" value={form.rejectedBatchesCount} onChange={(e) => updateField('rejectedBatchesCount', e.target.value)} />
            </label>
          </div>

          <div className="form-columns">
            <label className="field-group">
              <span className="field-label">Humidity (%)</span>
              <input className="text-input" type="number" min="30" max="95" value={form.humidityPct} onChange={(e) => updateField('humidityPct', e.target.value)} />
            </label>
            <label className="field-group">
              <span className="field-label">Storage Temperature (°C)</span>
              <input className="text-input" type="number" value={form.storageTempC} onChange={(e) => updateField('storageTempC', e.target.value)} />
            </label>
          </div>

          <div className="form-columns">
            <label className="field-group">
              <span className="field-label">Transit Time (hrs)</span>
              <input className="text-input" type="number" value={form.transitTimeHrs} onChange={(e) => updateField('transitTimeHrs', e.target.value)} />
            </label>
            <label className="field-group">
              <span className="field-label">Distance (km)</span>
              <input className="text-input" type="number" value={form.distanceKm} onChange={(e) => updateField('distanceKm', e.target.value)} />
            </label>
          </div>

          <label className="field-group">
            <span className="field-label">Operational Notes (Vehicle ID, Destination, etc.)</span>
            <textarea className="text-area" placeholder="Vehicle KA-01-XX-0000 | Destination: Mysuru Unit..." value={form.notes} onChange={(e) => updateField('notes', e.target.value)} style={{ minHeight: 80 }} />
          </label>

          <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
            <button className="ghost-button" onClick={calculateRisk} type="button" disabled={scannedBatches.length === 0}>Evaluate Fraud Risks</button>
            <button className="button" type="submit" disabled={scannedBatches.length === 0}>Seal Collection Handoff</button>
          </div>

          {loadingRisk && <LoadingSpinner label="AI screening for adulteration patterns..." />}
          {riskPreview && (
            <div className="section-stack">
              <RiskBadge score={riskPreview.score} status={riskPreview.status} />
              {riskPreview.reasons.length > 0 && (
                <ul className="reason-list">
                  {riskPreview.reasons.map((r) => <li key={r}>{r}</li>)}
                </ul>
              )}
            </div>
          )}
        </form>
      </div>

      <div className="section-card">
        <div className="eyebrow">Recent Aggregation Events</div>
        <div className="table-shell">
          <table>
            <thead>
              <tr>
                <th>Batch ID</th>
                <th>Sources</th>
                <th>Actual Weight</th>
                <th>Variance</th>
                <th>Risk</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {recentCollections.map((log) => (
                <tr key={log.id}>
                  <td><code>{log.batchId}</code></td>
                  <td>{log.numSourceBatches || 1} units</td>
                  <td>{formatWeight(log.newWeightKg)}</td>
                  <td style={{ color: Math.abs(log.weightVariancePct || 0) > 12 ? 'var(--danger)' : 'inherit' }}>{log.weightVariancePct || 0}%</td>
                  <td><RiskBadge score={log.riskScore} status={log.riskStatus} /></td>
                  <td>{formatDate(log.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  )
}

