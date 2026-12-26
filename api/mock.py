"""
Mock API endpoints for frontend development
These endpoints return sample data and can be replaced with real endpoints later
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from datetime import datetime, timedelta
import random
import json

app = FastAPI(title="Bio-Surveillance Mock API")

# Enable CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify actual frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Ahmedabad, Gujarat PIN codes (Postal Index Numbers)
# Coordinates for Ahmedabad areas
SAMPLE_ZIPCODES = [
    {'zipcode': '380001', 'area': 'Khadia', 'lat': 23.0258, 'lng': 72.5873},
    {'zipcode': '380002', 'area': 'Maninagar', 'lat': 23.0123, 'lng': 72.5987},
    {'zipcode': '380006', 'area': 'Navrangpura', 'lat': 23.0330, 'lng': 72.5623},
    {'zipcode': '380007', 'area': 'Ellisbridge', 'lat': 23.0285, 'lng': 72.5714},
    {'zipcode': '380009', 'area': 'Vastrapur', 'lat': 23.0225, 'lng': 72.5400},
    {'zipcode': '380013', 'area': 'Satellite', 'lat': 23.0150, 'lng': 72.5100},
    {'zipcode': '380014', 'area': 'Bodakdev', 'lat': 23.0300, 'lng': 72.5200},
    {'zipcode': '380015', 'area': 'Gandhinagar', 'lat': 23.2156, 'lng': 72.6369},
    {'zipcode': '380016', 'area': 'Sarkhej', 'lat': 22.9800, 'lng': 72.5000},
    {'zipcode': '380019', 'area': 'Naroda', 'lat': 23.0800, 'lng': 72.6500},
    {'zipcode': '380021', 'area': 'Bapunagar', 'lat': 23.0500, 'lng': 72.6200},
    {'zipcode': '380022', 'area': 'Isanpur', 'lat': 23.0100, 'lng': 72.6000},
    {'zipcode': '380023', 'area': 'Narol', 'lat': 22.9500, 'lng': 72.5800},
    {'zipcode': '380024', 'area': 'Vatva', 'lat': 22.9800, 'lng': 72.6200},
    {'zipcode': '380026', 'area': 'Ghatlodia', 'lat': 23.0800, 'lng': 72.5500},
]

def generate_mock_heatmap_data(time_window='realtime'):
    """Generate mock GeoJSON heatmap data"""
    features = []
    
    for zipcode_data in SAMPLE_ZIPCODES:
        # Generate random intensity
        intensity = random.uniform(0, 1)
        
        # Determine severity based on intensity
        if intensity < 0.25:
            severity = 'low'
        elif intensity < 0.5:
            severity = 'medium'
        elif intensity < 0.75:
            severity = 'high'
        else:
            severity = 'critical'
        
        # Generate anomaly count range
        base_count = int(intensity * 20)
        anomaly_count = f"{base_count}-{base_count + 5}"
        
        features.append({
            'type': 'Feature',
            'properties': {
                'zipcode': zipcode_data['zipcode'],
                'area': zipcode_data.get('area', ''),
                'intensity': round(intensity, 3),
                'anomaly_count': anomaly_count,
                'severity': severity,
                'platelet_anomalies': random.randint(0, int(intensity * 10)),
                'bp_anomalies': random.randint(0, int(intensity * 8)),
                'lab_anomalies': random.randint(0, int(intensity * 12)),
                'last_updated': datetime.now().isoformat()
            },
            'geometry': {
                'type': 'Point',
                'coordinates': [zipcode_data['lng'], zipcode_data['lat']]
            }
        })
    
    return {
        'type': 'FeatureCollection',
        'features': features
    }

@app.get("/")
def root():
    return {"message": "Bio-Surveillance Mock API", "status": "running"}

@app.get("/api/v1/mock/heatmap")
@app.get("/api/v1/mock/heatmap/{time_window}")
def get_heatmap(time_window: str = "realtime"):
    """Get mock heatmap data"""
    data = generate_mock_heatmap_data(time_window)
    return JSONResponse(content=data)

@app.get("/api/v1/mock/alerts")
def get_alerts(severity: str = None, zipcode: str = None):
    """Get mock alerts data"""
    alerts = []
    
    for zipcode_data in SAMPLE_ZIPCODES[:8]:  # Return subset
        intensity = random.uniform(0, 1)
        
        if intensity < 0.25:
            sev = 'low'
        elif intensity < 0.5:
            sev = 'medium'
        elif intensity < 0.75:
            sev = 'high'
        else:
            sev = 'critical'
        
        # Apply filters
        if severity and severity != 'all' and sev != severity:
            continue
        if zipcode and zipcode_data['zipcode'] != zipcode:
            continue
        
        alerts.append({
            'zipcode': zipcode_data['zipcode'],
            'area': zipcode_data.get('area', ''),
            'severity': sev,
            'anomaly_score': round(intensity, 3),
            'anomaly_type': random.choice(['Platelet Count', 'Blood Pressure', 'Lab Results', 'Vital Signs']),
            'timestamp': (datetime.now() - timedelta(hours=random.randint(0, 24))).isoformat()
        })
    
    return {'alerts': alerts}

@app.get("/api/v1/mock/dashboard")
def get_dashboard_stats():
    """Get mock dashboard statistics"""
    return {
        'total_alerts': random.randint(30, 50),
        'critical_alerts': random.randint(3, 8),
        'high_alerts': random.randint(8, 15),
        'medium_alerts': random.randint(10, 20),
        'low_alerts': random.randint(5, 12),
        'affected_zipcodes': random.randint(10, 15),
        'total_anomalies': f"{random.randint(100, 200)}-{random.randint(200, 300)}",
        'total_patients_monitored': random.randint(5000, 8000),
        'avg_anomaly_score': round(random.uniform(0.3, 0.7), 2),
        'trend_7d': {
            'labels': ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            'alerts': [random.randint(5, 15) for _ in range(7)],
            'anomalies': [random.randint(20, 40) for _ in range(7)]
        },
        'severity_distribution': {
            'critical': random.randint(5, 10),
            'high': random.randint(12, 20),
            'medium': random.randint(15, 25),
            'low': random.randint(8, 15)
        },
        'top_affected_areas': [
            {'pin': '380001', 'area': 'Khadia', 'alerts': random.randint(8, 15), 'severity': 'high'},
            {'pin': '380006', 'area': 'Navrangpura', 'alerts': random.randint(6, 12), 'severity': 'medium'},
            {'pin': '380009', 'area': 'Vastrapur', 'alerts': random.randint(5, 10), 'severity': 'medium'},
            {'pin': '380013', 'area': 'Satellite', 'alerts': random.randint(4, 8), 'severity': 'low'},
            {'pin': '380019', 'area': 'Naroda', 'alerts': random.randint(7, 14), 'severity': 'high'},
        ]
    }

@app.get("/api/v1/mock/zipcode/{zipcode}/stats")
def get_zipcode_stats(zipcode: str):
    """Get mock statistics for a specific zipcode"""
    # Find zipcode data
    zipcode_data = next((z for z in SAMPLE_ZIPCODES if z['zipcode'] == zipcode), None)
    
    if not zipcode_data:
        raise HTTPException(status_code=404, detail="Zipcode not found")
    
    intensity = random.uniform(0, 1)
    
    if intensity < 0.25:
        severity = 'low'
    elif intensity < 0.5:
        severity = 'medium'
    elif intensity < 0.75:
        severity = 'high'
    else:
        severity = 'critical'
    
    # Generate trend data (last 7 days)
    base_value = random.randint(40, 60)
    trends = {
        'labels': ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        'values': [base_value + random.randint(-5, 5) for _ in range(7)]
    }
    
    zipcode_data = next((z for z in SAMPLE_ZIPCODES if z['zipcode'] == zipcode), None)
    area_name = zipcode_data.get('area', '') if zipcode_data else ''
    
    return {
        'zipcode': zipcode,
        'area': area_name,
        'anomaly_count': f"{int(intensity * 15)}-{int(intensity * 15) + 5}",
        'severity': severity,
        'intensity': round(intensity, 3),
        'baseline': {
            'mean': base_value,
            'std_dev': random.randint(8, 12),
            'percentile_25': base_value - 5,
            'percentile_75': base_value + 5
        },
        'metrics': {
            'platelet_count_anomalies': random.randint(0, int(intensity * 10)),
            'blood_pressure_anomalies': random.randint(0, int(intensity * 8)),
            'lab_result_anomalies': random.randint(0, int(intensity * 12)),
            'temperature_anomalies': random.randint(0, int(intensity * 5))
        },
        'trends': trends,
        'last_updated': datetime.now().isoformat(),
        'population_monitored': random.randint(200, 500)
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
