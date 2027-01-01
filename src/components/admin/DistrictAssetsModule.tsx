import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Barcode,
  Download,
  FileBarChart2,
  MapPin,
  Package,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { DistrictAsset, KibType } from '../../shared/types.ts';
import { authFetch } from '../../lib/api.ts';
import { formatRupiah } from '../../shared/format.ts';
import { QrCodeSvg } from '../QrCodeSvg.tsx';
import { Barcode128Svg } from '../Barcode128Svg.tsx';
import { KeylessMapPicker } from '../KeylessMapPicker.tsx';
import { createKeylessTileLayers } from '../mapTiles.ts';
import {
  downloadSipadesAssetTemplate,
  exportRowsToExcel,
  parseSipadesAssetRows,
} from '../../lib/excelTemplates.ts';
import { SpreadsheetImportModal } from './SpreadsheetImportModal.tsx';

interface DistrictAssetsModuleProps {
  mapCenter: [number, number];
  districtName: string;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const KIB_TYPES: Array<{ id: KibType; label: string; immovable: boolean }> = [
  { id: 'KIB A', label: 'KIB A — Tanah', immovable: true },
  { id: 'KIB B', label: 'KIB B — Peralatan & Mesin', immovable: false },
  { id: 'KIB C', label: 'KIB C — Gedung & Bangunan', immovable: true },
  { id: 'KIB D', label: 'KIB D — Jalan, Irigasi & Jaringan', immovable: true },
  { id: 'KIB E', label: 'KIB E — Aset Tetap Lainnya', immovable: false },
  { id: 'KIB F', label: 'KIB F — Konstruksi Dlm Pengerjaan', immovable: true },
];

function isImmovableKib(kib: string): boolean {
  return ['KIB A', 'KIB C', 'KIB D', 'KIB F'].includes(kib);
}

const EMPTY_FORM = {
  kibType: 'KIB B' as KibType,
  locationCode: '12.10.32.11.18.0001',
  assetCode: '',
  registerNo: '0001',
  sipadesRefCode: '',
  assetName: '',
  brandType: '',
  material: '',
  yearAcquired: String(new Date().getFullYear()),
  acquiredDate: new Date().toISOString().slice(0, 10),
  originSource: 'APBD Kabupaten',
  areaOrLength: '',
  unit: 'Unit',
  quantity: '1',
  acquisitionValue: '0',
  bookValue: '0',
  condition: 'Baik' as 'Baik' | 'Kurang Baik' | 'Rusak Berat',
  certificateNo: '',
  licensePlate: '',
  roomLocation: 'Kantor Kecamatan',
  responsiblePerson: '',
  latitude: null as number | null,
  longitude: null as number | null,
  notes: '',
};

export function DistrictAssetsModule({
  mapCenter,
  districtName,
  onNotify,
}: DistrictAssetsModuleProps) {
  const [assets, setAssets] = useState<DistrictAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'list' | 'map' | 'recap' | 'labels'>('list');
  const [kibFilter, setKibFilter] = useState<string>('all');
  const [condFilter, setCondFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [scanInput, setScanInput] = useState('');
  const [scannedAsset, setScannedAsset] = useState<DistrictAsset | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DistrictAsset | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [importOpen, setImportOpen] = useState(false);
  const [selectedLabelIds, setSelectedLabelIds] = useState<number[]>([]);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/district-assets');
      const json = await res.json();
      if (res.ok) setAssets(json.assets ?? []);
    } catch {
      onNotify('error', 'Gagal memuat inventaris aset kecamatan.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadAssets();
  }, [loadAssets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (kibFilter !== 'all' && a.kibType !== kibFilter) return false;
      if (condFilter !== 'all' && a.condition !== condFilter) return false;
      if (!q) return true;
      return `${a.assetName} ${a.assetCode} ${a.barcodeValue} ${a.sipadesRefCode} ${a.roomLocation} ${a.responsiblePerson}`
        .toLowerCase()
        .includes(q);
    });
  }, [assets, kibFilter, condFilter, search]);

  const geotaggedAssets = useMemo(
    () => assets.filter((a) => a.latitude != null && a.longitude != null),
    [assets],
  );

  useEffect(() => {
    if (tab !== 'map' || !mapContainerRef.current) return;
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }
    const map = L.map(mapContainerRef.current, { center: mapCenter, zoom: 14 });
    const { defaultLayer, baseMaps } = createKeylessTileLayers();
    defaultLayer.addTo(map);
    L.control.layers(baseMaps, undefined, { position: 'topright' }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const bounds: L.LatLngExpression[] = [];
    geotaggedAssets.forEach((a) => {
      const color =
        a.kibType === 'KIB A'
          ? '#059669'
          : a.kibType === 'KIB C'
            ? '#0F294A'
            : a.kibType === 'KIB D'
              ? '#D97706'
              : '#7C3AED';
      const icon = L.divIcon({
        className: 'asset-geo-pin',
        html: `<div style="padding:2px 7px;border-radius:9999px;background:${color};color:#fff;font-size:10px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.3);white-space:nowrap">${a.kibType}</div>`,
        iconSize: [52, 22],
        iconAnchor: [26, 11],
      });
      L.marker([a.latitude as number, a.longitude as number], { icon })
        .addTo(layerRef.current!)
        .bindPopup(
          `<div style="font-family:'Plus Jakarta Sans',sans-serif;font-size:12px;min-width:200px">
            <div style="font-weight:700;color:${color}">${a.kibType} · ${a.assetCode}</div>
            <div style="font-size:13px;font-weight:700;color:#0F294A;margin:2px 0">${a.assetName}</div>
            <div>Nilai: <strong>${formatRupiah(Number(a.acquisitionValue || 0))}</strong></div>
            <div>Kondisi: ${a.condition} · ${a.areaOrLength || '-'}</div>
            <div style="font-family:'JetBrains Mono',monospace;font-size:10px;color:#64748b;margin-top:4px">${a.barcodeValue}</div>
          </div>`,
        );
      bounds.push([a.latitude as number, a.longitude as number]);
    });
    if (bounds.length > 0) map.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 16 });
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, [tab, geotaggedAssets, mapCenter]);

  const handleScanLookup = () => {
    const code = scanInput.trim().toLowerCase();
    if (!code) return;
    const hit = assets.find(
      (a) =>
        a.barcodeValue.toLowerCase() === code ||
        a.assetCode.toLowerCase() === code ||
        a.sipadesRefCode.toLowerCase() === code,
    );
    if (hit) {
      setScannedAsset(hit);
      onNotify('success', `Aset ditemukan: ${hit.assetName}`);
    } else {
      setScannedAsset(null);
      onNotify('error', `Kode "${scanInput}" tidak ditemukan pada database inventaris.`);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      latitude: mapCenter[0],
      longitude: mapCenter[1],
    });
    setModalOpen(true);
  };

  const openEdit = (a: DistrictAsset) => {
    setEditing(a);
    setForm({
      kibType: a.kibType as KibType,
      locationCode: a.locationCode,
      assetCode: a.assetCode,
      registerNo: a.registerNo,
      sipadesRefCode: a.sipadesRefCode,
      assetName: a.assetName,
      brandType: a.brandType,
      material: a.material,
      yearAcquired: String(a.yearAcquired),
      acquiredDate: a.acquiredDate,
      originSource: a.originSource,
      areaOrLength: a.areaOrLength,
      unit: a.unit,
      quantity: String(a.quantity),
      acquisitionValue: String(a.acquisitionValue),
      bookValue: String(a.bookValue),
      condition: (a.condition === 'Kurang Baik' || a.condition === 'Rusak Berat'
        ? a.condition
        : 'Baik') as 'Baik' | 'Kurang Baik' | 'Rusak Berat',
      certificateNo: a.certificateNo,
      licensePlate: a.licensePlate,
      roomLocation: a.roomLocation,
      responsiblePerson: a.responsiblePerson,
      latitude: a.latitude,
      longitude: a.longitude,
      notes: a.notes,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        yearAcquired: Number(form.yearAcquired) || 2025,
        quantity: Math.max(1, Number(form.quantity) || 1),
        acquisitionValue: Number(form.acquisitionValue) || 0,
        bookValue: Number(form.bookValue) || Number(form.acquisitionValue) || 0,
        latitude: isImmovableKib(form.kibType) ? form.latitude : null,
        longitude: isImmovableKib(form.kibType) ? form.longitude : null,
      };
      const res = await authFetch(
        editing ? `/api/admin/district-assets/${editing.id}` : '/api/admin/district-assets',
        { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan aset.');
      setModalOpen(false);
      onNotify('success', editing ? 'Data aset diperbarui.' : 'Aset kecamatan berhasil ditambahkan.');
      await loadAssets();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan aset.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await authFetch(`/api/admin/district-assets/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus aset.');
      onNotify('success', 'Data aset berhasil dihapus.');
      await loadAssets();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus.');
    }
  };

  const totalAcquisition = assets.reduce((s, a) => s + Number(a.acquisitionValue || 0), 0);
  const totalBook = assets.reduce((s, a) => s + Number(a.bookValue || 0), 0);

  const labelAssets = selectedLabelIds.length > 0
    ? assets.filter((a) => selectedLabelIds.includes(a.id))
    : filtered.slice(0, 12);

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-xl p-5 no-print">
        <div>
          <h2 className="text-lg font-bold text-[#0F294A] flex items-center gap-2">
            <Package className="w-5 h-5 text-emerald-600" />
            Manajemen Aset &amp; Inventaris Kantor Kecamatan (KIB A–F / SIPADES)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Terpisah dari aset desa · Kompatibel impor SIPADES 3.0 · Barcode Code 128 &amp; QR Code label · Geotag peta aset tidak bergerak.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F294A]/30 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#0F294A] hover:bg-slate-100 cursor-pointer"
          >
            <Upload className="w-4 h-4" /> Impor SIPADES / Template
          </button>
          <button
            type="button"
            onClick={() =>
              exportRowsToExcel(
                'inventaris-kib-kecamatan.xlsx',
                'Aset KIB A-F',
                ['KIB', 'Kode Barang', 'Register', 'Ref SIPADES', 'Barcode', 'Nama Barang', 'Tahun', 'Nilai Perolehan', 'Nilai Buku', 'Kondisi', 'Ruangan/Lokasi', 'Penanggung Jawab', 'Lat', 'Lng'],
                filtered.map((a) => [
                  a.kibType, a.assetCode, a.registerNo, a.sipadesRefCode, a.barcodeValue,
                  a.assetName, a.yearAcquired, a.acquisitionValue, a.bookValue, a.condition,
                  a.roomLocation, a.responsiblePerson, a.latitude ?? '', a.longitude ?? '',
                ]),
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Ekspor Excel
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857] cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Tambah Aset
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 no-print">
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Item Inventaris</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">{assets.length}</div>
          <div className="text-[11px] text-slate-500">{geotaggedAssets.length} aset ber-geotag peta</div>
        </div>
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Nilai Perolehan</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#0F294A] tabular-nums">{formatRupiah(totalAcquisition)}</div>
          <div className="text-[11px] text-slate-500">Gabungan KIB A–F</div>
        </div>
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Nilai Buku</div>
          <div className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">{formatRupiah(totalBook)}</div>
          <div className="text-[11px] text-slate-500">Setelah penyusutan tercatat</div>
        </div>
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Kondisi Baik</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {assets.filter((a) => a.condition === 'Baik').length}
          </div>
          <div className="text-[11px] text-amber-700">
            {assets.filter((a) => a.condition !== 'Baik').length} perlu pemeliharaan
          </div>
        </div>
      </div>

      {/* Tabs + Quick Barcode Scanner Input */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
          {[
            { id: 'list' as const, label: 'Inventaris KIB A–F', icon: Package },
            { id: 'map' as const, label: 'Peta Aset Fisik', icon: MapPin },
            { id: 'recap' as const, label: 'Rekapitulasi & Laporan', icon: FileBarChart2 },
            { id: 'labels' as const, label: 'Cetak Label QR/Barcode', icon: Barcode },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  tab === t.id ? 'bg-[#0F294A] text-white shadow-sm' : 'text-slate-600 hover:bg-white/80'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <input
            value={scanInput}
            onChange={(e) => setScanInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleScanLookup();
              }
            }}
            placeholder="Scan / ketik kode barcode..."
            className="w-56 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs"
          />
          <button
            type="button"
            onClick={handleScanLookup}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" /> Cek
          </button>
        </div>
      </div>

      {scannedAsset && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 flex flex-wrap items-center justify-between gap-4 no-print">
          <div className="text-xs space-y-0.5">
            <div className="font-bold text-emerald-900">Hasil Pindai: {scannedAsset.assetName} ({scannedAsset.kibType})</div>
            <div className="text-emerald-800">
              Kode: <span className="font-mono">{scannedAsset.assetCode}</span> · Barcode: <span className="font-mono">{scannedAsset.barcodeValue}</span> · Kondisi: <strong>{scannedAsset.condition}</strong> · Nilai: {formatRupiah(Number(scannedAsset.acquisitionValue || 0))}
            </div>
            <div className="text-emerald-700">Lokasi: {scannedAsset.roomLocation} · PIC: {scannedAsset.responsiblePerson || '-'}</div>
          </div>
          <button type="button" onClick={() => setScannedAsset(null)} className="text-emerald-800 hover:underline text-xs font-semibold cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      {/* TAB 1: LIST */}
      {tab === 'list' && (
        <div className="civic-card bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama barang, kode, barcode, PIC..."
                className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <select value={kibFilter} onChange={(e) => setKibFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
                <option value="all">Semua KIB</option>
                {KIB_TYPES.map((k) => <option key={k.id} value={k.id}>{k.id}</option>)}
              </select>
              <select value={condFilter} onChange={(e) => setCondFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
                <option value="all">Semua Kondisi</option>
                <option value="Baik">Baik</option>
                <option value="Kurang Baik">Kurang Baik</option>
                <option value="Rusak Berat">Rusak Berat</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 w-8">
                    <input
                      type="checkbox"
                      checked={filtered.length > 0 && filtered.every((a) => selectedLabelIds.includes(a.id))}
                      onChange={(e) =>
                        setSelectedLabelIds(e.target.checked ? filtered.map((a) => a.id) : [])
                      }
                    />
                  </th>
                  <th className="px-3 py-2.5 font-semibold">KIB &amp; Kode</th>
                  <th className="px-3 py-2.5 font-semibold">Nama Barang / Spesifikasi</th>
                  <th className="px-3 py-2.5 font-semibold">Tahun</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Nilai Perolehan</th>
                  <th className="px-3 py-2.5 font-semibold">Kondisi</th>
                  <th className="px-3 py-2.5 font-semibold">Lokasi / PIC</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-500">Memuat aset...</td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-500">Belum ada data aset yang sesuai.</td></tr>
                ) : (
                  filtered.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={selectedLabelIds.includes(a.id)}
                          onChange={(e) =>
                            setSelectedLabelIds((prev) =>
                              e.target.checked ? [...prev, a.id] : prev.filter((id) => id !== a.id),
                            )
                          }
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-bold text-[#0F294A]">{a.kibType}</div>
                        <div className="font-mono text-[10px] text-slate-500">{a.assetCode} · #{a.registerNo}</div>
                        {a.sipadesRefCode && <div className="font-mono text-[10px] text-emerald-700">{a.sipadesRefCode}</div>}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">{a.assetName}</div>
                        <div className="text-[11px] text-slate-500">{a.brandType !== '-' ? a.brandType : a.areaOrLength || a.material}</div>
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-slate-600">{a.yearAcquired}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-[#0F294A]">
                        {formatRupiah(Number(a.acquisitionValue || 0))}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`font-semibold ${a.condition === 'Baik' ? 'text-emerald-700' : a.condition === 'Kurang Baik' ? 'text-amber-700' : 'text-rose-700'}`}>
                          {a.condition}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="text-slate-700">{a.roomLocation}</div>
                        <div className="text-[11px] text-slate-500">{a.responsiblePerson || '-'}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <button type="button" onClick={() => openEdit(a)} className="p-1.5 text-slate-600 hover:text-[#0F294A] cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={() => handleDelete(a.id)} className="p-1.5 text-rose-600 hover:text-rose-800 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: MAP */}
      {tab === 'map' && (
        <div className="civic-card bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <div className="text-sm font-bold text-[#0F294A]">
              Peta Geotag Aset Fisik Tidak Bergerak (KIB A, C, D, F)
            </div>
            <span className="text-xs text-slate-500">{geotaggedAssets.length} titik koordinat tercatat</span>
          </div>
          <div ref={mapContainerRef} className="w-full h-[460px] z-0" />
        </div>
      )}

      {/* TAB 3: RECAP */}
      {tab === 'recap' && (
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#0F294A]">Rekapitulasi Barang Milik Daerah — Kecamatan {districtName}</h3>
              <p className="text-xs text-slate-500">Ringkasan per Kartu Inventaris Barang (KIB A–F) beserta kondisi fisik &amp; total nilai.</p>
            </div>
            <button type="button" onClick={() => window.print()} className="no-print inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer">
              <Printer className="w-3.5 h-3.5" /> Cetak Laporan
            </button>
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Golongan KIB</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Jumlah Item</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Baik</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Kurang Baik</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Rusak Berat</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Nilai Perolehan</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Nilai Buku</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {KIB_TYPES.map((k) => {
                  const list = assets.filter((a) => a.kibType === k.id);
                  return (
                    <tr key={k.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-semibold text-[#0F294A]">{k.label}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{list.length}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-emerald-700 tabular-nums">{list.filter((a) => a.condition === 'Baik').length}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-amber-700 tabular-nums">{list.filter((a) => a.condition === 'Kurang Baik').length}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-rose-700 tabular-nums">{list.filter((a) => a.condition === 'Rusak Berat').length}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">{formatRupiah(list.reduce((s, a) => s + Number(a.acquisitionValue || 0), 0))}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatRupiah(list.reduce((s, a) => s + Number(a.bookValue || 0), 0))}</td>
                    </tr>
                  );
                })}
                <tr className="bg-slate-100 font-bold">
                  <td className="px-4 py-2.5 text-[#0F294A]">TOTAL KESELURUHAN</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{assets.length}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{assets.filter((a) => a.condition === 'Baik').length}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{assets.filter((a) => a.condition === 'Kurang Baik').length}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{assets.filter((a) => a.condition === 'Rusak Berat').length}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0F294A]">{formatRupiah(totalAcquisition)}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700">{formatRupiah(totalBook)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: PRINTABLE LABELS */}
      {tab === 'labels' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl p-4 no-print">
            <div className="text-xs text-slate-600">
              Menampilkan <strong>{labelAssets.length}</strong> stiker label siap cetak (QR Code + Barcode Code 128).
              {selectedLabelIds.length > 0 && ` (${selectedLabelIds.length} dipilih manual)`}
            </div>
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
              <Printer className="w-4 h-4" /> Cetak Stiker Label
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {labelAssets.map((a) => (
              <div key={a.id} className="rounded-xl border-2 border-[#0F294A] bg-white p-3.5 space-y-2 break-inside-avoid">
                <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                  <div className="min-w-0">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-700">Pemkab Sumedang · Kec. {districtName}</div>
                    <div className="text-xs font-extrabold text-[#0F294A] truncate">{a.assetName}</div>
                  </div>
                  <span className="font-mono text-[10px] font-bold text-[#0F294A] shrink-0">{a.kibType}</span>
                </div>
                <div className="flex items-center gap-3">
                  <QrCodeSvg value={`BMD:${a.barcodeValue}|${a.assetCode}|${a.assetName}`} size={66} className="border-slate-200 rounded shrink-0" />
                  <div className="min-w-0 flex-1 space-y-1 text-[10px] text-slate-600">
                    <div className="font-mono font-bold text-slate-900 truncate">{a.assetCode}</div>
                    <div>Reg: <span className="font-mono">{a.registerNo}</span> · Thn: <span className="font-mono">{a.yearAcquired}</span></div>
                    <div className="truncate">Lokasi: {a.roomLocation}</div>
                  </div>
                </div>
                <div className="pt-1 border-t border-slate-100">
                  <Barcode128Svg value={a.barcodeValue} height={32} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CRUD Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 no-print" onClick={() => setModalOpen(false)}>
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0F294A]">
                {editing ? 'Edit Aset Kecamatan' : 'Tambah Aset / Inventaris Kecamatan (KIB A–F)'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Jenis KIB *</label>
                <select value={form.kibType} onChange={(e) => setForm({ ...form, kibType: e.target.value as KibType })} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  {KIB_TYPES.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kode Barang *</label>
                <input required value={form.assetCode} onChange={(e) => setForm({ ...form, assetCode: e.target.value })} placeholder="1.3.2.05.01.05.002" className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nomor Register</label>
                <input value={form.registerNo} onChange={(e) => setForm({ ...form, registerNo: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Nama Barang / Aset *</label>
                <input required value={form.assetName} onChange={(e) => setForm({ ...form, assetName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kode Referensi SIPADES</label>
                <input value={form.sipadesRefCode} onChange={(e) => setForm({ ...form, sipadesRefCode: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Merk / Type</label>
                <input value={form.brandType} onChange={(e) => setForm({ ...form, brandType: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Bahan / Konstruksi</label>
                <input value={form.material} onChange={(e) => setForm({ ...form, material: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tahun Perolehan</label>
                <input type="number" value={form.yearAcquired} onChange={(e) => setForm({ ...form, yearAcquired: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nilai Perolehan (Rp)</label>
                <input type="number" value={form.acquisitionValue} onChange={(e) => setForm({ ...form, acquisitionValue: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nilai Buku (Rp)</label>
                <input type="number" value={form.bookValue} onChange={(e) => setForm({ ...form, bookValue: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kondisi</label>
                <select value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value as typeof form.condition })} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="Baik">Baik</option>
                  <option value="Kurang Baik">Kurang Baik</option>
                  <option value="Rusak Berat">Rusak Berat</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Luas / Panjang / Ukuran</label>
                <input value={form.areaOrLength} onChange={(e) => setForm({ ...form, areaOrLength: e.target.value })} placeholder="mis: 2450 m2" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">No. Sertifikat / IMB</label>
                <input value={form.certificateNo} onChange={(e) => setForm({ ...form, certificateNo: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Ruangan / Lokasi</label>
                <input value={form.roomLocation} onChange={(e) => setForm({ ...form, roomLocation: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Penanggung Jawab / Pengguna</label>
                <input value={form.responsiblePerson} onChange={(e) => setForm({ ...form, responsiblePerson: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Asal Usul</label>
                <input value={form.originSource} onChange={(e) => setForm({ ...form, originSource: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            </div>

            {isImmovableKib(form.kibType) && (
              <KeylessMapPicker
                latitude={form.latitude}
                longitude={form.longitude}
                defaultCenter={mapCenter}
                label="Geotag Lokasi Aset Tidak Bergerak (KIB A/C/D/F)"
                heightClass="h-[220px]"
                onChange={(lat, lng) => setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }))}
              />
            )}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer">Batal</button>
              <button type="submit" disabled={saving} className="rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer">
                {saving ? 'Menyimpan...' : 'Simpan Aset'}
              </button>
            </div>
          </form>
        </div>
      )}

      <SpreadsheetImportModal
        open={importOpen}
        title="Impor Data Aset SIPADES / KIB A–F"
        description="Mendukung file Excel/CSV hasil ekspor SIPADES 3.0 maupun template resmi KIB A–F."
        onClose={() => setImportOpen(false)}
        onDownloadTemplate={downloadSipadesAssetTemplate}
        parseRows={parseSipadesAssetRows}
        previewColumns={[
          { header: 'KIB', getValue: (r) => r.kibType },
          { header: 'Kode Barang', getValue: (r) => r.assetCode },
          { header: 'Nama Barang', getValue: (r) => r.assetName },
          { header: 'Tahun', getValue: (r) => String(r.yearAcquired) },
          { header: 'Nilai Perolehan', getValue: (r) => formatRupiah(r.acquisitionValue) },
        ]}
        onCommit={async (rows) => {
          const res = await authFetch('/api/admin/district-assets/import-sipades', {
            method: 'POST',
            body: JSON.stringify({ rows }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Gagal mengimpor data SIPADES.');
          onNotify('success', data.message);
          await loadAssets();
          return data;
        }}
      />
    </div>
  );
}
