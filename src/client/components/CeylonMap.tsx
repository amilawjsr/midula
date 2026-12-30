import React, { useEffect, useRef, useState } from 'react';
import type * as MapLibreTypes from 'maplibre-gl';
import type { PropertySummary } from '../../shared/types';
import { LKR_PER_USD } from '../../shared/sriLanka';

declare global {
  interface Window {
    maplibregl?: typeof MapLibreTypes;
  }
}

interface CeylonMapProps {
  properties: PropertySummary[];
  selectedId?: string | null;
  currency: 'LKR' | 'USD';
  anchor?: { lat: number; lng: number; label: string } | null;
  radiusKm?: number | null;
  onSelectProperty?: (p: PropertySummary) => void;
  pickMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
  className?: string;
}

const DARK_VECTOR_STYLE = 'https://tiles.openfreemap.org/styles/dark';

function makeCircleGeoJSON(lat: number, lng: number, radiusKm: number) {
  const points = 64;
  const coords: [number, number][] = [];
  const dLat = radiusKm / 111.32;
  const dLng = radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= points; i++) {
    const theta = (i / points) * Math.PI * 2;
    coords.push([lng + dLng * Math.cos(theta), lat + dLat * Math.sin(theta)]);
  }
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'Polygon' as const, coordinates: [coords] },
  };
}

export function CeylonMap({
  properties,
  selectedId,
  currency,
  anchor,
  radiusKm,
  onSelectProperty,
  pickMode = false,
  pickedCoords,
  onPickCoords,
  className = '',
}: CeylonMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreTypes.Map | null>(null);
  const markersRef = useRef<MapLibreTypes.Marker[]>([]);
  const anchorMarkerRef = useRef<MapLibreTypes.Marker | null>(null);
  const pickMarkerRef = useRef<MapLibreTypes.Marker | null>(null);
  const mapLoadedRef = useRef(false);
  const [mapReady, setMapReady] = useState(false);

  // Initialize MapLibre once (waits briefly if deferred CDN script is still loading)
  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;

    const init = () => {
      if (cancelled || !containerRef.current || mapRef.current) return;
      const maplibregl = window.maplibregl;
      if (!maplibregl) {
        timer = window.setTimeout(init, 80);
        return;
      }

      const initialCenter: [number, number] = pickedCoords
        ? [pickedCoords.lng, pickedCoords.lat]
        : anchor
        ? [anchor.lng, anchor.lat]
        : [80.7, 7.65];
      const initialZoom = pickedCoords ? 12.5 : anchor ? 10 : 6.7;

      const map = new maplibregl.Map({
        container: containerRef.current,
        style: DARK_VECTOR_STYLE,
        center: initialCenter,
        zoom: initialZoom,
        minZoom: 5.5,
        maxZoom: 17,
        attributionControl: { compact: true },
      });

      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

      map.on('load', () => {
        mapLoadedRef.current = true;
        // Apply warm Ceylon Dusk tones to base vector layers (eliminates cool slate/blue cast)
        try {
          if (map.getLayer('background')) map.setPaintProperty('background', 'background-color', '#181411');
          if (map.getLayer('water')) map.setPaintProperty('water', 'fill-color', '#110D0B');
          if (map.getLayer('waterway')) map.setPaintProperty('waterway', 'line-color', '#110D0B');
          if (map.getLayer('landcover_wood')) map.setPaintProperty('landcover_wood', 'fill-color', '#1E1A14');
          if (map.getLayer('landuse_park')) map.setPaintProperty('landuse_park', 'fill-color', '#1E1A14');
        } catch {
          // ignore optional style layer recolor errors
        }
        map.addSource('radius-ring', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'radius-fill',
          type: 'fill',
          source: 'radius-ring',
          paint: { 'fill-color': '#E6A94C', 'fill-opacity': 0.14 },
        });
        map.addLayer({
          id: 'radius-stroke',
          type: 'line',
          source: 'radius-ring',
          paint: { 'line-color': '#E6A94C', 'line-width': 2, 'line-dasharray': [3, 2] },
        });
      });

      if (pickMode) {
        map.on('click', (e) => {
          onPickCoords?.({ lat: Number(e.lngLat.lat.toFixed(5)), lng: Number(e.lngLat.lng.toFixed(5)) });
        });
      }

      mapRef.current = map;
      setMapReady(true);
    };

    init();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      markersRef.current.forEach((m) => m.remove());
      anchorMarkerRef.current?.remove();
      pickMarkerRef.current?.remove();
      mapRef.current?.remove();
      mapRef.current = null;
      mapLoadedRef.current = false;
    };
  }, []);

  // Update Radius Ring & Anchor GPS dot + flyTo
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = window.maplibregl;
    if (!map || !maplibregl) return;

    const updateRing = () => {
      const src = map.getSource('radius-ring') as MapLibreTypes.GeoJSONSource | undefined;
      if (!src) return;
      if (anchor && radiusKm && radiusKm < 250) {
        src.setData({ type: 'FeatureCollection', features: [makeCircleGeoJSON(anchor.lat, anchor.lng, radiusKm)] });
      } else {
        src.setData({ type: 'FeatureCollection', features: [] });
      }
    };

    if (mapLoadedRef.current) {
      updateRing();
    } else {
      map.once('load', updateRing);
    }

    anchorMarkerRef.current?.remove();
    anchorMarkerRef.current = null;

    if (anchor) {
      const el = document.createElement('div');
      el.className = 'relative flex items-center justify-center';
      el.innerHTML = `
        <span class="gps-pulse absolute w-7 h-7 rounded-full" style="background:rgba(78,166,116,0.55);"></span>
        <span class="relative w-3.5 h-3.5 rounded-full border-2 border-[#F6EFE6]" style="background:#4EA674; box-shadow:0 0 12px #4EA674;"></span>
      `;
      anchorMarkerRef.current = new maplibregl.Marker({ element: el }).setLngLat([anchor.lng, anchor.lat]).addTo(map);

      const targetZoom = !radiusKm || radiusKm >= 250 ? 6.8 : radiusKm <= 8 ? 12.2 : radiusKm <= 20 ? 11 : radiusKm <= 45 ? 9.8 : 8.7;
      map.flyTo({ center: [anchor.lng, anchor.lat], zoom: targetZoom, duration: 750 });
    } else if (!pickMode && properties.length > 0 && !selectedId) {
      map.flyTo({ center: [80.65, 7.62], zoom: 6.7, duration: 650 });
    }
  }, [anchor?.lat, anchor?.lng, radiusKm, mapReady]);

  // Update Pick Marker (Host Wizard)
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = window.maplibregl;
    if (!map || !maplibregl || !pickMode) return;
    pickMarkerRef.current?.remove();
    if (pickedCoords) {
      const el = document.createElement('div');
      el.innerHTML = `<div style="width:28px;height:28px;border-radius:9999px;background:#E06B3E;border:3px solid #F6EFE6;box-shadow:0 4px 16px rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;color:#110E0C;font-weight:800;font-size:13px;">★</div>`;
      pickMarkerRef.current = new maplibregl.Marker({ element: el, draggable: true })
        .setLngLat([pickedCoords.lng, pickedCoords.lat])
        .addTo(map);
      pickMarkerRef.current.on('dragend', () => {
        const pos = pickMarkerRef.current?.getLngLat();
        if (pos) onPickCoords?.({ lat: Number(pos.lat.toFixed(5)), lng: Number(pos.lng.toFixed(5)) });
      });
      map.flyTo({ center: [pickedCoords.lng, pickedCoords.lat], zoom: Math.max(map.getZoom(), 11.5), duration: 500 });
    }
  }, [pickedCoords?.lat, pickedCoords?.lng, pickMode, mapReady]);

  // Render Property Price Pins
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = window.maplibregl;
    if (!map || !maplibregl || pickMode) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    for (const p of properties) {
      const isSelected = p.id === selectedId;
      const label = currency === 'LKR' ? `${Math.round(p.priceLkr / 1000)}k` : `$${Math.max(1, Math.round(p.priceLkr / LKR_PER_USD))}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-label', `${p.title}, ${label} per night`);
      btn.style.cssText = `
        padding: ${isSelected ? '6px 12px' : '5px 10px'};
        border-radius: 9999px;
        font-size: 13px;
        font-weight: 800;
        line-height: 1.15;
        font-variant-numeric: tabular-nums;
        cursor: pointer;
        border: 2px solid ${isSelected ? '#F6EFE6' : '#E06B3E'};
        background: ${isSelected ? '#E06B3E' : '#1B1613'};
        color: ${isSelected ? '#110E0C' : '#F6EFE6'};
        box-shadow: 0 4px 14px rgba(0,0,0,0.65);
        transform: ${isSelected ? 'scale(1.12)' : 'scale(1)'};
        transition: transform 140ms ease, background 140ms ease;
        z-index: ${isSelected ? '30' : '5'};
      `;
      btn.textContent = label;
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onSelectProperty?.(p);
      });

      const marker = new maplibregl.Marker({ element: btn }).setLngLat([p.lng, p.lat]).addTo(map);
      markersRef.current.push(marker);
    }
  }, [properties, selectedId, currency, pickMode, mapReady]);

  return (
    <div className={`midula-map-canvas relative w-full h-full overflow-hidden bg-[#14100E] ${className}`}>
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
