import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { createKeylessTileLayers } from '../mapTiles.ts';
import type { SppdRecord } from '../../shared/types.ts';
import { formatDateLong, formatRupiah } from '../../shared/format.ts';
import { estimateRoadDistanceKm } from '../../shared/sppdHelpers.ts';

interface QuickPreset {
  label: string;
  lat: number;
  lng: number;
}

const DEFAULT_PRESETS: QuickPreset[] = [
  { label: 'PPS Kab. Sumedang', lat: -6.8588, lng: 107.9212 },
  { label: 'Gedung Sate Bandung', lat: -6.9025, lng: 107.6188 },
  { label: 'Bakorwil Cirebon', lat: -6.7166, lng: 108.5567 },
  { label: 'Setda Kab. Garut', lat: -7.2169, lng: 107.9087 },
];

const STATUS_COLORS: Record<string, string> = {
  Draft: '#64748B',
  Disetujui: '#1D4ED8',
  Selesai: '#059669',
  Dibatalkan: '#DC2626',
};

function makePinIcon(color: string, label: string) {
  return L.divIcon({
    className: 'sppd-pin-icon',
    html: `<div style="
      display:flex;align-items:center;justify-content:center;
      width:28px;height:28px;border-radius:9999px;
      background:${color};color:#fff;font-weight:700;font-size:11px;
      border:2.5px solid #fff;box-shadow:0 3px 10px rgba(15,23,42,0.35);
    ">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface SppdRouteMapProps {
  mode: 'picker' | 'overview';
  originLat: number;
  originLng: number;
  originName: string;
  roadFactor?: number;
  // Picker mode
  selectedLat?: number;
  selectedLng?: number;
  selectedName?: string;
  onPickDestination?: (lat: number, lng: number, suggestedName?: string) => void;
  presets?: QuickPreset[];
  // Overview mode
  records?: SppdRecord[];
  onSelectRecord?: (record: SppdRecord) => void;
  heightClass?: string;
}

export function SppdRouteMap({
  mode,
  originLat,
  originLng,
  originName,
  roadFactor = 1.3,
  selectedLat,
  selectedLng,
  selectedName,
  onPickDestination,
  presets,
  records = [],
  onSelectRecord,
  heightClass = 'h-[360px]',
}: SppdRouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayLayerRef = useRef<L.LayerGroup | null>(null);
  const onPickRef = useRef(onPickDestination);
  onPickRef.current = onPickDestination;
  const onSelectRef = useRef(onSelectRecord);
  onSelectRef.current = onSelectRecord;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [originLat, originLng],
      zoom: mode === 'overview' ? 10 : 12,
      scrollWheelZoom: true,
    });

    const { defaultLayer, baseMaps } = createKeylessTileLayers();
    defaultLayer.addTo(map);
    L.control.layers(baseMaps, undefined, { position: 'topright' }).addTo(map);

    const group = L.layerGroup().addTo(map);
    overlayLayerRef.current = group;
    mapRef.current = map;

    if (mode === 'picker') {
      map.on('click', (e: L.LeafletMouseEvent) => {
        if (onPickRef.current) {
          onPickRef.current(
            Number(e.latlng.lat.toFixed(6)),
            Number(e.latlng.lng.toFixed(6)),
          );
        }
      });
    }

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      overlayLayerRef.current = null;
    };
  }, [mode, originLat, originLng]);

  // Draw markers and polylines whenever data changes
  useEffect(() => {
    const map = mapRef.current;
    const group = overlayLayerRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Origin marker
    L.marker([originLat, originLng], {
      icon: makePinIcon('#0F294A', 'K'),
    })
      .bindPopup(
        `<div style="font-size:12px;line-height:1.45">
          <div style="font-weight:700;color:#0F294A">Titik Berangkat</div>
          <div>${escapeHtml(originName)}</div>
          <div style="font-family:monospace;font-size:10px;color:#475569">${originLat.toFixed(5)}, ${originLng.toFixed(5)}</div>
        </div>`,
      )
      .addTo(group);

    if (mode === 'picker') {
      if (
        typeof selectedLat === 'number' &&
        typeof selectedLng === 'number' &&
        Number.isFinite(selectedLat) &&
        Number.isFinite(selectedLng)
      ) {
        const dist = estimateRoadDistanceKm(originLat, originLng, selectedLat, selectedLng, roadFactor);

        L.polyline(
          [
            [originLat, originLng],
            [selectedLat, selectedLng],
          ],
          {
            color: '#1D4ED8',
            weight: 3,
            dashArray: '8 6',
            opacity: 0.9,
          },
        ).addTo(group);

        const marker = L.marker([selectedLat, selectedLng], {
          icon: makePinIcon('#D97706', 'T'),
          draggable: true,
        })
          .bindPopup(
            `<div style="font-size:12px;line-height:1.45">
              <div style="font-weight:700;color:#B45309">${escapeHtml(selectedName || 'Lokasi Tujuan')}</div>
              <div>Jarak lurus: <b>${dist.straightKm} km</b></div>
              <div>Estimasi rute (×${roadFactor}): <b>${dist.roadKm} km</b></div>
              <div style="font-size:10px;color:#64748B;margin-top:2px">Geser pin atau klik peta untuk ubah titik</div>
            </div>`,
          )
          .addTo(group);

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          if (onPickRef.current) {
            onPickRef.current(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
          }
        });

        const bounds = L.latLngBounds([
          [originLat, originLng],
          [selectedLat, selectedLng],
        ]);
        if (originLat === selectedLat && originLng === selectedLng) {
          map.setView([originLat, originLng], 13);
        } else {
          map.fitBounds(bounds.pad(0.28), { maxZoom: 14 });
        }
      } else {
        map.setView([originLat, originLng], 12);
      }
      return;
    }

    // Overview mode: draw all trips
    const boundsPoints: L.LatLngExpression[] = [[originLat, originLng]];

    for (const rec of records) {
      if (!Number.isFinite(rec.tujuanLat) || !Number.isFinite(rec.tujuanLng)) continue;
      const color = STATUS_COLORS[rec.statusSppd] ?? '#475569';
      boundsPoints.push([rec.tujuanLat, rec.tujuanLng]);

      L.polyline(
        [
          [rec.originLat || originLat, rec.originLng || originLng],
          [rec.tujuanLat, rec.tujuanLng],
        ],
        {
          color,
          weight: rec.statusSppd === 'Dibatalkan' ? 1.5 : 2.5,
          dashArray: rec.statusSppd === 'Dibatalkan' ? '4 6' : '7 5',
          opacity: rec.statusSppd === 'Dibatalkan' ? 0.45 : 0.78,
        },
      ).addTo(group);

      const m = L.marker([rec.tujuanLat, rec.tujuanLng], {
        icon: makePinIcon(color, rec.statusSppd === 'Selesai' ? '✓' : rec.statusSppd === 'Disetujui' ? '●' : '○'),
      }).addTo(group);

      const popupEl = document.createElement('div');
      popupEl.style.fontSize = '12px';
      popupEl.style.lineHeight = '1.45';
      popupEl.style.minWidth = '210px';
      popupEl.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px">
          <span style="font-family:monospace;font-size:10px;font-weight:700;color:#0F294A">${escapeHtml(rec.noSppd)}</span>
          <span style="background:${color};color:#fff;padding:1px 6px;border-radius:4px;font-size:10px;font-weight:700">${escapeHtml(rec.statusSppd)}</span>
        </div>
        <div style="font-weight:700;color:#0F172A;margin-bottom:2px">${escapeHtml(rec.lokasiTujuanNama)}</div>
        <div style="color:#334155">${escapeHtml(rec.pejabatUtamaName || '-')}</div>
        <div style="color:#64748B;font-size:11px">${escapeHtml(formatDateLong(rec.tglBerangkat))} (${rec.lamaHari} hari)</div>
        <div style="margin-top:4px;padding-top:4px;border-top:1px solid #E2E8F0;display:flex;justify-content:space-between;font-size:11px">
          <span>Jarak ±${rec.estimasiJarakKm} km</span>
          <span style="font-weight:700;color:#0F294A">${escapeHtml(formatRupiah(rec.totalCost))}</span>
        </div>
      `;
      if (onSelectRef.current) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Buka Cetak Dokumen F4';
        btn.style.cssText =
          'margin-top:8px;width:100%;padding:5px 8px;border-radius:6px;background:#0F294A;color:#fff;font-size:11px;font-weight:600;border:none;cursor:pointer;';
        btn.onclick = () => onSelectRef.current?.(rec);
        popupEl.appendChild(btn);
      }
      m.bindPopup(popupEl);
    }

    if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints).pad(0.22), { maxZoom: 13 });
    } else {
      map.setView([originLat, originLng], 12);
    }
  }, [mode, originLat, originLng, originName, roadFactor, selectedLat, selectedLng, selectedName, records]);

  const effectivePresets = presets && presets.length > 0 ? presets : DEFAULT_PRESETS;

  return (
    <div className="space-y-2">
      {mode === 'picker' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500 mr-1">Titik Cepat:</span>
          {effectivePresets.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => onPickDestination?.(p.lat, p.lng, p.label)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#0F294A] hover:bg-blue-50 hover:text-[#0F294A] cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>
      )}

      <div
        ref={containerRef}
        className={`w-full overflow-hidden rounded-lg border border-slate-300 bg-slate-100 ${heightClass}`}
      />

      {mode === 'overview' && (
        <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0F294A]" /> Kantor Kecamatan (Asal)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#64748B]" /> Draft
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#1D4ED8]" /> Disetujui
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#059669]" /> Selesai
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#DC2626]" /> Dibatalkan
          </span>
        </div>
      )}
    </div>
  );
}
