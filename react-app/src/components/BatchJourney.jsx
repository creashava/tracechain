import { motion } from 'framer-motion'
import { Factory, Leaf, Package, ShieldCheck, TestTubeDiagonal } from 'lucide-react'
import BlockchainBadge from './BlockchainBadge.jsx'
import RiskBadge from './RiskBadge.jsx'
import {
  buildGoogleMapsLink,
  formatCoords,
  formatDate,
  formatDateTime,
  formatWeight,
} from '../lib/formatters.js'

function DetailLine({ label, value }) {
  return (
    <div className="timeline-copy" style={{ marginBottom: 4 }}>
      <strong style={{ color: 'var(--text)', marginRight: 4 }}>{label}:</strong>
      <span>{value}</span>
    </div>
  )
}

function TestResult({ label, result }) {
  if (!result) return null
  const color = result === 'pass' ? '#bbf7d0' : result === 'fail' ? '#fecaca' : '#fde68a'
  const bg = result === 'pass' ? 'rgba(16,185,129,0.14)' : result === 'fail' ? 'rgba(239,68,68,0.18)' : 'rgba(245,158,11,0.14)'
  const icon = result === 'pass' ? '✅' : result === 'fail' ? '❌' : '⏳'
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px',
      borderRadius: 999, background: bg, color, fontWeight: 700, fontSize: '0.78rem', margin: '2px 4px 2px 0'
    }}>
      {icon} {label}
    </span>
  )
}

export default function BatchJourney({ chain, technical = false }) {
  if (!chain?.batch) {
    return <div className="empty-state">No journey found for this batch yet.</div>
  }

  const { batch, transitLog, processingLog, manufacturingLog, override, overall } = chain

  // Weighted score breakdown
  const cScore = transitLog?.riskScore
  const pScore = processingLog?.riskScore
  const mScore = manufacturingLog?.manufacturerRiskScore ?? manufacturingLog?.cumulativeRiskScore

  // Final verdict
  const isVerified = overall.status === 'CLEAN'
  const isFlagged = overall.status === 'HIGH_RISK'

  const verdictCopy = isFlagged
    ? {
      className: 'risk-banner',
      icon: '🚨',
      title: 'FLAGGED — Do Not Consume',
      body:
        batch.status === 'OVERRIDE_APPROVED'
          ? 'Admin override exists, but historical risk is visible for audit.'
          : 'This batch was quarantined or failed behavioral fraud checks.',
    }
    : overall.status === 'SUSPICIOUS'
      ? {
        className: 'journey-summary',
        icon: '⚠️',
        title: 'USE CAUTION — Suspicious Activity Detected',
        body: 'Review the flagged collector or processing anomalies before accepting this batch as authentic.',
      }
      : {
        className: 'journey-summary',
        icon: '✅',
        title: 'VERIFIED — This Product is Authentic',
        body: 'All supply chain stages passed AI behavioral fraud screening.',
      }

  const steps = [
    {
      key: 'farm',
      icon: Leaf,
      title: '🌾 Farm / Wild Origin',
      content: (
        <>
          <DetailLine label="Herb" value={batch.herbName} />
          {batch.latinName && <DetailLine label="Botanical" value={<em>{batch.latinName}</em>} />}
          <DetailLine label="Source" value={batch.sourceType === 'WILD' ? '🌿 Wild Collection' : '🌾 Cultivated Farm'} />
          {batch.forestZone && <DetailLine label="Forest Zone" value={batch.forestZone} />}
          {batch.collectionMethod && <DetailLine label="Collection Method" value={batch.collectionMethod} />}
          {batch.season && <DetailLine label="Season" value={batch.season} />}
          <DetailLine label="Farmer / Collector ID" value={batch.actorId} />
          {batch.harvestDate && <DetailLine label="Harvest date" value={formatDate(batch.harvestDate)} />}
          <DetailLine label="Quantity" value={formatWeight(batch.weightKg ?? batch.quantityKg)} />
          {batch.organicCertified != null && (
            <DetailLine label="Organic" value={batch.organicCertified ? '✅ Certified' : '❌ Not certified'} />
          )}
          {batch.pesticideUsed != null && (
            <DetailLine label="Pesticide" value={batch.pesticideUsed ? '⚠ Yes — declared' : '✅ None'} />
          )}
          {batch.moistureContentPct != null && (
            <DetailLine label="Moisture" value={`${batch.moistureContentPct}%`} />
          )}
          {batch.gpsLat && (
            <DetailLine
              label="Farm GPS"
              value={
                <a
                  className="text-link"
                  href={buildGoogleMapsLink(batch.gpsLat, batch.gpsLong)}
                  rel="noreferrer"
                  target="_blank"
                >
                  {formatCoords(batch.gpsLat, batch.gpsLong)}
                </a>
              }
            />
          )}
          <DetailLine label="Blockchain TX" value={<BlockchainBadge txHash={batch.txHash} />} />
          <div style={{ marginTop: 10 }}>
            <span className="status-pill status-active">ORIGIN VERIFIED</span>
          </div>
        </>
      ),
    },
    {
      key: 'collection',
      icon: Package,
      title: '📦 Collection / Aggregation',
      content: transitLog ? (
        <>
          <DetailLine label="Collector ID" value={transitLog.collectorId} />
          <DetailLine label="Source Batches" value={`${transitLog.numSourceBatches || 1} units`} />
          <DetailLine label="Transit time" value={`${transitLog.transitTimeHours} hrs`} />
          <DetailLine label="Distance" value={`${Number(transitLog.distanceKm || 0).toFixed(1)} km`} />

          <div style={{ padding: '10px', borderRadius: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', margin: '10px 0' }}>
            <DetailLine label="System Weight" value={formatWeight(transitLog.expectedWeightKg ?? transitLog.newWeightKg)} />
            <DetailLine label="Actual Weight" value={formatWeight(transitLog.newWeightKg)} />
            <div className="timeline-copy" style={{ marginTop: 4 }}>
              <strong>Variance: </strong>
              <span style={{ fontWeight: 800, color: Math.abs(transitLog.weightVariancePct || 0) > 12 ? 'var(--danger)' : 'var(--accent)' }}>
                {transitLog.weightVariancePct > 0 ? '+' : ''}{transitLog.weightVariancePct || 0}%
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '10px 0' }}>
            <div className="mini-pill" style={{ background: 'rgba(255,255,255,0.05)' }}>
              {Array(transitLog.visualQualityScore || 5).fill('⭐').join('')} Quality
            </div>
            <div className="mini-pill" style={{ background: 'rgba(255,255,255,0.05)' }}>
              💧 {transitLog.humidityPct || 45}% Humidity
            </div>
            {transitLog.rejectedBatchesCount > 0 && (
              <div className="mini-pill" style={{ background: 'rgba(239,68,68,0.1)', color: '#fecaca' }}>
                🚫 {transitLog.rejectedBatchesCount} Rejected
              </div>
            )}
          </div>

          <DetailLine label="Storage Temp" value={`${Number(transitLog.storageTempC ?? transitLog.temperature ?? 0).toFixed(1)}°C`} />
          <DetailLine label="Point Type" value={transitLog.collectionPointType || 'Direct Pickup'} />

          {transitLog.vehicleId && <DetailLine label="Vehicle" value={transitLog.vehicleId} />}
          {transitLog.destination && <DetailLine label="Destination" value={transitLog.destination} />}

          <div style={{ marginTop: 10 }}>
            <RiskBadge score={transitLog.riskScore} status={transitLog.riskStatus} />
          </div>
          {transitLog.reasons?.length ? (
            <ul className="reason-list" style={{ marginTop: 10 }}>
              {transitLog.reasons.map((r) => <li key={r}>{r}</li>)}
            </ul>
          ) : null}
        </>
      ) : (
        <div className="timeline-copy">Collector handoff has not been logged yet.</div>
      ),
    },
    {
      key: 'processing',
      icon: TestTubeDiagonal,
      title: '⚗️ Processing Facility',
      content: processingLog ? (
        <>
          <DetailLine label="Process type" value={processingLog.processType?.replace(/_/g, ' ')} />
          <DetailLine label="Duration" value={`${Number(processingLog.processingTimeHours || 0).toFixed(2)} hrs`} />
          <DetailLine label="Temperature" value={`${Number(processingLog.temperature || 0).toFixed(1)}°C`} />
          <DetailLine
            label="Input → Output"
            value={`${formatWeight(processingLog.inputWeightKg)} → ${formatWeight(processingLog.outputWeightKg)}`}
          />
          {processingLog.moistureContentPct != null && (
            <DetailLine label="Moisture after" value={`${processingLog.moistureContentPct}%`} />
          )}
          {processingLog.outputBatchId && (
            <DetailLine label="Output batch ID" value={
              <code style={{ color: '#93c5fd', fontSize: '0.82rem' }}>{processingLog.outputBatchId}</code>
            } />
          )}
          <DetailLine label="Quality result" value={processingLog.qualityResult} />
          {processingLog.riskScore != null && (
            <div style={{ marginTop: 10 }}>
              <RiskBadge score={processingLog.riskScore} status={processingLog.riskStatus} />
            </div>
          )}
          {processingLog.reasons?.length ? (
            <ul className="reason-list" style={{ marginTop: 10 }}>
              {processingLog.reasons.map((r) => <li key={r}>{r}</li>)}
            </ul>
          ) : null}
        </>
      ) : (
        <div className="timeline-copy">Processing evidence has not been logged yet.</div>
      ),
    },
    {
      key: 'manufacturing',
      icon: Factory,
      title: '🏭 Manufacturing (Finished Product)',
      content: manufacturingLog ? (
        <>
          <DetailLine label="Product name" value={<strong>{manufacturingLog.productName}</strong>} />
          <DetailLine label="Product type" value={manufacturingLog.productType ?? manufacturingLog.formulationType} />
          {manufacturingLog.ayushLicenseNumber && (
            <DetailLine label="AYUSH License" value={
              <strong style={{ color: 'var(--accent)' }}>{manufacturingLog.ayushLicenseNumber}</strong>
            } />
          )}
          {manufacturingLog.otherIngredients && (
            <DetailLine label="Excipients" value={manufacturingLog.otherIngredients} />
          )}
          <DetailLine label="Units produced" value={manufacturingLog.batchSizeUnits} />
          <DetailLine label="Mfg date" value={formatDate(manufacturingLog.packagingDate)} />
          <DetailLine label="Expiry date" value={formatDate(manufacturingLog.expiryDate)} />
          {/* Quality test results */}
          <div style={{ marginTop: 10 }}>
            <div className="eyebrow" style={{ marginBottom: 6 }}>Quality Tests</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              <TestResult label="Heavy Metal" result={manufacturingLog.heavyMetalTest} />
              <TestResult label="Microbial" result={manufacturingLog.microbialTest} />
              <TestResult label="Potency" result={manufacturingLog.potencyTest} />
            </div>
          </div>
        </>
      ) : (
        <div className="timeline-copy">Manufacturing and product packaging are still pending.</div>
      ),
    },
  ]

  return (
    <div className="timeline-grid">
      <div className="section-card">
        <div className="eyebrow">Batch Journey</div>
        <h2 className="section-title">{batch.batchId}</h2>
        <div className="timeline">
          {steps.map((step, index) => {
            const Icon = step.icon
            return (
              <motion.div
                key={step.key}
                className="timeline-step"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.08 }}
              >
                <span className="timeline-dot" aria-hidden="true" />
                <div className="timeline-card">
                  <div className="stat-label">
                    <Icon size={18} />
                    <h3 style={{ margin: 0 }}>{step.title}</h3>
                  </div>
                  {step.content}
                </div>
              </motion.div>
            )
          })}
        </div>
      </div>

      {/* Verdict Panel */}
      <div className="section-stack">
        {/* Final verdict banner */}
        <motion.div
          className={verdictCopy.className}
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          style={isVerified ? { border: '1px solid rgba(16,185,129,0.4)', boxShadow: '0 0 30px rgba(16,185,129,0.15)' } :
            isFlagged ? { border: '1px solid rgba(239,68,68,0.4)', boxShadow: '0 0 30px rgba(239,68,68,0.15)' } : {}}
        >
          <div className="eyebrow">Overall Trust Verdict</div>
          <h3 style={{ marginTop: 8, fontSize: '1.1rem' }}>{verdictCopy.icon} {verdictCopy.title}</h3>
          <p className="timeline-copy">{verdictCopy.body}</p>
          <div style={{ marginTop: 14 }}>
            <RiskBadge score={overall.score} status={overall.status} />
          </div>

          {/* Weighted score breakdown */}
          {(cScore != null || pScore != null || mScore != null) && (
            <div style={{ marginTop: 12, padding: '10px 14px', background: 'rgba(0,0,0,0.25)', borderRadius: 12 }}>
              <div className="eyebrow" style={{ marginBottom: 6 }}>Score Breakdown</div>
              {cScore != null && <div className="timeline-copy" style={{ fontSize: '0.82rem' }}>Collector: {cScore}/100 × 0.40</div>}
              {pScore != null && <div className="timeline-copy" style={{ fontSize: '0.82rem' }}>Processor: {pScore}/100 × 0.35</div>}
              {mScore != null && <div className="timeline-copy" style={{ fontSize: '0.82rem' }}>Manufacturer: {mScore}/100 × 0.25</div>}
              <div style={{ fontWeight: 800, color: isFlagged ? '#fecaca' : isVerified ? '#bbf7d0' : '#fde68a', marginTop: 4 }}>
                = {overall.score}/100 Final
              </div>
            </div>
          )}

          {overall.reasons?.length ? (
            <ul className="reason-list" style={{ marginTop: 12 }}>
              {overall.reasons.map((r) => <li key={r}>{r}</li>)}
            </ul>
          ) : null}
        </motion.div>

        {override && (
          <div className="journey-summary">
            <div className="stat-label">
              <ShieldCheck size={18} />
              <span>Admin Override</span>
            </div>
            <p className="timeline-copy">{override.reason}</p>
            <div style={{ marginTop: 10 }}>
              <BlockchainBadge txHash={override.txHash} />
            </div>
          </div>
        )}

        <div className="journey-summary">
          <h3>Technical Snapshot</h3>
          <p className="timeline-copy">Current status: {batch.status}</p>
          <p className="timeline-copy">Recorded on: {formatDateTime(batch.createdAt)}</p>
          {technical && (
            <>
              <p className="timeline-copy">Source actor: {batch.actorId}</p>
              <p className="timeline-copy">Days since harvest: {batch.daysSinceHarvest}</p>
              <p className="timeline-copy">Origin TX: {batch.txHash}</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
