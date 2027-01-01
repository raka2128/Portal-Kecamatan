import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Download,
  Upload,
  Save,
  Layers,
  Mountain,
  Maximize2,
  Palette,
  FileJson,
  CheckCircle2,
  AlertCircle,
  MapPin,
} from 'lucide-react';
import type { Village } from '../../shared/types';
import { authFetch } from '../../lib/api';
import { createKeylessTileLayers } from '../mapTiles';
import { PoiManagerPanel } from './PoiManagerPanel';

interface GisEditorModuleProps {
  villages: Village[];
  mapCenter: [number, number];
  onRefresh: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const PRESET_COLORS = [
  '#0F294A',
  '#059669',
  '#2563EB',
  '#D97706',
  '#0D9488',
  '#4F46E5',
  '#7C3AED',
  '#0284C7',
  '#BE123C',
  '#15803D',
];

export const GisEditorModule: React.FC<GisEditorModuleProps> = ({
  villages,
  mapCenter,
  onRefresh,
  onNotify,
}) => {
  const [gisTab, setGisTab] = useState<'boundaries' | 'pois'>('boundaries');
  const [selectedId, setSelectedId] = useState<number>(villages[0]?.id ?? 0);
  const [areaKm2, setAreaKm2] = useState<string>('2.4');
  const [elevationM, setElevationM] = useState<string>('480');
  const [mapColor, setMapColor] = useState<string>('#0F294A');
  const [saving, setSaving] = useState(false);

  const [importTargetMode, setImportTargetMode] = useState<'auto' | string>('auto');
  const [importing, setImporting] = useState(false);
  const [mergeSummary, setMergeSummary] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const selectedVillage = useMemo(
    () => villages.find((v) => v.id === selectedId) ?? villages[0],
    [villages, selectedId],
  );

  useEffect(() => {
    if (selectedVillage) {
      setSelectedId(selectedVillage.id);
      setAreaKm2(String(selectedVillage.areaKm2 ?? 2.4));
      setElevationM(String(selectedVillage.elevationM ?? 480));
      setMapColor(/^#[0-9a-fA-F]{6}$/.test(selectedVillage.mapColor || '') ? selectedVillage.mapColor : '#0F294A');
    }
  }, [selectedVillage]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: mapCenter,
      zoom: 13,
      scrollWheelZoom: true,
    });
    const { defaultLayer, baseMaps } = createKeylessTileLayers();
    defaultLayer.addTo(map);
    L.control.layers(baseMaps, undefined, { position: 'topright' }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [mapCenter]);

  useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    const bounds: L.LatLngBoundsExpression[] = [];

    villages.forEach((v) => {
      if (!v.polygonGeojson) return;
      const isSelected = v.id === selectedVillage?.id;
      const color = isSelected ? mapColor : (v.mapColor || '#0F294A');

      const geoLayer = L.geoJSON(v.polygonGeojson as unknown as GeoJSON.GeoJsonObject, {
        style: {
          color: isSelected ? '#0F172A' : color,
          weight: isSelected ? 3 : 1.75,
          fillColor: color,
          fillOpacity: isSelected ? 0.58 : 0.32,
        },
      });

      geoLayer.bindTooltip(
        `<div style="font-family:'Plus Jakarta Sans',sans-serif;font-size:12px">
          <div style="font-weight:700;color:#0F294A">${v.statusType} ${v.name}</div>
          <div style="color:#475569">Luas: ${v.areaKm2} km² · Elevasi: ${v.elevationM} mdpl</div>
        </div>`,
        { sticky: true },
      );

      geoLayer.on('click', () => {
        setSelectedId(v.id);
      });

      geoLayer.addTo(group);
      const b = geoLayer.getBounds();
      if (b.isValid()) {
        bounds.push([b.getSouthWest().lat, b.getSouthWest().lng] as unknown as L.LatLngBoundsExpression);
        bounds.push([b.getNorthEast().lat, b.getNorthEast().lng] as unknown as L.LatLngBoundsExpression);
      }
    });

    if (selectedVillage) {
      map.panTo([selectedVillage.centerLat, selectedVillage.centerLng], { animate: true, duration: 0.4 });
    } else if (bounds.length > 0) {
      map.fitBounds(bounds as unknown as L.LatLngBoundsExpression, { padding: [24, 24] });
    }
  }, [villages, selectedVillage, mapColor]);

  const handleSaveGis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVillage) return;
    setSaving(true);
    try {
      const res = await authFetch(`/api/admin/villages/${selectedVillage.id}/gis`, {
        method: 'PUT',
        body: JSON.stringify({
          areaKm2: Number(areaKm2),
          elevationM: Math.round(Number(elevationM)),
          mapColor,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan data GIS.');
      onNotify('success', data.message);
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan data GIS.');
    } finally {
      setSaving(false);
    }
  };

  const handleImportFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setImporting(true);
    setMergeSummary(null);
    setImportError(null);

    try {
      // Combine multiple village JSON/GeoJSON files into one FeatureCollection
      const mergedFeatures: Array<Record<string, unknown>> = [];
      for (const file of files) {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
          mergedFeatures.push(...parsed.features);
        } else if (parsed.type === 'Feature' && parsed.geometry) {
          mergedFeatures.push(parsed);
        } else if (parsed.type === 'Polygon' || parsed.type === 'MultiPolygon') {
          const baseName = file.name.replace(/\.(geo)?json$/i, '').replace(/[_-]+/g, ' ');
          mergedFeatures.push({
            type: 'Feature',
            properties: { name: baseName },
            geometry: parsed,
          });
        } else {
          throw new Error(`Format file "${file.name}" tidak dikenali sebagai GeoJSON.`);
        }
      }

      const payload: Record<string, unknown> = {
        geojson: { type: 'FeatureCollection', features: mergedFeatures },
      };
      if (importTargetMode !== 'auto' && mergedFeatures.length === 1) {
        payload.targetVillageId = Number(importTargetMode);
      }

      const res = await authFetch('/api/admin/villages/gis/import', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengimpor file GeoJSON.');

      const extra =
        Array.isArray(data.unmatched) && data.unmatched.length > 0
          ? ` Tidak cocok: ${data.unmatched.join(', ')}.`
          : '';
      setMergeSummary(`${data.message}${extra}`);
      onNotify(data.updatedCount > 0 ? 'success' : 'info', data.message);
      onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca file JSON.';
      setImportError(msg);
      onNotify('error', msg);
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleExportGeojson = async (singleVillageId?: number) => {
    try {
      const qs = singleVillageId ? `?villageId=${singleVillageId}` : '';
      const res = await authFetch(`/api/admin/villages/gis/export${qs}`);
      if (!res.ok) throw new Error('Gagal mengekspor file GeoJSON.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const targetName = singleVillageId
        ? `wilayah_${villages.find((v) => v.id === singleVillageId)?.name.toLowerCase() ?? 'desa'}.json`
        : 'gabungan_wilayah_kecamatan.json';
      a.download = targetName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify('success', `Berhasil mengekspor ${targetName}`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengekspor GeoJSON.');
    }
  };

  const totalArea = useMemo(
    () => villages.reduce((s, v) => s + Number(v.areaKm2 || 0), 0),
    [villages],
  );
  const avgElevation = useMemo(
    () =>
      villages.length > 0
        ? Math.round(villages.reduce((s, v) => s + Number(v.elevationM || 0), 0) / villages.length)
        : 0,
    [villages],
  );

  return (
    <div className="space-y-6">
      {/* Sub-module tab switcher */}
      <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setGisTab('boundaries')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
            gisTab === 'boundaries' ? 'bg-[#0F294A] text-white shadow-sm' : 'text-slate-600 hover:bg-white/80'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Batas Wilayah Desa
        </button>
        <button
          type="button"
          onClick={() => setGisTab('pois')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
            gisTab === 'pois' ? 'bg-[#0F294A] text-white shadow-sm' : 'text-slate-600 hover:bg-white/80'
          }`}
        >
          <MapPin className="w-3.5 h-3.5" />
          Titik Lokasi (POI) &amp; Kategori
        </button>
      </div>

      {gisTab === 'pois' ? (
        <PoiManagerPanel villages={villages} mapCenter={mapCenter} onNotify={onNotify} />
      ) : (
        <>
      {/* Header Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-xl p-5">
        <div>
          <h2 className="text-lg font-semibold text-[#0F294A]">Pemetaan Wilayah Interaktif (GIS)</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Atur warna batas desa, luas wilayah, elevasi (mdpl), serta padukan (merge) impor &amp; ekspor GeoJSON per desa maupun gabungan se-kecamatan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleExportGeojson()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Ekspor Gabungan JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0F294A] text-white text-sm font-medium hover:bg-[#173a66] transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            {importing ? 'Memadukan...' : 'Impor / Padukan JSON'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.geojson,application/json,application/geo+json"
            multiple
            onChange={handleImportFiles}
            className="hidden"
          />
        </div>
      </div>

      {/* Quick Import Settings & Merge Feedback */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-sm text-slate-700">
          <FileJson className="w-5 h-5 text-[#0F294A] shrink-0" />
          <span>
            Anda dapat memilih <strong>lebih dari satu file JSON desa sekaligus</strong> untuk dipadukan dalam satu peta kecamatan. Pencocokan otomatis memakai atribut <code className="text-xs font-mono bg-white border border-slate-200 px-1.5 py-0.5 rounded">kemendagri_code</code> / <code className="text-xs font-mono bg-white border border-slate-200 px-1.5 py-0.5 rounded">name</code>.
          </span>
        </div>
        <select
          value={importTargetMode}
          onChange={(e) => setImportTargetMode(e.target.value)}
          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 shrink-0"
          aria-label="Target pencocokan impor GeoJSON"
        >
          <option value="auto">Cocokkan Otomatis (Multi-File)</option>
          {villages.map((v) => (
            <option key={v.id} value={String(v.id)}>
              Target Tunggal: {v.name}
            </option>
          ))}
        </select>
      </div>

      {mergeSummary && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          <CheckCircle2 className="w-4 h-4 mt-0.5 text-emerald-700 shrink-0" />
          <span>{mergeSummary}</span>
        </div>
      )}
      {importError && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-900">
          <AlertCircle className="w-4 h-4 mt-0.5 text-rose-700 shrink-0" />
          <span>{importError}</span>
        </div>
      )}

      {/* Map + Selected Village Editor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F294A]">
              <Layers className="w-4 h-4" />
              Pratinjau Gabungan Peta Wilayah Kecamatan
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Maximize2 className="w-3.5 h-3.5" /> Total: <strong className="text-slate-900">{totalArea.toFixed(2)} km²</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <Mountain className="w-3.5 h-3.5" /> Rerata: <strong className="text-slate-900">{avgElevation} mdpl</strong>
              </span>
            </div>
          </div>
          <div ref={mapContainerRef} className="w-full h-[460px] z-0" />
        </div>

        {/* Right Property Form */}
        <div className="xl:col-span-4 space-y-4">
          {selectedVillage && (
            <form onSubmit={handleSaveGis} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <div className="text-xs font-mono text-slate-500">{selectedVillage.kemendagriCode}</div>
                  <h3 className="text-base font-semibold text-[#0F294A]">
                    {selectedVillage.statusType} {selectedVillage.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => handleExportGeojson(selectedVillage.id)}
                  className="text-xs font-medium text-[#0F294A] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Ekspor JSON
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">Luas Wilayah (km²)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={areaKm2}
                  onChange={(e) => setAreaKm2(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A]"
                  required
                />
                <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                  Setara {(Number(areaKm2 || 0) * 100).toFixed(1)} hektare (ha)
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">Elevasi / Ketinggian (mdpl)</label>
                <input
                  type="number"
                  step="1"
                  value={elevationM}
                  onChange={(e) => setElevationM(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A]"
                  required
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-2">
                  <Palette className="w-3.5 h-3.5" />
                  Warna Polygon Peta Desa
                </label>
                <div className="flex items-center gap-2 mb-2.5">
                  <input
                    type="color"
                    value={mapColor}
                    onChange={(e) => setMapColor(e.target.value)}
                    className="w-10 h-9 rounded border border-slate-300 cursor-pointer bg-white p-0.5"
                    aria-label="Pilih warna peta desa"
                  />
                  <input
                    type="text"
                    value={mapColor}
                    onChange={(e) => setMapColor(e.target.value)}
                    pattern="^#[0-9a-fA-F]{6}$"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setMapColor(hex)}
                      style={{ backgroundColor: hex }}
                      className={`w-6 h-6 rounded border cursor-pointer transition-transform ${
                        mapColor.toLowerCase() === hex.toLowerCase()
                          ? 'ring-2 ring-offset-1 ring-[#0F294A] scale-110 border-white'
                          : 'border-white/70 hover:scale-105'
                      }`}
                      title={hex}
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#059669] text-white text-sm font-medium hover:bg-[#047857] transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Menyimpan...' : 'Simpan Pengaturan Wilayah'}
              </button>
            </form>
          )}

          {/* Legend & Selector Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-100 text-xs font-semibold text-slate-600 uppercase tracking-wide">
              Daftar Wilayah ({villages.length})
            </div>
            <div className="max-h-[220px] overflow-y-auto divide-y divide-slate-100">
              {villages.map((v) => {
                const active = v.id === selectedVillage?.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedId(v.id)}
                    className={`w-full px-4 py-2.5 flex items-center justify-between text-left text-sm transition-colors cursor-pointer ${
                      active ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-black/10 shrink-0"
                        style={{ backgroundColor: v.mapColor || '#0F294A' }}
                      />
                      <span className={`truncate ${active ? 'font-semibold text-[#0F294A]' : 'text-slate-800'}`}>
                        {v.name}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500 tabular-nums shrink-0 ml-2">
                      {v.areaKm2} km² · {v.elevationM} m
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
