import { useState, useMemo } from 'react'
import { QRCode } from 'react-qr-code'
import { Link } from 'react-router-dom'
import DashboardLayout from '../components/DashboardLayout.jsx'
import PageTitle from '../components/PageTitle.jsx'
import RiskBadge from '../components/RiskBadge.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { useTraceChain } from '../context/TraceChainContext.jsx'
import { calculateManufacturerRisk, validateAyushLicense } from '../lib/risk.js'
import { formatDate, formatWeight, toIsoDate } from '../lib/formatters.js'
import { generateDataHash } from '../lib/cryptoUtils.js'

const PRODUCT_TYPES = ['churna', 'tablet', 'capsule', 'oil', 'syrup']

function addMonths(dateString, months) {
  const d = new Date(dateString)
  d.setMonth(d.getMonth() + months)
  return toIsoDate(d)
}

function TestBadge({ label, value }) {
  const color = value === 'pass' ? '#bbf7d0' : value === 'fail' ? '#fecaca' : '#fde68a'
  const bg = value === 'pass' ? 'rgba(16,185,129,0.14)' : value === 'fail' ? 'rgba(239,68,68,0.18)' : 'rgba(245,158,11,0.14)'
  const icon = value === 'pass' ? '✅' : value === 'fail' ? '❌' : '⏳'
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 999, background: bg, color, fontWeight: 700, fontSize: '0.82rem' }}>
      {icon} {label}
    </span>
  )
}

export default function ManufacturerPage() {
  const { addToast } = useToast()
  const { batches, manufacturingLogs, processingLogs, getBatchChain, createManufacturingLog } = useTraceChain()

  // Multi-batch input
  const [batchInput, setBatchInput] = useState('')
  const [inputBatches, setInputBatches] = useState([])
  const [generatedPayload, setGeneratedPayload] = useState(null)

  const today = toIsoDate(new Date())
  const [form, setForm] = useState({
    productName: 'Ashwagandha Churna 100g',
    productType: 'churna',
    ayushLicenseNumber: 'KA/G/M/1234/2024',
    otherIngredients: '',
    unitsProduced: 500,
    manufacturingDate: today,
    expiryDate: addMonths(today, 24),
    heavyMetalTest: 'pass',
    microbialTest: 'pass',
    potencyTest: 'pass',
    notes: '',
  })

  const [showMfgWarning, setShowMfgWarning] = useState(false)
  const [bypassMfgWarning, setBypassMfgWarning] = useState(false)

  function updateField(key, value) {
    setForm((c) => ({ ...c, [key]: value }))
  }

  function addInputBatch() {
    const id = batchInput.trim().toUpperCase()
    if (!id) return
    if (inputBatches.find((b) => b.batchId === id)) {
      addToast({ type: 'warning', title: 'Already added', message: `Batch ${id} is already listed.` })
      return
    }
    const found = batches.find((item) => item.batchId === id)
    if (!found) {
      addToast({ type: 'error', title: 'Batch not found', message: `No batch "${id}" in ledger.` })
      return
    }
    setInputBatches((prev) => [...prev, found])
    setBatchInput('')
  }

  function removeInputBatch(batchId) {
    setInputBatches((prev) => prev.filter((b) => b.batchId !== batchId))
  }

  // Cumulative chain risk from the best available chain data
  const chainData = useMemo(() => {
    if (!inputBatches.length) return null
    const chains = inputBatches.map((b) => getBatchChain(b.batchId))
    const collectorScores = chains.map((c) => c?.transitLog?.riskScore).filter((s) => s != null)
    const processorScores = chains.map((c) => c?.processingLog?.riskScore).filter((s) => s != null)
    const avgCollector = collectorScores.length ? collectorScores.reduce((a, b) => a + b, 0) / collectorScores.length : null
    const avgProcessor = processorScores.length ? processorScores.reduce((a, b) => a + b, 0) / processorScores.length : null
    const upstreamReasons = chains.flatMap((c) => [...(c?.transitLog?.reasons ?? []), ...(c?.processingLog?.reasons ?? [])])
    return { chains, collectorScores, processorScores, avgCollector, avgProcessor, upstreamReasons }
  }, [inputBatches, getBatchChain])

  const inputBatchRiskScores = chainData ? [...(chainData.collectorScores), ...(chainData.processorScores)] : []

  const manufacturerRisk = calculateManufacturerRisk({
    ayushLicenseNumber: form.ayushLicenseNumber,
    manufacturingDate: form.manufacturingDate,
    expiryDate: form.expiryDate,
    heavyMetalTest: form.heavyMetalTest,
    microbialTest: form.microbialTest,
    potencyTest: form.potencyTest,
    inputBatchRiskScores,
  })

  // Weighted final score: collector×0.40 + processor×0.35 + manufacturer×0.25
  const finalScore = useMemo(() => {
    const c = chainData?.avgCollector
    const p = chainData?.avgProcessor
    const m = manufacturerRisk.score
    if (c != null && p != null) return Math.round(c * 0.40 + p * 0.35 + m * 0.25)
    if (c != null) return Math.round(c * 0.53 + m * 0.47)
    return Math.round(m)
  }, [chainData, manufacturerRisk.score])

  const ayushValid = validateAyushLicense(form.ayushLicenseNumber)
  const expiryMonths = form.manufacturingDate && form.expiryDate
    ? Math.round((new Date(form.expiryDate) - new Date(form.manufacturingDate)) / (1000 * 60 * 60 * 24 * 30))
    : 0

  async function handleSubmit(event) {
    if (event) event.preventDefault()
    if (!inputBatches.length) {
      addToast({ type: 'error', title: 'No input batches', message: 'Add at least one processed batch.' })
      return
    }

    // --- Hard Blocks ---
    const mfgDate = new Date(form.manufacturingDate)
    const expDate = new Date(form.expiryDate)
    const oneYear = 365 * 24 * 60 * 60 * 1000
    if (expDate - mfgDate < oneYear) {
      addToast({ type: 'error', title: 'Hard Block: Shelf Life', message: 'Expiry date must be at least 1 year from manufacturing date' })
      return
    }

    if (form.heavyMetalTest === 'pending' || form.microbialTest === 'pending' || form.potencyTest === 'pending') {
      addToast({ type: 'error', title: 'Incomplete Tests', message: 'All 3 quality tests must be filled (cannot submit with Pending)' })
      return
    }

    // --- Warnings ---
    if (Number(form.unitsProduced) > 100000 && !bypassMfgWarning) {
      setShowMfgWarning(true)
      return
    }

    const allReasons = [...(chainData?.upstreamReasons ?? []), ...manufacturerRisk.reasons]
    const finalStatus = finalScore >= 75 ? 'HIGH_RISK' : finalScore >= 45 ? 'SUSPICIOUS' : 'CLEAN'
    const primaryBatch = inputBatches[0]

    const mfgPayload = {
      batchId: primaryBatch.batchId,
      herb: primaryBatch.herbName,
      productName: form.productName,
      productType: form.productType,
      ayushLicenseNumber: form.ayushLicenseNumber,
      otherIngredients: form.otherIngredients,
      unitsProduced: form.unitsProduced,
      manufacturingDate: form.manufacturingDate,
      expiryDate: form.expiryDate,
      heavyMetalTest: form.heavyMetalTest,
      microbialTest: form.microbialTest,
      potencyTest: form.potencyTest,
      inputBatches: inputBatches.map((b) => b.batchId),
      finalRiskScore: finalScore,
      finalStatus,
      riskReasons: allReasons,
      manufacturerRiskScore: manufacturerRisk.score,
      verifyUrl: `${window.location.origin}/consumer?batch=${primaryBatch.batchId}`,
    }

    try {
      const dataHash = await generateDataHash(mfgPayload)

      await createManufacturingLog({
        ...mfgPayload,
        manufacturerId: `MFG-${String(manufacturingLogs.length + 501).padStart(3, '0')}`,
        batchSizeUnits: Number(form.unitsProduced),
        packagingDate: form.manufacturingDate,
        qrPayload: mfgPayload,
        cumulativeRiskScore: finalScore,
        dataHash,
      })
      setGeneratedPayload(mfgPayload)
      setShowMfgWarning(false)
      setBypassMfgWarning(false)
      addToast({
        type: finalStatus === 'HIGH_RISK' ? 'warning' : 'success',
        title: `Final product QR generated — ${finalScore}/100`,
        message: `${form.productName} | AYUSH: ${form.ayushLicenseNumber}`,
      })
    } catch (error) {
      addToast({ type: 'error', title: 'Manufacturing log failed', message: error.message ?? 'Error creating product.' })
    }
  }

  return (
    <DashboardLayout
      roleLabel="Final Product Manufacturing"
      roleKey="manufacturer"
      title="Manufacturer Dashboard"
      subtitle="Convert processed herb material into finished Ayurvedic products (tablets, churna, oils). AYUSH license, quality tests, and expiry date are all verified by AI."
      actions={<PageTitle title="Manufacturer Dashboard" />}
    >
      <div className="summary-grid">
        {/* Input Batch Selection */}
        <div className="search-panel">
          <div className="eyebrow">Input Processed Batches</div>
          <div className="form-columns">
            <label className="field-group">
              <span className="field-label">Processed Batch ID</span>
              <input
                className="text-input"
                value={batchInput}
                onChange={(e) => setBatchInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addInputBatch())}
                placeholder="AYU-XXXX-XX"
              />
            </label>
          </div>
          <button className="button" onClick={addInputBatch} type="button">➕ Add Input Batch</button>

          {inputBatches.length > 0 && (
            <div className="section-stack" style={{ marginTop: 8 }}>
              {inputBatches.map((batch) => {
                const c = getBatchChain(batch.batchId)
                const collScore = c?.transitLog?.riskScore
                const procScore = c?.processingLog?.riskScore
                return (
                  <div key={batch.batchId} className="map-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--accent)', fontSize: '0.88rem' }}>{batch.batchId}</div>
                      <div className="timeline-copy">{batch.herbName}</div>
                      <div className="timeline-copy" style={{ fontSize: '0.8rem' }}>
                        Collector: {collScore != null ? `${collScore}/100` : '—'} | Processor: {procScore != null ? `${procScore}/100` : '—'}
                      </div>
                    </div>
                    <button className="danger-button" onClick={() => removeInputBatch(batch.batchId)} type="button" style={{ fontSize: '0.78rem', padding: '6px 10px' }}>✕</button>
                  </div>
                )
              })}

              {/* Weighted risk preview from upstream */}
              {chainData && (
                <div className="metric-item" style={{ background: 'rgba(30,58,138,0.15)', borderRadius: 14, padding: 14 }}>
                  <div className="eyebrow">Upstream Risk Summary</div>
                  {chainData.avgCollector != null && <div className="timeline-copy">Collector avg: {chainData.avgCollector.toFixed(1)}/100 (×0.40)</div>}
                  {chainData.avgProcessor != null && <div className="timeline-copy">Processor avg: {chainData.avgProcessor.toFixed(1)}/100 (×0.35)</div>}
                  <div className="timeline-copy">Manufacturer: {manufacturerRisk.score}/100 (×0.25)</div>
                  <div style={{ fontWeight: 800, fontSize: '1.4rem', color: finalScore >= 75 ? '#fecaca' : finalScore >= 45 ? '#fde68a' : '#bbf7d0', marginTop: 8 }}>
                    Final Score: {finalScore}/100
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Manufacturing Form */}
        <form className="form-grid" onSubmit={handleSubmit}>
          {showMfgWarning && (
            <div className="risk-banner" style={{ background: 'var(--amber-muted, #fff7ed)', border: '1px solid #fb923c', color: '#9a3412', marginBottom: 16 }}>
              <div style={{ fontWeight: 700 }}>⚠ Large Batch Warning</div>
              <div>Very large batch size ({'>'}100k units). Please verify quantity.</div>
              <button
                type="button"
                className="button"
                style={{ marginTop: 8, background: '#f97316', fontSize: '0.82rem', padding: '6px 12px' }}
                onClick={() => { setBypassMfgWarning(true); setTimeout(() => handleSubmit({ preventDefault: () => { } }), 0); }}
              >
                Submit Anyway
              </button>
            </div>
          )}
          <div className="eyebrow">Formulation & Product Data</div>
          <div className="form-columns">
            <label className="field-group">
              <span className="field-label">Product Name</span>
              <input className="text-input" value={form.productName} onChange={(e) => updateField('productName', e.target.value)} placeholder="Ashwagandha Churna 100g" />
            </label>
            <label className="field-group">
              <span className="field-label">Product Type</span>
              <select className="select-input" value={form.productType} onChange={(e) => updateField('productType', e.target.value)}>
                {PRODUCT_TYPES.map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
              </select>
            </label>
            <label className="field-group">
              <span className="field-label">AYUSH License Number</span>
              <input
                className={`text-input ${form.ayushLicenseNumber && !ayushValid ? 'input-error' : ''}`}
                value={form.ayushLicenseNumber}
                onChange={(e) => updateField('ayushLicenseNumber', e.target.value)}
                placeholder="KA/G/M/1234/2024"
              />
              {form.ayushLicenseNumber && !ayushValid ? (
                <span className="field-help" style={{ color: 'var(--danger)' }}>
                  ⛔ Invalid format — expected: Rej/G/M/1/2024 or KA/G/M/1234/2024
                </span>
              ) : form.ayushLicenseNumber && ayushValid ? (
                <span className="field-help" style={{ color: 'var(--accent)' }}>✅ Valid AYUSH license format</span>
              ) : null}
            </label>
            <label className="field-group">
              <span className="field-label">Units Produced</span>
              <input className="text-input" type="number" min="1" value={form.unitsProduced} onChange={(e) => updateField('unitsProduced', e.target.value)} />
            </label>
            <label className="field-group">
              <span className="field-label">Manufacturing Date</span>
              <input className="date-input" type="date" value={form.manufacturingDate} onChange={(e) => updateField('manufacturingDate', e.target.value)} />
            </label>
            <label className="field-group">
              <span className="field-label">Expiry Date</span>
              <input className="date-input" type="date" value={form.expiryDate} onChange={(e) => updateField('expiryDate', e.target.value)} />
              {expiryMonths > 0 && expiryMonths < 12 && (
                <span className="field-help" style={{ color: 'var(--danger)' }}>
                  ⚠ Only {expiryMonths} months until expiry — standard is ≥12 months
                </span>
              )}
              {expiryMonths >= 12 && (
                <span className="field-help" style={{ color: 'var(--accent)' }}>✅ {expiryMonths} months shelf life</span>
              )}
            </label>
          </div>

          <label className="field-group">
            <span className="field-label">Other Ingredients / Excipients</span>
            <textarea className="text-area" style={{ minHeight: 60 }} value={form.otherIngredients} onChange={(e) => updateField('otherIngredients', e.target.value)} placeholder="e.g. Magnesium stearate, microcrystalline cellulose" />
          </label>

          {/* Quality Tests */}
          <div className="eyebrow" style={{ marginTop: 4 }}>Quality Test Results</div>
          <div className="form-columns">
            <label className="field-group">
              <span className="field-label">Heavy Metal Test</span>
              <select className="select-input" value={form.heavyMetalTest} onChange={(e) => updateField('heavyMetalTest', e.target.value)}>
                <option value="pass">✅ Pass</option>
                <option value="fail">❌ Fail</option>
                <option value="pending">⏳ Pending</option>
              </select>
            </label>
            <label className="field-group">
              <span className="field-label">Microbial Test</span>
              <select className="select-input" value={form.microbialTest} onChange={(e) => updateField('microbialTest', e.target.value)}>
                <option value="pass">✅ Pass</option>
                <option value="fail">❌ Fail</option>
                <option value="pending">⏳ Pending</option>
              </select>
            </label>
            <label className="field-group">
              <span className="field-label">Potency Test</span>
              <select className="select-input" value={form.potencyTest} onChange={(e) => updateField('potencyTest', e.target.value)}>
                <option value="pass">✅ Pass</option>
                <option value="fail">❌ Fail</option>
                <option value="pending">⏳ Pending</option>
              </select>
            </label>
          </div>

          {/* Live manufacturer risk */}
          {(form.ayushLicenseNumber || form.heavyMetalTest === 'fail') && (
            <div className="section-stack">
              <RiskBadge score={manufacturerRisk.score} status={manufacturerRisk.status} />
              {manufacturerRisk.reasons.length > 0 && (
                <ul className="reason-list">
                  {manufacturerRisk.reasons.map((r) => <li key={r}>{r}</li>)}
                </ul>
              )}
            </div>
          )}

          <label className="field-group">
            <span className="field-label">Notes</span>
            <textarea className="text-area" style={{ minHeight: 60 }} value={form.notes} onChange={(e) => updateField('notes', e.target.value)} />
          </label>

          <button className="button" disabled={!inputBatches.length} type="submit">
            🔗 Generate Final Product QR
          </button>
        </form>
      </div>

      {/* QR & Preview */}
      {generatedPayload && (
        <div className="summary-grid" style={{ marginTop: 0 }}>
          <div className="section-card">
            <div className="eyebrow">Consumer Product QR</div>
            <div className="qr-shell">
              <QRCode size={220} value={JSON.stringify({ batchId: generatedPayload.batchId, url: generatedPayload.verifyUrl })} />
            </div>
            <div style={{ marginTop: 16, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <button className="ghost-button" onClick={() => window.print()} type="button">🖨 Print / Download</button>
              <Link className="button" to={`/consumer?batch=${generatedPayload.batchId}`}>👁 Preview Consumer View</Link>
            </div>
          </div>

          <div className="section-card">
            <div className="eyebrow">Product Summary</div>
            <h3 style={{ margin: '8px 0' }}>{generatedPayload.productName}</h3>
            <div className="timeline-copy">🌿 Herb: {generatedPayload.herb}</div>
            <div className="timeline-copy">📋 Type: {generatedPayload.productType}</div>
            <div className="timeline-copy">🏥 AYUSH: <strong>{generatedPayload.ayushLicenseNumber}</strong></div>
            <div className="timeline-copy">📦 Units: {generatedPayload.unitsProduced}</div>
            <div className="timeline-copy">📅 Mfg: {formatDate(generatedPayload.manufacturingDate)} | Exp: {formatDate(generatedPayload.expiryDate)}</div>
            <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <TestBadge label="Heavy Metal" value={generatedPayload.heavyMetalTest} />
              <TestBadge label="Microbial" value={generatedPayload.microbialTest} />
              <TestBadge label="Potency" value={generatedPayload.potencyTest} />
            </div>
            <div style={{ marginTop: 12 }}>
              <RiskBadge score={generatedPayload.finalRiskScore} status={generatedPayload.finalStatus} />
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}
