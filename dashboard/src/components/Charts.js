/**
 * Charts component for trends and distribution visualization
 */

let trendsChart = null;
let severityChart = null;
let distributionChart = null;

const chartTextColor = '#334155';
const chartMutedColor = '#64748b';
const chartGridColor = 'rgba(203, 213, 225, 0.7)';

function normalizeSeries(values = [], fallbackLength = 7) {
    if (!Array.isArray(values) || values.length === 0) {
        return Array.from({ length: fallbackLength }, () => 0);
    }
    return values;
}

function commonChartOptions() {
    return {
        responsive: true,
        maintainAspectRatio: false,
        resizeDelay: 150,
        plugins: {
            legend: {
                labels: {
                    color: chartTextColor,
                    usePointStyle: true,
                    boxWidth: 10,
                }
            },
            tooltip: {
                backgroundColor: '#ffffff',
                titleColor: chartTextColor,
                bodyColor: chartMutedColor,
                borderColor: '#d6e1d4',
                borderWidth: 1,
                padding: 12,
                displayColors: true,
            }
        }
    };
}

function updateTrendsChart(data) {
    const canvas = document.getElementById('trendsChart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (trendsChart) {
        trendsChart.destroy();
    }

    const labels = Array.isArray(data.labels) && data.labels.length ? data.labels : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const alertsSeries = normalizeSeries(data.alerts, labels.length);
    const anomaliesSeries = normalizeSeries(data.anomalies, labels.length);

    trendsChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [
                {
                    label: 'Advisory Load',
                    data: alertsSeries,
                    borderColor: '#dd6b20',
                    backgroundColor: 'rgba(221, 107, 32, 0.12)',
                    borderWidth: 3,
                    pointRadius: 3,
                    pointHoverRadius: 5,
                    tension: 0.34,
                    fill: true
                },
                {
                    label: 'Detected Drift',
                    data: anomaliesSeries,
                    borderColor: '#2f6b47',
                    backgroundColor: 'rgba(47, 107, 71, 0.12)',
                    borderWidth: 3,
                    pointRadius: 3,
                    pointHoverRadius: 5,
                    tension: 0.34,
                    fill: true
                }
            ]
        },
        options: {
            ...commonChartOptions(),
            scales: {
                y: {
                    beginAtZero: true,
                    grid: {
                        color: chartGridColor
                    },
                    ticks: {
                        color: chartMutedColor
                    }
                },
                x: {
                    grid: {
                        color: 'rgba(226, 232, 240, 0.55)'
                    },
                    ticks: {
                        color: chartMutedColor
                    }
                }
            }
        }
    });
}

function updateSeverityChart(data) {
    const canvas = document.getElementById('severityChart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (severityChart) {
        severityChart.destroy();
    }

    const rawValues = [
        data.critical || 0,
        data.high || 0,
        data.medium || 0,
        data.low || 0
    ];
    const values = rawValues.some((value) => value > 0) ? rawValues : [1, 1, 1, 1];

    severityChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Critical', 'High', 'Medium', 'Low'],
            datasets: [{
                data: values,
                backgroundColor: ['#c53030', '#dd6b20', '#d69e2e', '#2f855a'],
                borderColor: '#ffffff',
                borderWidth: 4,
                hoverOffset: 8
            }]
        },
        options: {
            ...commonChartOptions(),
            cutout: '62%',
            plugins: {
                ...commonChartOptions().plugins,
                legend: {
                    position: 'bottom',
                    labels: {
                        color: chartTextColor,
                        usePointStyle: true,
                    }
                }
            }
        }
    });
}

function updateDistributionChart(areas) {
    const canvas = document.getElementById('distributionChart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (distributionChart) {
        distributionChart.destroy();
    }

    const labels = (areas || []).map((area) => area.area || area.pin);
    const values = (areas || []).map((area) => area.alerts || 0);

    distributionChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Regional Load',
                data: values,
                backgroundColor: ['#2f6b47', '#4f8e67', '#d69e2e', '#dd6b20', '#c53030', '#7a9f6d'],
                borderRadius: 10,
                borderSkipped: false,
            }]
        },
        options: {
            ...commonChartOptions(),
            indexAxis: 'y',
            plugins: {
                ...commonChartOptions().plugins,
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        color: chartTextColor
                    }
                },
                x: {
                    beginAtZero: true,
                    grid: {
                        color: chartGridColor
                    },
                    ticks: {
                        color: chartMutedColor
                    }
                }
            }
        }
    });
}

window.updateTrendsChart = updateTrendsChart;
window.updateSeverityChart = updateSeverityChart;
window.updateDistributionChart = updateDistributionChart;
