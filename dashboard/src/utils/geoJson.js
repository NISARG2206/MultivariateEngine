/**
 * GeoJSON utilities for map visualization
 */

/**
 * Create a simple GeoJSON feature for a zipcode
 * Note: In production, this would use actual zipcode boundary data
 */
function createZipcodeFeature(zipcode, lat, lng, properties = {}) {
    // Create a simple point feature (in production, use actual polygon boundaries)
    return {
        type: 'Feature',
        properties: {
            zipcode: zipcode,
            ...properties
        },
        geometry: {
            type: 'Point',
            coordinates: [lng, lat]
        }
    };
}

/**
 * Create GeoJSON FeatureCollection from zipcode data
 */
function createFeatureCollection(zipcodeData) {
    return {
        type: 'FeatureCollection',
        features: zipcodeData.map(item => {
            // Generate approximate coordinates for zipcode (in production, use geocoding service)
            const coords = getZipcodeCoordinates(item.zipcode);
            return createZipcodeFeature(
                item.zipcode,
                coords.lat,
                coords.lng,
                {
                    intensity: item.intensity || 0,
                    anomaly_count: item.anomaly_count || '0-5',
                    severity: item.severity || 'low',
                    last_updated: item.last_updated || new Date().toISOString()
                }
            );
        })
    };
}

/**
 * Get approximate coordinates for a zipcode
 * This is a simplified version - in production, use a geocoding service
 */
function getZipcodeCoordinates(zipcode) {
    // Simple hash-based coordinate generation for demo
    // In production, use actual zipcode geocoding data
    const hash = zipcode.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const lat = 40.0 + (hash % 100) / 100; // Approximate US latitude range
    const lng = -74.0 - (hash % 100) / 100; // Approximate US longitude range
    return { lat, lng };
}

/**
 * Calculate heatmap intensity from anomaly data
 */
function calculateIntensity(anomalyScore, count, recency) {
    // Weighted formula: anomaly_score * count_factor * recency_factor
    const countFactor = Math.min(count / 10, 1); // Normalize count
    const recencyFactor = recency > 0 ? Math.min(1, 1 / (recency / 3600000)) : 1; // Hours to recency factor
    return Math.min(1, anomalyScore * countFactor * recencyFactor);
}
