import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ExternalLink, Layers, MapPin } from 'lucide-react';
import type { MapPoi, PoiCategory, Village } from '../shared/types.ts';
import { formatNumber, formatPercent, formatRupiah, sanitizeExternalUrl } from '../shared/format.ts';
import { createKeylessTileLayers } from './mapTiles.ts';
import { buildPoiMarkerHtml } from './poiIcons.ts';

type GisLayer = 'boundaries' | 'population' | 'pbb' | 'health';

interface VillageWebGisProps {
  villages: Village[];
  poiCategories?: PoiCategory[];
  mapPois?: MapPoi[];
  centerLat: number;
  centerLng: number;
  heightClass?: string;
}

function getFillColor(layer: GisLayer, v: Village): string {
  if (layer === 'boundaries') {
    return /^#[0-9a-fA-F]{6}$/.test(v.mapColor || '') ? v.mapColor : '#0F294A';
  }
  if (layer === 'population') {
    const pop = v.population?.totalPopulation ?? 0;
    if (pop >= 5000) return '#0F294A';
    if (pop >= 4500) return '#1D4E89';
    if (pop >= 4000) return '#3B82A6';
    return '#8FB8D6';
  }
  if (layer === 'pbb') {
    const pct =
      v.pbb && v.pbb.targetAmount > 0
        ? (v.pbb.realizedAmount / v.pbb.targetAmount) * 100
        : 0;
    if (pct >= 92) return '#059669';
    if (pct >= 85) return '#34D399';
    if (pct >= 78) return '#D97706';
    return '#DC2626';
  }
  const stunting = v.health?.stuntingCases ?? 0;
  if (stunting <= 16) return '#059669';
  if (stunting <= 20) return '#2563EB';
  if (stunting <= 25) return '#D97706';
  return '#DC2626';
}

const LAYER_LEGEND: Record<GisLayer, Array<{ color: string; label: string }>> = {
  boundaries: [
    { color: '#0F294A', label: 'Warna batas kustom tiap desa (diatur admin GIS)' },
  ],
  population: [
    { color: '#0F294A', label: '≥ 5.000 jiwa' },
    { color: '#1D4E89', label: '4.500 – 4.999 jiwa' },
    { color: '#3B82A6', label: '4.000 – 4.499 jiwa' },
    { color: '#8FB8D6', label: '< 4.000 jiwa' },
  ],
  pbb: [
    { color: '#059669', label: 'Lunas ≥ 92%' },
    { color: '#34D399', label: 'Capaian 85% – 91,9%' },
    { color: '#D97706', label: 'Perlu dorongan 78% – 84,9%' },
    { color: '#DC2626', label: 'Di bawah 78%' },
  ],
  health: [
    { color: '#059669', label: '≤ 16 kasus stunting' },
    { color: '#2563EB', label: '17 – 20 kasus' },
    { color: '#D97706', label: '21 – 25 kasus' },
    { color: '#DC2626', label: '> 25 kasus (prioritas)' },
  ],
};

export function VillageWebGis({
  villages,
  poiCategories = [],
  mapPois = [],
  centerLat,
  centerLng,
  heightClass = 'h-[320px] sm:h-[420px] lg:h-[460px]',
}: VillageWebGisProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const poiGroupRef = useRef<L.LayerGroup | null>(null);

  const [activeLayer, setActiveLayer] = useState<GisLayer>('pbb');
  const [showPois, setShowPois] = useState<boolean>(true);
  const [selectedPoiCat, setSelectedPoiCat] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<number | null>(
    villages.find((v) => v.name === 'Margamukti')?.id ?? villages[0]?.id ?? null,
  );

  const selectedVillage = useMemo(
    () => villages.find((v) => v.id === selectedId) ?? villages[0] ?? null,
    [villages, selectedId],
  );

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [centerLat || -6.834, centerLng || 107.926],
      zoom: 13,
      scrollWheelZoom: false,
    });

    const { defaultLayer, baseMaps } = createKeylessTileLayers();
    defaultLayer.addTo(map);
    L.control.layers(baseMaps, undefined, { position: 'topright' }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    poiGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      poiGroupRef.current = null;
    };
  }, [centerLat, centerLng]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [];

    villages.forEach((v) => {
      const isSelected = v.id === selectedId;
      const fillColor = getFillColor(activeLayer, v);

      const feature: GeoJSON.Feature<GeoJSON.Geometry> = {
        type: 'Feature',
        properties: { name: v.name },
        geometry: v.polygonGeojson as unknown as GeoJSON.Geometry,
      };

      const polyLayer = L.geoJSON(feature, {
        style: {
          fillColor,
          fillOpacity: isSelected ? 0.68 : 0.44,
          color: isSelected ? '#091B33' : '#FFFFFF',
          weight: isSelected ? 3 : 1.5,
        },
      });

      const metricLine =
        activeLayer === 'boundaries'
          ? `Luas: <b>${v.areaKm2.toFixed(2).replace('.', ',')} km²</b> · Elevasi: <b>${v.elevationM ?? 480} mdpl</b>`
          : activeLayer === 'population'
            ? `Penduduk: <b>${formatNumber(v.population?.totalPopulation ?? 0)} jiwa</b> (${formatNumber(v.population?.totalHouseholds ?? 0)} KK)`
            : activeLayer === 'pbb'
              ? `Capaian PBB: <b>${formatPercent(v.pbb?.realizedAmount ?? 0, v.pbb?.targetAmount ?? 0)}</b>`
              : `Posyandu: <b>${v.health?.posyanduCount ?? 0}</b> · Stunting: <b>${v.health?.stuntingCases ?? 0} kasus</b>`;

      polyLayer.bindPopup(`
        <div style="min-width:190px;font-family:'Plus Jakarta Sans',sans-serif">
          <div style="font-size:11px;color:#64748b;font-family:'JetBrains Mono',monospace">${v.kemendagriCode}</div>
          <div style="font-size:14px;font-weight:700;color:#0f294a;margin:2px 0">${v.statusType} ${v.name}</div>
          <div style="font-size:12px;color:#334155;margin-top:4px">${metricLine}</div>
          <div style="font-size:11px;color:#64748b;margin-top:4px">${v.headTitle}: ${v.headName}</div>
        </div>
      `);

      polyLayer.on('click', () => {
        setSelectedId(v.id);
      });

      polyLayer.addTo(group);

      const labelIcon = L.divIcon({
        className: 'village-map-label',
        html: `<div style="font-size:11px;font-weight:600;color:#0F294A;text-shadow:0 0 4px #fff,0 0 4px #fff;white-space:nowrap;transform:translate(-50%,-50%)">${v.name}</div>`,
        iconSize: [0, 0],
      });
      L.marker([v.centerLat, v.centerLng], { icon: labelIcon, interactive: false }).addTo(group);
      boundsPoints.push([v.centerLat, v.centerLng]);
    });

    if (boundsPoints.length > 0) {
      const bounds = L.latLngBounds(boundsPoints);
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }
  }, [villages, activeLayer, selectedId]);

  useEffect(() => {
    const poiGroup = poiGroupRef.current;
    if (!poiGroup) return;
    poiGroup.clearLayers();
    if (!showPois || mapPois.length === 0) return;

    const catById = new Map(poiCategories.map((c) => [c.id, c]));
    const filtered =
      selectedPoiCat === 'all'
        ? mapPois
        : mapPois.filter((p) => String(p.categoryId) === selectedPoiCat);

    filtered.forEach((p) => {
      const cat = catById.get(p.categoryId);
      const color = p.categoryColor || cat?.color || '#0F294A';
      const iconKey = p.categoryIconKey || cat?.iconKey || 'map-pin';
      const catName = p.categoryName || cat?.name || 'Lokasi';

      const icon = L.divIcon({
        className: 'poi-custom-marker',
        html: buildPoiMarkerHtml(color, iconKey),
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        popupAnchor: [0, -14],
      });

      const marker = L.marker([p.latitude, p.longitude], { icon });
      marker.bindPopup(`
        <div style="min-width:200px;font-family:'Plus Jakarta Sans',sans-serif">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:${color}">${catName}</div>
          <div style="font-size:14px;font-weight:700;color:#0F294A;margin:2px 0">${p.name}</div>
          ${p.address ? `<div style="font-size:11px;color:#475569;margin-top:2px">${p.address}</div>` : ''}
          ${p.description ? `<div style="font-size:11px;color:#64748b;margin-top:4px">${p.description}</div>` : ''}
          <div style="font-size:10px;color:#94a3b8;font-family:'JetBrains Mono',monospace;margin-top:5px">${p.latitude.toFixed(5)}, ${p.longitude.toFixed(5)}</div>
        </div>
      `);
      marker.addTo(poiGroup);
    });
  }, [mapPois, poiCategories, showPois, selectedPoiCat]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <Layers className="h-4 w-4 text-[#0F294A]" />
          <span className="font-medium text-slate-800">Lapisan Data:</span>
        </div>
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto min-w-0">
          <div className="flex items-center gap-1 overflow-x-auto max-w-full rounded-lg bg-slate-100 p-1">
            {[
              { id: 'boundaries' as const, label: 'Batas Desa' },
              { id: 'population' as const, label: 'Kependudukan' },
              { id: 'pbb' as const, label: 'Capaian PBB' },
              { id: 'health' as const, label: 'Kesehatan' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveLayer(tab.id)}
                className={`whitespace-nowrap shrink-0 min-h-[36px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  activeLayer === tab.id
                    ? 'bg-[#0F294A] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {mapPois.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showPois}
                  onChange={(e) => setShowPois(e.target.checked)}
                  className="accent-[#0F294A]"
                />
                Titik Lokasi ({mapPois.length})
              </label>
              {showPois && (
                <select
                  value={selectedPoiCat}
                  onChange={(e) => setSelectedPoiCat(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                >
                  <option value="all">Semua Kategori</option>
                  {poiCategories.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div ref={mapContainerRef} className={`${heightClass} w-full`} />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-4">
              {LAYER_LEGEND[activeLayer].map((item) => (
                <div key={item.label} className="flex items-center gap-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: item.color }}
                  />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
            <span className="text-slate-400">Batas wilayah indikatif</span>
          </div>
        </div>

        <aside className="lg:col-span-4 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
          {selectedVillage ? (
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <div className="font-mono text-xs text-slate-500 tabular-nums">
                  {selectedVillage.kemendagriCode}
                </div>
                <h3 className="mt-1 text-xl font-bold text-[#0F294A]">
                  {selectedVillage.statusType} {selectedVillage.name}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedVillage.headTitle}: {selectedVillage.headName}
                </p>
              </div>

              <dl className="divide-y divide-slate-100 text-sm">
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-500">Luas Wilayah</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">
                    {selectedVillage.areaKm2.toFixed(2).replace('.', ',')} km²
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-500">Elevasi</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">
                    {selectedVillage.elevationM ?? 480} mdpl
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-500">Jumlah Penduduk</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">
                    {formatNumber(selectedVillage.population?.totalPopulation ?? 0)} jiwa
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-500">Kepala Keluarga</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">
                    {formatNumber(selectedVillage.population?.totalHouseholds ?? 0)} KK
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-500">Realisasi PBB-P2</dt>
                  <dd className="text-right">
                    <div className="font-mono font-semibold text-emerald-700 tabular-nums">
                      {formatPercent(
                        selectedVillage.pbb?.realizedAmount ?? 0,
                        selectedVillage.pbb?.targetAmount ?? 0,
                      )}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {formatRupiah(selectedVillage.pbb?.realizedAmount ?? 0)}
                    </div>
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-500">Posyandu & Kader</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">
                    {selectedVillage.health?.posyanduCount ?? 0} pos · {selectedVillage.health?.activeCadres ?? 0} kader
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-500">Kasus Stunting</dt>
                  <dd className="font-mono font-medium text-amber-700 tabular-nums">
                    {selectedVillage.health?.stuntingCases ?? 0} balita
                  </dd>
                </div>
              </dl>

              <div className="pt-1">
                <a
                  href={sanitizeExternalUrl(selectedVillage.domainUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#193F6F]"
                >
                  Kunjungi Portal Desa
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-center text-sm text-slate-500">
              <MapPin className="mb-2 h-6 w-6 text-slate-400" />
              Klik salah satu wilayah desa pada peta untuk melihat detail statistik.
            </div>
          )}

          <div className="mt-4 border-t border-slate-100 pt-3">
            <label htmlFor="gis-village-select" className="block text-xs font-medium text-slate-500 mb-1.5">
              Pilih cepat desa:
            </label>
            <select
              id="gis-village-select"
              value={selectedId ?? ''}
              onChange={(e) => setSelectedId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800"
            >
              {villages.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.statusType} {v.name} ({v.domainUrl})
                </option>
              ))}
            </select>
          </div>
        </aside>
      </div>
    </div>
  );
}
