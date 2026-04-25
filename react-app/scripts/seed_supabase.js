import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

// --- HELPER: Parse .env file ---
function getEnv() {
    const envPath = path.resolve('.env')
    if (!fs.existsSync(envPath)) {
        console.error('❌ .env file not found in react-app directory.')
        process.exit(1)
    }
    const content = fs.readFileSync(envPath, 'utf8')
    const env = {}
    content.split('\n').forEach(line => {
        const [key, ...value] = line.split('=')
        if (key && value) {
            env[key.trim()] = value.join('=').trim().replace(/^["']|["']$/g, '')
        }
    })
    return env
}

const env = getEnv()
const supabaseUrl = env.VITE_SUPABASE_URL
const supabaseKey = env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY missing in .env')
    process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

// --- Demo Data to Seed ---
const batches = [
    {
        batch_id: 'AYU-2026-1042',
        herb_name: 'Ashwagandha',
        farmer_id: 'FRM-001',
        weight_kg: 52.4,
        gps_lat: 12.2958,
        gps_long: 76.6394,
        harvest_date: '2026-04-18',
        days_since_harvest: 6,
        temp_c: 29,
        status: 'ACTIVE',
        notes: 'Root harvest from certified plot.',
        created_at: '2026-04-18T09:10:00+05:30'
    },
    {
        batch_id: 'AYU-2026-2077',
        herb_name: 'Tulsi',
        farmer_id: 'WLC-014',
        weight_kg: 18.6,
        gps_lat: 12.3312,
        gps_long: 76.6088,
        harvest_date: '2026-04-16',
        days_since_harvest: 8,
        temp_c: 31,
        status: 'QUARANTINED',
        notes: 'Collected under supervised permit.',
        created_at: '2026-04-16T07:45:00+05:30'
    }
]

const transitLogs = [
    {
        batch_id: 'AYU-2026-1042',
        collector_id: 'COL-110',
        transit_time_hrs: 4.5,
        distance_km: 126,
        new_weight_kg: 50.8,
        temperature: 28,
        gps_lat: 12.3188,
        gps_long: 76.6418,
        risk_score: 10,
        risk_status: 'CLEAN',
        reasons: JSON.stringify([]),
        created_at: '2026-04-19T14:20:00+05:30'
    },
    {
        batch_id: 'AYU-2026-2077',
        collector_id: 'COL-221',
        transit_time_hrs: 0.6,
        distance_km: 240,
        new_weight_kg: 24.4,
        temperature: 39,
        gps_lat: 12.3322,
        gps_long: 76.6611,
        risk_score: 100,
        risk_status: 'HIGH_RISK',
        reasons: JSON.stringify([
            'Impossible transit speed: 400.0 km/h (max expected: 120 km/h)',
            'Weight changed by 31.2% — adulteration likely',
            'Temperature abuse detected at 39.0°C'
        ]),
        created_at: '2026-04-17T03:10:00+05:30'
    }
]

async function seed() {
    console.log('🚀 Starting Supabase seeding...')

    try {
        // 1. Seed Batches
        console.log('📦 Seeding batches...')
        const { error: batchError } = await supabase.from('batches').upsert(batches, { onConflict: 'batch_id' })
        if (batchError) throw batchError

        // 2. Seed Transit Logs
        console.log('🚚 Seeding transit logs...')
        const { error: transitError } = await supabase.from('transit_logs').upsert(transitLogs)
        if (transitError) throw transitError

        console.log('✅ Seeding completed successfully!')
    } catch (err) {
        console.error('❌ Seeding failed:', err.message)
        process.exit(1)
    }
}

seed()
