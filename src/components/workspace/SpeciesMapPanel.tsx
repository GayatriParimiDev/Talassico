import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ExternalLink, MapPin, RefreshCw } from 'lucide-react';
import type { ObisResponse, SpeciesIdentification } from '../../types/research';
import { fetchObisOccurrences } from '../../api/aquaClient';
import { clusterOccurrences } from '../../utils/mapCluster';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../ui/StateBlocks';

interface SpeciesMapPanelProps {
  activeSpecies: SpeciesIdentification | null;
}

export function SpeciesMapPanel({ activeSpecies }: SpeciesMapPanelProps) {
  const [queryName, setQueryName] = useState(activeSpecies?.scientificName ?? '');
  const [obisData, setObisData] = useState<ObisResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState(2);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const lastFetchedRef = useRef<string>('');

  useEffect(() => {
    const target = activeSpecies?.scientificName?.trim();
    if (target && target !== lastFetchedRef.current) {
      lastFetchedRef.current = target;
      setQueryName(target);
      void loadOccurrences(target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSpecies?.scientificName]);

  const loadOccurrences = async (speciesName: string) => {
    const clean = speciesName.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchObisOccurrences(clean, 250);
      setObisData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load OBIS occurrences.');
      setObisData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [18, 12],
      zoom: 2,
      minZoom: 2,
      maxZoom: 14,
      worldCopyJump: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors · Occurrence data: OBIS',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    map.on('zoomend', () => {
      setZoomLevel(map.getZoom());
    });

    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    if (!obisData || obisData.records.length === 0) return;

    const clusters = clusterOccurrences(obisData.records, zoomLevel);

    for (const cluster of clusters) {
      if (cluster.count === 1) {
        const rec = cluster.records[0];
        const marker = L.circleMarker([rec.decimalLatitude, rec.decimalLongitude], {
          radius: 6,
          color: '#0B1F33',
          weight: 1.5,
          fillColor: '#0E7490',
          fillOpacity: 0.9,
        });
        marker.bindPopup(
          `<div style="font-size:12px;line-height:1.45;">
            <strong><em>${escapeHtml(rec.scientificName)}</em></strong><br/>
            <span>Coords: ${rec.decimalLatitude.toFixed(3)}, ${rec.decimalLongitude.toFixed(3)}</span><br/>
            ${rec.locality ? `<span>Locality: ${escapeHtml(rec.locality)}</span><br/>` : ''}
            ${rec.eventDate ? `<span>Date: ${escapeHtml(rec.eventDate)}</span><br/>` : ''}
            ${typeof rec.depth === 'number' ? `<span>Depth: ${rec.depth} m</span>` : ''}
          </div>`
        );
        marker.addTo(group);
      } else {
        const size = cluster.count >= 50 ? 38 : cluster.count >= 10 ? 32 : 26;
        const icon = L.divIcon({
          className: 'aqua-cluster-icon',
          html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:var(--t-ink);color:var(--t-canvas);border:2px solid var(--t-accent);display:flex;align-items:center;justify-content:center;font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:600;box-shadow:0 2px 8px rgba(7,17,26,0.28);">${cluster.count}</div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });
        const marker = L.marker([cluster.lat, cluster.lng], { icon });
        marker.on('click', () => {
          map.setView([cluster.lat, cluster.lng], Math.min(10, map.getZoom() + 3));
        });
        marker.bindTooltip(`${cluster.count} OBIS occurrence records (click to zoom)`, {
          direction: 'top',
        });
        marker.addTo(group);
      }
    }
  }, [obisData, zoomLevel]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !obisData || obisData.records.length === 0) return;
    const bounds = L.latLngBounds(
      obisData.records.map((r) => [r.decimalLatitude, r.decimalLongitude] as [number, number])
    );
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 6 });
    }
  }, [obisData]);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[var(--t-ink)]">
              OBIS Global Occurrence Map
            </h2>
            <p className="mt-1 text-sm text-[var(--t-ink-muted)]">
              Georeferenced marine distribution records fetched live from the Ocean Biodiversity Information System.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadOccurrences(queryName);
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <label htmlFor="map-species-input" className="sr-only">
              Species scientific name for OBIS map
            </label>
            <input
              id="map-species-input"
              type="text"
              value={queryName}
              onChange={(e) => setQueryName(e.target.value)}
              placeholder="Enter marine species scientific name"
              className="rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-3.5 py-2 text-sm text-[var(--t-ink)] placeholder:text-[var(--t-ink-muted)] focus:border-[var(--t-accent)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !queryName.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--t-accent)] bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:bg-[var(--t-accent-hover)] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              {loading ? 'Fetching OBIS...' : 'Load Occurrences'}
            </button>
          </form>
        </div>

        {obisData ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--t-border)] pt-3 text-xs font-mono tabular-nums text-[var(--t-ink-muted)]">
            <div className="flex flex-wrap items-center gap-3">
              <span>
                Total OBIS records: <strong className="text-[var(--t-ink)]">{obisData.totalCount.toLocaleString()}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>Plotted sample: {obisData.records.length} georeferenced points</span>
              <span aria-hidden="true">·</span>
              <span>Zoom: {zoomLevel}x</span>
            </div>
            <a
              href={obisData.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[var(--t-secondary)] underline underline-offset-4"
            >
              View on OBIS
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        ) : null}
      </div>

      {error ? (
        <ErrorBanner title="OBIS API error" message={error} onRetry={() => void loadOccurrences(queryName)} />
      ) : null}

      {loading ? <LoadingSkeleton variant="map" rows={2} label="Fetching georeferenced records from api.obis.org..." /> : null}

      {!loading && obisData && obisData.records.length === 0 ? (
        <EmptyState
          title="Zero georeferenced OBIS records found"
          description={`OBIS returned 0 occurrence coordinates for "${queryName}". Freshwater-only or newly described taxa may have limited coverage in OBIS.`}
        />
      ) : null}

      {!obisData && !loading && !error ? (
        <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 flex items-center gap-3 text-sm text-[var(--t-ink-muted)]">
          <MapPin className="w-4 h-4 text-[var(--t-accent-text)] shrink-0" aria-hidden="true" />
          <span>Identify a species or enter a scientific name above to plot live OBIS occurrences.</span>
        </div>
      ) : null}

      {/* Leaflet Map Canvas */}
      <div className="overflow-hidden rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-alt)]">
        <div
          ref={mapContainerRef}
          data-testid="obis-leaflet-map"
          className="h-[420px] sm:h-[480px] w-full"
          aria-label="Interactive OBIS species distribution map"
        />
      </div>
    </div>
  );
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
