import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, AlertTriangle, ShieldCheck, Warehouse } from 'lucide-react'
import DashboardLayout from '../components/DashboardLayout.jsx'
import PageTitle from '../components/PageTitle.jsx'
import ProductAnalyticsCard from '../components/ProductAnalyticsCard.jsx'
import RiskBadge from '../components/RiskBadge.jsx'
import StatCard from '../components/StatCard.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { useTraceChain } from '../context/TraceChainContext.jsx'
import { downloadTextFile, formatDateTime } from '../lib/formatters.js'

const chartColors = ['#10B981', '#FBBF24', '#F59E0B', '#EF4444']

export default function AdminPage() {
  const { addToast } = useToast()
  const { batches, transitLogs, stats, refreshAll, updateBatchStatus } = useTraceChain()
  const [filter, setFilter] = useState('ALL')
  const [overrideBatchId, setOverrideBatchId] = useState('')
  const [overrideReason, setOverrideReason] = useState('')

  useEffect(() => {
    const id = window.setInterval(() => {
      refreshAll()
    }, 10000)
    return () => window.clearInterval(id)
  }, [refreshAll])

  const quarantined = batches.filter((batch) => batch.status === 'QUARANTINED')
  const anomalies = transitLogs.filter((log) => log.riskStatus !== 'CLEAN').sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  const chartData = !transitLogs.length
    ? [
      { range: '0-20', value: 890 },
      { range: '21-45', value: 308 },
      { range: '46-75', value: 34 },
      { range: '76-100', value: 15 },
    ]
    : (() => {
      const buckets = [
        { range: '0-20', value: 0 },
        { range: '21-45', value: 0 },
        { range: '46-75', value: 0 },
        { range: '76-100', value: 0 },
      ]

      transitLogs.forEach((log) => {
        if (log.riskScore <= 20) buckets[0].value += 1
        else if (log.riskScore <= 45) buckets[1].value += 1
        else if (log.riskScore <= 75) buckets[2].value += 1
        else buckets[3].value += 1
      })

      return buckets
    })()

  const filteredBatches = batches.filter((batch) => {
    if (filter === 'ALL') return true
    if (filter === 'ACTIVE') return batch.status === 'ACTIVE'
    if (filter === 'SUSPICIOUS') {
      const transit = transitLogs.find((log) => log.batchId === batch.batchId)
      return transit?.riskStatus === 'SUSPICIOUS'
    }
    if (filter === 'QUARANTINED') return batch.status === 'QUARANTINED' || batch.status === 'CONFIRMED_FRAUD'
    return true
  })

  const highlightedBatch = filteredBatches[0] ?? batches[0]

  async function handleOverride() {
    if (!overrideBatchId || !overrideReason.trim()) return
    await updateBatchStatus(overrideBatchId, 'OVERRIDE_APPROVED', { reason: overrideReason })
    addToast({
      type: 'success',
      title: 'Override recorded',
      message: `Batch ${overrideBatchId} moved to OVERRIDE_APPROVED and tagged with an immutable reason.`,
    })
    setOverrideBatchId('')
    setOverrideReason('')
  }

  async function confirmFraud(batchId) {
    await updateBatchStatus(batchId, 'CONFIRMED_FRAUD')
    addToast({
      type: 'warning',
      title: 'Fraud confirmed',
      message: `${batchId} has been marked as confirmed fraud and remains blocked.`,
    })
  }

  function exportAudit() {
    const lines = anomalies.map((item) => {
      const reasons = item.reasons?.join('; ') || 'No reason captured'
      return `${item.batchId} | ${item.riskScore}/100 | ${item.riskStatus} | ${reasons} | ${formatDateTime(item.createdAt)}`
    })

    downloadTextFile('tracechain-audit-report.txt', lines.join('\n'))
    addToast({ type: 'success', title: 'Audit exported', message: 'Flagged-batch report downloaded as plain text.' })
  }

  return (
    <DashboardLayout
      roleLabel="Admin Control Center"
      roleKey="admin"
      title="Admin Command Center"
      subtitle="Live operational view for quarantine control, anomaly response, and batch-wide audit visibility."
      actions={<PageTitle title="Admin Control Center" />}
    >
      <div className="stats-grid" style={{ marginBottom: 32 }}>
        <StatCard icon={Warehouse} label="Live Batch Count" value={stats.totalBatches} />
        <StatCard icon={ShieldCheck} label="Verified Source Lot" value={stats.cleanBatches} />
        <StatCard icon={AlertTriangle} label="Quarantined" value={stats.quarantined} />
        <StatCard icon={Activity} label="Risk Avg Index" value={`${stats.avgRiskScore}/100`} />
      </div>

      <div className="summary-grid">
        <div className="section-card" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div className="status-dot status-quarantined animate-pulse" />
            Active Quarantine Queue
          </div>
          <h2 className="section-title">Manual Review Required</h2>
          {quarantined.length ? (
            <div className="section-stack" style={{ maxHeight: 400, overflowY: 'auto', paddingRight: 8 }}>
              {quarantined.map((batch) => {
                const transit = transitLogs.find((item) => item.batchId === batch.batchId)
                return (
                  <div className="journey-summary" key={batch.batchId} style={{ background: 'rgba(239,68,68,0.03)', border: '1px solid rgba(239,68,68,0.1)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                      <div>
                        <h3 style={{ fontWeight: 800, color: 'var(--accent)', fontSize: '1rem' }}>{batch.batchId}</h3>
                        <p className="timeline-copy">{batch.herbName}</p>
                      </div>
                      {transit ? <RiskBadge score={transit.riskScore} status={transit.riskStatus} /> : null}
                    </div>
                    <p className="timeline-copy" style={{ background: 'rgba(0,0,0,0.2)', padding: '8px 12px', borderRadius: 8, fontSize: '0.78rem', marginBottom: 16 }}>
                      {transit?.reasons?.[0] ?? 'Awaiting administrative investigation.'}
                    </p>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <button className="button" style={{ flex: 1, padding: '8px', fontSize: '0.82rem' }} onClick={() => setOverrideBatchId(batch.batchId)} type="button">
                        Override
                      </button>
                      <button className="danger-button" style={{ flex: 1, padding: '8px', fontSize: '0.82rem' }} onClick={() => confirmFraud(batch.batchId)} type="button">
                        Blacklist
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="empty-state" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ textAlign: 'center', opacity: 0.5 }}>
                <ShieldCheck size={32} style={{ marginBottom: 12, marginInline: 'auto' }} />
                <p>No batches currently in quarantine.</p>
              </div>
            </div>
          )}
        </div>

        <div className="section-card">
          <div className="eyebrow">Blockchain Anchoring Console</div>
          <h2 className="section-title">Manual Transaction Override</h2>
          <div className="form-grid" style={{ marginTop: 20 }}>
            <label className="field-group">
              <span className="field-label">Batch Identifier</span>
              <input className="text-input" value={overrideBatchId} onChange={(e) => setOverrideBatchId(e.target.value.toUpperCase())} placeholder="AYU-XXXX-XX" />
            </label>
            <label className="field-group">
              <span className="field-label">Immutable Reason for Override</span>
              <textarea className="text-area" style={{ height: 100 }} value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} placeholder="State the justification for bypassing AI quarantine..." />
            </label>
            <button className="button w-full" onClick={handleOverride} type="button" style={{ marginTop: 8 }}>
              Execute Smart Contract Override
            </button>
            <p className="muted-text" style={{ fontSize: '0.72rem', marginTop: 12, textAlign: 'center' }}>
              ⚠ All overrides are permanently logged to the blockchain audit trail.
            </p>
          </div>
        </div>
      </div>

      <div className="summary-grid">
        {highlightedBatch ? (
          <ProductAnalyticsCard
            daysSinceHarvest={highlightedBatch.daysSinceHarvest ?? 0}
            herbName={highlightedBatch.herbName}
            productName={highlightedBatch.productName ?? highlightedBatch.herbName}
            sourceType={highlightedBatch.sourceType}
          />
        ) : (
          <div className="section-card">
            <div className="eyebrow">Product Intelligence</div>
            <div className="empty-state">Batch-level analytics will appear here as soon as the first source lot is logged.</div>
          </div>
        )}

        <div className="section-card">
          <div className="eyebrow">Live Intelligence Feed</div>
          <h2 className="section-title">Global Anomaly Stream</h2>
          <div className="section-stack" style={{ maxHeight: 380, overflowY: 'auto', paddingRight: 8 }}>
            {anomalies.length ? anomalies.slice(0, 10).map((item) => (
              <div key={item.id} className="journey-summary" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <RiskBadge score={item.riskScore} status={item.riskStatus} />
                  <span className="muted-text" style={{ fontSize: '0.72rem' }}>{formatDateTime(item.createdAt)}</span>
                </div>
                <div style={{ marginTop: 12, fontWeight: 700, fontSize: '0.88rem', color: 'var(--accent)' }}>{item.batchId}</div>
                <div className="timeline-copy" style={{ fontSize: '0.82rem', color: 'var(--subtext)' }}>
                  {batches.find((batch) => batch.batchId === item.batchId)?.herbName ?? 'Unknown Species'} detected
                </div>
                <div className="timeline-copy" style={{ marginTop: 8, fontStyle: 'italic', borderLeft: '2px solid var(--accent)', paddingLeft: 10 }}>
                  {item.reasons?.join(' | ') || 'Pattern anomaly detected.'}
                </div>
              </div>
            )) : (
              <div className="empty-state">System secure. No anomalies detected.</div>
            )}
          </div>
        </div>
      </div>

      <div className="summary-grid">
        <div className="section-card">
          <div className="eyebrow">Risk Distribution</div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                <XAxis dataKey="range" stroke="#94A3B8" />
                <YAxis stroke="#94A3B8" />
                <Tooltip />
                <Bar dataKey="value" radius={[10, 10, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={entry.range} fill={chartColors[index]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="section-card">
        <div className="page-header" style={{ marginBottom: 12 }}>
          <div>
            <div className="eyebrow">Full Batch Table</div>
            <h2 className="section-title">Filter and inspect every active trace</h2>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="filters-row">
              {['ALL', 'ACTIVE', 'SUSPICIOUS', 'QUARANTINED'].map((item) => (
                <button
                  key={item}
                  className={filter === item ? 'active-filter' : ''}
                  onClick={() => setFilter(item)}
                  type="button"
                >
                  {item}
                </button>
              ))}
            </div>
            <button className="ghost-button" onClick={exportAudit} type="button">
              Export Audit Report
            </button>
          </div>
        </div>

        <div className="table-shell">
          <table>
            <thead>
              <tr>
                <th>Batch ID</th>
                <th>Herb</th>
                <th>Product</th>
                <th>Farmer</th>
                <th>Stage Risk</th>
                <th>Status</th>
                <th>Time</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredBatches.map((batch) => {
                const transit = transitLogs.find((item) => item.batchId === batch.batchId)
                return (
                  <tr key={batch.batchId}>
                    <td>{batch.batchId}</td>
                    <td>{batch.herbName}</td>
                    <td>{batch.productName ?? batch.herbName}</td>
                    <td>{batch.actorId}</td>
                    <td>{transit ? <RiskBadge score={transit.riskScore} status={transit.riskStatus} /> : 'Pending'}</td>
                    <td>{batch.status}</td>
                    <td>{formatDateTime(batch.createdAt)}</td>
                    <td>
                      <a className="text-link" href={`/track/${batch.batchId}`}>
                        View Full Chain
                      </a>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  )
}
