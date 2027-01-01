import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AdminDashboardData, ExternalLink as ExternalLinkItem, GalleryItem } from '../../shared/types.ts';
import { authFetch, uploadServerFile } from '../../lib/api.ts';
import { safeImageUrl, sanitizeExternalUrl } from '../../shared/format.ts';

interface CmsGalleryPanelProps {
  data: AdminDashboardData;
  onRefreshParent: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const LINK_CATEGORIES = [
  'Pemerintah Kabupaten',
  'Layanan Digital',
  'Kanal Pengaduan',
  'Transparansi',
  'Provinsi & Nasional',
] as const;

export function CmsGalleryPanel({
  data,
  onRefreshParent,
  onNotify,
}: CmsGalleryPanelProps) {
  const { profile } = data;
  const [subTab, setSubTab] = useState<'gallery' | 'banner' | 'links'>('gallery');

  // --- Gallery state ---
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loadingGallery, setLoadingGallery] = useState(true);
  const [mediaFilter, setMediaFilter] = useState<'all' | 'foto' | 'infografis'>('all');
  const [galleryModal, setGalleryModal] = useState(false);
  const [editingItem, setEditingItem] = useState<GalleryItem | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [savingMedia, setSavingMedia] = useState(false);
  const [mediaForm, setMediaForm] = useState({
    mediaType: 'foto' as 'foto' | 'infografis',
    title: '',
    album: 'Kegiatan Kecamatan',
    description: '',
    imageUrl: '',
    eventDate: new Date().toISOString().slice(0, 10),
    sortOrder: '0',
    isPublished: true,
  });

  // --- External links state ---
  const [links, setLinks] = useState<ExternalLinkItem[]>([]);
  const [loadingLinks, setLoadingLinks] = useState(true);
  const [linkModal, setLinkModal] = useState(false);
  const [editingLink, setEditingLink] = useState<ExternalLinkItem | null>(null);
  const [savingLink, setSavingLink] = useState(false);
  const [linkForm, setLinkForm] = useState({
    title: '',
    category: 'Pemerintah Kabupaten' as (typeof LINK_CATEGORIES)[number],
    url: 'https://',
    description: '',
    sortOrder: '0',
    isActive: true,
  });

  // --- Hero Banner state (synced with district_profile) ---
  const [heroForm, setHeroForm] = useState({
    heroKicker: profile.heroKicker || '',
    heroTitle: profile.heroTitle || '',
    heroSubtitle: profile.heroSubtitle || '',
    heroImageUrl: profile.heroImageUrl || '',
    heroPrimaryCtaLabel: profile.heroPrimaryCtaLabel || 'Jelajahi Peta Wilayah',
    heroPrimaryCtaUrl: profile.heroPrimaryCtaUrl || '#peta',
    heroSecondaryCtaLabel: profile.heroSecondaryCtaLabel || 'Transparansi Anggaran',
    heroSecondaryCtaUrl: profile.heroSecondaryCtaUrl || '/transparansi-anggaran',
    heroOverlayOpacity: String(profile.heroOverlayOpacity ?? 55),
  });
  const [uploadingHero, setUploadingHero] = useState(false);
  const [savingHero, setSavingHero] = useState(false);

  const loadGallery = useCallback(async () => {
    setLoadingGallery(true);
    try {
      const res = await authFetch('/api/admin/gallery');
      const json = await res.json();
      if (res.ok) setItems(json.items ?? []);
    } catch {
      onNotify('error', 'Gagal memuat galeri.');
    } finally {
      setLoadingGallery(false);
    }
  }, [onNotify]);

  const loadLinks = useCallback(async () => {
    setLoadingLinks(true);
    try {
      const res = await authFetch('/api/admin/external-links');
      const json = await res.json();
      if (res.ok) setLinks(json.links ?? []);
    } catch {
      onNotify('error', 'Gagal memuat tautan eksternal.');
    } finally {
      setLoadingLinks(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadGallery();
    void loadLinks();
  }, [loadGallery, loadLinks]);

  const handleUploadMedia = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia(true);
    try {
      const up = await uploadServerFile('/api/admin/upload/image', file);
      setMediaForm((prev) => ({ ...prev, imageUrl: up.url }));
      onNotify('success', 'Gambar berhasil diunggah.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal unggah gambar.');
    } finally {
      setUploadingMedia(false);
      e.target.value = '';
    }
  };

  const handleSaveMedia = async (e: FormEvent) => {
    e.preventDefault();
    if (!mediaForm.imageUrl.trim()) {
      onNotify('error', 'Unggah gambar atau isi URL gambar terlebih dahulu.');
      return;
    }
    setSavingMedia(true);
    try {
      const payload = {
        ...mediaForm,
        sortOrder: Number(mediaForm.sortOrder) || 0,
      };
      const res = await authFetch(
        editingItem ? `/api/admin/gallery/${editingItem.id}` : '/api/admin/gallery',
        { method: editingItem ? 'PUT' : 'POST', body: JSON.stringify(payload) },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan item galeri.');
      setGalleryModal(false);
      onNotify('success', json.message || 'Item galeri disimpan.');
      await loadGallery();
      await onRefreshParent();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setSavingMedia(false);
    }
  };

  const handleDeleteMedia = async (id: number) => {
    try {
      const res = await authFetch(`/api/admin/gallery/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus item galeri.');
      onNotify('success', 'Item galeri dihapus.');
      await loadGallery();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus.');
    }
  };

  const handleUploadHero = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingHero(true);
    try {
      const up = await uploadServerFile('/api/admin/upload/image', file);
      setHeroForm((prev) => ({ ...prev, heroImageUrl: up.url }));
      onNotify('success', 'Gambar banner hero berhasil diunggah.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal unggah banner.');
    } finally {
      setUploadingHero(false);
      e.target.value = '';
    }
  };

  const handleSaveHero = async (e: FormEvent) => {
    e.preventDefault();
    setSavingHero(true);
    try {
      const res = await authFetch('/api/admin/profile', {
        method: 'PUT',
        body: JSON.stringify({
          districtCode: profile.districtCode,
          districtName: profile.districtName,
          regencyName: profile.regencyName,
          provinceName: profile.provinceName,
          letterheadLine1: profile.letterheadLine1,
          letterheadLine2: profile.letterheadLine2,
          address: profile.address,
          postalCode: profile.postalCode,
          phone: profile.phone,
          email: profile.email,
          website: profile.website,
          serviceHours: profile.serviceHours,
          tagline: profile.tagline,
          vision: profile.vision,
          mission: profile.mission,
          logoUrl: profile.logoUrl,
          mapCenterLat: profile.mapCenterLat,
          mapCenterLng: profile.mapCenterLng,
          historyText: profile.historyText || '',
          boundaryNorth: profile.boundaryNorth || '',
          boundarySouth: profile.boundarySouth || '',
          boundaryEast: profile.boundaryEast || '',
          boundaryWest: profile.boundaryWest || '',
          totalAreaKm2: profile.totalAreaKm2 ?? null,
          heroKicker: heroForm.heroKicker,
          heroTitle: heroForm.heroTitle,
          heroSubtitle: heroForm.heroSubtitle,
          heroImageUrl: heroForm.heroImageUrl,
          heroPrimaryCtaLabel: heroForm.heroPrimaryCtaLabel,
          heroPrimaryCtaUrl: heroForm.heroPrimaryCtaUrl,
          heroSecondaryCtaLabel: heroForm.heroSecondaryCtaLabel,
          heroSecondaryCtaUrl: heroForm.heroSecondaryCtaUrl,
          heroOverlayOpacity: Number(heroForm.heroOverlayOpacity) || 55,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memperbarui banner hero.');
      onNotify('success', 'Banner utama portal berhasil diperbarui & disinkronkan.');
      await onRefreshParent();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan banner.');
    } finally {
      setSavingHero(false);
    }
  };

  const handleSaveLink = async (e: FormEvent) => {
    e.preventDefault();
    setSavingLink(true);
    try {
      const payload = { ...linkForm, sortOrder: Number(linkForm.sortOrder) || 0 };
      const res = await authFetch(
        editingLink ? `/api/admin/external-links/${editingLink.id}` : '/api/admin/external-links',
        { method: editingLink ? 'PUT' : 'POST', body: JSON.stringify(payload) },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan tautan.');
      setLinkModal(false);
      onNotify('success', json.message || 'Tautan layanan disimpan.');
      await loadLinks();
      await onRefreshParent();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan tautan.');
    } finally {
      setSavingLink(false);
    }
  };

  const handleDeleteLink = async (id: number) => {
    try {
      const res = await authFetch(`/api/admin/external-links/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus tautan.');
      onNotify('success', 'Tautan eksternal dihapus.');
      await loadLinks();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus.');
    }
  };

  const filteredGallery =
    mediaFilter === 'all' ? items : items.filter((i) => i.mediaType === mediaFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-xl p-5">
        <div>
          <h2 className="text-lg font-bold text-[#0F294A] flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-emerald-600" />
            Galeri, Infografis, Banner &amp; Tautan Eksternal
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola banner utama portal, dokumentasi foto kegiatan, infografis layanan, dan tautan resmi Pemkab Sumedang.
          </p>
        </div>
        <a
          href="/galeri"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ExternalLink className="w-3.5 h-3.5" /> Lihat Halaman Galeri
        </a>
      </div>

      <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
        {[
          { id: 'gallery' as const, label: 'Galeri & Infografis' },
          { id: 'banner' as const, label: 'Banner Utama Hero' },
          { id: 'links' as const, label: 'Tautan Layanan Eksternal' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              subTab === t.id ? 'bg-[#0F294A] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB: GALERI & INFOGRAFIS */}
      {subTab === 'gallery' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-xs">
              {(['all', 'foto', 'infografis'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMediaFilter(m)}
                  className={`rounded-md px-3 py-1.5 font-semibold cursor-pointer ${
                    mediaFilter === m ? 'bg-white text-[#0F294A] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {m === 'all' ? 'Semua' : m === 'foto' ? 'Foto Kegiatan' : 'Infografis'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setMediaForm({
                  mediaType: 'foto',
                  title: '',
                  album: 'Kegiatan Kecamatan',
                  description: '',
                  imageUrl: '',
                  eventDate: new Date().toISOString().slice(0, 10),
                  sortOrder: String(items.length + 1),
                  isPublished: true,
                });
                setGalleryModal(true);
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857] cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Tambah Media
            </button>
          </div>

          {loadingGallery ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
              Memuat galeri...
            </div>
          ) : filteredGallery.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
              Belum ada foto atau infografis pada filter ini.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredGallery.map((g) => (
                <div key={g.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                  <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                    {safeImageUrl(g.imageUrl) ? (
                      <img
                        src={safeImageUrl(g.imageUrl)}
                        alt={g.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                        Pratinjau tidak tersedia
                      </div>
                    )}
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-[11px] text-slate-500">
                        {g.mediaType === 'infografis' ? 'Infografis' : 'Foto Kegiatan'} · {g.album} · <span className="font-mono">{g.eventDate || '-'}</span>
                      </div>
                      <h4 className="mt-1 text-sm font-bold text-[#0F294A] line-clamp-2">{g.title}</h4>
                      {g.description && (
                        <p className="mt-1 text-xs text-slate-600 line-clamp-2">{g.description}</p>
                      )}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                      <span className={g.isPublished ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                        {g.isPublished ? 'Terpublikasi' : 'Draft'}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(g);
                            setMediaForm({
                              mediaType: g.mediaType === 'infografis' ? 'infografis' : 'foto',
                              title: g.title,
                              album: g.album,
                              description: g.description,
                              imageUrl: g.imageUrl,
                              eventDate: g.eventDate,
                              sortOrder: String(g.sortOrder),
                              isPublished: g.isPublished,
                            });
                            setGalleryModal(true);
                          }}
                          className="p-1.5 text-slate-600 hover:text-[#0F294A] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteMedia(g.id)}
                          className="p-1.5 text-rose-600 hover:text-rose-800 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: BANNER UTAMA HERO */}
      {subTab === 'banner' && (
        <form onSubmit={handleSaveHero} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 text-xs">
          <div className="rounded-xl overflow-hidden border border-slate-200 relative h-52 bg-slate-900">
            {safeImageUrl(heroForm.heroImageUrl) && (
              <img
                src={safeImageUrl(heroForm.heroImageUrl)}
                alt="Pratinjau banner hero"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            )}
            <div
              className="absolute inset-0 bg-[#0F294A] flex flex-col justify-end p-5 text-white"
              style={{ opacity: Math.min(0.9, Math.max(0.15, (Number(heroForm.heroOverlayOpacity) || 55) / 100)) }}
            />
            <div className="absolute inset-0 flex flex-col justify-end p-5 text-white">
              <div className="text-[11px] opacity-90">{heroForm.heroKicker || 'Pemerintah Kabupaten Sumedang'}</div>
              <div className="text-lg font-bold leading-tight mt-0.5">{heroForm.heroTitle || 'Portal Pemerintahan Kecamatan'}</div>
              <div className="text-xs opacity-85 line-clamp-2 max-w-xl mt-1">{heroForm.heroSubtitle}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Gambar Banner Utama</label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={heroForm.heroImageUrl}
                  onChange={(e) => setHeroForm({ ...heroForm, heroImageUrl: e.target.value })}
                  className="flex-1 min-w-0 w-full sm:min-w-[220px] rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
                <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-2 font-semibold text-white cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" /> {uploadingHero ? 'Mengunggah...' : 'Unggah Gambar'}
                  <input type="file" accept="image/*" onChange={handleUploadHero} className="hidden" />
                </label>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Teks Pengantar Atas (Kicker)</label>
              <input value={heroForm.heroKicker} onChange={(e) => setHeroForm({ ...heroForm, heroKicker: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Judul Utama Banner</label>
              <input value={heroForm.heroTitle} onChange={(e) => setHeroForm({ ...heroForm, heroTitle: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Subjudul / Deskripsi Singkat</label>
              <textarea rows={2} value={heroForm.heroSubtitle} onChange={(e) => setHeroForm({ ...heroForm, heroSubtitle: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Label Tombol Utama</label>
              <input value={heroForm.heroPrimaryCtaLabel} onChange={(e) => setHeroForm({ ...heroForm, heroPrimaryCtaLabel: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tautan Tombol Utama</label>
              <input value={heroForm.heroPrimaryCtaUrl} onChange={(e) => setHeroForm({ ...heroForm, heroPrimaryCtaUrl: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Label Tombol Sekunder</label>
              <input value={heroForm.heroSecondaryCtaLabel} onChange={(e) => setHeroForm({ ...heroForm, heroSecondaryCtaLabel: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tautan Tombol Sekunder</label>
              <input value={heroForm.heroSecondaryCtaUrl} onChange={(e) => setHeroForm({ ...heroForm, heroSecondaryCtaUrl: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Kepekatan Lapisan Gelap Banner: <span className="font-mono">{heroForm.heroOverlayOpacity}%</span>
              </label>
              <input
                type="range"
                min={20}
                max={85}
                value={heroForm.heroOverlayOpacity}
                onChange={(e) => setHeroForm({ ...heroForm, heroOverlayOpacity: e.target.value })}
                className="w-full accent-[#0F294A]"
              />
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button type="submit" disabled={savingHero} className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-5 py-2 font-semibold text-white hover:bg-[#047857] disabled:opacity-60 cursor-pointer">
              <Save className="w-4 h-4" /> {savingHero ? 'Menyimpan...' : 'Simpan Banner Utama'}
            </button>
          </div>
        </form>
      )}

      {/* TAB: TAUTAN EKSTERNAL */}
      {subTab === 'links' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setEditingLink(null);
                setLinkForm({
                  title: '',
                  category: 'Pemerintah Kabupaten',
                  url: 'https://',
                  description: '',
                  sortOrder: String(links.length + 1),
                  isActive: true,
                });
                setLinkModal(true);
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857] cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Tambah Tautan
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Nama Layanan &amp; Deskripsi</th>
                    <th className="px-4 py-3 font-semibold">Kategori</th>
                    <th className="px-4 py-3 font-semibold">URL Tujuan</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingLinks ? (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Memuat tautan layanan...</td></tr>
                  ) : links.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Belum ada tautan layanan eksternal.</td></tr>
                  ) : (
                    links.map((lk) => (
                      <tr key={lk.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 align-top">
                          <div className="font-semibold text-[#0F294A]">{lk.title}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{lk.description || '-'}</div>
                        </td>
                        <td className="px-4 py-3 align-top text-slate-600 whitespace-nowrap">{lk.category}</td>
                        <td className="px-4 py-3 align-top">
                          <a
                            href={sanitizeExternalUrl(lk.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[11px] text-blue-700 hover:underline"
                          >
                            <Link2 className="w-3 h-3" /> {lk.url}
                          </a>
                        </td>
                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <span className={lk.isActive ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                            {lk.isActive ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLink(lk);
                              setLinkForm({
                                title: lk.title,
                                category: (LINK_CATEGORIES.includes(lk.category as (typeof LINK_CATEGORIES)[number])
                                  ? lk.category
                                  : 'Pemerintah Kabupaten') as (typeof LINK_CATEGORIES)[number],
                                url: lk.url,
                                description: lk.description,
                                sortOrder: String(lk.sortOrder),
                                isActive: lk.isActive,
                              });
                              setLinkModal(true);
                            }}
                            className="p-1.5 text-slate-600 hover:text-[#0F294A] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteLink(lk.id)}
                            className="p-1.5 text-rose-600 hover:text-rose-800 cursor-pointer"
                          >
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
      )}

      {/* Gallery Modal */}
      {galleryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setGalleryModal(false)}>
          <form
            onSubmit={handleSaveMedia}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0F294A]">
                {editingItem ? 'Ubah Media Galeri' : 'Tambah Foto / Infografis'}
              </h3>
              <button type="button" onClick={() => setGalleryModal(false)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Judul *</label>
                <input required value={mediaForm.title} onChange={(e) => setMediaForm({ ...mediaForm, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Jenis Media</label>
                <select value={mediaForm.mediaType} onChange={(e) => setMediaForm({ ...mediaForm, mediaType: e.target.value as 'foto' | 'infografis' })} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="foto">Foto Kegiatan</option>
                  <option value="infografis">Infografis</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Album / Kelompok</label>
                <input value={mediaForm.album} onChange={(e) => setMediaForm({ ...mediaForm, album: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tanggal Kegiatan</label>
                <input type="date" value={mediaForm.eventDate} onChange={(e) => setMediaForm({ ...mediaForm, eventDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Urutan Tampil</label>
                <input type="number" value={mediaForm.sortOrder} onChange={(e) => setMediaForm({ ...mediaForm, sortOrder: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div className="sm:col-span-2 space-y-2">
                <label className="block font-semibold text-slate-700">Gambar (Unggah atau URL) *</label>
                <div className="flex flex-wrap items-center gap-2">
                  <input value={mediaForm.imageUrl} onChange={(e) => setMediaForm({ ...mediaForm, imageUrl: e.target.value })} placeholder="https://... atau unggah" className="flex-1 min-w-0 w-full sm:min-w-[200px] rounded-lg border border-slate-300 px-3 py-2 font-mono" />
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-3 py-2 font-semibold text-white cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" /> {uploadingMedia ? 'Mengunggah...' : 'Unggah'}
                    <input type="file" accept="image/*" onChange={handleUploadMedia} className="hidden" />
                  </label>
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Keterangan</label>
                <textarea rows={2} value={mediaForm.description} onChange={(e) => setMediaForm({ ...mediaForm, description: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 font-medium text-slate-700">
              <input type="checkbox" checked={mediaForm.isPublished} onChange={(e) => setMediaForm({ ...mediaForm, isPublished: e.target.checked })} className="accent-[#0F294A]" />
              Tampilkan di halaman /galeri
            </label>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" onClick={() => setGalleryModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold cursor-pointer">Batal</button>
              <button type="submit" disabled={savingMedia || uploadingMedia} className="rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white cursor-pointer">{savingMedia ? 'Menyimpan...' : 'Simpan'}</button>
            </div>
          </form>
        </div>
      )}

      {/* External Link Modal */}
      {linkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setLinkModal(false)}>
          <form
            onSubmit={handleSaveLink}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0F294A]">
                {editingLink ? 'Ubah Tautan Layanan' : 'Tambah Tautan Layanan Eksternal'}
              </h3>
              <button type="button" onClick={() => setLinkModal(false)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Portal / Layanan *</label>
                <input required value={linkForm.title} onChange={(e) => setLinkForm({ ...linkForm, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kategori</label>
                  <select value={linkForm.category} onChange={(e) => setLinkForm({ ...linkForm, category: e.target.value as (typeof LINK_CATEGORIES)[number] })} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                    {LINK_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Urutan</label>
                  <input type="number" value={linkForm.sortOrder} onChange={(e) => setLinkForm({ ...linkForm, sortOrder: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">URL Tujuan *</label>
                <input required type="url" value={linkForm.url} onChange={(e) => setLinkForm({ ...linkForm, url: e.target.value })} placeholder="https://sumedangkab.go.id" className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Deskripsi Singkat</label>
                <textarea rows={2} value={linkForm.description} onChange={(e) => setLinkForm({ ...linkForm, description: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <label className="inline-flex items-center gap-2 font-medium text-slate-700">
                <input type="checkbox" checked={linkForm.isActive} onChange={(e) => setLinkForm({ ...linkForm, isActive: e.target.checked })} className="accent-[#0F294A]" />
                Tampilkan aktif di portal publik
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" onClick={() => setLinkModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold cursor-pointer">Batal</button>
              <button type="submit" disabled={savingLink} className="rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white cursor-pointer">{savingLink ? 'Menyimpan...' : 'Simpan Tautan'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
