/**
 * Main application entry point
 */

let currentFilters = {
    severity: 'all',
    dateRange: 'realtime',
    zipcode: ''
};

let presentationControlsBound = false;
let presentationRefreshTimer = null;

async function initDashboard() {
    if (!localStorage.getItem('auth_token') && sessionStorage.getItem('auth_token')) {
        localStorage.setItem('auth_token', sessionStorage.getItem('auth_token'));
        localStorage.setItem('user_role', sessionStorage.getItem('user_role') || '');
        localStorage.setItem('user_name', sessionStorage.getItem('user_name') || '');
        localStorage.setItem('auth_persistence', 'session-bridge');
    }

    const token = localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
    if (!token) {
        window.location.href = 'login.html';
        return;
    }

    const userName = localStorage.getItem('user_name') || sessionStorage.getItem('user_name');
    const userRole = localStorage.getItem('user_role') || sessionStorage.getItem('user_role');
    const userDisplay = document.getElementById('userDisplay');
    if (userDisplay && userName) {
        userDisplay.innerHTML = `
            <i class="fas fa-user-shield"></i>
            <span class="user-clearance-copy">
                <span class="user-clearance-name">${userName}</span>
                <span class="user-clearance-level">${userRole === 'level1' ? 'Level 1 Clearance' : 'Level 2 Clearance'}</span>
            </span>
        `;
    }

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.clear();
            sessionStorage.clear();
            window.location.href = 'login.html';
        });
    }

    setupFilters();
    setupTimeButtons();
    setupTabs();
    setupExport();
    await setupPresentationConsole();
    await loadDashboardData();
    updateLastUpdateTime();

    setInterval(() => {
        loadDashboardData();
        updateLastUpdateTime();
    }, 30000);
}

async function loadDashboardData() {
    try {
        const stats = await fetchDashboardStats(currentFilters);
        updateStatsCards(stats);

        if (stats.top_affected_areas) {
            updateAffectedAreas(stats.top_affected_areas);
        }

        if (stats.trend_7d && window.updateTrendsChart) {
            updateTrendsChart(stats.trend_7d);
        }

        if (stats.severity_distribution && window.updateSeverityChart) {
            updateSeverityChart(stats.severity_distribution);
        }

        if (stats.top_affected_areas && window.updateDistributionChart) {
            updateDistributionChart(stats.top_affected_areas);
        }

        const alerts = await fetchAlerts(currentFilters);
        updateAlertList(alerts.alerts || []);
    } catch (error) {
        console.error('Error loading dashboard data:', error);
    }
}

function setupFilters() {
    const severityFilter = document.getElementById('severityFilter');
    const dateRangeFilter = document.getElementById('dateRangeFilter');
    const zipcodeSearch = document.getElementById('zipcodeSearch');
    const applyFiltersBtn = document.getElementById('applyFilters');

    if (applyFiltersBtn) {
        applyFiltersBtn.addEventListener('click', async () => {
            currentFilters.severity = severityFilter.value;
            currentFilters.dateRange = dateRangeFilter.value;
            currentFilters.zipcode = zipcodeSearch.value.trim();

            await loadDashboardData();
            if (window.updateHeatmap) {
                window.updateHeatmap(currentFilters.dateRange);
            }
        });
    }

    if (severityFilter) {
        severityFilter.addEventListener('change', async () => {
            currentFilters.severity = severityFilter.value;
            await loadDashboardData();
        });
    }

    if (dateRangeFilter) {
        dateRangeFilter.addEventListener('change', async () => {
            currentFilters.dateRange = dateRangeFilter.value;
            await loadDashboardData();
            if (window.updateHeatmap) {
                window.updateHeatmap(currentFilters.dateRange);
            }
        });
    }
}

function setupTimeButtons() {
    const dateRangeFilter = document.getElementById('dateRangeFilter');
    document.querySelectorAll('.time-btn').forEach((button) => {
        button.addEventListener('click', async () => {
            currentFilters.dateRange = button.dataset.window || 'realtime';
            if (dateRangeFilter) {
                dateRangeFilter.value = currentFilters.dateRange;
            }
            await loadDashboardData();
        });
    });
}

function setupTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabPanes = document.querySelectorAll('.tab-pane');

    tabButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            const targetTab = btn.dataset.tab;

            tabButtons.forEach((button) => button.classList.remove('active'));
            tabPanes.forEach((pane) => pane.classList.remove('active'));

            btn.classList.add('active');
            const targetPane = document.getElementById(`${targetTab}Tab`);
            if (targetPane) {
                targetPane.classList.add('active');
            }
        });
    });
}

function setupExport() {
    const exportBtn = document.getElementById('exportData');
    if (!exportBtn) return;

    exportBtn.addEventListener('click', () => {
        exportToCSV();
    });
}

function populateSelect(selectElement, items, valueKey, labelBuilder, selectedValue) {
    if (!selectElement || !Array.isArray(items) || items.length === 0) {
        return;
    }

    const previousValue = selectedValue || selectElement.value;
    selectElement.innerHTML = items
        .map((item) => `<option value="${item[valueKey]}">${labelBuilder(item)}</option>`)
        .join('');

    const hasPreviousValue = items.some((item) => item[valueKey] === previousValue);
    selectElement.value = hasPreviousValue ? previousValue : items[0][valueKey];
}

async function setupPresentationConsole() {
    const role = localStorage.getItem('user_role') || sessionStorage.getItem('user_role');
    const consolePanel = document.getElementById('presentationConsole');
    if (!consolePanel) return;

    if (role !== 'level2') {
        consolePanel.style.display = 'none';
        return;
    }

    consolePanel.style.display = 'block';
    const diagnosticsLink = document.getElementById('openDiagnostics');
    const backendLink = document.getElementById('openBackendView');
    if (diagnosticsLink) diagnosticsLink.href = 'diagnostics.html';
    if (backendLink) backendLink.href = 'backend.html';

    if (!presentationControlsBound) {
        const triggerBtn = document.getElementById('triggerOutbreakBtn');
        const clearBtn = document.getElementById('clearOutbreakBtn');
        const anomalySelect = document.getElementById('injectionProfile');

        if (triggerBtn) {
            triggerBtn.addEventListener('click', async () => {
                const zipcodeSelect = document.getElementById('injectionZipcode');
                const intensitySelect = document.getElementById('injectionIntensity');
                const payload = {
                    zipcode: zipcodeSelect ? zipcodeSelect.value : '380001',
                    anomaly_type: anomalySelect ? anomalySelect.value : 'febrile_thrombocytopenia',
                    intensity: intensitySelect ? intensitySelect.value : 'high',
                };

                triggerBtn.disabled = true;
                triggerBtn.innerHTML = '<i class="fas fa-broadcast-tower"></i> Launching...';
                try {
                    const result = await triggerOutbreakDemo(payload);
                    showNotification(
                        `${result.anomaly_label} launched in ${result.zipcode}${result.area ? ` (${result.area})` : ''} at ${result.intensity_label.toLowerCase()} intensity.`,
                        'warning'
                    );
                    await refreshPresentationStatus();
                    await loadDashboardData();
                    if (window.updateHeatmap) {
                        window.updateHeatmap(currentFilters.dateRange);
                    }
                } catch (error) {
                    console.error('Error triggering presentation injection:', error);
                    showNotification('Unable to launch the configured anomaly injection.', 'error');
                } finally {
                    triggerBtn.disabled = false;
                    triggerBtn.innerHTML = '<i class="fas fa-radiation"></i> Launch Injection';
                }
            });
        }

        if (clearBtn) {
            clearBtn.addEventListener('click', async () => {
                clearBtn.disabled = true;
                try {
                    await clearOutbreakDemo();
                    showNotification('Presentation injection cleared. Baseline streaming restored.', 'success');
                    await refreshPresentationStatus();
                    await loadDashboardData();
                    if (window.updateHeatmap) {
                        window.updateHeatmap(currentFilters.dateRange);
                    }
                } catch (error) {
                    console.error('Error clearing presentation injection:', error);
                    showNotification('Unable to clear the active injection.', 'error');
                } finally {
                    clearBtn.disabled = false;
                }
            });
        }

        if (anomalySelect) {
            anomalySelect.addEventListener('change', () => {
                const description = document.getElementById('selectedAnomalyDescription');
                const selectedOption = anomalySelect.options[anomalySelect.selectedIndex];
                if (description) {
                    description.textContent = selectedOption ? selectedOption.dataset.description || 'Preset anomaly profile for the live presentation.' : '';
                }
            });
        }

        presentationControlsBound = true;
    }

    await refreshPresentationStatus();
    if (!presentationRefreshTimer) {
        presentationRefreshTimer = setInterval(refreshPresentationStatus, 10000);
    }
}

async function refreshPresentationStatus() {
    const status = await fetchPresentationStatus();
    const statusCard = document.getElementById('presentationStatus');
    const latestDetection = document.getElementById('latestDetection');
    const description = document.getElementById('selectedAnomalyDescription');
    const zipcodeSelect = document.getElementById('injectionZipcode');
    const profileSelect = document.getElementById('injectionProfile');
    const intensitySelect = document.getElementById('injectionIntensity');

    if (!statusCard || !latestDetection) return;

    if (!status) {
        statusCard.innerHTML = '<span class="console-muted">Level 2 presentation controls unavailable.</span>';
        latestDetection.innerHTML = '';
        return;
    }

    populateSelect(zipcodeSelect, status.available_zipcodes || [], 'zipcode', (item) => `${item.zipcode} - ${item.area}`, status.current_injection?.zipcode);

    if (profileSelect && Array.isArray(status.available_anomalies)) {
        const previousValue = status.current_injection?.anomaly_type || profileSelect.value;
        profileSelect.innerHTML = status.available_anomalies
            .map((item) => `<option value="${item.value}" data-description="${item.description}">${item.label}</option>`)
            .join('');
        profileSelect.value = status.available_anomalies.some((item) => item.value === previousValue)
            ? previousValue
            : status.available_anomalies[0].value;
        const selectedOption = profileSelect.options[profileSelect.selectedIndex];
        if (description) {
            description.textContent = selectedOption ? selectedOption.dataset.description || '' : '';
        }
    }

    populateSelect(intensitySelect, status.available_intensities || [], 'value', (item) => item.label, status.current_injection?.intensity);

    statusCard.innerHTML = `
        <div class="console-pill ${status.outbreak_active ? 'active' : ''}">
            <i class="fas ${status.outbreak_active ? 'fa-radiation' : 'fa-shield-heart'}"></i>
            ${status.outbreak_active ? 'Injection Active' : 'Baseline Streaming'}
        </div>
        <div class="console-detail">
            Target: <strong>${status.target_zipcode}</strong>${status.target_area ? ` <span>(${status.target_area})</span>` : ''}
        </div>
        <div class="console-detail">
            Preset: <strong>${status.current_injection?.anomaly_label || 'Fever + Platelet Drop'}</strong>
            <span>at ${status.current_injection?.intensity_label || 'High'} intensity</span>
        </div>
    `;

    if (!status.latest_detection) {
        latestDetection.innerHTML = '<span class="console-muted">No detections registered yet.</span>';
        return;
    }

    latestDetection.innerHTML = `
        <div class="console-detection severity-${status.latest_detection.severity}">
            <div>
                <div class="console-label">Latest Detection</div>
                <div class="console-value">${status.latest_detection.zipcode}${status.latest_detection.area ? ` - ${status.latest_detection.area}` : ''}</div>
            </div>
            <div>
                <div class="console-label">Anomaly</div>
                <div class="console-value">${status.latest_detection.anomaly_label || 'Multivariate Drift'}</div>
            </div>
            <div>
                <div class="console-label">Confidence</div>
                <div class="console-value">${(status.latest_detection.confidence * 100).toFixed(1)}%</div>
            </div>
            <div>
                <div class="console-label">Severity</div>
                <div class="console-value" style="text-transform: capitalize;">${status.latest_detection.severity}</div>
            </div>
        </div>
    `;
}

async function exportToCSV() {
    try {
        const alerts = await fetchAlerts(currentFilters);
        let csv = 'PIN Code,Area,Severity,Anomaly Type,Score,Timestamp\n';

        if (alerts.alerts) {
            alerts.alerts.forEach((alert) => {
                csv += `${alert.zipcode},${alert.area || ''},${alert.severity},${alert.anomaly_type || 'General'},${(alert.anomaly_score * 100).toFixed(1)}%,${alert.timestamp}\n`;
            });
        }

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `bio-surveillance-export-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        showNotification('Data exported successfully!', 'success');
    } catch (error) {
        console.error('Error exporting data:', error);
        showNotification('Error exporting data. Please try again.', 'error');
    }
}

function updateLastUpdateTime() {
    const timeElement = document.getElementById('lastUpdateTime');
    if (timeElement) {
        timeElement.textContent = new Date().toLocaleTimeString();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initDashboard();
});
