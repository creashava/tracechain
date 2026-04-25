import { useState, useMemo } from 'react'
import { QRCode } from 'react-qr-code'
import { Link } from 'react-router-dom'
import DashboardLayout from '../components/DashboardLayout.jsx'
import PageTitle from '../components/PageTitle.jsx'
import RiskBadge from '../components/RiskBadge.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { useTraceChain } from '../context/TraceChainContext.jsx'
import { calculateProcessingRisk, calculateManufacturerRisk, getProcessMinDuration, PROCESS_MIN_DURATION, validateAyushLicense } from '../lib/risk.js'
import { formatDateTime, formatWeight, formatDate, toIsoDate } from '../lib/formatters.js'
import { generateDataHash } from '../lib/cryptoUtils.js'

const PROCESS_TYPES = [
    { value: 'sun_drying', label: '☀️ Sun Drying', minHrs: 48 },
    { value: 'mechanical_drying', label: '⚙️ Mechanical Drying', minHrs: 12 },
    { value: 'steam_extraction', label: '💨 Steam Extraction', minHrs: 6 },
    { value: 'cold_press', label: '🧊 Cold Press', minHrs: 8 },
    { value: 'grinding', label: '⚙️ Grinding', minHrs: 2 },
]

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

export default function ProcessingUnitPage() {
    const { addToast } = useToast()
    const { batches, processingLogs, manufacturingLogs, getBatchChain, createProcessingLog, createManufacturingLog } = useTraceChain()

    const [activeStep, setActiveStep] = useState('dashboard') // 'dashboard', 'processing-flow', 'result'

    // --- State ---
    const [lookupId, setLookupId] = useState('')
    const [selectedId, setSelectedId] = useState('')
    const [procForm, setProcForm] = useState({
        processType: 'sun_drying',
        startTime: '2026-04-24T08:00',
        endTime: '2026-04-26T08:00',
        outputWeightKg: 0,
        temperatureC: 36,
        moistureContentPct: 8,
        qualityResult: 'pass',
        notes: '',
    })

    const [mfgForm, setMfgForm] = useState({
        productName: '',
        productType: 'churna',
        ayushLicenseNumber: 'KA/G/M/1234/2024',
        unitsProduced: 500,
        otherIngredients: '',
        manufacturingDate: toIsoDate(new Date()),
        expiryDate: addMonths(toIsoDate(new Date()), 24),
        heavyMetalTest: 'pass',
        microbialTest: 'pass',
        potencyTest: 'pass',
        notes: '',
    })

    const [generatedPayload, setGeneratedPayload] = useState(null)

    // --- Derived Logic ---
    const chain = selectedId ? getBatchChain(selectedId) : null
    const inputWeight = chain?.transitLog?.newWeightKg ?? chain?.batch?.weightKg ?? 0

    // Dashboard Categorization
    const intakeBatches = useMemo(() => {
        return batches.filter(b => {
            const c = getBatchChain(b.batchId)
            return c.transitLog && !c.processingLog && b.status !== 'QUARANTINED'
        })
    }, [batches, getBatchChain])

    const activeProcessing = useMemo(() => {
        return processingLogs.filter(log => {
            const c = getBatchChain(log.batchId)
            return !c.manufacturingLog
        })
    }, [processingLogs, getBatchChain])

    const finishedGoods = useMemo(() => manufacturingLogs, [manufacturingLogs])

    const processingTimeHours = useMemo(() => {
        if (!procForm.startTime || !procForm.endTime) return 0
        return Math.max(0, (new Date(procForm.endTime) - new Date(procForm.startTime)) / (1000 * 60 * 60))
    }, [procForm.startTime, procForm.endTime])

    const procRisk = calculateProcessingRisk({
        processType: procForm.processType,
        processingTimeHours,
        inputWeightKg: inputWeight,
        outputWeightKg: Number(procForm.outputWeightKg),
        temperatureC: Number(procForm.temperatureC),
        moistureContentPct: Number(procForm.moistureContentPct),
    })

    const mfgRisk = calculateManufacturerRisk({
        ayushLicenseNumber: mfgForm.ayushLicenseNumber,
        manufacturingDate: mfgForm.manufacturingDate,
        expiryDate: mfgForm.expiryDate,
        heavyMetalTest: mfgForm.heavyMetalTest,
        microbialTest: mfgForm.microbialTest,
        potencyTest: mfgForm.potencyTest,
        inputBatchRiskScores: chain?.transitLog ? [chain.transitLog.riskScore] : [],
    })

    function startProcessing(id) {
        const found = batches.find(b => b.batchId === id)
        if (!found) return addToast({ type: 'error', title: 'Batch not found' })
        setSelectedId(id)
        setProcForm(c => ({ ...c, outputWeightKg: (found.weightKg * 0.7).toFixed(2) }))
        setMfgForm(c => ({
            ...c,
            productName: `${found.herbName} Churna`,
            manufacturingDate: toIsoDate(new Date()),
            expiryDate: addMonths(toIsoDate(new Date()), 24)
        }))
        setActiveStep('processing-flow')
    }

    async function handleFinalSubmit(e) {
        e.preventDefault()
        if (!chain) return

        const mfgPayload = {
            batchId: chain.batch.batchId,
            productName: mfgForm.productName,
            finalStatus: mfgRisk.score > 40 ? 'SUSPICIOUS' : 'CLEAN',
            verifyUrl: `${window.location.origin}/consumer?batch=${chain.batch.batchId}`
        }

        try {
            const hash = await generateDataHash(mfgPayload)
            await createProcessingLog({
                batchId: chain.batch.batchId,
                processType: procForm.processType,
                outputWeightKg: Number(procForm.outputWeightKg),
                dataHash: await generateDataHash(procForm),
                riskScore: procRisk.score
            })
            await createManufacturingLog({
                batchId: chain.batch.batchId,
                herb: chain.batch.herbName,
                productName: mfgForm.productName,
                productType: mfgForm.productType,
                ayushLicenseNumber: mfgForm.ayushLicenseNumber,
                unitsProduced: mfgForm.unitsProduced,
                manufacturingDate: mfgForm.manufacturingDate,
                expiryDate: mfgForm.expiryDate,
                otherIngredients: mfgForm.otherIngredients,
                heavyMetalTest: mfgForm.heavyMetalTest,
                microbialTest: mfgForm.microbialTest,
                potencyTest: mfgForm.potencyTest,
                mfgRiskScore: mfgRisk.score,
                finalRiskScore: Math.round(procRisk.score * 0.4 + mfgRisk.score * 0.6),
                qrPayload: mfgPayload,
                dataHash: hash,
                notes: mfgForm.notes
            })
            setGeneratedPayload(mfgPayload)
            setActiveStep('result')
            addToast({ type: 'success', title: 'Industrial Log Unified' })
        } catch (err) {
            addToast({ type: 'error', title: 'Submission failed' })
        }
    }

    return (
        <DashboardLayout
            roleLabel="Processing & Manufacturing"
            roleKey="processor"
            title="Integrated Industrial Portal"
            subtitle="Unified workflow for raw herb processing and final product manufacturing."
        >
            {activeStep === 'dashboard' && (
                <div className="section-stack">
                    <div className="search-panel">
                        <div className="eyebrow">Manual Batch Intake</div>
                        <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
                            <input className="text-input" value={lookupId} onChange={e => setLookupId(e.target.value.toUpperCase())} placeholder="Enter Batch ID (AYU-XXXX)" />
                            <button className="button" onClick={() => startProcessing(lookupId)}>Load Workspace</button>
                        </div>
                    </div>

                    <div className="summary-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                        {/* Intake Pipeline */}
                        <div className="section-card">
                            <div className="eyebrow">1. Intake Pipeline</div>
                            <p className="muted-text" style={{ fontSize: '0.8rem' }}>Collected batches awaiting process.</p>
                            <div className="section-stack" style={{ marginTop: 12 }}>
                                {intakeBatches.length === 0 && <div className="empty-state" style={{ padding: 20 }}>No batches in intake.</div>}
                                {intakeBatches.map(b => (
                                    <div key={b.batchId} className="map-card" style={{ padding: 12, cursor: 'pointer' }} onClick={() => startProcessing(b.batchId)}>
                                        <div style={{ fontWeight: 700, color: 'var(--accent)' }}>{b.batchId}</div>
                                        <div className="timeline-copy">{b.herbName} | {formatWeight(b.weightKg)}</div>
                                        <div style={{ fontSize: '0.75rem', marginTop: 4, opacity: 0.7 }}>📥 Received {formatDate(b.createdAt)}</div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Active Processing */}
                        <div className="section-card">
                            <div className="eyebrow">2. Active Processing</div>
                            <p className="muted-text" style={{ fontSize: '0.8rem' }}>Currently undergoing industrial steps.</p>
                            <div className="section-stack" style={{ marginTop: 12 }}>
                                {activeProcessing.length === 0 && <div className="empty-state" style={{ padding: 20 }}>No active processing.</div>}
                                {activeProcessing.map(log => (
                                    <div key={log.id} className="map-card" style={{ padding: 12, borderLeft: '3px solid var(--accent)' }}>
                                        <div style={{ fontWeight: 700 }}>{log.batchId}</div>
                                        <div className="timeline-copy">{log.processType?.replace(/_/g, ' ')}</div>
                                        <div style={{ fontSize: '0.75rem', marginTop: 4, opacity: 0.7 }}>⚙️ Started {formatDate(log.createdAt)}</div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Finished Goods */}
                        <div className="section-card">
                            <div className="eyebrow">3. Finished Goods</div>
                            <p className="muted-text" style={{ fontSize: '0.8rem' }}>Manufacturing complete & QR ready.</p>
                            <div className="section-stack" style={{ marginTop: 12 }}>
                                {finishedGoods.length === 0 && <div className="empty-state" style={{ padding: 20 }}>No finished goods yet.</div>}
                                {finishedGoods.map(log => (
                                    <div key={log.id} className="map-card" style={{ padding: 12, opacity: 0.8 }}>
                                        <div style={{ fontWeight: 700, color: '#93c5fd' }}>{log.productName}</div>
                                        <div className="timeline-copy">{log.batchId} | {log.unitsProduced} units</div>
                                        <div style={{ fontSize: '0.75rem', marginTop: 4, opacity: 0.7 }}>✅ Completed {formatDate(log.createdAt)}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {activeStep === 'processing-flow' && chain && (
                <div className="section-stack">
                    <button className="ghost-button" style={{ width: 'fit-content' }} onClick={() => setActiveStep('dashboard')}>← Back to Pipeline</button>

                    <div className="journey-summary" style={{ background: 'var(--panel-muted)' }}>
                        <div className="eyebrow">In-Process Workspace</div>
                        <h2 className="section-title" style={{ margin: '8px 0' }}>{chain.batch.batchId} — {chain.batch.herbName}</h2>
                        <div className="timeline-copy">Origin: <strong>{chain.batch.actorId}</strong> | Input Weight: <strong>{formatWeight(inputWeight)}</strong></div>
                    </div>

                    <form className="form-grid" style={{ padding: 0, background: 'transparent', border: 'none' }} onSubmit={handleFinalSubmit}>
                        <div className="summary-grid">
                            {/* Part 1: Industrial Processing */}
                            <div className="section-card">
                                <div className="eyebrow">Stage 1: Industrial Processing</div>
                                <div className="form-columns" style={{ marginTop: 16 }}>
                                    <label className="field-group">
                                        <span className="field-label">Process Type</span>
                                        <select className="select-input" value={procForm.processType} onChange={e => setProcForm(c => ({ ...c, processType: e.target.value }))}>
                                            {PROCESS_TYPES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                                        </select>
                                    </label>
                                    <label className="field-group">
                                        <span className="field-label">Output Weight (kg)</span>
                                        <input className="text-input" type="number" value={procForm.outputWeightKg} onChange={e => setProcForm(c => ({ ...c, outputWeightKg: e.target.value }))} />
                                    </label>
                                    <label className="field-group">
                                        <span className="field-label">Temperature (°C)</span>
                                        <input className="text-input" type="number" value={procForm.temperatureC} onChange={e => setProcForm(c => ({ ...c, temperatureC: e.target.value }))} />
                                    </label>
                                    <label className="field-group">
                                        <span className="field-label">Moisture After (%)</span>
                                        <input className="text-input" type="number" value={procForm.moistureContentPct} onChange={e => setProcForm(c => ({ ...c, moistureContentPct: e.target.value }))} />
                                    </label>
                                </div>
                                <div style={{ marginTop: 16 }}>
                                    <RiskBadge score={procRisk.score} status={procRisk.status} />
                                </div>
                            </div>

                            {/* Part 2: Quality Control Lab */}
                            <div className="section-card">
                                <div className="eyebrow">Stage 2: Quality Control Lab</div>
                                <div style={{ marginTop: 16, display: 'grid', gap: 16 }}>
                                    <div className="field-group">
                                        <span className="field-label">Quality Test Suite</span>
                                        <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                                            <select className="select-input" value={mfgForm.heavyMetalTest} onChange={e => setMfgForm(c => ({ ...c, heavyMetalTest: e.target.value }))}>
                                                <option value="pass">Metals: Pass</option>
                                                <option value="fail">Metals: Fail</option>
                                                <option value="pending">Metals: Pending</option>
                                            </select>
                                            <select className="select-input" value={mfgForm.microbialTest} onChange={e => setMfgForm(c => ({ ...c, microbialTest: e.target.value }))}>
                                                <option value="pass">Microbial: Pass</option>
                                                <option value="fail">Microbial: Fail</option>
                                                <option value="pending">Microbial: Pending</option>
                                            </select>
                                            <select className="select-input" value={mfgForm.potencyTest} onChange={e => setMfgForm(c => ({ ...c, potencyTest: e.target.value }))}>
                                                <option value="pass">Potency: Pass</option>
                                                <option value="fail">Potency: Fail</option>
                                                <option value="pending">Potency: Pending</option>
                                            </select>
                                        </div>
                                    </div>
                                    <label className="field-group">
                                        <span className="field-label">Technical Notes</span>
                                        <textarea className="text-area" placeholder="Any lab anomalies or observations..." value={mfgForm.notes} onChange={e => setMfgForm(c => ({ ...c, notes: e.target.value }))} />
                                    </label>
                                </div>
                            </div>
                        </div>

                        {/* Part 3: Final Product Identity */}
                        <div className="section-card" style={{ marginTop: 18 }}>
                            <div className="eyebrow">Stage 3: Final Product Identity</div>
                            <div className="form-columns" style={{ marginTop: 16 }}>
                                <label className="field-group">
                                    <span className="field-label">Final Product Name</span>
                                    <input className="text-input" value={mfgForm.productName} onChange={e => setMfgForm(c => ({ ...c, productName: e.target.value }))} placeholder="e.g. Pure Ashwagandha Extract" />
                                </label>
                                <label className="field-group">
                                    <span className="field-label">AYUSH License Number</span>
                                    <input className="text-input" value={mfgForm.ayushLicenseNumber} onChange={e => setMfgForm(c => ({ ...c, ayushLicenseNumber: e.target.value }))} />
                                </label>
                                <label className="field-group">
                                    <span className="field-label">Formulation Type</span>
                                    <select className="select-input" value={mfgForm.productType} onChange={e => setMfgForm(c => ({ ...c, productType: e.target.value }))}>
                                        {PRODUCT_TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                                    </select>
                                </label>
                                <label className="field-group">
                                    <span className="field-label">Total Units Produced</span>
                                    <input className="text-input" type="number" value={mfgForm.unitsProduced} onChange={e => setMfgForm(c => ({ ...c, unitsProduced: e.target.value }))} />
                                </label>
                                <label className="field-group">
                                    <span className="field-label">Mfg Date</span>
                                    <input className="date-input" type="date" value={mfgForm.manufacturingDate} onChange={e => setMfgForm(c => ({ ...c, manufacturingDate: e.target.value }))} />
                                </label>
                                <label className="field-group">
                                    <span className="field-label">Expiry Date</span>
                                    <input className="date-input" type="date" value={mfgForm.expiryDate} onChange={e => setMfgForm(c => ({ ...c, expiryDate: e.target.value }))} />
                                </label>
                            </div>
                            <div style={{ marginTop: 16 }}>
                                <RiskBadge score={mfgRisk.score} status={mfgRisk.status} />
                            </div>
                        </div>

                        <button className="button" style={{ marginTop: 24, padding: '16px 32px', fontSize: '1rem' }} type="submit">Verify industrial Handoff & Generate Final QR</button>
                    </form>
                </div>
            )}

            {activeStep === 'result' && generatedPayload && (
                <div className="section-card" style={{ textAlign: 'center', width: '100%', maxWidth: 600, margin: '20px auto' }}>
                    <div className="eyebrow">Product Identity Secured</div>
                    <div className="qr-shell" style={{ margin: '24px auto' }}>
                        <QRCode size={220} value={JSON.stringify(generatedPayload)} />
                    </div>
                    <h2 className="section-title">{generatedPayload.productName}</h2>
                    <div style={{ margin: '16px 0', display: 'flex', justifyContent: 'center', gap: 24 }}>
                        <div className="timeline-copy">📦 <strong>{mfgForm.unitsProduced}</strong> units</div>
                        <div className="timeline-copy">🏥 AYUSH: <strong>{mfgForm.ayushLicenseNumber}</strong></div>
                    </div>
                    <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 20 }}>
                        <button className="ghost-button" onClick={() => setActiveStep('dashboard')}>Return to Pipeline</button>
                        <Link to={`/consumer?batch=${generatedPayload.batchId}`} className="button">👁 Preview Consumer Traceability</Link>
                    </div>
                </div>
            )}
        </DashboardLayout>
    )
}
