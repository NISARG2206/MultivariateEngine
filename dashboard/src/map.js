/**
 * Map initialization and heatmap visualization
 */

let map = null;
let heatmapLayer = null;
let markersLayer = null;

function initMap() {
    map = L.map('map').setView([23.0225, 72.5714], 12);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
        maxZoom: 19
    }).addTo(map);

    markersLayer = L.layerGroup().addTo(map);
}

async function updateHeatmap(timeWindow = 'realtime') {
    const heatmapData = await fetchHeatmapData(timeWindow);

    if (!map) {
        initMap();
    }

    if (heatmapLayer) {
        map.removeLayer(heatmapLayer);
    }

    markersLayer.clearLayers();

    const heatmapPoints = [];
    const severityColorMap = {
        low: '#2f855a',
        medium: '#d69e2e',
        high: '#dd6b20',
        critical: '#c53030'
    };

    heatmapData.features.forEach(feature => {
        const coords = feature.geometry.coordinates;
        const props = feature.properties;
        const intensity = props.intensity || 0;
        const severity = String(props.severity || '').toLowerCase();
        const severityColor = severityColorMap[severity] || getIntensityColor(intensity);

        heatmapPoints.push([coords[1], coords[0], intensity]);

        const circle = L.circleMarker([coords[1], coords[0]], {
            radius: 9 + (intensity * 16),
            fillColor: severityColor,
            color: '#ffffff',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.78
        });

        const userRole = localStorage.getItem('user_role') || sessionStorage.getItem('user_role');
        const canDrillDown = userRole === 'level2';
        const drillDownLabel = canDrillDown ? 'Open Diagnostics' : 'Level 2 Required';
        const drillDownHref = canDrillDown ? `analytics.html?zipcode=${props.zipcode}` : '#';

        circle.bindPopup(`
            <div style="min-width: 220px; font-family: 'Inter', sans-serif; color: #1f2937;">
                <h4 style="margin: 0 0 0.55rem 0; font-size: 1rem;">PIN ${props.zipcode}</h4>
                <div style="margin: 0.4rem 0;">
                    <span style="font-size: 0.78rem; color: #64748b;">Area:</span>
                    <strong style="margin-left: 0.45rem;">${props.area || 'Unknown'}</strong>
                </div>
                <div style="margin: 0.4rem 0;">
                    <span style="font-size: 0.78rem; color: #64748b;">Observed Activity:</span>
                    <strong style="margin-left: 0.45rem;">${props.event_count || props.weight || 0}</strong>
                </div>
                <div style="margin: 0.4rem 0;">
                    <span style="font-size: 0.78rem; color: #64748b;">Current Severity:</span>
                    <span style="margin-left: 0.45rem; font-weight: 700; text-transform: capitalize; color: ${severityColor};">${props.severity || 'low'}</span>
                </div>
                <div style="margin: 0.4rem 0;">
                    <span style="font-size: 0.78rem; color: #64748b;">Primary Signal:</span>
                    <strong style="margin-left: 0.45rem;">${props.anomaly_type || 'Multivariate Drift'}</strong>
                </div>
                <a href="${drillDownHref}" ${canDrillDown ? '' : 'data-rbac-denied="1"'} style="display:block; text-align:center; text-decoration:none; margin-top: 0.75rem; padding: 0.6rem 0.85rem; background: ${canDrillDown ? '#2f6b47' : '#e2e8f0'}; color: ${canDrillDown ? '#ffffff' : '#64748b'}; border-radius: 10px; font-size: 0.84rem; font-weight: 700;">${drillDownLabel}</a>
            </div>
        `, { className: 'light-popup' });

        markersLayer.addLayer(circle);
    });

    if (heatmapPoints.length > 0 && typeof L.heatLayer !== 'undefined') {
        heatmapLayer = L.heatLayer(heatmapPoints, {
            radius: 22,
            blur: 18,
            maxZoom: 17,
            gradient: {
                0.2: '#8fd19e',
                0.45: '#57b46e',
                0.7: '#f0b44a',
                1.0: '#d95f43'
            }
        }).addTo(map);
    }
}

function handleTimeWindowChange(timeWindow) {
    updateHeatmap(timeWindow);

    document.querySelectorAll('.time-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.window === timeWindow) {
            btn.classList.add('active');
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    initMap();
    updateHeatmap('realtime');

    document.querySelectorAll('.time-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            handleTimeWindowChange(btn.dataset.window);
        });
    });

    document.addEventListener('click', (e) => {
        const target = e.target instanceof Element ? e.target.closest('a[data-rbac-denied="1"]') : null;
        if (!target) return;
        e.preventDefault();
        alert('ACCESS DENIED: Clearance Level 2 Required for Clinical Drill-Down.');
    });
});

window.updateHeatmap = updateHeatmap;
