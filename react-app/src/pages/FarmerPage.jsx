import { useState } from 'react'
import { QRCode } from 'react-qr-code'
import DashboardLayout from '../components/DashboardLayout.jsx'
import PageTitle from '../components/PageTitle.jsx'
import ProductAnalyticsCard from '../components/ProductAnalyticsCard.jsx'
import { HERBS, HERB_PROFILES, FALLBACK_COORDS } from '../lib/constants.js'
import { daysBetween, formatCoords, formatDateTime, formatWeight, toIsoDate } from '../lib/formatters.js'
import { useToast } from '../context/ToastContext.jsx'
import { useTraceChain } from '../context/TraceChainContext.jsx'
import { generateDataHash } from '../lib/cryptoUtils.js'

const today = toIsoDate(new Date())

const SEASONS = ['spring', 'summer', 'monsoon', 'winter']
const COLLECTION_METHODS = ['sustainable', 'destructive']

export default function FarmerPage() {
  const { addToast } = useToast()
  const { batches, createBatch } = useTraceChain()
  const [sourceType, setSourceType] = useState('FARM')
  const [submitting, setSubmitting] = useState(false)
  const [submittedBatch, setSubmittedBatch] = useState(null)

  // ── FARM form state
  const [farmForm, setFarmForm] = useState({
    herbName: 'Ashwagandha',
    latinName: 'Withania somnifera',
    quantityKg: 50,
    harvestDate: today,
    gpsLat: FALLBACK_COORDS.lat,
    gpsLong: FALLBACK_COORDS.long,
    organicCertified: false,
    pesticideUsed: false,
    notes: '',
  })

  // ── WILD form state
  const [wildForm, setWildForm] = useState({
    forestZone: '',
    gpsLat: FALLBACK_COORDS.lat,
    gpsLong: FALLBACK_COORDS.long,
    speciesCollected: 'Ashwagandha',
    collectionMethod: 'sustainable',
    quantityKg: 20,
    season: 'monsoon',
    notes: '',
  })

  const daysSinceHarvest = daysBetween(farmForm.harvestDate)
  const herbProfile = HERB_PROFILES[farmForm.herbName] ?? HERB_PROFILES.Ashwagandha

  function updateFarm(key, value) {
    setFarmForm((c) => ({ ...c, [key]: value }))
  }

  function updateWild(key, value) {
    setWildForm((c) => ({ ...c, [key]: value }))
  }

  function handleHerbChange(nextHerb) {
    const nextProfile = HERB_PROFILES[nextHerb] ?? HERB_PROFILES.Ashwagandha
    setFarmForm((c) => ({
      ...c,
      herbName: nextHerb,
      latinName: nextProfile.latinName ?? '',
    }))
  }

  function captureGps(setter) {
    if (!navigator.geolocation) {
      addToast({ type: 'warning', title: 'GPS fallback', message: `Using fallback coordinates ${formatCoords(FALLBACK_COORDS.lat, FALLBACK_COORDS.long)}.` })
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setter('gpsLat', Number(pos.coords.latitude.toFixed(4)))
        setter('gpsLong', Number(pos.coords.longitude.toFixed(4)))
        addToast({ type: 'success', title: 'GPS captured', message: `Location: ${formatCoords(pos.coords.latitude, pos.coords.longitude)}` })
      },
      () => {
        setter('gpsLat', FALLBACK_COORDS.lat)
        setter('gpsLong', FALLBACK_COORDS.long)
        addToast({ type: 'warning', title: 'GPS unavailable', message: `Fallback: ${FALLBACK_COORDS.place}` })
      },
    )
  }

  async function handleSubmit(event) {
    event.preventDefault()

    // --- Hard Blocks ---
    const now = new Date()
    const selectedDate = new Date(sourceType === 'FARM' ? farmForm.harvestDate : today)

    if (selectedDate > now) {
      addToast({ type: 'error', title: 'Invalid Date', message: 'Harvest date cannot be in the future' })
      return
    }

    const lat = Number(sourceType === 'FARM' ? farmForm.gpsLat : wildForm.gpsLat)
    const lng = Number(sourceType === 'FARM' ? farmForm.gpsLong : wildForm.gpsLong)

    // India bounds: lat 8-37, long 68-97
    if (lat < 8 || lat > 37 || lng < 68 || lng > 97) {
      addToast({ type: 'error', title: 'Invalid Location', message: 'GPS must be within India (Lat 8-37, Long 68-97)' })
      return
    }

    setSubmitting(true)
    try {
      const actorId = `${sourceType === 'WILD' ? 'WLC' : 'FRM'}-${String(batches.length + 1).padStart(3, '0')}`

      let payload
      if (sourceType === 'FARM') {
        payload = {
          sourceType: 'FARM',
          herbName: farmForm.herbName,
          latinName: farmForm.latinName,
          productName: `${farmForm.herbName} ${herbProfile.products[0]}`,
          formulationTarget: herbProfile.products[0],
          actorId,
          weightKg: Number(farmForm.quantityKg),
          quantityKg: Number(farmForm.quantityKg),
          gpsLat: Number(farmForm.gpsLat),
          gpsLong: Number(farmForm.gpsLong),
          harvestDate: farmForm.harvestDate,
          daysSinceHarvest,
          organicCertified: farmForm.organicCertified,
          pesticideUsed: farmForm.pesticideUsed,
          notes: farmForm.notes,
        }
      } else {
        payload = {
          sourceType: 'WILD',
          herbName: wildForm.speciesCollected,
          productName: `${wildForm.speciesCollected} ${(HERB_PROFILES[wildForm.speciesCollected] ?? HERB_PROFILES.Ashwagandha).products[0]}`,
          formulationTarget: (HERB_PROFILES[wildForm.speciesCollected] ?? HERB_PROFILES.Ashwagandha).products[0],
          actorId,
          weightKg: Number(wildForm.quantityKg),
          quantityKg: Number(wildForm.quantityKg),
          gpsLat: Number(wildForm.gpsLat),
          gpsLong: Number(wildForm.gpsLong),
          forestZone: wildForm.forestZone,
          speciesCollected: wildForm.speciesCollected,
          collectionMethod: wildForm.collectionMethod,
          season: wildForm.season,
          harvestDate: today,
          daysSinceHarvest: 0,
          notes: wildForm.notes,
        }
      }

      const dataHash = await generateDataHash(payload)
      const result = await createBatch({ ...payload, dataHash })
      setSubmittedBatch(result.batch)
      addToast({
        type: 'success',
        title: `Batch ${result.batch.batchId} logged`,
        message: `TX: ${result.batch.txHash}${result.synced ? '' : ' | Saved locally.'}`,
      })
    } catch (error) {
      addToast({ type: 'error', title: 'Batch logging failed', message: error.message ?? 'Unable to record batch.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <DashboardLayout
      roleLabel="Source Logging"
      roleKey="farmer"
      title="Log New Herb Batch"
      subtitle="Capture raw herb origin data — the foundation of every finished Ayurvedic product's traceability chain."
      actions={<PageTitle title="Farmer / Wild Collector" />}
    >
      {/* Role Toggle */}
      <div className="section-card">
        <div className="eyebrow">Source Type</div>
        <div className="pill-toggle" role="tablist" aria-label="Collector type" style={{ marginTop: 12 }}>
          <button className={sourceType === 'FARM' ? 'active-pill' : ''} onClick={() => setSourceType('FARM')} type="button">
            🌾 Farmer
          </button>
          <button className={sourceType === 'WILD' ? 'active-pill' : ''} onClick={() => setSourceType('WILD')} type="button">
            🌿 Wild Collector
          </button>
        </div>
        {sourceType === 'WILD' && (
          <div className="role-warning" style={{ marginTop: 12 }}>
            Wild collection requires forest zone, collection method, and season documentation for sustainability compliance.
          </div>
        )}
      </div>

      <div className="summary-grid">
        <form className="form-grid" onSubmit={handleSubmit}>
          {sourceType === 'FARM' ? (
            <>
              <div className="eyebrow">🌾 Farm Data Fields</div>
              <div className="form-columns">
                <label className="field-group">
                  <span className="field-label">Herb Species (Common Name)</span>
                  <select className="select-input" value={farmForm.herbName} onChange={(e) => handleHerbChange(e.target.value)}>
                    {HERBS.map((herb) => <option key={herb}>{herb}</option>)}
                  </select>
                </label>
                <label className="field-group">
                  <span className="field-label">Botanical Name</span>
                  <input className="text-input" value={farmForm.latinName} onChange={(e) => updateFarm('latinName', e.target.value)} placeholder="e.g. Withania somnifera" />
                </label>
                <label className="field-group">
                  <span className="field-label">Quantity (kg)</span>
                  <input className="text-input" type="number" min="0" step="0.01" value={farmForm.quantityKg} onChange={(e) => updateFarm('quantityKg', e.target.value)} />
                </label>
                <label className="field-group">
                  <span className="field-label">Harvest Date</span>
                  <input className="date-input" type="date" value={farmForm.harvestDate} onChange={(e) => updateFarm('harvestDate', e.target.value)} />
                </label>
                <label className="field-group">
                  <span className="field-label">Days Since Harvest</span>
                  <input className="text-input" readOnly value={String(daysSinceHarvest)} />
                  <span className="field-help">Auto-calculated.</span>
                </label>
                <div className="field-group">
                  <span className="field-label">GPS Location</span>
                  <input className="text-input" readOnly value={formatCoords(farmForm.gpsLat, farmForm.gpsLong)} />
                  <button className="ghost-button" onClick={() => captureGps(updateFarm)} type="button">📍 Capture GPS</button>
                </div>
              </div>

              {/* Checkboxes */}
              <div className="checkbox-row">
                <label className="checkbox-label">
                  <input type="checkbox" checked={farmForm.organicCertified} onChange={(e) => updateFarm('organicCertified', e.checked)} />
                  <span>✅ Organic Certified</span>
                </label>
                <label className="checkbox-label">
                  <input type="checkbox" checked={farmForm.pesticideUsed} onChange={(e) => updateFarm('pesticideUsed', e.checked)} />
                  <span>⚠ Pesticide Used</span>
                </label>
              </div>
              {farmForm.pesticideUsed && (
                <div className="risk-banner" style={{ fontSize: '0.9rem' }}>
                  ⚠ Pesticide use declared — this will increase the risk score for the downstream product
                </div>
              )}
            </>
          ) : (
            <>
              <div className="eyebrow">🌿 Wild Collection Data Fields</div>
              <div className="form-columns">
                <label className="field-group">
                  <span className="field-label">Forest Zone</span>
                  <input className="text-input" placeholder="e.g. Chamundi Reserve Edge" value={wildForm.forestZone} onChange={(e) => updateWild('forestZone', e.target.value)} required />
                </label>
                <label className="field-group">
                  <span className="field-label">Species Collected</span>
                  <select className="select-input" value={wildForm.speciesCollected} onChange={(e) => updateWild('speciesCollected', e.target.value)}>
                    {HERBS.map((herb) => <option key={herb}>{herb}</option>)}
                  </select>
                </label>
                <label className="field-group">
                  <span className="field-label">Collection Method</span>
                  <select className="select-input" value={wildForm.collectionMethod} onChange={(e) => updateWild('collectionMethod', e.target.value)}>
                    {COLLECTION_METHODS.map((m) => <option key={m} value={m}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>)}
                  </select>
                  {wildForm.collectionMethod === 'destructive' && (
                    <span className="field-help" style={{ color: 'var(--danger)' }}>⛔ Destructive method flags species sustainability risk</span>
                  )}
                </label>
                <label className="field-group">
                  <span className="field-label">Quantity (kg)</span>
                  <input className="text-input" type="number" min="0" step="0.01" value={wildForm.quantityKg} onChange={(e) => updateWild('quantityKg', e.target.value)} />
                </label>
                <label className="field-group">
                  <span className="field-label">Season</span>
                  <select className="select-input" value={wildForm.season} onChange={(e) => updateWild('season', e.target.value)}>
                    {SEASONS.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                  </select>
                </label>
                <div className="field-group">
                  <span className="field-label">Forest GPS</span>
                  <input className="text-input" readOnly value={formatCoords(wildForm.gpsLat, wildForm.gpsLong)} />
                  <button className="ghost-button" onClick={() => captureGps(updateWild)} type="button">📍 Capture GPS</button>
                </div>
              </div>
            </>
          )}

          <label className="field-group">
            <span className="field-label">Notes</span>
            <textarea
              className="text-area"
              value={sourceType === 'FARM' ? farmForm.notes : wildForm.notes}
              onChange={(e) => sourceType === 'FARM' ? updateFarm('notes', e.target.value) : updateWild('notes', e.target.value)}
            />
          </label>

          <button className="button" disabled={submitting} type="submit">
            {submitting ? '⏳ Logging...' : '🔗 Log Raw Herb Batch on Chain'}
          </button>
        </form>

        <div className="section-stack">
          <ProductAnalyticsCard
            daysSinceHarvest={daysSinceHarvest}
            herbName={sourceType === 'FARM' ? farmForm.herbName : wildForm.speciesCollected}
            productName={`${sourceType === 'FARM' ? farmForm.herbName : wildForm.speciesCollected} ${herbProfile.products[0]}`}
            sourceType={sourceType}
            moisture={10}
            pesticide={sourceType === 'FARM' ? farmForm.pesticideUsed : false}
            organic={sourceType === 'FARM' ? farmForm.organicCertified : true}
          />

          <div className="section-card">
            <div className="eyebrow">QR Output</div>
            <h2 className="section-title">Batch verification QR</h2>
            {submittedBatch ? (
              <>
                <div className="qr-shell">
                  <QRCode size={200} value={submittedBatch.batchId} />
                </div>
                <p className="timeline-copy" style={{ marginTop: 14, wordBreak: 'break-all' }}>
                  {submittedBatch.batchId} | {submittedBatch.txHash}
                </p>
              </>
            ) : (
              <div className="empty-state">Submit a new batch to generate its QR.</div>
            )}
          </div>

          <div className="section-card">
            <div className="eyebrow">Chain Origin Rules</div>
            <ul className="list-clean">
              <li>🌾 Farmer logs the raw herb — not a finished product</li>
              <li>🌿 Wild collectors add forest zone + sustainability method</li>
              <li>📍 GPS captured at 4-decimal precision</li>
              <li>🔗 Each batch anchored with an immutable TX hash</li>
              <li>⚠ Pesticide use declared flags potential risk factors</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Recent Batches Table */}
      <div className="section-card">
        <div className="eyebrow">Recent Raw Herb Batches</div>
        <h2 className="section-title">Live source entries</h2>
        <div className="table-shell">
          <table>
            <thead>
              <tr>
                <th>Batch ID</th>
                <th>Herb / Species</th>
                <th>Source</th>
                <th>Quantity</th>
                <th>GPS</th>
                <th>Date</th>
                <th>Organic</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {batches.map((batch) => (
                <tr key={batch.id}>
                  <td><code style={{ fontSize: '0.82rem', color: 'var(--accent)' }}>{batch.batchId}</code></td>
                  <td>
                    <div>{batch.herbName}</div>
                    {batch.latinName && <div style={{ fontSize: '0.78rem', color: 'var(--subtext)', fontStyle: 'italic' }}>{batch.latinName}</div>}
                  </td>
                  <td>
                    <span className={`mini-pill ${batch.sourceType === 'WILD' ? 'risk-suspicious' : 'risk-clean'}`}>
                      {batch.sourceType === 'WILD' ? '🌿 Wild' : '🌾 Farm'}
                    </span>
                  </td>
                  <td>{formatWeight(batch.weightKg ?? batch.quantityKg)}</td>
                  <td>{formatCoords(batch.gpsLat, batch.gpsLong)}</td>
                  <td>{formatDateTime(batch.createdAt)}</td>
                  <td>
                    {batch.organicCertified === true ? (
                      <span className="mini-pill risk-clean">✅ Yes</span>
                    ) : batch.organicCertified === false ? (
                      <span className="mini-pill" style={{ background: 'rgba(148,163,184,0.1)', color: 'var(--subtext)' }}>No</span>
                    ) : '—'}
                  </td>
                  <td>
                    <span className={`status-pill ${batch.status === 'QUARANTINED' ? 'status-quarantined' :
                      batch.status === 'OVERRIDE_APPROVED' ? 'status-override' :
                        batch.status === 'CONFIRMED_FRAUD' ? 'status-confirmed' : 'status-active'
                      }`}>
                      {batch.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  )
}

