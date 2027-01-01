import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, RotateCcw } from 'lucide-react';
import { createKeylessTileLayers } from './mapTiles';

interface KeylessMapPickerProps {
  latitude: number | null;
  longitude: number | null;
  defaultCenter?: [number, number];
  label?: string;
  heightClass?: string;
  onChange: (lat: number, lng: number) => void;
}

export const KeylessMapPicker: React.FC<KeylessMapPickerProps> = ({
  latitude,
  longitude,
  defaultCenter = [-6.8355, 107.9255],
  label = 'Klik peta atau geser penanda untuk mengatur koordinat lokasi.',
  heightClass = 'h-[240px]',
  onChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const hasCoord =
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const initCenter: [number, number] = hasCoord
      ? [latitude as number, longitude as number]
      : defaultCenter;

    const map = L.map(containerRef.current, {
      center: initCenter,
      zoom: hasCoord ? 16 : 13,
      scrollWheelZoom: true,
    });

    const { defaultLayer, baseMaps } = createKeylessTileLayers();
    defaultLayer.addTo(map);
    L.control.layers(baseMaps, undefined, { position: 'topright' }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      onChangeRef.current(lat, lng);
    });

    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (hasCoord) {
      const pos: [number, number] = [latitude as number, longitude as number];
      if (!markerRef.current) {
        markerRef.current = L.circleMarker(pos, {
          radius: 9,
          color: '#FFFFFF',
          weight: 3,
          fillColor: '#EA580C',
          fillOpacity: 1,
        }).addTo(map);
      } else {
        markerRef.current.setLatLng(pos);
      }
      map.setView(pos, Math.max(map.getZoom(), 15), { animate: false });
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [hasCoord, latitude, longitude]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <MapPin className="w-3.5 h-3.5 text-[#059669]" />
          {label}
        </span>
        {hasCoord ? (
          <div className="flex items-center gap-2">
            <span className="font-mono tabular-nums text-[#0F294A] font-semibold">
              {latitude?.toFixed(6)}, {longitude?.toFixed(6)}
            </span>
            <button
              type="button"
              onClick={() => {
                mapRef.current?.setView(defaultCenter, 13);
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Pusat
            </button>
          </div>
        ) : (
          <span className="text-slate-500">Belum ada titik dipilih</span>
        )}
      </div>
      <div
        ref={containerRef}
        className={`w-full ${heightClass} rounded-xl border border-slate-300 overflow-hidden bg-slate-100`}
      />
    </div>
  );
};
