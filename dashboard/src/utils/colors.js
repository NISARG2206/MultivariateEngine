/**
 * Color utilities for heatmap visualization
 */

// Color gradient for heatmap intensity (green -> yellow -> orange -> red)
const HEATMAP_COLORS = {
    low: '#27ae60',      // Green
    medium: '#f39c12',   // Orange
    high: '#e74c3c',     // Red
    critical: '#8b0000'  // Dark red
};

/**
 * Get color based on intensity (0-1)
 */
function getIntensityColor(intensity) {
    if (intensity < 0.25) {
        return HEATMAP_COLORS.low;
    } else if (intensity < 0.5) {
        return HEATMAP_COLORS.medium;
    } else if (intensity < 0.75) {
        return HEATMAP_COLORS.high;
    } else {
        return HEATMAP_COLORS.critical;
    }
}

/**
 * Get color for severity level
 */
function getSeverityColor(severity) {
    const severityLower = severity.toLowerCase();
    return HEATMAP_COLORS[severityLower] || HEATMAP_COLORS.medium;
}

/**
 * Interpolate color between two colors based on value
 */
function interpolateColor(color1, color2, factor) {
    const c1 = hexToRgb(color1);
    const c2 = hexToRgb(color2);
    
    const r = Math.round(c1.r + (c2.r - c1.r) * factor);
    const g = Math.round(c1.g + (c2.g - c1.g) * factor);
    const b = Math.round(c1.b + (c2.b - c1.b) * factor);
    
    return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Convert hex color to RGB
 */
function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : { r: 0, g: 0, b: 0 };
}

/**
 * Get gradient color for heatmap
 */
function getHeatmapGradientColor(intensity) {
    if (intensity < 0.33) {
        return interpolateColor(HEATMAP_COLORS.low, HEATMAP_COLORS.medium, intensity * 3);
    } else if (intensity < 0.66) {
        return interpolateColor(HEATMAP_COLORS.medium, HEATMAP_COLORS.high, (intensity - 0.33) * 3);
    } else {
        return interpolateColor(HEATMAP_COLORS.high, HEATMAP_COLORS.critical, (intensity - 0.66) * 3);
    }
}
