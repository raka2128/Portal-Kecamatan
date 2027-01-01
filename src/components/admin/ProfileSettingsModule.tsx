import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CheckCircle2,
  Edit3,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AdminDashboardData, DistrictOfficial } from '../../shared/types.ts';
import { authFetch, uploadServerFile } from '../../lib/api.ts';
import { safeImageUrl } from '../../shared/format.ts';
import { DistrictEmblem } from '../DistrictEmblem.tsx';
import { OfficialsOrgChart } from '../OfficialsOrgChart.tsx';

interface ProfileSettingsModuleProps {
  data: AdminDashboardData;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error', text: string) => void;
}

const DEFAULT_EMBLEM = '/src/assets/images/emblem_sumedang_utara_1798724194006.jpg';

const EMPTY_OFFICIAL = {
  fullName: '',
  position: '',
  nip: '',
  rankGrade: '',
  section: 'Seksi Pemerintahan',
  roleKey: 'kasi_pem',
  orgUnitKey: 'seksi' as 'camat' | 'sekmat' | 'subbag' | 'seksi' | 'fungsional',
  parentRoleKey: 'camat',
  photoUrl: '',
  phone: '',
  sortOrder: 8,
  isPrimarySigner: false,
  isActive: true,
};

export function ProfileSettingsModule({
  data,
  onRefresh,
  onToast,
}: ProfileSettingsModuleProps) {
  const { profile, officials } = data;
  const [subTab, setSubTab] = useState<'profile' | 'hero' | 'history' | 'officials' | 'orgchart'>('profile');

  const [form, setForm] = useState({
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
    mapCenterLat: String(profile.mapCenterLat),
    mapCenterLng: String(profile.mapCenterLng),
    heroKicker: profile.heroKicker || 'Portal Resmi Pemerintahan Wilayah',
    heroTitle: profile.heroTitle || 'Selamat Datang di Kecamatan Sumedang Utara',
    heroSubtitle: profile.heroSubtitle || profile.tagline,
    heroImageUrl: profile.heroImageUrl || '/src/assets/images/hero_sumedang_utara_office.jpg',
    heroPrimaryCtaLabel: profile.heroPrimaryCtaLabel || 'Jelajahi Peta Wilayah',
    heroPrimaryCtaUrl: profile.heroPrimaryCtaUrl || '#peta',
    heroSecondaryCtaLabel: profile.heroSecondaryCtaLabel || 'Transparansi DPA-SKPD',
    heroSecondaryCtaUrl: profile.heroSecondaryCtaUrl || '/transparansi-anggaran',
    heroOverlayOpacity: String(profile.heroOverlayOpacity ?? 60),
    historyText: profile.historyText || '',
    boundaryNorth: profile.boundaryNorth || '',
    boundarySouth: profile.boundarySouth || '',
    boundaryEast: profile.boundaryEast || '',
    boundaryWest: profile.boundaryWest || '',
    totalAreaKm2: profile.totalAreaKm2 != null ? String(profile.totalAreaKm2) : '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);

  const [editingOfficial, setEditingOfficial] = useState<DistrictOfficial | null>(null);
  const [showOfficialModal, setShowOfficialModal] = useState(false);
  const [officialForm, setOfficialForm] = useState(EMPTY_OFFICIAL);
  const [savingOfficial, setSavingOfficial] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const handleLogoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('error', 'Harap pilih berkas gambar (PNG, JPG, WebP, atau SVG).');
      return;
    }
    if (file.size > 600 * 1024) {
      onToast('error', 'Ukuran logo maksimal 600 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, logoUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleHeroImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingHero(true);
    try {
      const uploaded = await uploadServerFile('/api/admin/upload/image', file);
      setForm((prev) => ({ ...prev, heroImageUrl: uploaded.url }));
      onToast('success', 'Gambar banner hero berhasil diunggah.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengunggah gambar hero.');
    } finally {
      setUploadingHero(false);
      e.target.value = '';
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authFetch('/api/admin/profile', {
        method: 'PUT',
        body: JSON.stringify({
          ...form,
          mapCenterLat: Number(form.mapCenterLat) || profile.mapCenterLat,
          mapCenterLng: Number(form.mapCenterLng) || profile.mapCenterLng,
          heroOverlayOpacity: Number(form.heroOverlayOpacity) || 60,
          totalAreaKm2: form.totalAreaKm2 ? Number(form.totalAreaKm2) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan profil kecamatan.');
      await onRefresh();
      onToast('success', 'Profil kecamatan berhasil diperbarui dan diterapkan ke seluruh portal.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const openAddOfficial = () => {
    setEditingOfficial(null);
    setOfficialForm({ ...EMPTY_OFFICIAL, sortOrder: officials.length + 1 });
    setShowOfficialModal(true);
  };

  const openEditOfficial = (off: DistrictOfficial) => {
    setEditingOfficial(off);
    setOfficialForm({
      fullName: off.fullName,
      position: off.position,
      nip: off.nip,
      rankGrade: off.rankGrade,
      section: off.section,
      roleKey: off.roleKey,
      orgUnitKey: (['camat', 'sekmat', 'subbag', 'seksi', 'fungsional'].includes(off.orgUnitKey) ? off.orgUnitKey : 'seksi') as 'camat' | 'sekmat' | 'subbag' | 'seksi' | 'fungsional',
      parentRoleKey: off.parentRoleKey || 'camat',
      photoUrl: off.photoUrl || '',
      phone: off.phone,
      sortOrder: off.sortOrder,
      isPrimarySigner: off.isPrimarySigner,
      isActive: off.isActive,
    });
    setShowOfficialModal(true);
  };

  const handleOfficialPhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const uploaded = await uploadServerFile('/api/admin/upload/image', file);
      setOfficialForm((prev) => ({ ...prev, photoUrl: uploaded.url }));
      onToast('success', 'Foto pejabat berhasil diunggah ke server.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSaveOfficial = async (e: FormEvent) => {
    e.preventDefault();
    setSavingOfficial(true);
    try {
      const url = editingOfficial
        ? `/api/admin/officials/${editingOfficial.id}`
        : '/api/admin/officials';
      const method = editingOfficial ? 'PUT' : 'POST';
      const res = await authFetch(url, {
        method,
        body: JSON.stringify({
          ...officialForm,
          sortOrder: Number(officialForm.sortOrder) || 1,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan data pejabat.');
      setShowOfficialModal(false);
      await onRefresh();
      onToast('success', json.message);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan pejabat.');
    } finally {
      setSavingOfficial(false);
    }
  };

  const handleDeleteOfficial = async (id: number, name: string) => {
    try {
      const res = await authFetch(`/api/admin/officials/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menghapus pejabat.');
      await onRefresh();
      onToast('success', `${name} berhasil dihapus dari jajaran.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus pejabat.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#0F294A]">Pengaturan Profil & Jajaran Kecamatan</h2>
          <p className="text-sm text-slate-600">
            Perubahan identitas instansi, logo, dan nama pejabat otomatis diperbarui pada Halaman Publik, Header, dan Kop Surat Laporan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setSubTab('profile')}
            className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              subTab === 'profile' ? 'bg-[#0F294A] text-white shadow-sm' : 'text-slate-700'
            }`}
          >
            Identitas & Logo
          </button>
          <button
            type="button"
            onClick={() => setSubTab('hero')}
            className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              subTab === 'hero' ? 'bg-[#0F294A] text-white shadow-sm' : 'text-slate-700'
            }`}
          >
            Banner Hero
          </button>
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              subTab === 'history' ? 'bg-[#0F294A] text-white shadow-sm' : 'text-slate-700'
            }`}
          >
            Sejarah & Batas
          </button>
          <button
            type="button"
            onClick={() => setSubTab('officials')}
            className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              subTab === 'officials' ? 'bg-[#0F294A] text-white shadow-sm' : 'text-slate-700'
            }`}
          >
            Pejabat ({officials.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('orgchart')}
            className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              subTab === 'orgchart' ? 'bg-[#0F294A] text-white shadow-sm' : 'text-slate-700'
            }`}
          >
            Struktur Organisasi
          </button>
        </div>
      </div>

      {subTab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-6"
        >
          {/* Logo upload section */}
          <div className="flex flex-col gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-center">
            <DistrictEmblem
              logoUrl={form.logoUrl}
              alt="Preview Logo Kecamatan"
              sizeClass="h-20 w-20 border border-slate-200 p-1"
            />
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[#0F294A]">Logo / Lambang Daerah Kecamatan</h3>
              <p className="text-xs text-slate-500">
                Mendukung PNG, JPG, WebP, atau SVG (maks. 600 KB). Tampil pada header portal dan Kop Surat cetak.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" />
                  Unggah Logo Baru
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, logoUrl: DEFAULT_EMBLEM }))}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Pakai Lambang Bawaan
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kode Wilayah Kemendagri *
              </label>
              <input
                required
                value={form.districtCode}
                onChange={(e) => setForm({ ...form, districtCode: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Kecamatan *
              </label>
              <input
                required
                value={form.districtName}
                onChange={(e) => setForm({ ...form, districtName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kabupaten / Kota *
              </label>
              <input
                required
                value={form.regencyName}
                onChange={(e) => setForm({ ...form, regencyName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Provinsi *
              </label>
              <input
                required
                value={form.provinceName}
                onChange={(e) => setForm({ ...form, provinceName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kop Surat Baris 1 *
              </label>
              <input
                required
                value={form.letterheadLine1}
                onChange={(e) => setForm({ ...form, letterheadLine1: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kop Surat Baris 2 *
              </label>
              <input
                required
                value={form.letterheadLine2}
                onChange={(e) => setForm({ ...form, letterheadLine2: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Alamat Kantor Kecamatan *
              </label>
              <input
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kode Pos *</label>
              <input
                required
                value={form.postalCode}
                onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Telepon Kantor *</label>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Resmi *</label>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Website Resmi *</label>
              <input
                required
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Jam Operasional Layanan</label>
              <input
                value={form.serviceHours}
                onChange={(e) => setForm({ ...form, serviceHours: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tagline Beranda Publik</label>
              <input
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Latitude Titik Kantor (Pusat Peta & SPPD)</label>
              <input
                value={form.mapCenterLat}
                onChange={(e) => setForm({ ...form, mapCenterLat: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Longitude Titik Kantor (Pusat Peta & SPPD)</label>
              <input
                value={form.mapCenterLng}
                onChange={(e) => setForm({ ...form, mapCenterLng: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Visi Kecamatan</label>
              <textarea
                rows={3}
                value={form.vision}
                onChange={(e) => setForm({ ...form, vision: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Misi Kecamatan</label>
              <textarea
                rows={3}
                value={form.mission}
                onChange={(e) => setForm({ ...form, mission: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#193F6F] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingProfile ? 'Menyimpan...' : 'Simpan Profil Kecamatan'}
            </button>
          </div>
        </form>
      )}

      {subTab === 'hero' && (
        <form onSubmit={handleSaveProfile} className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <h3 className="text-base font-bold text-[#0F294A]">Pengaturan Banner Hero Portal Publik</h3>
            <p className="text-xs text-slate-500">Ubah gambar latar, judul utama, subjudul, tombol aksi (CTA), dan transparansi overlay hero.</p>
          </div>

          {/* Live Preview */}
          <div className="relative h-52 w-full overflow-hidden rounded-xl border border-slate-200 bg-[#0F294A]">
            {safeImageUrl(form.heroImageUrl) && (
              <img
                src={safeImageUrl(form.heroImageUrl)}
                alt="Preview Hero"
                className="h-full w-full object-cover"
              />
            )}
            <div
              className="absolute inset-0 bg-[#0B1E36]"
              style={{ opacity: Math.max(0.15, Math.min(0.95, (Number(form.heroOverlayOpacity) || 60) / 100)) }}
            />
            <div className="absolute inset-0 flex flex-col justify-center px-6 text-white max-w-2xl">
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-300">
                {form.heroKicker || 'Portal Resmi Pemerintahan Wilayah'}
              </span>
              <h4 className="mt-1 text-xl md:text-2xl font-extrabold leading-tight">
                {form.heroTitle || form.districtName}
              </h4>
              <p className="mt-1.5 text-xs md:text-sm text-white/85 line-clamp-2">
                {form.heroSubtitle || form.tagline}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {form.heroPrimaryCtaLabel && (
                  <span className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
                    {form.heroPrimaryCtaLabel}
                  </span>
                )}
                {form.heroSecondaryCtaLabel && (
                  <span className="rounded-lg border border-white/40 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">
                    {form.heroSecondaryCtaLabel}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 items-end">
            <div className="md:col-span-8">
              <label className="block text-xs font-semibold text-slate-700 mb-1">URL Gambar Banner Hero</label>
              <input
                value={form.heroImageUrl}
                onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
                placeholder="/src/assets/images/hero_sumedang_utara_office.jpg atau URL gambar"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div className="md:col-span-4">
              <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#0F294A]/30 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F294A] hover:bg-slate-100">
                <Upload className="h-4 w-4" />
                {uploadingHero ? 'Mengunggah...' : 'Unggah Gambar Hero'}
                <input type="file" accept="image/*" onChange={handleHeroImageUpload} className="hidden" />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Teks Kicker (Label Atas Judul)</label>
              <input
                value={form.heroKicker}
                onChange={(e) => setForm({ ...form, heroKicker: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kepekatan Overlay Gelap ({form.heroOverlayOpacity}%)
              </label>
              <input
                type="range"
                min={20}
                max={90}
                value={Number(form.heroOverlayOpacity) || 60}
                onChange={(e) => setForm({ ...form, heroOverlayOpacity: e.target.value })}
                className="w-full accent-[#0F294A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Judul Utama Hero</label>
            <input
              value={form.heroTitle}
              onChange={(e) => setForm({ ...form, heroTitle: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Subjudul / Deskripsi Singkat Hero</label>
            <textarea
              rows={2}
              value={form.heroSubtitle}
              onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-3 space-y-2">
              <div className="text-xs font-bold text-[#0F294A]">Tombol Utama (Primary CTA)</div>
              <input
                placeholder="Label tombol"
                value={form.heroPrimaryCtaLabel}
                onChange={(e) => setForm({ ...form, heroPrimaryCtaLabel: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                placeholder="Tautan tujuan (mis: #peta atau /profil)"
                value={form.heroPrimaryCtaUrl}
                onChange={(e) => setForm({ ...form, heroPrimaryCtaUrl: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono"
              />
            </div>
            <div className="rounded-lg border border-slate-200 p-3 space-y-2">
              <div className="text-xs font-bold text-[#0F294A]">Tombol Sekunder (Secondary CTA)</div>
              <input
                placeholder="Label tombol"
                value={form.heroSecondaryCtaLabel}
                onChange={(e) => setForm({ ...form, heroSecondaryCtaLabel: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                placeholder="Tautan tujuan (mis: /transparansi-anggaran)"
                value={form.heroSecondaryCtaUrl}
                onChange={(e) => setForm({ ...form, heroSecondaryCtaUrl: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#193F6F] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingProfile ? 'Menyimpan...' : 'Simpan Pengaturan Banner'}
            </button>
          </div>
        </form>
      )}

      {subTab === 'history' && (
        <form onSubmit={handleSaveProfile} className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <h3 className="text-base font-bold text-[#0F294A]">Sejarah Kecamatan &amp; Batas Wilayah</h3>
            <p className="text-xs text-slate-500">Data ini ditampilkan pada halaman publik Profil Kecamatan (/profil) melalui dropdown menu Profil di navbar.</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Sejarah Singkat Kecamatan</label>
            <textarea
              rows={8}
              value={form.historyText}
              onChange={(e) => setForm({ ...form, historyText: e.target.value })}
              placeholder="Tuliskan sejarah pembentukan dan perkembangan Kecamatan Sumedang Utara..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Batas Utara</label>
              <input
                value={form.boundaryNorth}
                onChange={(e) => setForm({ ...form, boundaryNorth: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Batas Timur</label>
              <input
                value={form.boundaryEast}
                onChange={(e) => setForm({ ...form, boundaryEast: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Batas Selatan</label>
              <input
                value={form.boundarySouth}
                onChange={(e) => setForm({ ...form, boundarySouth: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Batas Barat</label>
              <input
                value={form.boundaryWest}
                onChange={(e) => setForm({ ...form, boundaryWest: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Luas Wilayah (km²)</label>
              <input
                type="number"
                step="0.01"
                value={form.totalAreaKm2}
                onChange={(e) => setForm({ ...form, totalAreaKm2: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#193F6F] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingProfile ? 'Menyimpan...' : 'Simpan Sejarah & Batas Wilayah'}
            </button>
          </div>
        </form>
      )}

      {subTab === 'officials' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openAddOfficial}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193F6F]"
            >
              <Plus className="h-4 w-4" />
              Tambah Pejabat Kecamatan
            </button>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3 w-12">Urut</th>
                    <th className="px-4 py-3">Nama Lengkap & NIP</th>
                    <th className="px-4 py-3">Jabatan & Seksi</th>
                    <th className="px-4 py-3">Pangkat / Golongan</th>
                    <th className="px-4 py-3">Penandatangan TTE</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {officials.map((off) => (
                    <tr key={off.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-slate-500">{off.sortOrder}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {safeImageUrl(off.photoUrl) ? (
                            <img
                              src={safeImageUrl(off.photoUrl)}
                              alt={off.fullName}
                              className="w-9 h-11 rounded object-cover object-top border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-11 rounded bg-slate-100 border border-slate-200 shrink-0" />
                          )}
                          <div>
                            <div className="font-bold text-slate-900">{off.fullName}</div>
                            <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                              NIP {off.nip}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#0F294A]">{off.position}</div>
                        <div className="text-slate-500">{off.section}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{off.rankGrade}</td>
                      <td className="px-4 py-3">
                        {off.isPrimarySigner ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Utama
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditOfficial(off)}
                            className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            title="Ubah pejabat"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteOfficial(off.id, off.fullName)}
                            className="rounded-md border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                            title="Hapus pejabat"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'orgchart' && (
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-5">
          <OfficialsOrgChart officials={officials} districtName={profile.districtName} />
        </div>
      )}

      {/* Official Add/Edit Modal */}
      {showOfficialModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setShowOfficialModal(false)}
        >
          <form
            onSubmit={handleSaveOfficial}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0F294A]">
                {editingOfficial ? 'Ubah Data Pejabat Kecamatan' : 'Tambah Pejabat Kecamatan'}
              </h3>
              <button
                type="button"
                onClick={() => setShowOfficialModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap & Gelar *</label>
                <input
                  required
                  value={officialForm.fullName}
                  onChange={(e) => setOfficialForm({ ...officialForm, fullName: e.target.value })}
                  placeholder="Drs. H. Asep Suryana, M.Si."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Jabatan *</label>
                <input
                  required
                  value={officialForm.position}
                  onChange={(e) => setOfficialForm({ ...officialForm, position: e.target.value })}
                  placeholder="Camat Sumedang Utara / Kasi Pemerintahan"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">NIP</label>
                <input
                  value={officialForm.nip}
                  onChange={(e) => setOfficialForm({ ...officialForm, nip: e.target.value })}
                  placeholder="19710412 199303 1 006"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pangkat / Golongan</label>
                <input
                  value={officialForm.rankGrade}
                  onChange={(e) => setOfficialForm({ ...officialForm, rankGrade: e.target.value })}
                  placeholder="Pembina Tk. I (IV/b)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Seksi / Unit Kerja *</label>
                <input
                  required
                  value={officialForm.section}
                  onChange={(e) => setOfficialForm({ ...officialForm, section: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Urutan Tampil</label>
                <input
                  type="number"
                  min={1}
                  value={officialForm.sortOrder}
                  onChange={(e) => setOfficialForm({ ...officialForm, sortOrder: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Unit Struktur Organisasi (PP 17/2018)</label>
                <select
                  value={officialForm.orgUnitKey}
                  onChange={(e) => setOfficialForm({ ...officialForm, orgUnitKey: e.target.value as typeof officialForm.orgUnitKey })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="camat">Camat</option>
                  <option value="sekmat">Sekretaris Kecamatan</option>
                  <option value="subbag">Subbagian (Sekretariat)</option>
                  <option value="seksi">Seksi Teknis</option>
                  <option value="fungsional">Jabatan Fungsional / Pelaksana</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Foto Pejabat (3:4 Resmi)</label>
                <div className="flex items-center gap-2">
                  {safeImageUrl(officialForm.photoUrl) && (
                    <img src={safeImageUrl(officialForm.photoUrl)} alt="Preview" className="w-9 h-11 rounded object-cover object-top border border-slate-200 shrink-0" />
                  )}
                  <label className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingPhoto ? 'Mengunggah...' : 'Unggah Foto'}
                    <input type="file" accept="image/*" onChange={handleOfficialPhotoUpload} className="hidden" />
                  </label>
                </div>
              </div>
              <div className="sm:col-span-2 flex items-center gap-2 pt-1">
                <input
                  id="primary-signer"
                  type="checkbox"
                  checked={officialForm.isPrimarySigner}
                  onChange={(e) =>
                    setOfficialForm({ ...officialForm, isPrimarySigner: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 accent-[#0F294A]"
                />
                <label htmlFor="primary-signer" className="text-xs font-medium text-slate-700">
                  Jadikan pejabat penandatangan utama pada laporan & QR Code TTE
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowOfficialModal(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingOfficial}
                className="rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193F6F] disabled:opacity-60"
              >
                {savingOfficial ? 'Menyimpan...' : 'Simpan Pejabat'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
