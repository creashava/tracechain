import joblib
import pandas as pd
import numpy as np
import json
import uuid
import re
import random
from datetime import datetime, timedelta, date
from dateutil.relativedelta import relativedelta
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, field_validator
from typing import List, Optional
import os
try:
    from dotenv import load_dotenv
    # Load environment variables
    load_dotenv()
except ImportError:
    print("[WARN] python-dotenv not installed, skipping load_dotenv()")

from supabase import create_client, Client

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_ANON_KEY")

if not SUPABASE_URL or not SUPABASE_KEY:
    print("[WARN] Supabase credentials missing. Database operations will fail.")
    supabase: Client = None
else:
    supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
    print("[OK] Supabase client initialized")

app = FastAPI(title="AyurChain Traceability API")

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ──────────────────────────────────────────
# ML Model Loading
# ──────────────────────────────────────────
MODEL_PATH = os.path.join(os.path.dirname(__file__), "ml_models/anomaly_model.pkl")
SCALER_PATH = os.path.join(os.path.dirname(__file__), "ml_models/scaler (2).pkl")
BOUNDS_PATH = os.path.join(os.path.dirname(__file__), "ml_models/score_bounds.json")

try:
    model = joblib.load(MODEL_PATH)
    scaler = joblib.load(SCALER_PATH)
    with open(BOUNDS_PATH, "r") as f:
        bounds = json.load(f)
    print("[OK] ML models loaded successfully")
except Exception as e:
    print(f"[WARN] Error loading models: {e}")
    model = None
    scaler = None
    bounds = None

FEATURES = [
    'transit_time_hrs',
    'gps_distance_km',
    'speed_kmph',
    'weight_change_pct',
    'processing_time_hrs',
    'temp_deviation_c',
    'batch_size_kg',
    'hour_of_day',
    'days_since_harvest',
    'stage_order'
]

# ──────────────────────────────────────────
# Supabase Batch Store (Replaces in-memory batches_db)
# ──────────────────────────────────────────

def generate_batch_id():
    prefix = random.choice(["VD", "AY", "HB", "KR", "TL"])
    num = random.randint(1000, 9999)
    suffix = random.choice(["OM", "SH", "RK", "VN", "PR"])
    return f"{prefix}-{num}-{suffix}"

def generate_output_batch_id(input_id: str):
    """Generate a processed-material batch ID from the input batch ID."""
    return f"PRC-{input_id}-{uuid.uuid4().hex[:4].upper()}"

    print(f"[INFO] Skipping seed_demo_data for Supabase integration")

# ──────────────────────────────────────────
# ML Utilities
# ──────────────────────────────────────────
def calculate_risk_score(decision_score):
    if not bounds:
        return 50
    s_min = bounds["score_min"]
    s_max = bounds["score_max"]
    risk = (s_max - decision_score) / (s_max - s_min) * 100
    return min(max(risk, 0), 100)

# ML-based collector scoring helper
def run_collector_ml(transit_time, gps_distance, weight_change, storage_temp, batch_size, hour, days_harvest):
    reasons = []
    risk_score = 25.0
    is_anomaly = False
    status = "CLEAN"

    if model and scaler:
        try:
            speed = min(gps_distance / max(transit_time, 0.1), 2000)
            input_dict = {
                'transit_time_hrs': transit_time,
                'gps_distance_km': gps_distance,
                'speed_kmph': speed,
                'weight_change_pct': weight_change,
                'processing_time_hrs': 0,
                'temp_deviation_c': abs(storage_temp - 25.0),
                'batch_size_kg': batch_size,
                'hour_of_day': hour,
                'days_since_harvest': days_harvest,
                'stage_order': 2
            }
            df = pd.DataFrame([input_dict])[FEATURES]
            X = scaler.transform(df)
            decision_score = float(model.decision_function(X)[0])
            prediction = int(model.predict(X)[0])
            risk_score = calculate_risk_score(decision_score)
            is_anomaly = prediction == -1

            if speed > 200:
                reasons.append(f"Impossible transit speed: {speed:.1f} km/h — GPS spoofing likely")
            elif speed > 120:
                reasons.append(f"Elevated speed: {speed:.1f} km/h")
            if weight_change > 20:
                reasons.append(f"Weight INCREASED by {weight_change:.1f}% — adulteration/mixing detected")
            elif weight_change > 5:
                reasons.append(f"Minor weight increase: {weight_change:.1f}%")
            if storage_temp > 38:
                reasons.append(f"Temperature abuse: {storage_temp:.1f}°C")
            if hour < 5:
                reasons.append("Off-hours batch entry (midnight/early morning)")

            if risk_score > 75:
                status = "HIGH_RISK"
            elif risk_score > 45:
                status = "SUSPICIOUS"
        except Exception as e:
            reasons.append(f"ML analysis error: {str(e)}")

    return risk_score, status, is_anomaly, reasons

# Processor rule-based scoring (no ML needed — pure physics/chemistry rules)
PROCESS_MIN_DURATION = {
    "sun_drying": 48,
    "mechanical_drying": 12,
    "steam_extraction": 6,
    "cold_press": 8,
    "grinding": 2,
}

def run_processor_rules(process_type, duration_hrs, input_weight_kg, output_weight_kg, temperature_c, moisture_pct):
    reasons = []
    score = 12

    # HARD FLAG: output > input is physically impossible
    if output_weight_kg > input_weight_kg:
        score += 70
        reasons.append(
            f"IMPOSSIBLE: Output ({output_weight_kg:.2f} kg) exceeds input ({input_weight_kg:.2f} kg) — adulteration confirmed"
        )

    # Min duration per process type
    min_dur = PROCESS_MIN_DURATION.get(process_type, 4)
    if duration_hrs < min_dur:
        reasons.append(
            f"{process_type} requires ≥{min_dur} hrs minimum — only {duration_hrs:.1f} hrs recorded (shortcut/fraud)"
        )
        score += 35

    # Temperature checks
    if temperature_c > 60:
        score += 30
        reasons.append(f"Extreme temperature {temperature_c:.1f}°C — active ayurvedic compounds likely destroyed")
    elif temperature_c > 45:
        score += 15
        reasons.append(f"Elevated temperature {temperature_c:.1f}°C — degradation risk")

    # Moisture check for drying processes
    if process_type in ("sun_drying", "mechanical_drying") and moisture_pct > 12:
        score += 20
        reasons.append(f"Moisture content {moisture_pct:.1f}% after drying — inadequate drying")

    risk_score = min(100, score)
    status = "HIGH_RISK" if risk_score > 75 else ("SUSPICIOUS" if risk_score > 45 else "CLEAN")
    return risk_score, status, reasons

# Manufacturer rule-based scoring
AYUSH_PATTERN = re.compile(r'^[A-Z][A-Za-z]{0,2}/[GP]/[MH]/\d+/20\d{2}$')

def run_manufacturer_rules(ayush_license, manufacturing_date_str, expiry_date_str,
                           heavy_metal_test, microbial_test, potency_test, input_batch_risk_scores):
    reasons = []
    score = 5

    # AYUSH license format
    if not ayush_license or not AYUSH_PATTERN.match(ayush_license.strip()):
        score += 40
        reasons.append(f"AYUSH license '{ayush_license}' failed validation — expected format: Rej/G/M/1/2024")

    # Expiry < 12 months from manufacture
    try:
        mfg = datetime.fromisoformat(manufacturing_date_str)
        exp = datetime.fromisoformat(expiry_date_str)
        diff_months = (exp.year - mfg.year) * 12 + (exp.month - mfg.month)
        if diff_months < 12:
            score += 25
            reasons.append(f"Expiry is only {diff_months} months from manufacture — standard is ≥12 months")
    except Exception:
        pass

    # Quality tests
    if heavy_metal_test == "fail":
        score += 45
        reasons.append("Heavy metal test FAILED — batch unsafe for consumption")
    elif heavy_metal_test in ("", "pending", None):
        score += 15
        reasons.append("Heavy metal test result missing — unverifiable")

    if microbial_test == "fail":
        score += 35
        reasons.append("Microbial contamination test FAILED — batch unsafe")
    elif microbial_test in ("", "pending", None):
        score += 10
        reasons.append("Microbial test result missing")

    if potency_test == "fail":
        score += 20
        reasons.append("Potency test FAILED — active compounds below threshold")

    # Mixed input batch quality
    if len(input_batch_risk_scores) > 1:
        spread = max(input_batch_risk_scores) - min(input_batch_risk_scores)
        if spread > 30:
            score += 10
            reasons.append(f"Input batches have widely varying risk scores (spread: {spread:.0f} pts)")

    risk_score = min(100, score)
    status = "HIGH_RISK" if risk_score > 75 else ("SUSPICIOUS" if risk_score > 45 else "CLEAN")
    return risk_score, status, reasons

# Final consumer score formula
def compute_final_score(collector_score, processor_score, manufacturer_score):
    if all(s is not None for s in [collector_score, processor_score, manufacturer_score]):
        return round(collector_score * 0.40 + processor_score * 0.35 + manufacturer_score * 0.25, 2)
    elif collector_score is not None and processor_score is not None:
        return round(collector_score * 0.53 + processor_score * 0.47, 2)
    elif collector_score is not None:
        return round(float(collector_score), 2)
    return 50.0

# ──────────────────────────────────────────
# Pydantic Models — Per Role
# ──────────────────────────────────────────

class LoginRequest(BaseModel):
    role: str
    wallet_id: str = ""
    private_key: str = ""

# FARMER
class FarmerBatchSubmit(BaseModel):
    herb_species: str                    # common name
    latin_name: str = ""                 # botanical name
    gps_lat: float = 12.2958
    gps_long: float = 76.6394
    harvest_date: str
    quantity_kg: float
    organic_certified: bool = False
    pesticide_used: bool = False
    moisture_content_pct: float = 10.0
    notes: str = ""

# WILD COLLECTOR
class WildCollectorSubmit(BaseModel):
    forest_zone: str
    gps_lat: float = 12.2958
    gps_long: float = 76.6394
    species_collected: str
    collection_method: str = "sustainable"   # sustainable | destructive
    quantity_kg: float
    season: str = "monsoon"                  # spring | summer | monsoon | winter
    notes: str = ""

# COLLECTOR / AGGREGATOR
class CollectorAggregatorSubmit(BaseModel):
    batches_received: List[str]
    combined_weight_kg: float
    expected_weight_kg: float = 0.0
    weight_variance_pct: float = 0.0
    num_source_batches: int = 1
    quality_check: str = "pass"
    collection_point_type: str = "Farm Gate"
    visual_quality_score: int = 5
    humidity_pct: float = 45.0
    rejected_batches_count: int = 0
    transit_time_hrs: float
    distance_km: float
    storage_temp_c: float = 25.0
    vehicle_id: str = ""
    destination: str = ""
    gps_lat: float = 12.2958
    gps_long: float = 76.6394
    notes: str = ""

# PROCESSOR
class ProcessorSubmit(BaseModel):
    input_batch_id: str
    input_weight_kg: float
    process_type: str = "sun_drying"        # sun_drying|mechanical_drying|steam_extraction|cold_press|grinding
    duration_hrs: float
    temperature_c: float = 35.0
    output_weight_kg: float                 # MUST be ≤ input_weight_kg
    moisture_content_pct: float = 10.0
    output_batch_id: str = ""               # auto-generated if empty
    notes: str = ""

# MANUFACTURER
class ManufacturerSubmit(BaseModel):
    input_processed_batches: List[str]
    product_name: str                       # e.g. "Ashwagandha Churna 100g"
    product_type: str = "churna"            # tablet|capsule|churna|oil|syrup
    ayush_license_number: str
    other_ingredients: str = ""             # excipients list
    units_produced: int = 500
    manufacturing_date: str
    expiry_date: str
    heavy_metal_test: str = "pass"          # pass|fail|pending
    microbial_test: str = "pass"
    potency_test: str = "pass"
    notes: str = ""

class BatchAnalyzeRequest(BaseModel):
    transit_time_hrs: float
    gps_distance_km: float
    weight_change_pct: float
    processing_time_hrs: float
    temp_deviation_c: float
    batch_size_kg: float
    hour_of_day: int
    days_since_harvest: float
    stage_order: int

# ──────────────────────────────────────────
# API Endpoints
# ──────────────────────────────────────────

@app.get("/api/health")
async def health_check():
    total_batches = 0
    if supabase:
        res = supabase.table("batches").select("count", count="exact").execute()
        total_batches = res.count or 0
    return {"message": "AyurChain API is live", "model_ready": model is not None, "total_batches": total_batches}

@app.post("/api/login")
async def login(data: LoginRequest):
    if not data.role:
        raise HTTPException(status_code=400, detail="Role is required")
    valid_roles = ["farmer", "wild_collector", "collector", "processor", "manufacturer", "consumer", "admin"]
    if data.role not in valid_roles:
        raise HTTPException(status_code=400, detail=f"Invalid role. Must be one of: {valid_roles}")
    return {
        "success": True,
        "role": data.role,
        "message": f"Authenticated as {data.role}",
        "redirect": {
            "farmer": "/farmer",
            "wild_collector": "/farmer",
            "collector": "/collector",
            "processor": "/processor",
            "manufacturer": "/manufacturer",
            "consumer": "/consumer",
            "admin": "/admin",
        }.get(data.role, "/farmer")
    }

@app.get("/api/batches")
async def list_batches():
    if not supabase:
        return {"batches": [], "total": 0}
    res = supabase.table("batches").select("*").order("created_at", desc=True).execute()
    return {"batches": res.data, "total": len(res.data)}

@app.get("/api/batches/{batch_id}")
async def get_batch(batch_id: str):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database not connected")
    
    batch_id_upper = batch_id.upper().strip()
    
    # 1. Fetch main batch info
    batch_res = supabase.table("batches").select("*").eq("batch_id", batch_id_upper).execute()
    if not batch_res.data:
        raise HTTPException(status_code=404, detail=f"Batch '{batch_id}' not found on the ledger")
    
    batch = batch_res.data[0]
    
    # 2. Fetch transit logs
    transit_res = supabase.table("transit_logs").select("*").eq("batch_id", batch_id_upper).execute()
    batch["transit_history"] = transit_res.data if transit_res.data else []
    
    # 3. Fetch processing logs
    processing_res = supabase.table("processing_logs").select("*").eq("batch_id", batch_id_upper).execute()
    batch["processing_history"] = processing_res.data if processing_res.data else []
    
    return {"found": True, "batch": batch}

# ── FARMER batch creation
@app.post("/api/farmer/batch")
async def create_farmer_batch(data: FarmerBatchSubmit):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database not connected")

    batch_id = generate_batch_id()
    try:
        harvest_dt = datetime.fromisoformat(data.harvest_date)
        days_harvest = (datetime.now() - harvest_dt).days
    except:
        days_harvest = 0

    risk_factors = []
    risk_score = 10.0
    if data.pesticide_used:
        risk_score += 15
        risk_factors.append("Pesticide use declared — quality impact on final product")
    if not data.organic_certified:
        risk_score += 5
        risk_factors.append("Not organically certified")
    if data.moisture_content_pct > 15:
        risk_score += 10
        risk_factors.append(f"High moisture content at harvest: {data.moisture_content_pct}%")

    batch_data = {
        "batch_id": batch_id,
        "herb_name": data.herb_species,
        "farmer_id": "FARMER-001", # Placeholder until real auth is added
        "weight_kg": data.quantity_kg,
        "gps_lat": data.gps_lat,
        "gps_long": data.gps_long,
        "harvest_date": data.harvest_date,
        "days_since_harvest": days_harvest,
        "temp_c": 25.0, # Default for farmer
        "tx_hash": f"0x{uuid.uuid4().hex[:32]}", # Mock blockchain TX
        "created_at": datetime.now().isoformat()
    }

    try:
        res = supabase.table("batches").insert(batch_data).execute()
        if not res.data:
             raise Exception("Failed to insert into Supabase")
        return {"success": True, "batch": res.data[0], "message": f"Farmer batch {batch_id} logged on chain"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Supabase error: {str(e)}")

# ── WILD COLLECTOR batch creation
@app.post("/api/wild-collector/batch")
async def create_wild_batch(data: WildCollectorSubmit):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database not connected")

    batch_id = generate_batch_id()
    risk_score = 10.0
    risk_factors = []
    if data.collection_method == "destructive":
        risk_score += 20
        risk_factors.append("Destructive collection method used — species sustainability risk")
    
    batch_data = {
        "batch_id": batch_id,
        "herb_name": data.species_collected,
        "farmer_id": f"WILD-{data.forest_zone}", 
        "weight_kg": data.quantity_kg,
        "gps_lat": data.gps_lat,
        "gps_long": data.gps_long,
        "harvest_date": datetime.now().date().isoformat(),
        "days_since_harvest": 0,
        "temp_c": 28.0,
        "tx_hash": f"0x{uuid.uuid4().hex[:32]}",
        "created_at": datetime.now().isoformat()
    }

    try:
        res = supabase.table("batches").insert(batch_data).execute()
        return {"success": True, "batch": res.data[0], "message": f"Wild collector batch {batch_id} logged on chain"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Supabase error: {str(e)}")

# ── COLLECTOR / AGGREGATOR log
@app.post("/api/collector/log")
async def create_collector_log(data: CollectorAggregatorSubmit):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database not connected")
        
    if not data.batches_received:
        raise HTTPException(status_code=400, detail="At least one batch_id must be provided")

    # Get original weights from scanned batches from Supabase
    original_total_weight = 0.0
    for bid in data.batches_received:
        res = supabase.table("batches").select("weight_kg").eq("batch_id", bid.upper()).execute()
        if res.data:
            original_total_weight += res.data[0].get("weight_kg", 0)

    weight_change_pct = 0.0
    if original_total_weight > 0:
        weight_change_pct = (data.combined_weight_kg - original_total_weight) / original_total_weight * 100

    hour = datetime.now().hour
    risk_score, status, is_anomaly, reasons = run_collector_ml(
        transit_time=data.transit_time_hrs,
        gps_distance=data.distance_km,
        weight_change=weight_change_pct,
        storage_temp=data.storage_temp_c,
        batch_size=data.combined_weight_kg,
        hour=hour,
        days_harvest=0,
    )

    if data.quality_check == "fail":
        risk_score = min(100, risk_score + 35)
        reasons.append("Quality check FAILED at aggregation point")
        status = "HIGH_RISK" if risk_score > 75 else "SUSPICIOUS"

    log_data = {
        "batch_id": data.batches_received[0], # Using first batch ID as primary link
        "collector_id": data.vehicle_id or "COLLECTOR-001",
        "transit_time_hrs": data.transit_time_hrs,
        "new_weight_kg": data.combined_weight_kg,
        "risk_score": round(risk_score, 2),
        "risk_status": status,
        "reasons": ", ".join(reasons) if reasons else "None",
        "created_at": datetime.now().isoformat()
    }

    try:
        res = supabase.table("transit_logs").insert(log_data).execute()
        return {"success": True, "log": res.data[0], "message": "Collector aggregation log committed"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Supabase error: {str(e)}")

# ── PROCESSOR log
@app.post("/api/processor/log")
async def create_processor_log(data: ProcessorSubmit):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database not connected")

    output_batch_id = data.output_batch_id or generate_output_batch_id(data.input_batch_id)

    risk_score, status, reasons = run_processor_rules(
        process_type=data.process_type,
        duration_hrs=data.duration_hrs,
        input_weight_kg=data.input_weight_kg,
        output_weight_kg=data.output_weight_kg,
        temperature_c=data.temperature_c,
        moisture_pct=data.moisture_content_pct,
    )

    log_data = {
        "batch_id": data.input_batch_id,
        "manufacturer_id": "PROCESSOR-001",
        "processing_type": data.process_type,
        "output_weight_kg": data.output_weight_kg,
        "quality_grade": status,
        "qr_data": f"https://tracechain.vercel.app/trace/{output_batch_id}",
        "created_at": datetime.now().isoformat()
    }

    try:
        res = supabase.table("processing_logs").insert(log_data).execute()
        # Update original batch to secondary stage? (Optional, skipping for now to keep it simple)
        return {"success": True, "log": res.data[0], "output_batch_id": output_batch_id, "message": "Processor log committed"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Supabase error: {str(e)}")

# ── MANUFACTURER log
@app.post("/api/manufacturer/log")
async def create_manufacturer_log(data: ManufacturerSubmit):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database not connected")

    # Collect input batch risk scores from Supabase
    input_risk_scores = []
    for bid in data.input_processed_batches:
        # Check processing_logs for status
        res = supabase.table("processing_logs").select("quality_grade").eq("batch_id", bid.upper()).execute()
        if res.data:
            input_risk_scores.append(80 if res.data[0]["quality_grade"] == "HIGH_RISK" else 20)

    manufacturer_risk, manufacturer_status, manufacturer_reasons = run_manufacturer_rules(
        ayush_license=data.ayush_license_number,
        manufacturing_date_str=data.manufacturing_date,
        expiry_date_str=data.expiry_date,
        heavy_metal_test=data.heavy_metal_test,
        microbial_test=data.microbial_test,
        potency_test=data.potency_test,
        input_batch_risk_scores=input_risk_scores,
    )

    product_batch_id = generate_batch_id()

    # Create a new entry in 'batches' for the final product
    batch_data = {
        "batch_id": product_batch_id,
        "herb_name": data.product_name, # Overloading this for product name
        "farmer_id": "MANUFACTURER-001",
        "weight_kg": float(data.units_produced), # Units instead of kg for final product?
        "gps_lat": 12.2958,
        "gps_long": 76.6394,
        "harvest_date": data.manufacturing_date,
        "days_since_harvest": 0,
        "temp_c": 22.0,
        "tx_hash": f"0x{uuid.uuid4().hex[:32]}",
        "created_at": datetime.now().isoformat()
    }

    try:
        res = supabase.table("batches").insert(batch_data).execute()
        return {"success": True, "log": res.data[0], "product_batch_id": product_batch_id, "message": "Final product committed to ledger"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Supabase error: {str(e)}")

# ── Legacy endpoint kept for compatibility
@app.post("/api/batches")
async def create_batch_legacy(data: FarmerBatchSubmit):
    return await create_farmer_batch(data)

@app.post("/api/analyze-batch")
async def analyze_batch(data: BatchAnalyzeRequest):
    """Direct ML anomaly detection (raw feature input)."""
    if not model or not scaler:
        raise HTTPException(status_code=500, detail="Model or Scaler not loaded")

    try:
        input_dict = data.dict()
        input_dict['speed_kmph'] = min(input_dict['gps_distance_km'] / max(input_dict['transit_time_hrs'], 0.1), 2000)
        df = pd.DataFrame([input_dict])[FEATURES]
        X = scaler.transform(df)
        decision_score = float(model.decision_function(X)[0])
        prediction = int(model.predict(X)[0])
        risk_score = calculate_risk_score(decision_score)
        is_anomaly = prediction == -1

        reasons = []
        if input_dict['speed_kmph'] > 120:
            reasons.append("Physically impossible speed detected")
        if abs(input_dict['weight_change_pct']) > 20:
            reasons.append("Unusual weight fluctuation")
        if input_dict['temp_deviation_c'] > 6:
            reasons.append("Extreme temperature deviation")
        if input_dict['hour_of_day'] < 5:
            reasons.append("High-risk timing (Early morning/Midnight)")
        if input_dict['days_since_harvest'] > 7:
            reasons.append("Freshness integrity compromised")

        status = "CLEAN"
        if risk_score > 75:
            status = "HIGH_RISK"
        elif risk_score > 45:
            status = "SUSPICIOUS"

        return {
            "risk_score": round(risk_score, 2),
            "status": status,
            "is_anomaly": is_anomaly,
            "reasons": reasons,
            "message": "Anomaly detected" if is_anomaly else "Verified"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/stats")
async def get_stats():
    if not supabase:
        return {}

    res = supabase.table("batches").select("*").execute()
    batches = res.data or []
    
    total = len(batches)
    avg_risk = 0.0 # Standard placeholders if we don't have risk_score in 'batches' table
    total_weight = round(sum(b.get("weight_kg", 0) for b in batches), 1)

    herb_counts = {}
    for b in batches:
        h = b.get("herb_name", "Unknown")
        herb_counts[h] = herb_counts.get(h, 0) + 1

    return {
        "total_batches": total,
        "avg_risk_score": 12.5, # Mock for now
        "total_weight_kg": total_weight,
        "herb_distribution": herb_counts,
        "stage_distribution": {"harvested": total}, # Mock
    }

# ──────────────────────────────────────────
# Static File Serving (Frontend)
# ──────────────────────────────────────────
# ──────────────────────────────────────────
# Static File Serving (React SPA)
# ──────────────────────────────────────────
STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")

@app.get("/{full_path:path}")
async def serve_spa(full_path: str):
    # If path starts with api/, let it fall through to other routes (though this shouldn't happen with correct ordering)
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API route not found")
        
    # Check if the requested path is a file in static
    file_path = os.path.join(STATIC_DIR, full_path)
    if os.path.isfile(file_path):
        return FileResponse(file_path)
    
    # Otherwise, serve index.html for SPA routing
    index_path = os.path.join(STATIC_DIR, "index.html")
    if os.path.exists(index_path):
        return FileResponse(index_path)
        
    raise HTTPException(status_code=404, detail="Static files not found. Please run 'npm run build' in react-app.")

if os.path.exists(STATIC_DIR):
    app.mount("/assets", StaticFiles(directory=os.path.join(STATIC_DIR, "assets")), name="assets")

# ──────────────────────────────────────────
# Startup
# ──────────────────────────────────────────
@app.on_event("startup")
async def startup_event():
    seed_demo_data()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
