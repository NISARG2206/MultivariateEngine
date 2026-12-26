/**
 * Alert list component - Updated for table view
 */

function renderAlertTable(alerts) {
    const container = document.getElementById('alertsTableBody');
    if (!container) return;
    
    container.innerHTML = '';
    
    if (!alerts || alerts.length === 0) {
        container.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 2rem; color: #94a3b8;">No alerts</td></tr>';
        return;
    }
    
    alerts.forEach(alert => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${alert.zipcode}</strong></td>
            <td>${alert.area || '-'}</td>
            <td><span class="severity-badge ${alert.severity}">${alert.severity}</span></td>
            <td>${alert.anomaly_type || 'General'}</td>
            <td>${(alert.anomaly_score * 100).toFixed(1)}%</td>
            <td>${formatTimestamp(alert.timestamp)}</td>
            <td>
                <button class="btn btn-secondary" style="padding: 0.375rem 0.875rem; font-size: 0.75rem;" onclick="showZipcodePopup('${alert.zipcode}')">
                    <i class="fas fa-eye"></i> View
                </button>
            </td>
        `;
        container.appendChild(row);
    });
}

function formatTimestamp(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    
    if (diffMins < 1) {
        return 'Just now';
    } else if (diffMins < 60) {
        return `${diffMins}m ago`;
    } else if (diffHours < 24) {
        return `${diffHours}h ago`;
    } else {
        return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
    }
}

function updateAlertList(alerts) {
    renderAlertTable(alerts);
}
