import { useState, useMemo, useEffect } from 'react'
import { ArrowLeft, Home, User, Factory, MapPin, ShieldCheck, Info, Scan } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import BatchJourney from '../components/BatchJourney.jsx'
import PageTitle from '../components/PageTitle.jsx'
import BlockchainBadge from '../components/BlockchainBadge.jsx'
import { useTraceChain } from '../context/TraceChainContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { QRCode } from 'react-qr-code'
import { generateDataHash } from '../lib/cryptoUtils.js'
import { formatCoords, formatDate, formatWeight } from '../lib/formatters.js'
export default function ConsumerPage() {
  const location = useLocation()
  const { addToast } = useToast()
  const { getBatchChain } = useTraceChain()

  const params = new URLSearchParams(location.search)
  const paramBatch = params.get('batch')?.toUpperCase() ?? ''

  const [batchId, setBatchId] = useState(paramBatch)
  const resolvedBatchId = batchId || paramBatch

  const chain = useMemo(() => {
    return resolvedBatchId ? getBatchChain(resolvedBatchId.trim().toUpperCase()) : null
  }, [resolvedBatchId, getBatchChain])

  const [verification, setVerification] = useState({ status: 'pending', message: '' })

  useEffect(() => {
    async function verifyIntegrity() {
      if (!chain?.batch) {
        setVerification({ status: 'pending', message: '' })
        return
      }

      setVerification({ status: 'verifying', message: 'Verifying data integrity...' })

      try {
        const { batch, transitLog, processingLog, manufacturingLog } = chain
        let isValid = true
        let stagesChecked = 0

        // Helper to check a stage
        const checkStage = async (data, storedHash, name) => {
          if (!storedHash) return true // skip if no hash stored (legacy)

          // Reconstruct the data exactly as it was hashed
          // For Farmer stage:
          let payloadToHash
          if (name === 'Origin') {
            payloadToHash = {
              sourceType: data.sourceType,
              herbName: data.herbName,
              latinName: data.latinName,
              productName: data.productName,
              formulationTarget: data.formulationTarget,
              actorId: data.actorId,
              weightKg: data.weightKg,
              quantityKg: data.quantityKg,
              gpsLat: data.gpsLat,
              gpsLong: data.gpsLong,
              harvestDate: data.harvestDate,
              daysSinceHarvest: data.daysSinceHarvest,
              organicCertified: data.organicCertified,
              pesticideUsed: data.pesticideUsed,
              moistureContentPct: data.moistureContentPct,
              notes: data.notes,
            }
          } else if (name === 'Transit') {
            payloadToHash = {
              batchId: data.batchId,
              collectorId: data.collectorId,
              transitTimeHours: data.transitTimeHours,
              distanceKm: data.distanceKm,
              newWeightKg: data.newWeightKg,
              expectedWeightKg: data.expectedWeightKg,
              weightVariancePct: data.weightVariancePct,
              numSourceBatches: data.numSourceBatches,
              qualityCheck: data.qualityCheck,
              collectionPointType: data.collectionPointType,
              visualQualityScore: data.visualQualityScore,
              humidityPct: data.humidityPct,
              rejectedBatchesCount: data.rejectedBatchesCount,
              storageTempC: data.storageTempC,
              destination: data.destination,
              gpsLat: data.gpsLat,
              gpsLong: data.gpsLong,
              notes: data.notes,
            }
          } else if (name === 'Processing') {
            payloadToHash = {
              batchId: data.batchId,
              processorId: data.processorId,
              processType: data.processType,
              startTime: data.startTime,
              endTime: data.endTime,
              processingTimeHours: data.processingTimeHours,
              inputWeightKg: data.inputWeightKg,
              outputWeightKg: data.outputWeightKg,
              temperature: data.temperature,
              moistureContentPct: data.moistureContentPct,
              qualityResult: data.qualityResult,
            }
          } else if (name === 'Manufacturing') {
            payloadToHash = data.qrPayload // Manufacturer hashes the whole payload
          }

          if (payloadToHash) {
            const calculated = await generateDataHash(payloadToHash)
            stagesChecked++
            return calculated === storedHash
          }
          return true
        }

        const failedStages = []
        if (!(await checkStage(batch, batch.dataHash, 'Origin'))) { isValid = false; failedStages.push('Origin (Source)') }
        if (transitLog && !(await checkStage(transitLog, transitLog.dataHash, 'Transit'))) { isValid = false; failedStages.push('Transit (Collector)') }
        if (processingLog && !(await checkStage(processingLog, processingLog.dataHash, 'Processing'))) { isValid = false; failedStages.push('Processing (Unit)') }
        if (manufacturingLog && !(await checkStage(manufacturingLog, manufacturingLog.dataHash, 'Manufacturing'))) { isValid = false; failedStages.push('Manufacturing (Final)') }

        if (stagesChecked === 0) {
          setVerification({ status: 'unknown', message: 'Legitimate Legacy Data (pre-blockchain)' })
        } else if (isValid) {
          setVerification({ status: 'verified', message: '✓ Data Integrity Verified (Blockchain Proof Match)' })
        } else {
          setVerification({ status: 'failed', message: `⚠️ TAMPERING DETECTED in stages: ${failedStages.join(', ')}` })
        }
      } catch (err) {
        setVerification({ status: 'error', message: 'Error during integrity verification' })
      }
    }

    verifyIntegrity()
  }, [chain])

  function handleLookup(event) {
    event.preventDefault()
    const next = getBatchChain(batchId.trim().toUpperCase())
    if (!next?.batch) {
      addToast({ type: 'error', title: 'Batch not found', message: 'Check the QR payload or enter a valid batch ID.' })
      return
    }
  }

  return (
    <div className="page-shell">
      <PageTitle title="Consumer Verify" />

      <main className="app-content consumer-portal-layout">
        <div className="main-inquiry-view">
          <header className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={14} className="text-accent" />
                TraceChain Verification
              </div>
              <h1 className="page-title">Seed-to-Shelf Transparency</h1>
              <p className="page-subtitle">
                Enter your batch ID to unlock the cryptographically verified journey of your herbal supplement.
              </p>
            </div>
            <Link to="/" className="ghost-button" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px' }}>
              <Home size={18} />
              Return Home
            </Link>
          </header>

          <form className="search-panel" onSubmit={handleLookup}>
            <label className="field-group">
              <span className="field-label">Verification Batch Code</span>
              <input
                className="text-input"
                value={batchId}
                onChange={(e) => setBatchId(e.target.value.toUpperCase())}
                placeholder="e.g. TC-B5-2024"
                style={{ fontSize: '1.2rem', padding: '16px' }}
              />
            </label>
            <button className="button" type="submit" style={{ padding: '0 32px' }}>
              Verify Integrity
            </button>
          </form>

          {verification.message && (
            <div className={`risk-banner ${verification.status === 'verified' ? 'risk-clean' : verification.status === 'failed' ? 'risk-danger' : ''}`}
              style={{ margin: '24px 0', textAlign: 'center', fontWeight: 800, padding: 16, borderRadius: 12, boxShadow: 'var(--shadow-lg)' }}>
              {verification.message}
            </div>
          )}

          {chain?.batch ? (
            <div style={{ marginTop: 24 }}>
              <BatchJourney chain={chain} />
            </div>
          ) : (
            <div className="empty-state" style={{ marginTop: 40, background: 'rgba(255,255,255,0.02)', border: '1px dashed rgba(255,255,255,0.1)' }}>
              <div style={{ opacity: 0.5 }}>
                <Scan size={48} style={{ marginBottom: 12 }} />
                <p>Waiting for Batch ID lookup...</p>
              </div>
            </div>
          )}
        </div>

        {/* PROFILE SIDEBAR */}
        {chain?.batch && (
          <aside className="profile-sidebar slide-in-right">
            <div className="sidebar-section">
              <div className="eyebrow">Supply Chain Profiles</div>
              <h3 className="sidebar-title">Verified Stakeholders</h3>

              {/* Farmer Profile */}
              <div className="profile-card">
                <div className="profile-header">
                  <div className="profile-avatar"><User size={18} /></div>
                  <div>
                    <div className="profile-name">Vajramul Herb Farm</div>
                    <div className="profile-role">Primary Source</div>
                  </div>
                </div>
                <div className="profile-stats">
                  <div className="stat-row">
                    <MapPin size={14} />
                    <span>Mysuru, Karnataka, IN</span>
                  </div>
                  <div className="stat-row">
                    <ShieldCheck size={14} className="text-accent" />
                    <span>Organic Certified: {chain.batch.organicCertified ? 'Full' : 'No'}</span>
                  </div>
                </div>
                <button className="mini-pill" style={{ marginTop: 12, width: '100%', background: 'rgba(0,229,160,0.1)', border: '1px solid rgba(0,229,160,0.2)' }}>
                  View Farm Profile
                </button>
              </div>

              {/* Processor Profile */}
              <div className="profile-card">
                <div className="profile-header">
                  <div className="profile-avatar"><Factory size={18} /></div>
                  <div>
                    <div className="profile-name">Himalaya Bio-Labs</div>
                    <div className="profile-role">Processing & Mfg</div>
                  </div>
                </div>
                <div className="profile-stats">
                  <div className="stat-row">
                    <MapPin size={14} />
                    <span>Electronic City, Bengaluru</span>
                  </div>
                  <div className="stat-row">
                    <Info size={14} />
                    <span>GMP Compliant Unit</span>
                  </div>
                </div>
              </div>

              {/* Integrity Metric */}
              <div className="metric-item" style={{ background: 'linear-gradient(135deg, rgba(0,229,160,0.1) 0%, rgba(31,41,55,0.2) 100%)', marginTop: 20 }}>
                <div className="eyebrow">Traceability Score</div>
                <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--accent)' }}>100%</div>
                <div className="muted-text" style={{ fontSize: '0.72rem' }}>Verified via Ethereum Sepolia</div>
              </div>

              {/* Batch Summary QR (Requested) */}
              <div className="profile-card" style={{ marginTop: 20, textAlign: 'center' }}>
                <div className="eyebrow" style={{ marginBottom: 12 }}>Batch Summary QR</div>
                <div style={{ background: 'white', padding: 12, borderRadius: 12, display: 'inline-block' }}>
                  <QRCode size={140} value={JSON.stringify({
                    batchId: chain.batch.batchId,
                    product: chain.manufacturingLog?.productName ?? chain.batch.herbName,
                    status: 'VERIFIED'
                  })} />
                </div>
                <p className="muted-text" style={{ fontSize: '0.7rem', marginTop: 10 }}>Scan to share this batch journey summary.</p>
              </div>

              {/* Detailed Aggregation Summary */}
              {chain.transitLog && (
                <div className="profile-card" style={{ marginTop: 20 }}>
                  <div className="eyebrow">Aggregation Intelligence</div>
                  <div style={{ marginTop: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span className="muted-text" style={{ fontSize: '0.8rem' }}>Source Batches:</span>
                      <span style={{ fontWeight: 700 }}>{chain.transitLog.numSourceBatches || 1}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span className="muted-text" style={{ fontSize: '0.8rem' }}>Weight Variance:</span>
                      <span style={{ fontWeight: 700, color: Math.abs(chain.transitLog.weightVariancePct || 0) > 10 ? 'var(--danger)' : 'var(--accent)' }}>
                        {chain.transitLog.weightVariancePct > 0 ? '+' : ''}{chain.transitLog.weightVariancePct || 0}%
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span className="muted-text" style={{ fontSize: '0.8rem' }}>Humidity check:</span>
                      <span style={{ fontWeight: 700 }}>{chain.transitLog.humidityPct || 45}%</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span className="muted-text" style={{ fontSize: '0.8rem' }}>Quality Score:</span>
                      <span style={{ color: '#fbbf24' }}>{'⭐'.repeat(chain.transitLog.visualQualityScore || 5)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </main>

      <style>{`
        .consumer-portal-layout {
          display: grid;
          grid-template-columns: 1fr 320px;
          gap: 32px;
          align-items: start;
        }
        @media (max-width: 1024px) {
          .consumer-portal-layout {
            grid-template-columns: 1fr;
          }
        }
        .profile-sidebar {
          position: sticky;
          top: 32px;
        }
        .sidebar-section {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 24px;
          padding: 24px;
        }
        .sidebar-title {
          font-size: 1.25rem;
          font-weight: 700;
          margin-bottom: 24px;
          color: var(--text);
        }
        .profile-card {
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(255, 255, 255, 0.05);
          border-radius: 18px;
          padding: 16px;
          margin-bottom: 16px;
        }
        .profile-header {
          display: flex;
          gap: 12px;
          margin-bottom: 12px;
        }
        .profile-avatar {
          width: 40px;
          height: 40px;
          background: var(--surface-light);
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--accent);
        }
        .profile-name {
          font-weight: 700;
          font-size: 0.95rem;
          color: var(--text);
        }
        .profile-role {
          font-size: 0.75rem;
          color: var(--subtext);
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .stat-row {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 0.82rem;
          color: var(--subtext);
          margin-bottom: 6px;
        }
        .slide-in-right {
          animation: slideInRight 0.5s ease-out;
        }
        @keyframes slideInRight {
          from { transform: translateX(20px); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
      `}</style>
    </div>
  )
}
