import type { ObisOccurrence } from '../types/research';

export interface OccurrenceCluster {
  id: string;
  lat: number;
  lng: number;
  count: number;
  records: ObisOccurrence[];
}

/**
 * Spatial grid clustering for OBIS geographic points at a given Leaflet zoom level.
 */
export function clusterOccurrences(records: ObisOccurrence[], zoom: number): OccurrenceCluster[] {
  if (records.length === 0) return [];

  // At high zoom (>= 9), show individual markers without merging
  if (zoom >= 9) {
    return records.map((rec) => ({
      id: rec.id,
      lat: rec.decimalLatitude,
      lng: rec.decimalLongitude,
      count: 1,
      records: [rec],
    }));
  }

  // Grid cell size in degrees scales inversely with zoom
  const cellSize = Math.max(0.5, 36 / Math.pow(2, Math.max(1, zoom - 1)));
  const buckets = new Map<string, ObisOccurrence[]>();

  for (const rec of records) {
    const gx = Math.floor((rec.decimalLongitude + 180) / cellSize);
    const gy = Math.floor((rec.decimalLatitude + 90) / cellSize);
    const key = `${gx}:${gy}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.push(rec);
    } else {
      buckets.set(key, [rec]);
    }
  }

  const clusters: OccurrenceCluster[] = [];
  for (const [key, group] of buckets.entries()) {
    let latSum = 0;
    let lngSum = 0;
    for (const item of group) {
      latSum += item.decimalLatitude;
      lngSum += item.decimalLongitude;
    }
    clusters.push({
      id: `cluster-${key}`,
      lat: Number((latSum / group.length).toFixed(5)),
      lng: Number((lngSum / group.length).toFixed(5)),
      count: group.length,
      records: group,
    });
  }

  return clusters;
}
