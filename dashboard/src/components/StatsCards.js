/**
 * Statistics cards component - Updated for professional UI
 */

function renderStatsCards(stats) {
    const container = document.getElementById('metricsGrid');
    if (!container) return;
    
    container.innerHTML = '';
    
    const metrics = [
        {
            label: 'Total Alerts',
            value: stats.total_alerts || 0,
            class: 'medium'
        },
        {
            label: 'Critical',
            value: stats.critical_alerts || 0,
            class: 'critical'
        },
        {
            label: 'High',
            value: stats.high_alerts || 0,
            class: 'high'
        },
        {
            label: 'Affected Areas',
            value: stats.affected_zipcodes || 0,
            class: 'medium'
        },
        {
            label: 'Patients Monitored',
            value: (stats.total_patients_monitored || 0).toLocaleString(),
            class: 'low'
        },
        {
            label: 'Avg Score',
            value: ((stats.avg_anomaly_score || 0) * 100).toFixed(0) + '%',
            class: 'low'
        }
    ];
    
    metrics.forEach(metric => {
        const cardElement = document.createElement('div');
        cardElement.className = `metric-card ${metric.class}`;
        const icons = {
            'Total Alerts': 'fas fa-exclamation-circle',
            'Critical': 'fas fa-skull',
            'High': 'fas fa-exclamation-triangle',
            'Affected Areas': 'fas fa-map-marked-alt',
            'Patients Monitored': 'fas fa-users',
            'Avg Score': 'fas fa-chart-line'
        };
        
        cardElement.innerHTML = `
            <div class="metric-value">${metric.value}</div>
            <div class="metric-label">
                <i class="${icons[metric.label] || 'fas fa-circle'}"></i> ${metric.label}
            </div>
        `;
        container.appendChild(cardElement);
    });
}

function updateStatsCards(stats) {
    renderStatsCards(stats);
}

// Also render affected areas
function renderAffectedAreas(areas) {
    const container = document.getElementById('affectedAreasList');
    if (!container) return;
    
    container.innerHTML = '';
    
    if (!areas || areas.length === 0) {
        container.innerHTML = '<div style="padding: 1rem; text-align: center; color: #94a3b8;">No data</div>';
        return;
    }
    
    areas.forEach(area => {
        const item = document.createElement('div');
        item.className = 'area-item';
        item.innerHTML = `
            <div class="area-info">
                <div class="area-pin">${area.pin}</div>
                <div class="area-name">${area.area || 'Unknown'}</div>
            </div>
            <div class="area-stats">
                <div class="area-alerts">${area.alerts}</div>
                <span class="area-severity ${area.severity}">${area.severity}</span>
            </div>
        `;
        
        item.addEventListener('click', () => {
            if (window.showZipcodePopup) {
                window.showZipcodePopup(area.pin);
            }
        });
        
        container.appendChild(item);
    });
}

function updateAffectedAreas(areas) {
    renderAffectedAreas(areas);
}

window.updateAffectedAreas = updateAffectedAreas;
