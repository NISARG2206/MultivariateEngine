/**
 * Zipcode popup modal component
 */

let popupChart = null;
let modal = null;

function showZipcodePopup(zipcode) {
    modal = document.getElementById('zipcodeModal');
    if (!modal) return;
    
    modal.classList.add('active');
    const modalBody = document.getElementById('modalBody');
    const modalTitle = document.getElementById('modalTitle');
    if (modalTitle) {
        modalTitle.textContent = `PIN Code: ${zipcode}`;
    }
    if (modalBody) {
        modalBody.innerHTML = `
            <div style="padding: 2rem; text-align: center; color: var(--text-muted);">
                <i class="fas fa-satellite-dish fa-spin" style="font-size: 1.4rem; color: var(--accent-green); margin-bottom: 0.75rem;"></i>
                <div>Loading surveillance summary...</div>
            </div>
        `;
    }
    
    fetchZipcodeSummary(zipcode).then(stats => {
        if (!stats) {
            updateModalError(zipcode);
            return;
        }
        updateModalContent(stats);
    });
}

function hideZipcodePopup() {
    if (modal) {
        modal.classList.remove('active');
    }
}

function updateModalContent(stats) {
    document.getElementById('modalTitle').textContent = `PIN Code: ${stats.zipcode}${stats.area ? ' - ' + stats.area : ''}`;
    
    const modalBody = document.getElementById('modalBody');
    const userRole = localStorage.getItem('user_role') || sessionStorage.getItem('user_role');
    const isLevel2 = userRole === 'level2';
    const trendMarkup = stats.trends && stats.trends.labels && stats.trends.labels.length
        ? `
        <div>
            <h3 class="modal-section-title">
                <i class="fas fa-chart-line"></i> Detection Trend
            </h3>
            <div style="height: 250px;">
                <canvas id="modalTrendChart"></canvas>
            </div>
        </div>
        `
        : `
        <div class="modal-empty-state">
            <i class="fas fa-wave-square"></i>
            <span>No recent anomaly buckets captured for this PIN in the last 2 hours.</span>
        </div>
        `;

    modalBody.innerHTML = `
        <div class="modal-stats-grid">
            <div class="modal-stat">
                <div class="modal-stat-label">Anomalies (24h)</div>
                <div class="modal-stat-value">${stats.anomaly_count || '-'}</div>
            </div>
            <div class="modal-stat">
                <div class="modal-stat-label">Current Severity</div>
                <div class="modal-stat-value">
                    <span class="severity-badge ${stats.severity}">${stats.severity}</span>
                </div>
            </div>
            <div class="modal-stat">
                <div class="modal-stat-label">Average Confidence</div>
                <div class="modal-stat-value">${(stats.intensity * 100).toFixed(1)}%</div>
            </div>
            <div class="modal-stat">
                <div class="modal-stat-label">Population Monitored</div>
                <div class="modal-stat-value">${stats.population_monitored || '-'}</div>
            </div>
        </div>

        <div style="margin-bottom: 1.5rem;">
            <h3 class="modal-section-title">
                <i class="fas fa-stethoscope"></i> Clinical Snapshot
            </h3>
            <div class="modal-stats-grid">
                <div class="modal-stat">
                    <div class="modal-stat-label">Heart Rate</div>
                    <div class="modal-stat-value">${stats.clinical_snapshot?.heart_rate || '-'} <span class="modal-unit">bpm</span></div>
                </div>
                <div class="modal-stat">
                    <div class="modal-stat-label">Temperature</div>
                    <div class="modal-stat-value">${stats.clinical_snapshot?.temperature || '-'} <span class="modal-unit">F</span></div>
                </div>
                <div class="modal-stat">
                    <div class="modal-stat-label">Platelets</div>
                    <div class="modal-stat-value">${stats.clinical_snapshot?.platelet_count || '-'} <span class="modal-unit">k/uL</span></div>
                </div>
                <div class="modal-stat">
                    <div class="modal-stat-label">WBC</div>
                    <div class="modal-stat-value">${stats.clinical_snapshot?.white_blood_cells || '-'} <span class="modal-unit">k/uL</span></div>
                </div>
            </div>
        </div>

        ${stats.feature_signals && stats.feature_signals.length ? `
        <div style="margin-bottom: 1.5rem;">
            <h3 class="modal-section-title">
                <i class="fas fa-microscope"></i> Dominant Multivariate Signals
            </h3>
            <div class="modal-stats-grid">
                ${stats.feature_signals.map(signal => `
                    <div class="modal-stat">
                        <div class="modal-stat-label">${formatFeatureLabel(signal.feature)}</div>
                        <div class="modal-stat-value">${signal.zscore.toFixed(2)}<span class="modal-unit"> z</span></div>
                    </div>
                `).join('')}
            </div>
        </div>
        ` : ''}

        <div style="margin-bottom: 1.5rem;" class="modal-callout ${stats.has_recent_anomaly ? 'is-alert' : ''}">
            <div>
                <div class="modal-stat-label">Last Detection</div>
                <div style="font-size: 0.95rem; color: var(--text-light);">
                    ${stats.last_seen ? formatTimestamp(stats.last_seen) : 'No recent anomaly detected'}
                </div>
            </div>
            ${isLevel2 ? `
            <a class="btn btn-primary" href="analytics.html?zipcode=${stats.zipcode}" style="text-decoration: none;">
                <i class="fas fa-flask"></i> Open Clinical Drill-Down
            </a>
            ` : `
            <div style="font-size: 0.8rem; color: var(--text-muted);">Level 2 clearance unlocks full clinical diagnostics.</div>
            `}
        </div>

        ${trendMarkup}
    `;
    
    if (stats.trends && stats.trends.labels && stats.trends.labels.length) {
        setTimeout(() => {
            renderModalChart(stats.trends);
        }, 100);
    }
}

function updateModalError(zipcode) {
    const modalTitle = document.getElementById('modalTitle');
    const modalBody = document.getElementById('modalBody');
    if (modalTitle) {
        modalTitle.textContent = `PIN Code: ${zipcode}`;
    }
    if (modalBody) {
        modalBody.innerHTML = `
            <div class="modal-empty-state">
                <i class="fas fa-triangle-exclamation"></i>
                <span>Unable to load the surveillance summary for this PIN right now.</span>
            </div>
        `;
    }
}

function formatFeatureLabel(feature) {
    return String(feature || '')
        .split('_')
        .map(part => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

function formatTimestamp(timestamp) {
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) {
        return timestamp || '-';
    }
    return date.toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function renderModalChart(trendData) {
    const canvas = document.getElementById('modalTrendChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    if (popupChart) {
        popupChart.destroy();
    }
    
    popupChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: trendData.labels || [],
            datasets: [{
                label: 'Anomaly Buckets',
                data: trendData.values || [],
                borderColor: '#2ea043',
                backgroundColor: 'rgba(46, 160, 67, 0.16)',
                tension: 0.4,
                fill: true,
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: {
                        color: 'rgba(139, 148, 158, 0.18)'
                    }
                },
                x: {
                    grid: {
                        color: 'rgba(139, 148, 158, 0.1)'
                    }
                }
            }
        }
    });
}

// Initialize modal close button
document.addEventListener('DOMContentLoaded', () => {
    const closeBtn = document.getElementById('closeModal');
    if (closeBtn) {
        closeBtn.addEventListener('click', hideZipcodePopup);
    }
    
    // Close modal when clicking outside
    const modal = document.getElementById('zipcodeModal');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                hideZipcodePopup();
            }
        });
    }
    
    // Make showZipcodePopup available globally
    window.showZipcodePopup = showZipcodePopup;
});
