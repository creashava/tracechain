import { useState } from 'react'
import DashboardLayout from '../components/DashboardLayout.jsx'
import PageTitle from '../components/PageTitle.jsx'
import RiskBadge from '../components/RiskBadge.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { useTraceChain } from '../context/TraceChainContext.jsx'
import { calculateProcessingRisk, getProcessMinDuration, PROCESS_MIN_DURATION } from '../lib/risk.js'
import { formatDateTime, formatWeight } from '../lib/formatters.js'
import { generateBatchId } from '../lib/formatters.js'

const PROCESS_TYPES = [
  { value: 'sun_drying', label: '☀️ Sun Drying', minHrs: 48 },
  { value: 'mechanical_drying', label: '⚙️ Mechanical Drying', minHrs: 12 },
  { value: 'steam_extraction', label: '💨 Steam Extraction', minHrs: 6 },
  { value: 'cold_press', label: '🧊 Cold Press', minHrs: 8 },
  { value: 'grinding', label: '⚙️ Grinding', minHrs: 2 },
]

export default function ProcessorPage() {
  const { addToast } = useToast()
  const { batches, processingLogs, getBatchChain, createProcessingLog } = useTraceChain()
  const [batchId, setBatchId] = useState('')
  const [selectedBatchId, setSelectedBatchId] = useState('')
  const [form, setForm] = useState({
    processType: 'sun_drying',
    startTime: '2026-04-24T08:00',
    endTime: '2026-04-26T08:00',     // 48hrs default for sun_drying
    outputWeightKg: 0,
    temperatureC: 36,
    moistureContentPct: 8,
    qualityResult: 'pass',
    notes: '',
  })

  const chain = selectedBatchId ? getBatchChain(selectedBatchId) : null
  const inputWeight = chain?.transitLog?.newWeightKg ?? chain?.transitLog?.combinedWeightKg ?? chain?.batch?.weightKg ?? chain?.batch?.quantityKg ?? 0

  const processingTimeHours =
    form.startTime && form.endTime
      ? Math.max(0, (new Date(form.endTime) - new Date(form.startTime)) / (1000 * 60 * 60))
      : 0

  const minDuration = getProcessMinDuration(form.processType)
  const tooShort = processingTimeHours > 0 && processingTimeHours < minDuration
  const weightImpossible = Number(form.outputWeightKg) > Number(inputWeight) && Number(inputWeight) > 0

  const riskPreview = calculateProcessingRisk({
    processType: form.processType,
    processingTimeHours,
    inputWeightKg: inputWeight,
    outputWeightKg: Number(form.outputWeightKg),
    temperatureC: Number(form.temperatureC),
    moistureContentPct: Number(form.moistureContentPct),
  })

  // Auto-generate output batch ID
  const outputBatchId = selectedBatchId ? `PRC-${selectedBatchId}-${processingLogs.length + 1}` : ''

  function updateField(key, value) {
    setForm((c) => ({ ...c, [key]: value }))
  }

  function handleProcessTypeChange(nextType) {
    updateField('processType', nextType)
    // Adjust end time to meet minimum duration
    const minHrs = PROCESS_MIN_DURATION[nextType] ?? 4
    const start = new Date(form.startTime)
    const autoEnd = new Date(start.getTime() + minHrs * 60 * 60 * 1000)
    const pad = (n) => String(n).padStart(2, '0')
    updateField('endTime', `${autoEnd.getFullYear()}-${pad(autoEnd.getMonth() + 1)}-${pad(autoEnd.getDate())}T${pad(autoEnd.getHours())}:${pad(autoEnd.getMinutes())}`)
  }

  function loadBatch() {
    const nextId = batchId.trim().toUpperCase()
    const exists = batches.find((item) => item.batchId === nextId)
    if (!exists) {
      addToast({ type: 'error', title: 'Batch not found', message: 'Load a valid collected batch first.' })
      return
    }
    const nextChain = getBatchChain(nextId)
    setSelectedBatchId(nextId)
    const w = nextChain?.transitLog?.combinedWeightKg ?? nextChain?.transitLog?.newWeightKg ?? exists.weightKg ?? exists.quantityKg
    updateField('outputWeightKg', (Number(w) * 0.65).toFixed(2)) // realistic initial estimate (~35% moisture loss)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!chain?.batch) return

    if (chain.batch.status === 'QUARANTINED') {
      addToast({ type: 'warning', title: 'Batch quarantined', message: 'Cannot process until Admin clears quarantine.' })
      return
    }

    if (weightImpossible) {
      addToast({ type: 'error', title: 'Impossible weight', message: 'Output weight cannot exceed input. Processing always reduces weight.' })
      return
    }

    try {
      await createProcessingLog({
        batchId: chain.batch.batchId,
        processorId: `PRC-${String(processingLogs.length + 71).padStart(3, '0')}`,
        processType: form.processType,
        startTime: new Date(form.startTime).toISOString(),
        endTime: new Date(form.endTime).toISOString(),
        processingTimeHours: Number(processingTimeHours.toFixed(2)),
        inputWeightKg: Number(inputWeight),
        outputWeightKg: Number(form.outputWeightKg),
        temperature: Number(form.temperatureC),
        moistureContentPct: Number(form.moistureContentPct),
        qualityResult: form.qualityResult,
        outputBatchId,
        notes: form.notes,
        riskScore: riskPreview.score,
        riskStatus: riskPreview.status,
        reasons: riskPreview.reasons,
      })

      addToast({
        type: riskPreview.status === 'HIGH_RISK' ? 'warning' : 'success',
        title: `Processing logged — Risk: ${riskPreview.score}/100`,
        message: `Output batch: ${outputBatchId}`,
      })
    } catch (error) {
      addToast({ type: 'error', title: 'Processing save failed', message: error.message ?? 'Unable to record.' })
    }
  }

  return (
    <DashboardLayout
      roleLabel="Processing Facility"
      roleKey="processor"
      title="Processing Facility Log"
      subtitle="Raw herb → dried/extracted/ground material. Weight ALWAYS decreases. Any output > input is physically impossible and triggers immediate fraud flag."
      actions={<PageTitle title="Processor Dashboard" />}
    >
      <div className="summary-grid">
        {/* Batch Intake */}
        <div className="search-panel">
          <div className="eyebrow">Batch Intake</div>
          <label className="field-group">
            <span className="field-label">Scan or Enter Batch ID</span>
            <input className="text-input" value={batchId} onChange={(e) => setBatchId(e.target.value.toUpperCase())} placeholder="AYU-XXXX-XX" />
          </label>
          <button className="button" onClick={loadBatch} type="button">Load Batch</button>

          {chain?.batch ? (
            <div className="journey-summary">
              <h3>{chain.batch.batchId}</h3>
              <p className="timeline-copy">🌿 Herb: {chain.batch.herbName}</p>
              <p className="timeline-copy">📦 Input weight: <strong style={{ color: 'var(--accent)' }}>{formatWeight(inputWeight)}</strong></p>
              <p className="timeline-copy">Collector risk: {chain.transitLog ? `${chain.transitLog.riskScore}/100` : 'Pending'}</p>
              <p className="timeline-copy">Status: {chain.batch.status}</p>
              {chain.batch.status === 'QUARANTINED' && (
                <div className="risk-banner" style={{ marginTop: 12 }}>🚨 Cannot process quarantined batch until Admin review.</div>
              )}
            </div>
          ) : null}

          {/* Process type guide */}
          <div className="section-card" style={{ marginTop: 8 }}>
            <div className="eyebrow">Minimum Duration Rules</div>
            <ul className="list-clean" style={{ marginTop: 8 }}>
              {PROCESS_TYPES.map((pt) => (
                <li key={pt.value} style={{ fontSize: '0.85rem', color: pt.value === form.processType ? 'var(--accent)' : 'var(--subtext)' }}>
                  {pt.label} — ≥{pt.minHrs} hrs {pt.value === form.processType ? '← current' : ''}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Processing Form */}
        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="eyebrow">Processing Parameters</div>
          <div className="form-columns">
            <label className="field-group">
              <span className="field-label">Process Type</span>
              <select className="select-input" value={form.processType} onChange={(e) => handleProcessTypeChange(e.target.value)}>
                {PROCESS_TYPES.map((pt) => (
                  <option key={pt.value} value={pt.value}>{pt.label}</option>
                ))}
              </select>
              <span className="field-help">Minimum: ≥{minDuration} hrs for {form.processType.replace(/_/g, ' ')}</span>
            </label>
            <label className="field-group">
              <span className="field-label">Temperature Maintained (°C)</span>
              <input className="text-input" type="number" step="0.1" value={form.temperatureC} onChange={(e) => updateField('temperatureC', e.target.value)} />
            </label>
            <label className="field-group">
              <span className="field-label">Start Time</span>
              <input className="text-input" type="datetime-local" value={form.startTime} onChange={(e) => updateField('startTime', e.target.value)} />
            </label>
            <label className="field-group">
              <span className="field-label">End Time</span>
              <input className="text-input" type="datetime-local" value={form.endTime} onChange={(e) => updateField('endTime', e.target.value)} />
              {tooShort && (
                <span className="field-help" style={{ color: 'var(--danger)' }}>
                  ⚠ Only {processingTimeHours.toFixed(1)} hrs — minimum is {minDuration} hrs for {form.processType.replace(/_/g, ' ')}
                </span>
              )}
            </label>
            <label className="field-group">
              <span className="field-label">Processing Time</span>
              <input className="text-input" readOnly value={`${processingTimeHours.toFixed(2)} hrs`} />
            </label>
            <label className="field-group">
              <span className="field-label">Input Weight (kg)</span>
              <input className="text-input" readOnly value={inputWeight} />
            </label>
            <label className="field-group">
              <span className="field-label">Output Weight (kg)</span>
              <input
                className={`text-input ${weightImpossible ? 'input-error' : ''}`}
                type="number"
                step="0.01"
                value={form.outputWeightKg}
                onChange={(e) => updateField('outputWeightKg', e.target.value)}
              />
              {weightImpossible ? (
                <span className="field-help" style={{ color: 'var(--danger)', fontWeight: 700 }}>
                  ⛔ IMPOSSIBLE: Output ({Number(form.outputWeightKg).toFixed(2)} kg) cannot exceed input ({Number(inputWeight).toFixed(2)} kg) — processing always reduces weight
                </span>
              ) : (
                <span className="field-help">
                  Weight reduction: {inputWeight > 0 ? ((1 - Number(form.outputWeightKg) / Number(inputWeight)) * 100).toFixed(1) : 0}%
                </span>
              )}
            </label>
            <label className="field-group">
              <span className="field-label">Moisture Content After Process (%)</span>
              <input className="text-input" type="number" min="0" max="100" step="0.1" value={form.moistureContentPct} onChange={(e) => updateField('moistureContentPct', e.target.value)} />
            </label>
          </div>

          <div className="form-columns">
            <label className="field-group">
              <span className="field-label">Output Batch ID (auto-generated)</span>
              <input className="text-input" readOnly value={outputBatchId || 'Load a batch first'} />
            </label>
            <label className="field-group">
              <span className="field-label">Quality Test Result</span>
              <select className="select-input" value={form.qualityResult} onChange={(e) => updateField('qualityResult', e.target.value)}>
                <option value="pass">✅ Pass</option>
                <option value="fail">❌ Fail</option>
                <option value="pending">⏳ Pending</option>
              </select>
            </label>
          </div>

          <label className="field-group">
            <span className="field-label">Batch Notes</span>
            <textarea className="text-area" value={form.notes} onChange={(e) => updateField('notes', e.target.value)} />
          </label>

          {/* Live risk preview */}
          <RiskBadge score={riskPreview.score} status={riskPreview.status} />
          {riskPreview.reasons.length ? (
            <ul className="reason-list">
              {riskPreview.reasons.map((r) => <li key={r}>{r}</li>)}
            </ul>
          ) : (
            <div className="muted-text">No processing anomalies for current values.</div>
          )}

          <button
            className="button"
            disabled={!chain?.batch || chain.batch.status === 'QUARANTINED' || weightImpossible}
            type="submit"
          >
            💾 Save Processing Checkpoint
          </button>
        </form>
      </div>

      {/* Recent Processing Logs */}
      <div className="section-card">
        <div className="eyebrow">Recent Processing Logs</div>
        <div className="table-shell">
          <table>
            <thead>
              <tr>
                <th>Input Batch</th>
                <th>Output Batch ID</th>
                <th>Process</th>
                <th>Duration</th>
                <th>Input → Output</th>
                <th>Moisture</th>
                <th>Risk</th>
                <th>Logged</th>
              </tr>
            </thead>
            <tbody>
              {processingLogs.map((log) => (
                <tr key={log.id}>
                  <td><code style={{ color: 'var(--accent)', fontSize: '0.82rem' }}>{log.batchId}</code></td>
                  <td><code style={{ color: '#93c5fd', fontSize: '0.78rem' }}>{log.outputBatchId || '—'}</code></td>
                  <td>{log.processType?.replace(/_/g, ' ')}</td>
                  <td>{Number(log.processingTimeHours).toFixed(2)} hrs</td>
                  <td>{formatWeight(log.inputWeightKg)} → {formatWeight(log.outputWeightKg)}</td>
                  <td>{log.moistureContentPct != null ? `${log.moistureContentPct}%` : '—'}</td>
                  <td><RiskBadge score={log.riskScore} status={log.riskStatus} /></td>
                  <td>{formatDateTime(log.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  )
}
