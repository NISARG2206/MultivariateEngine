from fastapi import FastAPI, HTTPException, Header, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from typing import Optional
import json
import sqlite3
import os
import random
import uvicorn
from datetime import datetime, timedelta
from pydantic import BaseModel
from presentation_profiles import (
    ANOMALY_LIBRARY,
    DEFAULT_TRIGGER_CONFIG,
    INTENSITY_LIBRARY,
    TRIGGER_FLAG_PATH,
    ZIP_ACTIVITY_PROFILES,
    ZIPCODES,
    clear_trigger_config,
    get_available_anomalies,
    get_available_intensities,
    get_signal_label,
    read_trigger_config,
    write_trigger_config,
)

app = FastAPI(title="Multivariate Bio-Surveillance API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_PATH = "clinical_data.db"
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DATASET_DIR = os.path.join(PROJECT_ROOT, "nhaes")
REGISTERED_USERS_PATH = os.path.join(PROJECT_ROOT, "registered_users.json")

ROLE_ACCESS_MAP = {
    "public_health": {"role": "level1", "name": "Public Health Officer"},
    "administrator": {"role": "level1", "name": "Administrative Staff"},
    "other": {"role": "level1", "name": "Field Operations User"},
    "surveillance": {"role": "level2", "name": "Surveillance Unit Analyst"},
    "researcher": {"role": "level2", "name": "Research Analyst"},
}

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


def load_registered_users() -> dict:
    if not os.path.exists(REGISTERED_USERS_PATH):
        return {}
    try:
        with open(REGISTERED_USERS_PATH, "r", encoding="utf-8") as handle:
            data = json.load(handle)
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def save_registered_users(users: dict) -> None:
    with open(REGISTERED_USERS_PATH, "w", encoding="utf-8") as handle:
        json.dump(users, handle, indent=2)


def resolve_user(identifier: str) -> Optional[dict]:
    if not identifier:
        return None
    key = identifier.strip().lower()
    user = USERS.get(key)
    if user:
        return user

    registered_users = load_registered_users()
    for username, entry in registered_users.items():
        if username == key or str(entry.get("email", "")).strip().lower() == key:
            return entry
    return None

# --- GEO / LOOKUPS (Ahmedabad PIN codes) ---

# Coordinates are [lng, lat] for GeoJSON compatibility.
PIN_COORDS = {
    "380001": [72.5873, 23.0258],  # Khadia
    "380002": [72.5987, 23.0123],  # Maninagar
    "380006": [72.5623, 23.0330],  # Navrangpura
    "380007": [72.5714, 23.0285],  # Ellisbridge
    "380009": [72.5400, 23.0225],  # Vastrapur
    "380013": [72.5100, 23.0150],  # Satellite
    "380014": [72.5200, 23.0300],  # Bodakdev
    "380015": [72.6369, 23.2156],  # Gandhinagar (nearby)
    "380016": [72.5000, 22.9800],  # Sarkhej
    "380019": [72.6500, 23.0800],  # Naroda
}

PIN_AREAS = {
    "380001": "Khadia",
    "380002": "Maninagar",
    "380006": "Navrangpura",
    "380007": "Ellisbridge",
    "380009": "Vastrapur",
    "380013": "Satellite",
    "380014": "Bodakdev",
    "380015": "Gandhinagar",
    "380016": "Sarkhej",
    "380019": "Naroda",
}

OUTBREAK_ZIP = DEFAULT_TRIGGER_CONFIG["zipcode"]

SEVERITY_ORDER = {"low": 1, "medium": 2, "high": 3, "critical": 4}
DATE_WINDOW_MAP = {
    "realtime": "-45 minutes",
    "24h": "-24 hours",
    "7d": "-7 days",
    "30d": "-30 days",
}
WINDOW_MULTIPLIERS = {
    "realtime": 0.55,
    "24h": 1.0,
    "7d": 1.45,
    "30d": 2.1,
}
WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

def normalize_severity(raw: Optional[str]) -> str:
    if not raw:
        return "low"
    s = str(raw).strip().lower()
    if s in ("critical", "high", "medium", "low"):
        return s
    # Allow older engine values like CRITICAL/HIGH/MEDIUM
    if s == "critical":
        return "critical"
    if s == "high":
        return "high"
    if s == "medium":
        return "medium"
    return "medium"


def clamp(value: float, lower: float, upper: float) -> float:
    return max(lower, min(upper, value))


def severity_from_score(score: float) -> str:
    if score >= 0.84:
        return "critical"
    if score >= 0.67:
        return "high"
    if score >= 0.48:
        return "medium"
    return "low"


def severity_rank_to_label(rank: int) -> str:
    for label, value in SEVERITY_ORDER.items():
        if value == rank:
            return label
    return "low"


def build_demo_activity_snapshot(db: sqlite3.Connection, window_key: str = "realtime") -> dict[str, dict]:
    """Blend live telemetry with premade regional profiles so the dashboard stays presentation-ready."""
    sql_window = DATE_WINDOW_MAP.get(window_key, DATE_WINDOW_MAP["realtime"])
    cursor = db.cursor()

    cursor.execute(
        """
        SELECT zipcode,
               COUNT(*) as event_count,
               AVG(heart_rate) as avg_hr,
               AVG(respiratory_rate) as avg_rr,
               AVG(platelet_count) as avg_platelets,
               AVG(temperature) as avg_temp,
               AVG(white_blood_cells) as avg_wbc
        FROM clinical_events
        WHERE timestamp >= datetime('now', ?)
        GROUP BY zipcode
        """,
        (sql_window,),
    )
    event_rows = {row["zipcode"]: row for row in cursor.fetchall()}

    cursor.execute(
        """
        SELECT zipcode,
               COUNT(*) as anomaly_count,
               COUNT(DISTINCT strftime('%Y-%m-%d %H:%M', timestamp)) as anomaly_buckets,
               AVG(confidence) as avg_confidence,
               MAX(
                   CASE LOWER(severity)
                       WHEN 'critical' THEN 4
                       WHEN 'high' THEN 3
                       WHEN 'medium' THEN 2
                       ELSE 1
                   END
               ) as severity_rank
        FROM anomalies
        WHERE timestamp >= datetime('now', ?)
        GROUP BY zipcode
        """,
        (sql_window,),
    )
    anomaly_rows = {row["zipcode"]: row for row in cursor.fetchall()}

    injection = read_trigger_config()
    max_event_count = max((int((row["event_count"] or 0)) for row in event_rows.values()), default=1)
    max_bucket_count = max((int((row["anomaly_buckets"] or 0)) for row in anomaly_rows.values()), default=1)
    seed_key = datetime.utcnow().strftime("%Y-%m-%d")
    window_multiplier = WINDOW_MULTIPLIERS.get(window_key, 1.0)

    summaries = {}
    for zipcode in PIN_COORDS:
        profile = ZIP_ACTIVITY_PROFILES.get(zipcode, ZIP_ACTIVITY_PROFILES[OUTBREAK_ZIP])
        event_row = event_rows.get(zipcode)
        anomaly_row = anomaly_rows.get(zipcode)
        rng = random.Random(f"{zipcode}:{window_key}:{seed_key}")

        event_count = int((event_row["event_count"] if event_row else 0) or 0)
        anomaly_count = int((anomaly_row["anomaly_count"] if anomaly_row else 0) or 0)
        anomaly_buckets = int((anomaly_row["anomaly_buckets"] if anomaly_row else 0) or 0)
        avg_confidence = float((anomaly_row["avg_confidence"] if anomaly_row else 0.0) or 0.0)

        avg_hr = float((event_row["avg_hr"] if event_row else 0.0) or 0.0)
        avg_rr = float((event_row["avg_rr"] if event_row else 0.0) or 0.0)
        avg_platelets = float((event_row["avg_platelets"] if event_row else 0.0) or 0.0)
        avg_temp = float((event_row["avg_temp"] if event_row else 0.0) or 0.0)
        avg_wbc = float((event_row["avg_wbc"] if event_row else 0.0) or 0.0)

        event_ratio = event_count / max_event_count if max_event_count else 0.0
        anomaly_ratio = anomaly_buckets / max_bucket_count if max_bucket_count else 0.0
        clinical_signal = 0.0
        if avg_temp >= 99.3:
            clinical_signal += 0.16
        if avg_temp >= 100.2:
            clinical_signal += 0.08
        if avg_platelets and avg_platelets < 215:
            clinical_signal += 0.16
        if avg_platelets and avg_platelets < 155:
            clinical_signal += 0.1
        if avg_wbc >= 8.8:
            clinical_signal += 0.12
        if avg_wbc >= 11.2:
            clinical_signal += 0.08
        if avg_rr >= 18.5:
            clinical_signal += 0.1
        if avg_hr >= 92:
            clinical_signal += 0.1

        baseline_intensity = clamp(profile["base_intensity"] + rng.uniform(-0.035, 0.035), 0.22, 0.9)
        primary_signal = profile["signal_profile"]
        primary_label = profile["signal_label"]
        injection_boost = 0.0
        if injection["active"] and zipcode == injection["zipcode"]:
            primary_signal = injection["anomaly_type"]
            primary_label = get_signal_label(injection["anomaly_type"])
            injection_boost = INTENSITY_LIBRARY[injection["intensity"]]["score_bias"] + 0.12

        activity_score = clamp(
            (baseline_intensity * 0.48)
            + (event_ratio * 0.16)
            + (anomaly_ratio * 0.22)
            + clinical_signal
            + injection_boost,
            0.18,
            0.98,
        )
        severity_rank = max(
            SEVERITY_ORDER.get(profile["baseline_severity"], 1),
            int((anomaly_row["severity_rank"] if anomaly_row else 1) or 1),
            SEVERITY_ORDER.get(severity_from_score(activity_score), 1),
        )

        confidence = clamp(
            (baseline_intensity * 0.52)
            + (anomaly_ratio * 0.18)
            + (avg_confidence * 0.24)
            + (clinical_signal * 0.62)
            + injection_boost,
            0.24,
            0.99,
        )
        alert_count = max(
            3,
            int(
                round(
                    (profile["display_alerts"] * window_multiplier)
                    + (event_ratio * 4.0)
                    + (anomaly_ratio * 8.0)
                    + (clinical_signal * 14.0)
                    + (injection_boost * 24.0)
                    + rng.randint(0, 2)
                )
            ),
        )

        weight = max(event_count, int(round((profile["display_alerts"] * 16) + (activity_score * 72))))
        summaries[zipcode] = {
            "zipcode": zipcode,
            "area": PIN_AREAS.get(zipcode, ""),
            "event_count": event_count,
            "anomaly_count": anomaly_count,
            "anomaly_buckets": anomaly_buckets,
            "weight": weight,
            "intensity": round(activity_score, 3),
            "severity": severity_rank_to_label(severity_rank),
            "confidence": round(confidence, 3),
            "alert_count": alert_count,
            "primary_signal": primary_signal,
            "primary_label": primary_label,
            "clinical_snapshot": {
                "heart_rate": round(avg_hr, 1),
                "respiratory_rate": round(avg_rr, 1),
                "platelet_count": round(avg_platelets, 1),
                "temperature": round(avg_temp, 1),
                "white_blood_cells": round(avg_wbc, 1),
            },
        }

    return summaries


def build_weekly_trend_series(db: sqlite3.Connection) -> tuple[list[int], list[int]]:
    cursor = db.cursor()
    cursor.execute(
        """
        SELECT strftime('%w', timestamp) as weekday,
               COUNT(DISTINCT zipcode || '-' || strftime('%Y-%m-%d %H:%M', timestamp)) as c
        FROM anomalies
        WHERE timestamp >= datetime('now', '-7 days')
        GROUP BY weekday
        """
    )
    live_counts = {0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0}
    for row in cursor.fetchall():
        weekday = int(row["weekday"])
        live_counts[weekday] = int(row["c"] or 0)

    base_counts = [0] * 7
    for zipcode in PIN_COORDS:
        trend = ZIP_ACTIVITY_PROFILES.get(zipcode, ZIP_ACTIVITY_PROFILES[OUTBREAK_ZIP])["trend"]
        for index, value in enumerate(trend):
            base_counts[index] += value

    weekday_to_label_index = {1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 0: 6}
    alerts_series = [0] * 7
    for weekday, count in live_counts.items():
        index = weekday_to_label_index.get(weekday)
        if index is None:
            continue
        alerts_series[index] = base_counts[index] + min(18, count)

    anomalies_series = [int(round(value * 1.28)) for value in alerts_series]
    return alerts_series, anomalies_series


def build_synthetic_alerts(activity_summaries: dict[str, dict], date_range: str, severity: str, zipcode: str, limit: int) -> list[dict]:
    now = datetime.utcnow()
    injection = read_trigger_config()
    alerts = []
    minutes_step = {"realtime": 4, "24h": 18, "7d": 180, "30d": 720}.get(date_range, 4)
    zipcode_filter = zipcode.strip()

    ordered_summaries = sorted(
        activity_summaries.values(),
        key=lambda item: (
            0 if injection["active"] and item["zipcode"] == injection["zipcode"] else 1,
            -item["alert_count"],
        ),
    )

    for index, summary in enumerate(ordered_summaries):
        if severity != "all" and summary["severity"] != severity:
            continue
        if zipcode_filter and zipcode_filter not in summary["zipcode"]:
            continue
        alerts.append(
            {
                "id": f"synthetic-{summary['zipcode']}-{index}",
                "timestamp": (now - timedelta(minutes=(index + 1) * minutes_step)).isoformat(timespec="seconds"),
                "zipcode": summary["zipcode"],
                "area": summary["area"],
                "severity": summary["severity"],
                "anomaly_type": summary["primary_label"],
                "anomaly_score": round(summary["confidence"], 3),
                "message": f"Premade surveillance advisory for {summary['area'] or summary['zipcode']}",
                "synthetic": True,
            }
        )
        if len(alerts) >= limit:
            break
    return alerts

# --- AUTHENTICATION ---

class LoginRequest(BaseModel):
    username: str
    password: str


class InjectionRequest(BaseModel):
    zipcode: Optional[str] = None
    anomaly_type: Optional[str] = None
    intensity: Optional[str] = None


class RegisterRequest(BaseModel):
    firstName: str
    lastName: str
    email: str
    organization: str
    role: str
    password: str
    newsletter: bool = False

# Mock users for the presentation (no real PHI or accounts)
USERS = {
    # Level 1: city / district view only
    "official": {"role": "level1", "name": "City Official", "password": "demo"},
    # Level 2: can access drill-down views
    "researcher": {"role": "level2", "name": "Epidemiology Analyst", "password": "demo"},
    # Master account for demonstrations (full Level 2 access)
    "master": {"role": "level2", "name": "Operations Controller", "password": "master"},
}

@app.post("/api/auth/login")
def login(req: LoginRequest):
    user = resolve_user(req.username)
    if not user or user["password"] != req.password:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return {"token": f"mock_token_{req.username}", "role": user["role"], "name": user["name"]}


@app.post("/api/auth/register")
def register(req: RegisterRequest):
    email = req.email.strip().lower()
    if not email:
        raise HTTPException(status_code=400, detail="Email is required")
    if resolve_user(email):
        raise HTTPException(status_code=409, detail="An account with this email already exists")

    role_profile = ROLE_ACCESS_MAP.get(req.role)
    if not role_profile:
        raise HTTPException(status_code=400, detail="Unsupported role selection")

    username = email
    users = load_registered_users()
    users[username] = {
        "role": role_profile["role"],
        "name": f"{req.firstName.strip()} {req.lastName.strip()}".strip(),
        "password": req.password,
        "email": email,
        "organization": req.organization.strip(),
        "requested_role": req.role,
        "newsletter": bool(req.newsletter),
        "created_at": datetime.utcnow().isoformat(timespec="seconds"),
        "rbac_label": role_profile["name"],
    }
    save_registered_users(users)

    return {
        "username": username,
        "email": email,
        "role": role_profile["role"],
        "role_label": role_profile["name"],
        "name": users[username]["name"],
        "status": "registered",
    }

def _resolve_user_from_auth(authorization: Optional[str]) -> Optional[dict]:
    if not authorization:
        return None
    token = authorization.replace("Bearer", "").strip()
    if not token.startswith("mock_token_"):
        return None
    username = token.replace("mock_token_", "", 1)
    return resolve_user(username)

def verify_level2(authorization: Optional[str] = Header(None)):
    """Middleware to check if the user has Level 2 (Researcher) clearance."""
    user = _resolve_user_from_auth(authorization)
    if not user or user.get("role") != "level2":
        raise HTTPException(status_code=403, detail="Clearance Level 2 Required")
    return True

# --- PUBLIC DASHBOARD ENDPOINTS ---

@app.get("/api/v1/heatmap")
def get_heatmap(window: str = Query("realtime"), db: sqlite3.Connection = Depends(get_db)):
    """Returns the current anomaly hotspots for the map (Level 1 visible)."""
    summaries = build_demo_activity_snapshot(db, window)

    features = []
    for zipcode in PIN_COORDS:
        summary = summaries.get(zipcode)
        if not summary:
            continue
        features.append(
            {
                "type": "Feature",
                "geometry": {
                    "type": "Point",
                    "coordinates": PIN_COORDS[zipcode],
                },
                "properties": {
                    "zipcode": zipcode,
                    "area": PIN_AREAS.get(zipcode, ""),
                    "weight": summary["weight"],
                    "intensity": summary["intensity"],
                    "severity": summary["severity"],
                    "event_count": summary["event_count"],
                    "anomaly_type": summary["primary_label"],
                },
            }
        )

    return {"type": "FeatureCollection", "features": features}

@app.get("/api/v1/alerts")
def get_alerts(
    severity: str = Query("all"),
    dateRange: str = Query("realtime"),
    zipcode: str = Query(""),
    db: sqlite3.Connection = Depends(get_db),
):
    """Returns a diversified list of recent anomalies and premade advisories."""
    cursor = db.cursor()

    time_window = DATE_WINDOW_MAP.get(dateRange, DATE_WINDOW_MAP["realtime"])

    query = '''
        SELECT timestamp, zipcode, severity, confidence, features_json
        FROM anomalies 
        WHERE timestamp >= datetime('now', ?)
    '''
    params = [time_window]

    if severity and severity != "all":
        query += " AND LOWER(severity) = ?"
        params.append(severity.lower())

    if zipcode:
        query += " AND zipcode LIKE ?"
        params.append(f"%{zipcode.strip()}%")

    query += " ORDER BY timestamp DESC LIMIT 250"
    cursor.execute(query, params)
    rows = cursor.fetchall()

    if not rows and severity == "all" and not zipcode:
        cursor.execute('''
            SELECT timestamp, zipcode, severity, confidence, features_json
            FROM anomalies
            ORDER BY timestamp DESC
            LIMIT 250
        ''')
        rows = cursor.fetchall()

    activity_summaries = build_demo_activity_snapshot(db, dateRange)
    alerts = []
    per_zip_limit = {}
    for r in rows:
        normalized_severity = normalize_severity(r["severity"])
        zip_key = r["zipcode"]
        per_zip_limit[zip_key] = per_zip_limit.get(zip_key, 0)
        if per_zip_limit[zip_key] >= 2:
            continue
        confidence = float(r["confidence"] or 0.0)
        summary = activity_summaries.get(zip_key, {})
        alerts.append(
            {
                "id": r["timestamp"] + zip_key,
                "timestamp": r["timestamp"],
                "zipcode": zip_key,
                "area": PIN_AREAS.get(zip_key, ""),
                "severity": normalized_severity,
                "anomaly_type": summary.get("primary_label", "Multivariate Drift"),
                "anomaly_score": round(confidence, 3),
                "message": f"Correlated spatiotemporal drift detected in {zip_key}",
            }
        )
        per_zip_limit[zip_key] += 1

    synthetic_pool = build_synthetic_alerts(activity_summaries, dateRange, severity, zipcode, limit=12)
    for advisory in synthetic_pool:
        if per_zip_limit.get(advisory["zipcode"], 0) >= 2:
            continue
        alerts.append(advisory)
        per_zip_limit[advisory["zipcode"]] = per_zip_limit.get(advisory["zipcode"], 0) + 1
        if len(alerts) >= 12:
            break

    alerts.sort(key=lambda item: item["timestamp"], reverse=True)
    alerts = alerts[:12]
    return {"alerts": alerts}


@app.get("/api/v1/zipcode/{zipcode}/summary")
def get_zipcode_summary(zipcode: str, db: sqlite3.Connection = Depends(get_db)):
    """Returns safe, aggregated zipcode summary for the modal and presentation view."""
    cursor = db.cursor()
    activity_summary = build_demo_activity_snapshot(db, "24h").get(zipcode, {})

    cursor.execute(
        """
        SELECT COUNT(*) as anomaly_count, AVG(confidence) as avg_confidence
        FROM anomalies
        WHERE zipcode = ? AND timestamp >= datetime('now', '-24 hours')
        """,
        (zipcode,),
    )
    anomaly_row = cursor.fetchone()

    cursor.execute(
        """
        SELECT severity, confidence, features_json, timestamp
        FROM anomalies
        WHERE zipcode = ?
        ORDER BY timestamp DESC
        LIMIT 1
        """,
        (zipcode,),
    )
    latest_anomaly = cursor.fetchone()

    cursor.execute(
        """
        SELECT COUNT(*) as monitored,
               AVG(heart_rate) as avg_hr,
               AVG(temperature) as avg_temp,
               AVG(platelet_count) as avg_platelets,
               AVG(white_blood_cells) as avg_wbc
        FROM clinical_events
        WHERE zipcode = ? AND timestamp >= datetime('now', '-24 hours')
        """,
        (zipcode,),
    )
    event_row = cursor.fetchone()

    trend_labels = []
    trend_values = []
    cursor.execute(
        """
        SELECT strftime('%H:%M', timestamp) as bucket, COUNT(*) as total
        FROM anomalies
        WHERE zipcode = ? AND timestamp >= datetime('now', '-2 hours')
        GROUP BY bucket
        ORDER BY bucket ASC
        LIMIT 12
        """,
        (zipcode,),
    )
    for r in cursor.fetchall():
        trend_labels.append(r["bucket"])
        trend_values.append(int(r["total"] or 0))

    severity = activity_summary.get("severity", "low")
    feature_signals = []
    last_score = float(activity_summary.get("confidence", 0.0) or 0.0)
    last_seen = None
    if latest_anomaly:
        severity = normalize_severity(latest_anomaly["severity"])
        last_score = round(float(latest_anomaly["confidence"] or 0.0), 3)
        last_seen = latest_anomaly["timestamp"]
        try:
            payload = json.loads(latest_anomaly["features_json"] or "{}")
            feature_map = payload.get("z", {})
            ranked = sorted(feature_map.items(), key=lambda item: item[1], reverse=True)[:3]
            feature_signals = [{"feature": key, "zscore": round(float(value), 2)} for key, value in ranked]
        except Exception:
            feature_signals = []

    monitored = int((event_row["monitored"] if event_row else 0) or 0)
    anomaly_count = int((anomaly_row["anomaly_count"] if anomaly_row else 0) or 0)
    avg_confidence = float((anomaly_row["avg_confidence"] if anomaly_row else 0.0) or 0.0) or float(activity_summary.get("confidence", 0.0) or 0.0)

    if not trend_labels:
        now = datetime.utcnow()
        trend_labels = [(now - timedelta(minutes=idx * 10)).strftime("%H:%M") for idx in range(5, -1, -1)]
        base_value = max(1, int(activity_summary.get("alert_count", 6) / 2))
        trend_values = [max(0, base_value - 2), max(1, base_value - 1), base_value, base_value + 1, base_value + 2, base_value + 1]

    return {
        "zipcode": zipcode,
        "area": PIN_AREAS.get(zipcode, ""),
        "severity": severity,
        "anomaly_count": anomaly_count,
        "intensity": round(avg_confidence, 3),
        "population_monitored": monitored,
        "last_seen": last_seen,
        "feature_signals": feature_signals,
        "clinical_snapshot": {
            "heart_rate": round(float((event_row["avg_hr"] if event_row else 0.0) or 0.0), 1),
            "temperature": round(float((event_row["avg_temp"] if event_row else 0.0) or 0.0), 1),
            "platelet_count": round(float((event_row["avg_platelets"] if event_row else 0.0) or 0.0), 1),
            "white_blood_cells": round(float((event_row["avg_wbc"] if event_row else 0.0) or 0.0), 1),
        },
        "trends": {
            "labels": trend_labels,
            "values": trend_values,
        },
        "has_recent_anomaly": anomaly_count > 0,
        "latest_score": last_score,
    }


# --- RESTRICTED ANALYTICS ENDPOINTS (Level 2 Only) ---

@app.get("/api/v1/zipcode/{zipcode}/timeseries")
def get_zipcode_timeseries(zipcode: str, db: sqlite3.Connection = Depends(get_db), authorized: bool = Depends(verify_level2)):
    """Returns the high-resolution clinical data for generating drill-down charts."""
    cursor = db.cursor()
    activity_summary = build_demo_activity_snapshot(db, "24h").get(zipcode, {})
    
    # We aggregate data by minute for the charts to keep payloads reasonable
    cursor.execute(f'''
        SELECT 
            strftime('%Y-%m-%d %H:%M', timestamp) as minute,
            AVG(heart_rate) as avg_hr,
            AVG(platelet_count) as avg_plt,
            AVG(temperature) as avg_temp,
            AVG(white_blood_cells) as avg_wbc
        FROM clinical_events 
        WHERE zipcode = ? AND timestamp >= datetime('now', '-30 minutes')
        GROUP BY minute
        ORDER BY minute ASC
    ''', (zipcode,))
    
    rows = cursor.fetchall()
    
    timestamps = []
    hr_data = []
    plt_data = []
    temp_data = []
    wbc_data = []
    
    for r in rows:
        timestamps.append(r['minute'].split()[1]) # Just time component
        hr_data.append(round(r['avg_hr'], 1))
        # Scale platelets so it graphs nicely alongside other metrics on a dual axis
        plt_data.append(round(r['avg_plt'], 1)) 
        temp_data.append(round(r['avg_temp'], 1))
        wbc_data.append(round(r['avg_wbc'], 1))

    if not timestamps:
        now = datetime.utcnow()
        timestamps = [(now - timedelta(minutes=idx * 5)).strftime("%H:%M") for idx in range(5, -1, -1)]
        base_hr = float(activity_summary.get("clinical_snapshot", {}).get("heart_rate", 76.0) or 76.0)
        base_plt = float(activity_summary.get("clinical_snapshot", {}).get("platelet_count", 240.0) or 240.0)
        base_temp = float(activity_summary.get("clinical_snapshot", {}).get("temperature", 98.8) or 98.8)
        base_wbc = float(activity_summary.get("clinical_snapshot", {}).get("white_blood_cells", 7.4) or 7.4)
        hr_data = [round(base_hr + offset, 1) for offset in (-2.0, -1.0, 0.0, 1.4, 2.1, 1.2)]
        plt_data = [round(base_plt + offset, 1) for offset in (12.0, 8.0, 2.0, -4.0, -10.0, -14.0)]
        temp_data = [round(base_temp + offset, 1) for offset in (-0.2, -0.1, 0.0, 0.2, 0.3, 0.2)]
        wbc_data = [round(base_wbc + offset, 1) for offset in (-0.4, -0.2, 0.0, 0.3, 0.6, 0.4)]

    return {
        "labels": timestamps,
        "datasets": {
            "heart_rate": hr_data,
            "platelet_count": plt_data,
            "temperature": temp_data,
            "white_blood_cells": wbc_data
        }
    }


@app.get("/api/v1/dashboard")
def get_dashboard(dateRange: str = Query("realtime"), db: sqlite3.Connection = Depends(get_db)):
    """
    Returns summary stats used by the main dashboard (Level 1 visible).
    This mirrors the frontend's expected shape (cards + charts + affected areas).
    """
    cursor = db.cursor()
    activity_summaries = build_demo_activity_snapshot(db, dateRange)

    severity_counts = {"critical": 0, "high": 0, "medium": 0, "low": 0}
    total_score = 0.0
    total_alert_volume = 0
    top_areas = []

    for summary in activity_summaries.values():
        severity_counts[summary["severity"]] += max(1, int(round(summary["alert_count"] / 4)))
        total_score += summary["confidence"]
        total_alert_volume += summary["alert_count"]
        top_areas.append(
            {
                "pin": summary["zipcode"],
                "area": summary["area"],
                "alerts": summary["alert_count"],
                "severity": summary["severity"],
            }
        )

    top_areas.sort(key=lambda item: item["alerts"], reverse=True)
    top_affected_areas = top_areas[:6]
    affected_zipcodes = sum(1 for summary in activity_summaries.values() if summary["alert_count"] > 0)
    avg_anomaly_score = total_score / max(len(activity_summaries), 1)

    alerts_series, anomalies_series = build_weekly_trend_series(db)

    cursor.execute(
        """
        SELECT COUNT(*) as monitored
        FROM clinical_events
        WHERE timestamp >= datetime('now', '-24 hours')
        """
    )
    monitored_row = cursor.fetchone()
    total_patients_monitored = int((monitored_row["monitored"] if monitored_row else 0) or 0)
    anomaly_estimate = total_alert_volume + sum(int(summary["anomaly_buckets"]) for summary in activity_summaries.values())

    return {
        "total_alerts": total_alert_volume,
        "critical_alerts": severity_counts.get("critical", 0),
        "high_alerts": severity_counts.get("high", 0),
        "medium_alerts": severity_counts.get("medium", 0),
        "low_alerts": severity_counts.get("low", 0),
        "affected_zipcodes": affected_zipcodes,
        "total_anomalies": f"{max(8, anomaly_estimate - 12)}-{anomaly_estimate + 8}",
        "total_patients_monitored": total_patients_monitored,
        "avg_anomaly_score": round(float(avg_anomaly_score), 2),
        "trend_7d": {"labels": WEEKDAY_LABELS, "alerts": alerts_series, "anomalies": anomalies_series},
        "severity_distribution": severity_counts,
        "top_affected_areas": top_affected_areas,
    }


@app.get("/api/v1/model/diagnostics")
def get_model_diagnostics(db: sqlite3.Connection = Depends(get_db), authorized: bool = Depends(verify_level2)):
    """
    Level 2: high-level model signals for a diagnostics page.
    For this demo we surface anomaly counts + recent confidences by severity.
    """
    cursor = db.cursor()
    cursor.execute("""
        SELECT timestamp, zipcode, severity, confidence, features_json
        FROM anomalies
        ORDER BY timestamp DESC
        LIMIT 200
    """)
    rows = cursor.fetchall()

    points = []
    severity_counts = {"critical": 0, "high": 0, "medium": 0, "low": 0}
    feature_drift = {}
    for r in rows:
        sev = normalize_severity(r["severity"])
        severity_counts[sev] = severity_counts.get(sev, 0) + 1
        try:
            payload = json.loads(r["features_json"] or "{}")
            for feature, z_score in (payload.get("z") or {}).items():
                bucket = feature_drift.setdefault(feature, [])
                bucket.append(float(z_score))
        except Exception:
            pass
        points.append(
            {
                "timestamp": r["timestamp"],
                "zipcode": r["zipcode"],
                "severity": sev,
                "score": round(float(r["confidence"] or 0.0), 3),
            }
        )

    ranked_features = []
    for feature, scores in feature_drift.items():
        if not scores:
            continue
        ranked_features.append(
            {
                "feature": feature,
                "avg_zscore": round(sum(scores) / len(scores), 2),
                "peak_zscore": round(max(scores), 2),
            }
        )
    ranked_features.sort(key=lambda item: item["avg_zscore"], reverse=True)

    hotspot = None
    if points:
        by_zip = {}
        for point in points:
            by_zip[point["zipcode"]] = by_zip.get(point["zipcode"], 0) + 1
        hotspot_zip = max(by_zip, key=by_zip.get)
        hotspot = {
            "zipcode": hotspot_zip,
            "area": PIN_AREAS.get(hotspot_zip, ""),
            "count": by_zip[hotspot_zip],
        }

    return {
        "counts": severity_counts,
        "recent": points,
        "feature_drift": ranked_features[:5],
        "hotspot": hotspot,
        "outbreak_active": read_trigger_config()["active"],
        "threshold_rule": {
            "type": "RMS z-score",
            "threshold": 3.0,
            "description": "Detections are reviewed against a multivariate threshold above 3 standard deviations from baseline.",
        },
    }


@app.get("/api/v1/presentation/status")
def get_presentation_status(db: sqlite3.Connection = Depends(get_db), authorized: bool = Depends(verify_level2)):
    """Level 2 presentation control panel state."""
    injection = read_trigger_config()
    cursor = db.cursor()
    cursor.execute(
        """
        SELECT zipcode, severity, confidence, timestamp
        FROM anomalies
        ORDER BY timestamp DESC
        LIMIT 1
        """
    )
    latest = cursor.fetchone()
    latest_zip = latest["zipcode"] if latest else injection["zipcode"]
    latest_profile = injection["anomaly_type"] if injection["active"] and latest_zip == injection["zipcode"] else ZIP_ACTIVITY_PROFILES.get(latest_zip, ZIP_ACTIVITY_PROFILES[OUTBREAK_ZIP])["signal_profile"]

    return {
        "outbreak_active": injection["active"],
        "target_zipcode": injection["zipcode"],
        "target_area": PIN_AREAS.get(injection["zipcode"], ""),
        "current_injection": {
            "zipcode": injection["zipcode"],
            "area": PIN_AREAS.get(injection["zipcode"], ""),
            "anomaly_type": injection["anomaly_type"],
            "anomaly_label": get_signal_label(injection["anomaly_type"]),
            "intensity": injection["intensity"],
            "intensity_label": INTENSITY_LIBRARY[injection["intensity"]]["label"],
            "active": injection["active"],
        },
        "available_anomalies": get_available_anomalies(),
        "available_intensities": get_available_intensities(),
        "available_zipcodes": [{"zipcode": zipcode, "area": PIN_AREAS.get(zipcode, "")} for zipcode in ZIPCODES],
        "latest_detection": {
            "zipcode": latest["zipcode"],
            "area": PIN_AREAS.get(latest["zipcode"], ""),
            "severity": normalize_severity(latest["severity"]),
            "confidence": round(float(latest["confidence"] or 0.0), 3),
            "timestamp": latest["timestamp"],
            "anomaly_type": latest_profile,
            "anomaly_label": get_signal_label(latest_profile),
        } if latest else None,
    }


@app.get("/api/v1/backend/overview")
def get_backend_overview(db: sqlite3.Connection = Depends(get_db), authorized: bool = Depends(verify_level2)):
    """Level 2 backend summary for presentation purposes."""
    injection = read_trigger_config()
    cursor = db.cursor()

    file_size_bytes = os.path.getsize(DB_PATH) if os.path.exists(DB_PATH) else 0
    modified_time = datetime.fromtimestamp(os.path.getmtime(DB_PATH)).isoformat() if os.path.exists(DB_PATH) else None

    table_counts = []
    for table_name in ("clinical_events", "anomalies"):
        cursor.execute(f"SELECT COUNT(*) as total FROM {table_name}")
        row = cursor.fetchone()
        table_counts.append({"name": table_name, "rows": int((row["total"] if row else 0) or 0)})

    cursor.execute(
        """
        SELECT COUNT(*) as total, MAX(timestamp) as last_seen
        FROM clinical_events
        WHERE timestamp >= datetime('now', '-15 minutes')
        """
    )
    stream_row = cursor.fetchone()

    cursor.execute(
        """
        SELECT COUNT(*) as total, MAX(timestamp) as last_seen
        FROM anomalies
        WHERE timestamp >= datetime('now', '-15 minutes')
        """
    )
    anomaly_stream_row = cursor.fetchone()

    cursor.execute(
        """
        SELECT timestamp, zipcode, heart_rate, respiratory_rate, platelet_count, temperature, white_blood_cells
        FROM clinical_events
        ORDER BY timestamp DESC
        LIMIT 12
        """
    )
    recent_events = [
        {
            "timestamp": row["timestamp"],
            "zipcode": row["zipcode"],
            "area": PIN_AREAS.get(row["zipcode"], ""),
            "heart_rate": round(float(row["heart_rate"] or 0.0), 1),
            "respiratory_rate": round(float(row["respiratory_rate"] or 0.0), 1),
            "platelet_count": round(float(row["platelet_count"] or 0.0), 1),
            "temperature": round(float(row["temperature"] or 0.0), 1),
            "white_blood_cells": round(float(row["white_blood_cells"] or 0.0), 1),
        }
        for row in cursor.fetchall()
    ]

    cursor.execute(
        """
        SELECT timestamp, zipcode, severity, confidence
        FROM anomalies
        ORDER BY timestamp DESC
        LIMIT 12
        """
    )
    recent_anomalies = [
        {
            "timestamp": row["timestamp"],
            "zipcode": row["zipcode"],
            "area": PIN_AREAS.get(row["zipcode"], ""),
            "severity": normalize_severity(row["severity"]),
            "confidence": round(float(row["confidence"] or 0.0), 3),
        }
        for row in cursor.fetchall()
    ]

    demo_users = [
        {
            "username": username,
            "password": details["password"],
            "role": details["role"],
            "name": details["name"],
        }
        for username, details in USERS.items()
    ]
    for username, details in load_registered_users().items():
        demo_users.append(
            {
                "username": username,
                "password": details["password"],
                "role": details["role"],
                "name": details["name"],
            }
        )

    dataset_files = []
    if os.path.isdir(DATASET_DIR):
        for filename in ("examination.csv", "labs.csv", "demographic.csv", "diet.csv", "questionnaire.csv", "medications.csv"):
            path = os.path.join(DATASET_DIR, filename)
            if os.path.exists(path):
                dataset_files.append(path)

    return {
        "database": {
            "engine": "SQLite",
            "file": os.path.abspath(DB_PATH),
            "size_mb": round(file_size_bytes / (1024 * 1024), 2),
            "last_modified": modified_time,
            "tables": table_counts,
            "source": "Local SQLite demo store backed by synthetic health telemetry and anomaly detections. No live hospital source.",
            "login_model": "Mock JWT-style demo accounts defined in the API layer; login state is not stored in a separate user table.",
        },
        "dataset": {
            "folder": DATASET_DIR,
            "baseline_files": [path for path in dataset_files if path.endswith("examination.csv") or path.endswith("labs.csv")],
            "available_files": dataset_files,
            "note": "The streamer samples baseline pulse, WBC, and platelet distributions from the local NHANES-style CSVs in the nhaes folder, then completes the remaining monitoring fields synthetically.",
        },
        "stream": {
            "outbreak_active": injection["active"],
            "target_zipcode": injection["zipcode"],
            "target_area": PIN_AREAS.get(injection["zipcode"], ""),
            "recent_event_count": int((stream_row["total"] if stream_row else 0) or 0),
            "recent_anomaly_count": int((anomaly_stream_row["total"] if anomaly_stream_row else 0) or 0),
            "last_event_seen": stream_row["last_seen"] if stream_row else None,
            "last_anomaly_seen": anomaly_stream_row["last_seen"] if anomaly_stream_row else None,
            "current_injection": {
                "anomaly_type": injection["anomaly_type"],
                "anomaly_label": get_signal_label(injection["anomaly_type"]),
                "intensity": injection["intensity"],
                "intensity_label": INTENSITY_LIBRARY[injection["intensity"]]["label"],
            },
        },
        "demo_users": demo_users,
        "recent_events": recent_events,
        "recent_anomalies": recent_anomalies,
        "sources": [
            "clinical_events: synthetic vitals stream written by api/streamer.py",
            "anomalies: multivariate detections written by api/ml_engine.py",
            "demo account access: in-memory users defined in api/main.py",
            "baseline seed source: local nhaes/examination.csv and nhaes/labs.csv",
            "presentation context: mixed generated demo data with NHANES-style distributions, not hospital data",
        ],
    }

# --- PRESENTATION TRIGGERS ---

@app.post("/api/admin/outbreak")
def trigger_outbreak(payload: Optional[InjectionRequest] = None, authorized: bool = Depends(verify_level2)):
    """Activate a configurable presentation injection without using the CLI."""
    request_data = payload.model_dump(exclude_none=True) if payload else {}
    config = read_trigger_config()
    config.update(request_data)
    config["active"] = True
    config = write_trigger_config(config)
    return {
        "status": "Presentation injection activated",
        "zipcode": config["zipcode"],
        "area": PIN_AREAS.get(config["zipcode"], ""),
        "anomaly_type": config["anomaly_type"],
        "anomaly_label": get_signal_label(config["anomaly_type"]),
        "intensity": config["intensity"],
        "intensity_label": INTENSITY_LIBRARY[config["intensity"]]["label"],
    }


@app.delete("/api/admin/outbreak")
def clear_outbreak(authorized: bool = Depends(verify_level2)):
    """Clear the active presentation injection."""
    config = clear_trigger_config()
    return {
        "status": "Presentation injection cleared",
        "zipcode": config["zipcode"],
        "anomaly_type": config["anomaly_type"],
        "intensity": config["intensity"],
    }

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
