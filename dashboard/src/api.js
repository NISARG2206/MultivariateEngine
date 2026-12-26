/**
 * API client for fetching data from backend/mock endpoints
 */

// Use IPv4 loopback explicitly to avoid Windows localhost resolution issues.
const API_ORIGIN = 'http://127.0.0.1:8000';
const API_BASE_URL = `${API_ORIGIN}/api/v1`;

function getHeaders() {
    const token = localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
    return {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : ''
    };
}

async function fetchHeatmapData(timeWindow = 'realtime') {
    try {
        const response = await fetch(`${API_BASE_URL}/heatmap?window=${encodeURIComponent(timeWindow)}`, { headers: getHeaders() });
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        if (!data.features || data.features.length === 0) {
            return getMockHeatmapData(timeWindow);
        }
        return data;
    } catch (error) {
        console.error('Error fetching heatmap data:', error);
        return getMockHeatmapData(timeWindow);
    }
}

async function fetchAlerts(filters = {}) {
    try {
        const params = new URLSearchParams(filters);
        const response = await fetch(`${API_BASE_URL}/alerts?${params}`, { headers: getHeaders() });
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        console.error('Error fetching alerts:', error);
        return getMockAlertsData(filters);
    }
}

async function fetchDashboardStats(filters = {}) {
    try {
        const params = new URLSearchParams({ dateRange: filters.dateRange || 'realtime' });
        const response = await fetch(`${API_BASE_URL}/dashboard?${params}`, { headers: getHeaders() });
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        return getMockDashboardStats(filters.dateRange);
    }
}

async function fetchModelDiagnostics() {
    const response = await fetch(`${API_BASE_URL}/model/diagnostics`, { headers: getHeaders() });
    if (response.status === 403) {
        alert('ACCESS DENIED: Clearance Level 2 Required for Model Diagnostics.');
        return null;
    }
    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
}

async function fetchZipcodeSummary(zipcode) {
    try {
        const response = await fetch(`${API_BASE_URL}/zipcode/${zipcode}/summary`, { headers: getHeaders() });
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        console.error('Error fetching zipcode summary:', error);
        return null;
    }
}

async function fetchZipcodeStats(zipcode) {
    try {
        const response = await fetch(`${API_BASE_URL}/zipcode/${zipcode}/timeseries`, { headers: getHeaders() });
        if (response.status === 403) {
            alert('ACCESS DENIED: Clearance Level 2 Required for Clinical Drill-Down.');
            return null;
        }
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        console.error('Error fetching zipcode stats:', error);
        return null;
    }
}

async function fetchPresentationStatus() {
    try {
        const response = await fetch(`${API_BASE_URL}/presentation/status`, { headers: getHeaders() });
        if (response.status === 403) {
            return null;
        }
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        console.error('Error fetching presentation status:', error);
        return getMockPresentationStatus();
    }
}

async function triggerOutbreakDemo(payload = {}) {
    const response = await fetch(`${API_ORIGIN}/api/admin/outbreak`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
    });
    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
}

async function clearOutbreakDemo() {
    const response = await fetch(`${API_ORIGIN}/api/admin/outbreak`, {
        method: 'DELETE',
        headers: getHeaders(),
    });
    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
}

async function fetchBackendOverview() {
    try {
        const response = await fetch(`${API_BASE_URL}/backend/overview`, { headers: getHeaders() });
        if (response.status === 403) {
            const error = new Error('Level 2 access required for backend overview.');
            error.code = 'forbidden';
            error.status = 403;
            throw error;
        }
        if (!response.ok) {
            const error = new Error(`HTTP error! status: ${response.status}`);
            error.code = 'http';
            error.status = response.status;
            throw error;
        }
        return await response.json();
    } catch (error) {
        if (!error.code) {
            error.code = 'network';
        }
        console.error('Error fetching backend overview:', error);
        throw error;
    }
}

function getMockHeatmapData(timeWindow) {
    const pinCodes = [
        { pin: '380001', area: 'Khadia', lat: 23.0258, lng: 72.5873, type: 'Fever + Platelet Drop' },
        { pin: '380002', area: 'Maninagar', lat: 23.0123, lng: 72.5987, type: 'Respiratory Distress' },
        { pin: '380006', area: 'Navrangpura', lat: 23.0330, lng: 72.5623, type: 'Immune Spike' },
        { pin: '380007', area: 'Ellisbridge', lat: 23.0285, lng: 72.5714, type: 'Cardio Stress Cluster' },
        { pin: '380009', area: 'Vastrapur', lat: 23.0225, lng: 72.5400, type: 'Respiratory Distress' },
        { pin: '380013', area: 'Satellite', lat: 23.0150, lng: 72.5100, type: 'Heart Rate Escalation' },
        { pin: '380014', area: 'Bodakdev', lat: 23.0300, lng: 72.5200, type: 'Immune Spike' },
        { pin: '380015', area: 'Gandhinagar', lat: 23.2156, lng: 72.6369, type: 'Fever + Platelet Drop' },
        { pin: '380016', area: 'Sarkhej', lat: 22.9800, lng: 72.5000, type: 'Platelet Suppression' },
        { pin: '380019', area: 'Naroda', lat: 23.0800, lng: 72.6500, type: 'Cardio Stress Cluster' },
    ];

    const windowScale = {
        realtime: 0.62,
        '24h': 0.78,
        '7d': 0.9,
        '30d': 1.0,
    };
    const scale = windowScale[timeWindow] || 0.62;

    return {
        type: 'FeatureCollection',
        features: pinCodes.map((item, index) => {
            const base = 0.34 + ((index % 5) * 0.11);
            const intensity = Math.min(0.96, base * scale + 0.12);
            const severity = intensity >= 0.82 ? 'critical' : intensity >= 0.66 ? 'high' : intensity >= 0.48 ? 'medium' : 'low';
            const eventCount = 180 + (index * 37);
            return {
                type: 'Feature',
                properties: {
                    zipcode: item.pin,
                    area: item.area,
                    intensity,
                    event_count: eventCount,
                    weight: eventCount + 120,
                    severity,
                    anomaly_type: item.type,
                },
                geometry: {
                    type: 'Point',
                    coordinates: [item.lng, item.lat]
                }
            };
        })
    };
}

function getMockAlertsData(filters = {}) {
    const alerts = [
        { zipcode: '380001', area: 'Khadia', severity: 'high', anomaly_type: 'Fever + Platelet Drop', timestamp: new Date().toISOString(), anomaly_score: 0.84 },
        { zipcode: '380002', area: 'Maninagar', severity: 'medium', anomaly_type: 'Respiratory Distress', timestamp: new Date(Date.now() - 7 * 60000).toISOString(), anomaly_score: 0.67 },
        { zipcode: '380006', area: 'Navrangpura', severity: 'high', anomaly_type: 'Immune Spike', timestamp: new Date(Date.now() - 14 * 60000).toISOString(), anomaly_score: 0.79 },
        { zipcode: '380007', area: 'Ellisbridge', severity: 'medium', anomaly_type: 'Cardio Stress Cluster', timestamp: new Date(Date.now() - 21 * 60000).toISOString(), anomaly_score: 0.62 },
        { zipcode: '380009', area: 'Vastrapur', severity: 'critical', anomaly_type: 'Respiratory Distress', timestamp: new Date(Date.now() - 28 * 60000).toISOString(), anomaly_score: 0.93 },
        { zipcode: '380013', area: 'Satellite', severity: 'low', anomaly_type: 'Heart Rate Escalation', timestamp: new Date(Date.now() - 35 * 60000).toISOString(), anomaly_score: 0.44 },
        { zipcode: '380014', area: 'Bodakdev', severity: 'medium', anomaly_type: 'Immune Spike', timestamp: new Date(Date.now() - 42 * 60000).toISOString(), anomaly_score: 0.58 },
        { zipcode: '380015', area: 'Gandhinagar', severity: 'medium', anomaly_type: 'Fever + Platelet Drop', timestamp: new Date(Date.now() - 49 * 60000).toISOString(), anomaly_score: 0.61 },
        { zipcode: '380016', area: 'Sarkhej', severity: 'critical', anomaly_type: 'Platelet Suppression', timestamp: new Date(Date.now() - 56 * 60000).toISOString(), anomaly_score: 0.95 },
        { zipcode: '380019', area: 'Naroda', severity: 'medium', anomaly_type: 'Cardio Stress Cluster', timestamp: new Date(Date.now() - 63 * 60000).toISOString(), anomaly_score: 0.55 },
    ];

    return {
        alerts: alerts.filter((alert) => {
            const severityMatch = !filters.severity || filters.severity === 'all' || alert.severity === filters.severity;
            const zipcodeMatch = !filters.zipcode || alert.zipcode.includes(filters.zipcode);
            return severityMatch && zipcodeMatch;
        })
    };
}

function getMockDashboardStats(dateRange = 'realtime') {
    const multiplier = { realtime: 0.74, '24h': 1.0, '7d': 1.26, '30d': 1.52 }[dateRange] || 0.74;
    return {
        total_alerts: Math.round(68 * multiplier),
        critical_alerts: Math.round(11 * multiplier),
        high_alerts: Math.round(18 * multiplier),
        medium_alerts: Math.round(24 * multiplier),
        low_alerts: Math.round(15 * multiplier),
        affected_zipcodes: 10,
        total_anomalies: '96-132',
        total_patients_monitored: 6500,
        avg_anomaly_score: 0.64,
        trend_7d: {
            labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            alerts: [84, 93, 102, 111, 126, 118, 96],
            anomalies: [109, 121, 133, 145, 162, 151, 126]
        },
        severity_distribution: {
            critical: 12,
            high: 18,
            medium: 24,
            low: 14
        },
        top_affected_areas: [
            { pin: '380001', area: 'Khadia', alerts: 18, severity: 'high' },
            { pin: '380016', area: 'Sarkhej', alerts: 16, severity: 'critical' },
            { pin: '380006', area: 'Navrangpura', alerts: 15, severity: 'high' },
            { pin: '380002', area: 'Maninagar', alerts: 13, severity: 'medium' },
            { pin: '380015', area: 'Gandhinagar', alerts: 12, severity: 'medium' },
            { pin: '380019', area: 'Naroda', alerts: 11, severity: 'medium' },
        ]
    };
}

function getMockPresentationStatus() {
    return {
        outbreak_active: false,
        target_zipcode: '380001',
        target_area: 'Khadia',
        current_injection: {
            zipcode: '380001',
            area: 'Khadia',
            anomaly_type: 'febrile_thrombocytopenia',
            anomaly_label: 'Fever + Platelet Drop',
            intensity: 'high',
            intensity_label: 'High',
            active: false,
        },
        available_zipcodes: [
            ['380001', 'Khadia'],
            ['380002', 'Maninagar'],
            ['380006', 'Navrangpura'],
            ['380007', 'Ellisbridge'],
            ['380009', 'Vastrapur'],
            ['380013', 'Satellite'],
            ['380014', 'Bodakdev'],
            ['380015', 'Gandhinagar'],
            ['380016', 'Sarkhej'],
            ['380019', 'Naroda'],
        ].map(([zipcode, area]) => ({ zipcode, area })),
        available_anomalies: [
            { value: 'febrile_thrombocytopenia', label: 'Fever + Platelet Drop', description: 'Elevated temperature with falling platelets and rising WBC.' },
            { value: 'respiratory_distress', label: 'Respiratory Distress', description: 'Rising respiratory rate with mild fever and tachycardia.' },
            { value: 'leukocytosis_spike', label: 'Leukocytosis Spike', description: 'White blood cell surge with moderate systemic stress.' },
            { value: 'cardio_stress_cluster', label: 'Cardio Stress Cluster', description: 'Tachycardia and elevated respiratory load without severe fever.' },
            { value: 'hemorrhagic_signal', label: 'Hemorrhagic Signal', description: 'Aggressive platelet suppression with fever and cardio stress.' },
        ],
        available_intensities: [
            { value: 'moderate', label: 'Moderate' },
            { value: 'high', label: 'High' },
            { value: 'critical', label: 'Critical' },
        ],
        latest_detection: {
            zipcode: '380016',
            area: 'Sarkhej',
            severity: 'critical',
            confidence: 0.93,
            timestamp: new Date().toISOString(),
            anomaly_type: 'hemorrhagic_signal',
            anomaly_label: 'Hemorrhagic Signal',
        }
    };
}

window.fetchZipcodeSummary = fetchZipcodeSummary;
window.fetchPresentationStatus = fetchPresentationStatus;
window.triggerOutbreakDemo = triggerOutbreakDemo;
window.clearOutbreakDemo = clearOutbreakDemo;
window.fetchBackendOverview = fetchBackendOverview;
