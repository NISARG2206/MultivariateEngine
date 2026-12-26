const BACKEND_REFRESH_MS = 10000;
const INITIAL_RETRY_DELAYS_MS = [0, 900, 1800];

let latestBackendSnapshot = null;

document.addEventListener('DOMContentLoaded', async () => {
    const data = await loadBackendOverview({ allowRetry: true, showLoading: true });
    if (!data) {
        return;
    }

    setInterval(async () => {
        await loadBackendOverview({ allowRetry: false, showLoading: false });
    }, BACKEND_REFRESH_MS);
});

async function loadBackendOverview({ allowRetry = false, showLoading = false } = {}) {
    if (showLoading && !latestBackendSnapshot) {
        setBackendStatus({
            state: 'loading',
            title: 'Connecting backend stream...',
            message: 'Loading the live database snapshot, recent stream rows, and anomaly detections.',
            showRetry: false,
        });
    }

    try {
        const data = allowRetry ? await fetchBackendOverviewWithRetry() : await fetchBackendOverview();
        latestBackendSnapshot = data;
        document.getElementById('authError').style.display = 'none';
        document.getElementById('backendContent').style.display = 'block';
        applyOverview(data);
        setBackendStatus({
            state: 'success',
            title: 'Backend stream connected',
            message: `Last synced ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}.`,
            showRetry: false,
        });
        return data;
    } catch (error) {
        handleOverviewError(error);
        return null;
    }
}

async function fetchBackendOverviewWithRetry() {
    let lastError = null;

    for (const delay of INITIAL_RETRY_DELAYS_MS) {
        if (delay > 0) {
            await wait(delay);
        }

        try {
            return await fetchBackendOverview();
        } catch (error) {
            lastError = error;
            if (error.code === 'forbidden') {
                throw error;
            }
        }
    }

    throw lastError || new Error('Unable to load backend overview.');
}

function handleOverviewError(error) {
    if (error.code === 'forbidden') {
        document.getElementById('backendContent').style.display = latestBackendSnapshot ? 'block' : 'none';
        document.getElementById('authError').style.display = latestBackendSnapshot ? 'none' : 'block';
        if (!latestBackendSnapshot) {
            setBackendStatus({
                state: 'error',
                title: 'Level 2 clearance required',
                message: 'Sign in as a Level 2 user to open the backend demo view.',
                showRetry: false,
            });
        }
        return;
    }

    const hasSnapshot = Boolean(latestBackendSnapshot);
    setBackendStatus({
        state: 'warning',
        title: hasSnapshot ? 'Showing the last successful snapshot' : 'Backend view is reconnecting',
        message: hasSnapshot
            ? 'The most recent live data is still visible while the page retries in the background.'
            : 'The API did not respond on the first attempt. Retry once the backend windows finish starting.',
        showRetry: true,
    });

    if (!hasSnapshot) {
        document.getElementById('backendContent').style.display = 'none';
    }
}

function applyOverview(data) {
    renderSummary(data);
    renderDatabaseInfo(data.database, data.dataset);
    renderDemoUsers(data.demo_users || []);
    renderStreamRows(data.recent_events || []);
    renderAnomalyRows(data.recent_anomalies || []);
    renderSources(data.sources || []);
    document.getElementById('dbEngine').textContent = data.database?.engine || 'SQLite';
}

function setBackendStatus({ state = 'loading', title = '', message = '', showRetry = false } = {}) {
    const status = document.getElementById('backendStatus');
    if (!status) return;

    status.style.display = 'flex';
    status.className = `backend-callout is-${state}`;
    status.innerHTML = `
        <div class="backend-callout-main">
            <strong>${title}</strong>
            <div class="backend-callout-copy">${message}</div>
        </div>
        <div class="backend-callout-actions">
            <button id="retryBackendBtn" type="button" class="btn btn-outline" style="display:${showRetry ? 'inline-flex' : 'none'};">
                <i class="fas fa-rotate-right"></i> Retry
            </button>
        </div>
    `;

    const newRetryButton = document.getElementById('retryBackendBtn');
    if (newRetryButton) {
        newRetryButton.addEventListener('click', async () => {
            await loadBackendOverview({ allowRetry: true, showLoading: true });
        });
    }
}

function wait(ms) {
    return new Promise((resolve) => {
        window.setTimeout(resolve, ms);
    });
}

function renderSummary(data) {
    const summary = document.getElementById('backendSummary');
    const stream = data.stream || {};
    const database = data.database || {};
    const cards = [
        {
            label: 'DB Size',
            value: `${database.size_mb || 0} MB`,
            sub: database.file || 'clinical_data.db'
        },
        {
            label: 'Recent Events',
            value: stream.recent_event_count || 0,
            sub: 'Last 15 minutes'
        },
        {
            label: 'Recent Anomalies',
            value: stream.recent_anomaly_count || 0,
            sub: 'Last 15 minutes'
        },
        {
            label: 'Outbreak Status',
            value: stream.outbreak_active ? 'Injected' : 'Baseline',
            sub: stream.target_zipcode ? `Target ${stream.target_zipcode} ${stream.target_area ? `(${stream.target_area})` : ''}` : 'No target'
        }
    ];

    summary.innerHTML = cards.map(card => `
        <div class="metric-card medium">
            <div class="metric-value">${card.value}</div>
            <div class="metric-label">${card.label}</div>
            <div style="margin-top:0.45rem; color: var(--text-muted); font-size: 0.82rem;">${card.sub}</div>
        </div>
    `).join('');
}

function renderDatabaseInfo(database, dataset) {
    const container = document.getElementById('databaseInfo');
    const tableMarkup = (database.tables || []).map(table => `
        <div class="code-chip">${table.name}: ${table.rows}</div>
    `).join('');
    const baselineFiles = (dataset?.baseline_files || []).map(file => `
        <div class="code-chip">${shortPath(file)}</div>
    `).join('');

    container.innerHTML = `
        <div class="info-card">
            <div class="info-label-strong">Engine</div>
            <div class="info-value-strong">${database.engine || 'SQLite'}</div>
            <div class="info-copy" style="margin-top:0.45rem;">${database.source || 'Local file-backed demo database used by the app.'}</div>
        </div>
        <div class="info-card">
            <div class="info-label-strong">File</div>
            <div class="info-value-strong" style="font-size:0.98rem;">${database.file || 'clinical_data.db'}</div>
            <div class="info-copy" style="margin-top:0.45rem;">Last modified: ${formatDate(database.last_modified)}</div>
        </div>
        <div class="info-card">
            <div class="info-label-strong">Tables</div>
            <div style="display:flex; flex-wrap:wrap; gap:0.5rem; margin-top:0.35rem;">${tableMarkup}</div>
        </div>
        <div class="info-card">
            <div class="info-label-strong">Auth Model</div>
            <div class="info-copy">${database.login_model || ''}</div>
        </div>
        <div class="info-card">
            <div class="info-label-strong">Dataset Folder</div>
            <div class="info-value-strong" style="font-size:0.94rem;">${dataset?.folder || 'nhaes'}</div>
            <div class="info-copy" style="margin-top:0.45rem;">${dataset?.note || ''}</div>
        </div>
        <div class="info-card">
            <div class="info-label-strong">Baseline Files</div>
            <div style="display:flex; flex-wrap:wrap; gap:0.5rem; margin-top:0.35rem;">${baselineFiles || '<span class="info-copy">No baseline files detected.</span>'}</div>
        </div>
    `;
}

function renderDemoUsers(users) {
    const container = document.getElementById('demoUsers');
    container.innerHTML = users.map(user => `
        <div class="info-card">
            <div class="info-label-strong">${user.name}</div>
            <div class="info-copy" style="margin-bottom:0.7rem;">${user.role}</div>
            <div class="code-chip">${user.username} / ${user.password}</div>
        </div>
    `).join('');
}

function renderStreamRows(rows) {
    const body = document.getElementById('streamTableBody');
    if (!rows.length) {
        body.innerHTML = '<tr><td colspan="8" class="empty-state">No recent stream rows found.</td></tr>';
        return;
    }

    body.innerHTML = rows.map(row => `
        <tr>
            <td>${formatDate(row.timestamp)}</td>
            <td><strong>${row.zipcode}</strong></td>
            <td>${row.area || '-'}</td>
            <td>${row.heart_rate}</td>
            <td>${row.respiratory_rate}</td>
            <td>${row.platelet_count}</td>
            <td>${row.temperature}</td>
            <td>${row.white_blood_cells}</td>
        </tr>
    `).join('');
}

function renderAnomalyRows(rows) {
    const body = document.getElementById('anomalyTableBody');
    if (!rows.length) {
        body.innerHTML = '<tr><td colspan="5" class="empty-state">No recent detections found.</td></tr>';
        return;
    }

    body.innerHTML = rows.map(row => `
        <tr>
            <td>${formatDate(row.timestamp)}</td>
            <td><strong>${row.zipcode}</strong></td>
            <td>${row.area || '-'}</td>
            <td><span class="severity-badge ${row.severity}">${row.severity}</span></td>
            <td>${(row.confidence * 100).toFixed(1)}%</td>
        </tr>
    `).join('');
}

function renderSources(sources) {
    const list = document.getElementById('sourceList');
    list.innerHTML = sources.map(source => `<li>${source}</li>`).join('');
}

function formatDate(value) {
    if (!value) return 'N/A';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}

function shortPath(value) {
    if (!value) return '';
    return value.split('\\').slice(-2).join('\\');
}
