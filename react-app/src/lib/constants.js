import {
  Leaf,
  Sprout,
  Package,
  Factory,
  ShieldCheck,
  ScanSearch,
  UserRoundCog,
} from 'lucide-react'

export const HERBS = [
  'Ashwagandha',
  'Tulsi',
  'Neem',
  'Brahmi',
  'Turmeric',
  'Giloy',
  'Shatavari',
  'Triphala',
  'Guduchi',
  'Amla',
]

export const HERB_PROFILES = {
  Ashwagandha: {
    latinName: 'Withania somnifera',
    medicinalPart: 'Root',
    products: ['Churna', 'Capsule Blend', 'Root Powder', 'Stress Relief Tonic'],
    harvestWindow: '45-60 days from maturity',
    maxFreshDays: 10,
    riskWindows: ['Weight mixing at aggregation', 'Synthetic potency boosting', 'Heat degradation'],
    radar: [
      { metric: 'Potency', value: 86 },
      { metric: 'Freshness', value: 78 },
      { metric: 'Traceability', value: 92 },
      { metric: 'Handling', value: 74 },
      { metric: 'Demand', value: 95 },
      { metric: 'Risk', value: 64 },
    ],
  },
  Tulsi: {
    latinName: 'Ocimum tenuiflorum',
    medicinalPart: 'Leaf',
    products: ['Tea Cut', 'Tulsi Powder', 'Drops', 'Respiratory Blend'],
    harvestWindow: '7-12 days after leaf maturity',
    maxFreshDays: 6,
    riskWindows: ['Stale leaf repackaging', 'Leaf moisture abuse', 'Species substitution'],
    radar: [
      { metric: 'Potency', value: 82 },
      { metric: 'Freshness', value: 84 },
      { metric: 'Traceability', value: 88 },
      { metric: 'Handling', value: 81 },
      { metric: 'Demand', value: 73 },
      { metric: 'Risk', value: 48 },
    ],
  },
  Neem: {
    latinName: 'Azadirachta indica',
    medicinalPart: 'Leaf / Bark',
    products: ['Powder', 'Oil', 'Skin Blend', 'Tablet Base'],
    harvestWindow: '5-8 days after picking',
    maxFreshDays: 7,
    riskWindows: ['Wrong plant part usage', 'Moisture fungal load', 'Storage abuse'],
    radar: [
      { metric: 'Potency', value: 76 },
      { metric: 'Freshness', value: 72 },
      { metric: 'Traceability', value: 81 },
      { metric: 'Handling', value: 68 },
      { metric: 'Demand', value: 66 },
      { metric: 'Risk', value: 44 },
    ],
  },
  Brahmi: {
    latinName: 'Bacopa monnieri',
    medicinalPart: 'Whole plant',
    products: ['Brain Tonic', 'Extract', 'Powder', 'Tablet'],
    harvestWindow: '3-5 days after cut',
    maxFreshDays: 5,
    riskWindows: ['Water-heavy weight manipulation', 'Fast drying shortcuts', 'Potency loss'],
    radar: [
      { metric: 'Potency', value: 79 },
      { metric: 'Freshness', value: 70 },
      { metric: 'Traceability', value: 76 },
      { metric: 'Handling', value: 69 },
      { metric: 'Demand', value: 71 },
      { metric: 'Risk', value: 58 },
    ],
  },
  Turmeric: {
    latinName: 'Curcuma longa',
    medicinalPart: 'Rhizome',
    products: ['Powder', 'Capsule', 'Golden Blend', 'Extract'],
    harvestWindow: '10-15 days after cure',
    maxFreshDays: 12,
    riskWindows: ['Color adulteration', 'Starch mixing', 'Metal contamination'],
    radar: [
      { metric: 'Potency', value: 88 },
      { metric: 'Freshness', value: 79 },
      { metric: 'Traceability', value: 84 },
      { metric: 'Handling', value: 72 },
      { metric: 'Demand', value: 90 },
      { metric: 'Risk', value: 62 },
    ],
  },
}

export const SUPPLY_CHAIN_STEPS = [
  'Farm',
  'Collect',
  'Process & Manufacture',
  'QR',
  'Consumer',
]

export const FALLBACK_COORDS = { lat: 12.2958, long: 76.6394, place: 'Mysuru, Karnataka' }

export const NAV_LINKS = [
  { to: '/farmer', label: 'Farmer / Wild Collector', icon: Sprout },
  { to: '/collector', label: 'Collector', icon: Package },
  { to: '/processor', label: 'Processing Unit', icon: Factory },
  { to: '/consumer', label: 'Consumer', icon: ScanSearch },
  { to: '/admin', label: 'Admin', icon: ShieldCheck },
]

export const ROLE_CARDS = [
  {
    to: '/farmer',
    icon: 'Farmer',
    title: 'Farmer',
    copy: 'Log cultivated herb batches with GPS, harvest date, and blockchain evidence.',
  },
  {
    to: '/farmer',
    icon: 'Wild',
    title: 'Wild Collector',
    copy: 'Capture forest collection zones and source coordinates for unstructured supply.',
  },
  {
    to: '/collector',
    icon: 'Collector',
    title: 'Collector',
    copy: 'Verify incoming bags, detect weight spikes, and quarantine high-risk lots.',
  },
  {
    to: '/processor',
    icon: 'Factory',
    title: 'Processing Unit',
    copy: 'Consolidated facility for herb processing, formulation, and manufacturing.',
  },
  {
    to: '/consumer',
    icon: 'Buyer',
    title: 'Consumer',
    copy: 'Scan one QR to inspect origin, processing history, and the AI trust verdict.',
  },
]

export const FEATURE_CARDS = [
  {
    icon: Leaf,
    title: 'Immutable Blockchain',
    copy: 'Every stage is anchored with a transaction hash so tampering leaves a visible trail.',
  },
  {
    icon: ScanSearch,
    title: 'GPS Geo-tagging',
    copy: 'Origin points and handoff locations are captured to reduce blind spots in transit.',
  },
  {
    icon: ShieldCheck,
    title: 'AI Fraud Detection',
    copy: 'Behavioral anomaly scoring highlights weight mixing, GPS spoofing, and stale stock.',
  },
]

export const DEMO_STATS_FALLBACK = {
  totalBatches: 1247,
  verifiedRate: 98.3,
  threatsCaught: 49,
  roles: 6,
}
