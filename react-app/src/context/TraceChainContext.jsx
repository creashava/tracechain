/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from 'react'
import { startTransition } from 'react'
import { demoData } from '../lib/demoData.js'
import { average, generateBatchId, generateTxHash } from '../lib/formatters.js'
import { calculateOverallRisk } from '../lib/risk.js'
import { isSupabaseConfigured, supabase } from '../lib/supabase.js'

const STORAGE_KEY = 'tracechain-v2-demo-store'
const TraceChainContext = createContext(null)

function readLocalStore() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function normalizeReasons(value) {
  if (Array.isArray(value)) return value
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value)
      return Array.isArray(parsed) ? parsed : [value]
    } catch {
      return [value]
    }
  }
  return []
}

function mergeUnique(existing, incoming, key) {
  const map = new Map(existing.map((item) => [item[key], item]))
  incoming.forEach((item) => {
    map.set(item[key], { ...map.get(item[key]), ...item })
  })
  return Array.from(map.values()).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

function withDefaults(store) {
  return {
    batches: store?.batches?.length ? store.batches : demoData.batches,
    transitLogs: store?.transitLogs?.length ? store.transitLogs : demoData.transitLogs,
    processingLogs: store?.processingLogs?.length ? store.processingLogs : demoData.processingLogs,
    manufacturingLogs: store?.manufacturingLogs?.length ? store.manufacturingLogs : demoData.manufacturingLogs,
    overrides: store?.overrides ?? demoData.overrides,
  }
}

async function readSupabaseTables() {
  if (!isSupabaseConfigured || !supabase) {
    return null
  }

  const [batchesResult, transitResult, processingResult] = await Promise.all([
    supabase.from('batches').select('*').order('created_at', { ascending: false }).limit(100),
    supabase.from('transit_logs').select('*').order('created_at', { ascending: false }).limit(100),
    supabase.from('processing_logs').select('*').order('created_at', { ascending: false }).limit(100),
  ])

  const normalizedBatches = (batchesResult.data ?? []).map((row) => ({
    id: String(row.id ?? row.batch_id),
    batchId: row.batch_id,
    sourceType: row.farmer_id?.startsWith('WLC') ? 'WILD' : 'FARM',
    herbName: row.herb_name,
    actorId: row.farmer_id ?? 'FRM-UNK',
    weightKg: Number(row.weight_kg ?? 0),
    gpsLat: Number(row.gps_lat ?? 0),
    gpsLong: Number(row.gps_long ?? 0),
    harvestDate: row.harvest_date,
    daysSinceHarvest: Number(row.days_since_harvest ?? 0),
    tempC: Number(row.temp_c ?? 0),
    dataHash: row.data_hash,
    txHash: row.tx_hash ?? generateTxHash(),
    status: row.status ?? 'ACTIVE',
    notes: row.notes ?? '',
    createdAt: row.created_at ?? new Date().toISOString(),
  }))

  const normalizedTransits = (transitResult.data ?? []).map((row) => ({
    id: String(row.id ?? crypto.randomUUID()),
    batchId: row.batch_id,
    collectorId: row.collector_id ?? 'COL-UNK',
    transitTimeHours: Number(row.transit_time_hrs ?? 0),
    distanceKm: Number(row.distance_km ?? 0),
    newWeightKg: Number(row.new_weight_kg ?? 0),
    expectedWeightKg: Number(row.expected_weight_kg ?? 0),
    weightVariancePct: Number(row.weight_variance_pct ?? 0),
    numSourceBatches: Number(row.num_source_batches ?? 1),
    collectionPointType: row.collection_point_type ?? 'Direct Pickup',
    visualQualityScore: Number(row.visual_quality_score ?? 5),
    humidityPct: Number(row.humidity_pct ?? 45),
    rejectedBatchesCount: Number(row.rejected_batches_count ?? 0),
    temperature: Number(row.temperature ?? 0),
    gpsLat: Number(row.gps_lat ?? 0),
    gpsLong: Number(row.gps_long ?? 0),
    notes: row.notes ?? '',
    riskScore: Number(row.risk_score ?? 0),
    riskStatus: row.risk_status ?? 'CLEAN',
    reasons: normalizeReasons(row.reasons),
    dataHash: row.data_hash,
    speedKmph: Number(row.speed_kmph ?? 0),
    weightChangePct: Number(row.weight_change_pct ?? 0),
    createdAt: row.created_at ?? new Date().toISOString(),
  }))

  const normalizedProcessing = (processingResult.data ?? []).map((row) => ({
    id: String(row.id ?? crypto.randomUUID()),
    batchId: row.batch_id,
    processorId: row.manufacturer_id ?? 'PRC-UNK',
    processType: row.processing_type ?? 'Drying',
    startTime: row.start_time ?? row.created_at ?? new Date().toISOString(),
    endTime: row.end_time ?? row.created_at ?? new Date().toISOString(),
    processingTimeHours: Number(row.processing_time_hrs ?? 0),
    inputWeightKg: Number(row.input_weight_kg ?? 0),
    outputWeightKg: Number(row.output_weight_kg ?? 0),
    temperature: Number(row.temperature ?? 0),
    qualityResult: row.quality_grade ?? 'Pending',
    notes: row.notes ?? '',
    dataHash: row.data_hash,
    riskScore: Number(row.risk_score ?? 0),
    riskStatus: row.risk_status ?? 'CLEAN',
    reasons: normalizeReasons(row.reasons),
    createdAt: row.created_at ?? new Date().toISOString(),
  }))

  return { batches: normalizedBatches, transitLogs: normalizedTransits, processingLogs: normalizedProcessing }
}

export function TraceChainProvider({ children }) {
  const [store, setStore] = useState(() => withDefaults(readLocalStore()))
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
  }, [store])

  async function refreshAll() {
    if (!isSupabaseConfigured) return

    try {
      const remote = await readSupabaseTables()
      if (!remote) return

      startTransition(() => {
        setStore((current) => ({
          ...current,
          batches: mergeUnique(current.batches, remote.batches, 'batchId'),
          transitLogs: mergeUnique(current.transitLogs, remote.transitLogs, 'id'),
          processingLogs: mergeUnique(current.processingLogs, remote.processingLogs, 'id'),
        }))
      })
    } catch {
      // Local-first demo mode remains usable when Supabase is unavailable.
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let mounted = true
    refreshAll().finally(() => {
      if (mounted) setLoading(false)
    })

    if (!isSupabaseConfigured || !supabase) {
      return () => {
        mounted = false
      }
    }

    const channel = supabase
      .channel('tracechain-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'batches' }, () => refreshAll())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transit_logs' }, () => refreshAll())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'processing_logs' }, () => refreshAll())
      .subscribe()

    return () => {
      mounted = false
      supabase.removeChannel(channel)
    }
  }, [])

  async function createBatch(payload) {
    const batch = {
      id: crypto.randomUUID(),
      batchId: payload.batchId ?? generateBatchId(),
      txHash: payload.txHash ?? generateTxHash(),
      status: payload.status ?? 'ACTIVE',
      createdAt: new Date().toISOString(),
      ...payload,
    }

    setStore((current) => ({ ...current, batches: [batch, ...current.batches] }))

    if (!isSupabaseConfigured || !supabase) {
      return { batch, synced: false }
    }

    try {
      await supabase.from('batches').insert({
        batch_id: batch.batchId,
        herb_name: batch.herbName,
        farmer_id: batch.actorId,
        weight_kg: batch.weightKg,
        gps_lat: batch.gpsLat,
        gps_long: batch.gpsLong,
        harvest_date: batch.harvestDate,
        days_since_harvest: batch.daysSinceHarvest,
        temp_c: batch.tempC,
        data_hash: batch.dataHash,
        tx_hash: batch.txHash,
        status: batch.status,
      })
      return { batch, synced: true }
    } catch {
      return { batch, synced: false }
    }
  }

  async function updateBatchStatus(batchId, status, meta = {}) {
    setStore((current) => ({
      ...current,
      batches: current.batches.map((batch) =>
        batch.batchId === batchId ? { ...batch, status, overrideReason: meta.reason ?? batch.overrideReason } : batch,
      ),
      overrides:
        status === 'OVERRIDE_APPROVED'
          ? [
            {
              id: crypto.randomUUID(),
              batchId,
              reason: meta.reason ?? '',
              txHash: generateTxHash(),
              createdAt: new Date().toISOString(),
            },
            ...current.overrides,
          ]
          : current.overrides,
    }))

    if (!isSupabaseConfigured || !supabase) {
      return false
    }

    try {
      await supabase.from('batches').update({ status }).eq('batch_id', batchId)
      return true
    } catch {
      return false
    }
  }

  async function createTransitLog(payload) {
    const transit = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      ...payload,
    }

    setStore((current) => {
      const nextBatches = current.batches.map((batch) =>
        batch.batchId === transit.batchId && transit.riskStatus === 'HIGH_RISK'
          ? { ...batch, status: 'QUARANTINED' }
          : batch,
      )

      return {
        ...current,
        batches: nextBatches,
        transitLogs: [transit, ...current.transitLogs],
      }
    })

    if (!isSupabaseConfigured || !supabase) {
      return { transit, synced: false }
    }

    try {
      await supabase.from('transit_logs').insert({
        batch_id: transit.batchId,
        collector_id: transit.collectorId,
        transit_time_hrs: transit.transitTimeHours,
        new_weight_kg: transit.newWeightKg,
        expected_weight_kg: transit.expectedWeightKg,
        weight_variance_pct: transit.weightVariancePct,
        num_source_batches: transit.numSourceBatches,
        collection_point_type: transit.collectionPointType,
        visual_quality_score: transit.visualQualityScore,
        humidity_pct: transit.humidityPct,
        rejected_batches_count: transit.rejectedBatchesCount,
        risk_score: transit.riskScore,
        risk_status: transit.riskStatus,
        data_hash: transit.dataHash,
        reasons: JSON.stringify(transit.reasons),
      })

      if (transit.riskStatus === 'HIGH_RISK') {
        await supabase.from('batches').update({ status: 'QUARANTINED' }).eq('batch_id', transit.batchId)
      }

      return { transit, synced: true }
    } catch {
      return { transit, synced: false }
    }
  }

  async function createProcessingLog(payload) {
    const processingLog = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      ...payload,
    }

    setStore((current) => ({
      ...current,
      processingLogs: [processingLog, ...current.processingLogs],
    }))

    if (!isSupabaseConfigured || !supabase) {
      return { processingLog, synced: false }
    }

    try {
      await supabase.from('processing_logs').insert({
        batch_id: processingLog.batchId,
        manufacturer_id: processingLog.processorId,
        processing_type: processingLog.processType,
        output_weight_kg: processingLog.outputWeightKg,
        quality_grade: processingLog.qualityResult,
        qr_data: JSON.stringify({
          riskScore: processingLog.riskScore,
          riskStatus: processingLog.riskStatus,
          reasons: processingLog.reasons,
          processingTimeHours: processingLog.processingTimeHours,
          temperature: processingLog.temperature,
          dataHash: processingLog.dataHash,
        }),
        data_hash: processingLog.dataHash,
      })
      return { processingLog, synced: true }
    } catch {
      return { processingLog, synced: false }
    }
  }

  async function createManufacturingLog(payload) {
    const manufacturingLog = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      ...payload,
    }

    setStore((current) => ({
      ...current,
      manufacturingLogs: [manufacturingLog, ...current.manufacturingLogs],
    }))

    return { manufacturingLog, synced: false }
  }

  function getBatchChain(batchId) {
    const batch = store.batches.find((item) => item.batchId === batchId)
    const transitLog = store.transitLogs.find((item) => item.batchId === batchId)
    const processingLog = store.processingLogs.find((item) => item.batchId === batchId)
    const manufacturingLog = store.manufacturingLogs.find((item) => item.batchId === batchId)
    const override = store.overrides.find((item) => item.batchId === batchId)
    const overall = calculateOverallRisk({ batch, transitLog, processingLog, manufacturingLog })
    return { batch, transitLog, processingLog, manufacturingLog, override, overall }
  }

  const stats = {
    totalBatches: store.batches.length,
    cleanBatches: store.batches.filter((item) => item.status === 'ACTIVE' || item.status === 'OVERRIDE_APPROVED').length,
    quarantined: store.batches.filter((item) => item.status === 'QUARANTINED' || item.status === 'CONFIRMED_FRAUD').length,
    avgRiskScore: Math.round(average(store.transitLogs.map((item) => item.riskScore))),
    verifiedRate: store.batches.length
      ? Number(
        ((store.batches.filter((item) => item.status !== 'CONFIRMED_FRAUD').length / store.batches.length) * 100).toFixed(
          1,
        ),
      )
      : 0,
    threatsCaught: store.transitLogs.filter((item) => item.riskStatus === 'HIGH_RISK').length,
  }

  const value = {
    ...store,
    loading,
    stats,
    createBatch,
    createTransitLog,
    createProcessingLog,
    createManufacturingLog,
    updateBatchStatus,
    getBatchChain,
    refreshAll,
  }

  return <TraceChainContext.Provider value={value}>{children}</TraceChainContext.Provider>
}

export function useTraceChain() {
  const context = useContext(TraceChainContext)

  if (!context) {
    throw new Error('useTraceChain must be used within TraceChainProvider')
  }

  return context
}
