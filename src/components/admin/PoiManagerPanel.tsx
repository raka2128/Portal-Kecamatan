import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import type { MapPoi, PoiCategory, Village } from '../../shared/types.ts';
import { authFetch } from '../../lib/api.ts';
import { KeylessMapPicker } from '../KeylessMapPicker.tsx';
import { createKeylessTileLayers } from '../mapTiles.ts';
import { POI_ICON_OPTIONS, buildPoiMarkerHtml } from '../poiIcons.ts';

interface PoiManagerPanelProps {
  villages: Village[];
  mapCenter: [number, number];
  onRefreshPortal?: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const CAT_COLORS = [
  '#0F294A',
  '#059669',
  '#2563EB',
  '#D97706',
  '#DC2626',
  '#7C3AED',
  '#0D9488',
  '#DB2777',
  '#4F46E5',
  '#475569',
];

export function PoiManagerPanel({
  villages,
  mapCenter,
  onNotify,
}: PoiManagerPanelProps) {
  const [categories, setCategories] = useState<PoiCategory[]>([]);
  const [pois, setPois] = useState<MapPoi[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCat, setFilterCat] = useState<string>('all');

  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState('map-pin');
  const [catColor, setCatColor] = useState('#0F294A');
  const [addingCat, setAddingCat] = useState(false);

  const [poiModalOpen, setPoiModalOpen] = useState(false);
  const [editingPoi, setEditingPoi] = useState<MapPoi | null>(null);
  const [savingPoi, setSavingPoi] = useState(false);
  const [poiForm, setPoiForm] = useState({
    name: '',
    categoryId: 0,
    villageId: '' as string,
    lat: mapCenter[0],
    lng: mapCenter[1],
    address: '',
    description: '',
    isPublished: true,
  });

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/pois');
      const json = await res.json();
      if (res.ok) {
        setCategories(json.categories ?? []);
        setPois(json.pois ?? []);
      }
    } catch {
      onNotify('error', 'Gagal memuat data titik lokasi (POI).');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, { center: mapCenter, zoom: 13 });
    const { defaultLayer, baseMaps } = createKeylessTileLayers();
    defaultLayer.addTo(map);
    L.control.layers(baseMaps, undefined, { position: 'topright' }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 150);
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, [mapCenter]);

  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;
    group.clearLayers();
    const list = filterCat === 'all' ? pois : pois.filter((p) => String(p.categoryId) === filterCat);
    const catMap = new Map(categories.map((c) => [c.id, c]));

    list.forEach((p) => {
      const cat = catMap.get(p.categoryId);
      const color = p.categoryColor || cat?.color || '#0F294A';
      const iconKey = p.categoryIconKey || cat?.iconKey || 'map-pin';
      const marker = L.marker([p.latitude, p.longitude], {
        icon: L.divIcon({
          className: 'poi-admin-marker',
          html: buildPoiMarkerHtml(color, iconKey),
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        }),
      });
      marker.bindPopup(
        `<div style="font-family:'Plus Jakarta Sans',sans-serif;font-size:12px">
          <strong style="color:${color}">${cat?.name ?? 'Lokasi'}</strong>
          <div style="font-size:13px;font-weight:700;color:#0F294A">${p.name}</div>
          ${p.address ? `<div>${p.address}</div>` : ''}
        </div>`,
      );
      marker.addTo(group);
    });
  }, [pois, categories, filterCat]);

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setAddingCat(true);
    try {
      const res = await authFetch('/api/admin/poi-categories', {
        method: 'POST',
        body: JSON.stringify({ name: catName.trim(), iconKey: catIcon, color: catColor }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menambah kategori.');
      setCatName('');
      onNotify('success', 'Kategori lokasi berhasil ditambahkan.');
      await loadData();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menambah kategori.');
    } finally {
      setAddingCat(false);
    }
  };

  const handleDeleteCategory = async (id: number, name: string) => {
    try {
      const res = await authFetch(`/api/admin/poi-categories/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menghapus kategori.');
      onNotify('success', `Kategori "${name}" dihapus.`);
      await loadData();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus kategori.');
    }
  };

  const openCreatePoi = () => {
    setEditingPoi(null);
    setPoiForm({
      name: '',
      categoryId: categories[0]?.id ?? 0,
      villageId: '',
      lat: mapCenter[0],
      lng: mapCenter[1],
      address: '',
      description: '',
      isPublished: true,
    });
    setPoiModalOpen(true);
  };

  const openEditPoi = (p: MapPoi) => {
    setEditingPoi(p);
    setPoiForm({
      name: p.name,
      categoryId: p.categoryId,
      villageId: p.villageId ? String(p.villageId) : '',
      lat: p.latitude,
      lng: p.longitude,
      address: p.address || '',
      description: p.description || '',
      isPublished: p.isPublished,
    });
    setPoiModalOpen(true);
  };

  const handleSavePoi = async (e: FormEvent) => {
    e.preventDefault();
    setSavingPoi(true);
    try {
      const res = await authFetch(
        editingPoi ? `/api/admin/pois/${editingPoi.id}` : '/api/admin/pois',
        {
          method: editingPoi ? 'PUT' : 'POST',
          body: JSON.stringify({
            name: poiForm.name,
            categoryId: Number(poiForm.categoryId),
            villageId: poiForm.villageId ? Number(poiForm.villageId) : null,
            latitude: Number(poiForm.lat),
            longitude: Number(poiForm.lng),
            address: poiForm.address,
            description: poiForm.description,
            isPublished: poiForm.isPublished,
          }),
        },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan titik lokasi.');
      setPoiModalOpen(false);
      onNotify('success', editingPoi ? 'Titik lokasi diperbarui.' : 'Titik lokasi ditambahkan.');
      await loadData();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan titik lokasi.');
    } finally {
      setSavingPoi(false);
    }
  };

  const handleDeletePoi = async (id: number) => {
    try {
      const res = await authFetch(`/api/admin/pois/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus titik lokasi.');
      onNotify('success', 'Titik lokasi dihapus.');
      await loadData();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus.');
    }
  };

  const filteredPois = filterCat === 'all' ? pois : pois.filter((p) => String(p.categoryId) === filterCat);

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
        <div>
          <h3 className="text-base font-bold text-[#0F294A] flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-600" />
            Pemetaan Titik Lokasi (POI) &amp; Kategori
          </h3>
          <p className="text-xs text-slate-500">
            Tambahkan tempat wisata, ibadah, pasar, sekolah, pesantren, bengkel, UMKM, pabrik, kantor dinas, dan kategori kustom.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreatePoi}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tambah Titik Lokasi
        </button>
      </div>

      {/* Map + Category Manager */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0F294A]">Pratinjau Titik Lokasi ({filteredPois.length})</span>
              <select
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
              >
                <option value="all">Semua Kategori ({categories.length})</option>
                {categories.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div ref={mapContainerRef} className="w-full h-[380px] z-0" />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Nama Lokasi</th>
                    <th className="px-4 py-2.5 font-semibold">Kategori</th>
                    <th className="px-4 py-2.5 font-semibold">Koordinat</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-slate-500">Memuat...</td>
                    </tr>
                  ) : filteredPois.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-slate-500">Belum ada titik lokasi pada filter ini.</td>
                    </tr>
                  ) : (
                    filteredPois.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-[#0F294A]">{p.name}</div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[240px]">{p.address || '-'}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: p.categoryColor || '#0F294A' }}
                            />
                            {p.categoryName || '-'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600 tabular-nums">
                          {p.latitude.toFixed(5)}, {p.longitude.toFixed(5)}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={p.isPublished ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                            {p.isPublished ? 'Publik' : 'Draft'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <button type="button" onClick={() => openEditPoi(p)} className="p-1.5 text-slate-600 hover:text-[#0F294A] cursor-pointer">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => handleDeletePoi(p.id)} className="p-1.5 text-rose-600 hover:text-rose-800 cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Category Manager Sidebar */}
        <div className="xl:col-span-4 space-y-4">
          <form onSubmit={handleAddCategory} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F294A]">
              <Tag className="w-4 h-4 text-emerald-600" />
              Tambah Kategori Baru
            </div>
            <input
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Contoh: SPBU / Puskesmas / Hotel"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={catIcon}
                onChange={(e) => setCatIcon(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
              >
                {POI_ICON_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>{opt.label}</option>
                ))}
              </select>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={catColor}
                  onChange={(e) => setCatColor(e.target.value)}
                  className="w-9 h-8 rounded border border-slate-300 bg-white p-0.5 cursor-pointer"
                />
                <span className="font-mono text-[11px] text-slate-500">{catColor}</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CAT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-5 h-5 rounded-full cursor-pointer border ${catColor === c ? 'ring-2 ring-offset-1 ring-[#0F294A]' : 'border-white'}`}
                />
              ))}
            </div>
            <button
              type="submit"
              disabled={addingCat}
              className="w-full rounded-lg bg-[#0F294A] py-2 text-xs font-semibold text-white hover:bg-[#193F6F] disabled:opacity-60 cursor-pointer"
            >
              {addingCat ? 'Menambah...' : 'Simpan Kategori'}
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-100 text-xs font-bold text-[#0F294A]">
              Daftar Kategori ({categories.length})
            </div>
            <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100">
              {categories.map((c) => (
                <div key={c.id} className="px-4 py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: c.color }}
                    />
                    <span className="font-medium text-slate-800 truncate">{c.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(c.id, c.name)}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Hapus kategori"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Add/Edit POI Modal */}
      {poiModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setPoiModalOpen(false)}>
          <form
            onSubmit={handleSavePoi}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0F294A]">
                {editingPoi ? 'Edit Titik Lokasi (POI)' : 'Tambah Titik Lokasi Baru'}
              </h3>
              <button type="button" onClick={() => setPoiModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Nama Lokasi / Fasilitas *</label>
                <input
                  required
                  value={poiForm.name}
                  onChange={(e) => setPoiForm({ ...poiForm, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kategori *</label>
                <select
                  required
                  value={poiForm.categoryId}
                  onChange={(e) => setPoiForm({ ...poiForm, categoryId: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Desa / Kelurahan (Opsional)</label>
                <select
                  value={poiForm.villageId}
                  onChange={(e) => setPoiForm({ ...poiForm, villageId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="">-- Umum / Kecamatan --</option>
                  {villages.map((v) => (
                    <option key={v.id} value={String(v.id)}>{v.statusType} {v.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Alamat Lokasi</label>
                <input
                  value={poiForm.address}
                  onChange={(e) => setPoiForm({ ...poiForm, address: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Keterangan / Deskripsi Singkat</label>
                <textarea
                  rows={2}
                  value={poiForm.description}
                  onChange={(e) => setPoiForm({ ...poiForm, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            <KeylessMapPicker
              latitude={poiForm.lat}
              longitude={poiForm.lng}
              defaultCenter={mapCenter}
              label="Klik peta untuk menentukan titik koordinat lokasi"
              heightClass="h-[220px]"
              onChange={(lat, lng) => setPoiForm((prev) => ({ ...prev, lat, lng }))}
            />

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={poiForm.isPublished}
                onChange={(e) => setPoiForm({ ...poiForm, isPublished: e.target.checked })}
                className="accent-[#0F294A]"
              />
              Tampilkan titik ini di Peta Interaktif Portal Publik
            </label>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" onClick={() => setPoiModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer">
                Batal
              </button>
              <button type="submit" disabled={savingPoi} className="rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193F6F] disabled:opacity-60 cursor-pointer">
                {savingPoi ? 'Menyimpan...' : 'Simpan Titik Lokasi'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
