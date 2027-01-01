import React, { useMemo, useRef, useState } from 'react';
import { Award, Pencil, Plus, Tag, Trash2, Upload, X } from 'lucide-react';
import type { AwardCategory, DistrictAward } from '../../shared/types';
import { safeImageUrl } from '../../shared/format';
import { authFetch, uploadServerFile } from '../../lib/api';

interface AwardsModuleProps {
  categories: AwardCategory[];
  awards: DistrictAward[];
  canDelete: boolean;
  onRefresh: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const LEVELS = ['Kecamatan', 'Kabupaten', 'Provinsi', 'Nasional'] as const;
const ACCENT_PRESETS = ['#1D4ED8', '#059669', '#D97706', '#EA580C', '#7C3AED', '#0284C7', '#BE123C'];

export const AwardsModule: React.FC<AwardsModuleProps> = ({
  categories,
  awards,
  canDelete,
  onRefresh,
  onNotify,
}) => {
  const [view, setView] = useState<'awards' | 'categories'>('awards');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [awardModal, setAwardModal] = useState(false);
  const [catModal, setCatModal] = useState(false);
  const [editAwardId, setEditAwardId] = useState<number | null>(null);
  const [editCatId, setEditCatId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [awardForm, setAwardForm] = useState({
    categoryId: categories[0]?.id ?? 0,
    title: '',
    year: 2026,
    level: 'Kabupaten' as (typeof LEVELS)[number],
    issuer: '',
    description: '',
    photoUrl: '',
    receivedDate: '',
    isPublished: true,
  });

  const [catForm, setCatForm] = useState({
    name: '',
    description: '',
    accentColor: '#1D4ED8',
    sortOrder: categories.length + 1,
  });

  const filteredAwards = useMemo(
    () => awards.filter((a) => catFilter === 'all' || String(a.categoryId) === catFilter),
    [awards, catFilter],
  );

  const openAddAward = () => {
    setEditAwardId(null);
    setAwardForm({
      categoryId: categories[0]?.id ?? 0,
      title: '',
      year: new Date().getFullYear(),
      level: 'Kabupaten',
      issuer: '',
      description: '',
      photoUrl: '',
      receivedDate: '',
      isPublished: true,
    });
    setAwardModal(true);
  };

  const openEditAward = (a: DistrictAward) => {
    setEditAwardId(a.id);
    setAwardForm({
      categoryId: a.categoryId,
      title: a.title,
      year: a.year,
      level: (LEVELS.includes(a.level as (typeof LEVELS)[number]) ? a.level : 'Kabupaten') as (typeof LEVELS)[number],
      issuer: a.issuer,
      description: a.description,
      photoUrl: a.photoUrl,
      receivedDate: a.receivedDate,
      isPublished: a.isPublished,
    });
    setAwardModal(true);
  };

  const openAddCat = () => {
    setEditCatId(null);
    setCatForm({ name: '', description: '', accentColor: '#1D4ED8', sortOrder: categories.length + 1 });
    setCatModal(true);
  };

  const openEditCat = (c: AwardCategory) => {
    setEditCatId(c.id);
    setCatForm({ name: c.name, description: c.description, accentColor: c.accentColor, sortOrder: c.sortOrder });
    setCatModal(true);
  };

  const handleUploadPhoto = async (file: File) => {
    setUploading(true);
    try {
      const res = await uploadServerFile('/api/admin/upload/image', file);
      setAwardForm((prev) => ({ ...prev, photoUrl: res.url }));
      onNotify('success', 'Foto piagam/penghargaan berhasil diunggah.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      setUploading(false);
    }
  };

  const saveAward = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authFetch(editAwardId ? `/api/admin/awards/${editAwardId}` : '/api/admin/awards', {
        method: editAwardId ? 'PUT' : 'POST',
        body: JSON.stringify(awardForm),
      });
      onNotify('success', editAwardId ? 'Penghargaan diperbarui.' : 'Penghargaan berhasil ditambahkan.');
      setAwardModal(false);
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan penghargaan.');
    } finally {
      setSaving(false);
    }
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authFetch(editCatId ? `/api/admin/award-categories/${editCatId}` : '/api/admin/award-categories', {
        method: editCatId ? 'PUT' : 'POST',
        body: JSON.stringify(catForm),
      });
      onNotify('success', editCatId ? 'Kategori penghargaan diperbarui.' : 'Kategori penghargaan berhasil ditambahkan.');
      setCatModal(false);
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan kategori.');
    } finally {
      setSaving(false);
    }
  };

  const deleteAward = async (id: number) => {
    try {
      await authFetch(`/api/admin/awards/${id}`, { method: 'DELETE' });
      onNotify('success', 'Penghargaan berhasil dihapus.');
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus penghargaan.');
    }
  };

  const deleteCategory = async (id: number) => {
    try {
      await authFetch(`/api/admin/award-categories/${id}`, { method: 'DELETE' });
      onNotify('success', 'Kategori penghargaan berhasil dihapus.');
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Kategori gagal dihapus.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => setView('awards')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              view === 'awards' ? 'bg-[#0F294A] text-white' : 'text-slate-600 hover:bg-white'
            }`}
          >
            <Award className="w-3.5 h-3.5" /> Daftar Penghargaan ({awards.length})
          </button>
          <button
            type="button"
            onClick={() => setView('categories')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              view === 'categories' ? 'bg-[#0F294A] text-white' : 'text-slate-600 hover:bg-white'
            }`}
          >
            <Tag className="w-3.5 h-3.5" /> Kelola Kategori ({categories.length})
          </button>
        </div>

        {view === 'awards' ? (
          <button
            type="button"
            onClick={openAddAward}
            disabled={categories.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#059669] text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Penghargaan
          </button>
        ) : (
          <button
            type="button"
            onClick={openAddCat}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#059669] text-white hover:bg-[#047857] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Kategori
          </button>
        )}
      </div>

      {view === 'awards' ? (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCatFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                catFilter === 'all' ? 'bg-[#0F294A] text-white border-[#0F294A]' : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              Semua Kategori
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCatFilter(String(c.id))}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  catFilter === String(c.id) ? 'bg-[#0F294A] text-white border-[#0F294A]' : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredAwards.map((a) => {
              const photo = safeImageUrl(a.photoUrl);
              return (
                <article key={a.id} className="civic-card bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                  <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden">
                    {photo ? (
                      <img src={photo} alt={a.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <Award className="w-12 h-12" />
                      </div>
                    )}
                  </div>
                  <div className="p-4 flex-1 flex flex-col gap-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-[11px] font-semibold" style={{ color: a.categoryColor || '#D97706' }}>
                        {a.categoryName} · {a.level} · {a.year}
                      </div>
                      <span className={`text-[10px] font-semibold ${a.isPublished ? 'text-emerald-700' : 'text-slate-400'}`}>
                        {a.isPublished ? 'Publik' : 'Draf'}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-[#0F294A] leading-snug">{a.title}</h4>
                    <div className="text-slate-600">Pemberi: <strong>{a.issuer}</strong></div>
                    <p className="text-slate-500 line-clamp-2">{a.description}</p>
                    <div className="mt-auto pt-3 border-t border-slate-100 flex justify-end gap-1.5">
                      <button type="button" onClick={() => openEditAward(a)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer">
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                      {canDelete && (
                        <button type="button" onClick={() => deleteAward(a.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer">
                          <Trash2 className="w-3 h-3" /> Hapus
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      ) : (
        <div className="civic-card bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Urutan</th>
                <th className="px-4 py-2.5 font-semibold">Nama Kategori</th>
                <th className="px-4 py-2.5 font-semibold">Deskripsi</th>
                <th className="px-4 py-2.5 font-semibold">Warna Aksen</th>
                <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-2.5 font-mono tabular-nums">{c.sortOrder}</td>
                  <td className="px-4 py-2.5 font-bold text-[#0F294A]">{c.name}</td>
                  <td className="px-4 py-2.5 text-slate-600">{c.description || '-'}</td>
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                      <span className="w-3.5 h-3.5 rounded border border-slate-300" style={{ backgroundColor: c.accentColor }} />
                      {c.accentColor}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    <button type="button" onClick={() => openEditCat(c)} className="p-1.5 text-slate-600 hover:text-[#0F294A] cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                    {canDelete && (
                      <button type="button" onClick={() => deleteCategory(c.id)} className="p-1.5 text-red-600 hover:text-red-800 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Award Modal */}
      {awardModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] overflow-y-auto p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#0F294A]">{editAwardId ? 'Edit' : 'Tambah'} Penghargaan</h3>
              <button type="button" onClick={() => setAwardModal(false)} className="p-1 text-slate-500 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={saveAward} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Judul Pencapaian / Penghargaan</label>
                <input type="text" value={awardForm.title} onChange={(e) => setAwardForm({ ...awardForm, title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" required />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Kategori</label>
                  <select value={awardForm.categoryId} onChange={(e) => setAwardForm({ ...awardForm, categoryId: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" required>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tingkat</label>
                  <select value={awardForm.level} onChange={(e) => setAwardForm({ ...awardForm, level: e.target.value as (typeof LEVELS)[number] })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                    {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tahun</label>
                  <input type="number" value={awardForm.year} onChange={(e) => setAwardForm({ ...awardForm, year: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" required />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Pemberi Penghargaan</label>
                  <input type="text" value={awardForm.issuer} onChange={(e) => setAwardForm({ ...awardForm, issuer: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" required />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tanggal Diterima</label>
                  <input type="date" value={awardForm.receivedDate} onChange={(e) => setAwardForm({ ...awardForm, receivedDate: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Keterangan</label>
                <textarea rows={3} value={awardForm.description} onChange={(e) => setAwardForm({ ...awardForm, description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Foto Piagam / Trofi</label>
                <div className="flex items-center gap-3">
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUploadPhoto(f); }} />
                  <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> {uploading ? 'Mengunggah...' : 'Unggah Foto'}
                  </button>
                  {awardForm.photoUrl && <img src={safeImageUrl(awardForm.photoUrl) ?? ''} alt="Preview" className="w-16 h-12 rounded object-cover border border-slate-200" />}
                </div>
              </div>
              <label className="inline-flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={awardForm.isPublished} onChange={(e) => setAwardForm({ ...awardForm, isPublished: e.target.checked })} />
                Tampilkan di Galeri Portal Publik
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setAwardModal(false)} className="px-4 py-2 rounded-lg border border-slate-300 cursor-pointer">Batal</button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer">{saving ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Modal */}
      {catModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#0F294A]">{editCatId ? 'Edit' : 'Tambah'} Kategori Penghargaan</h3>
              <button type="button" onClick={() => setCatModal(false)} className="p-1 text-slate-500 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={saveCategory} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Nama Kategori</label>
                <input type="text" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" required />
              </div>
              <div>
                <label className="block font-semibold mb-1">Deskripsi</label>
                <input type="text" value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Urutan Tampil</label>
                  <input type="number" min={1} value={catForm.sortOrder} onChange={(e) => setCatForm({ ...catForm, sortOrder: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Warna Aksen</label>
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    {ACCENT_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setCatForm({ ...catForm, accentColor: hex })}
                        className={`w-6 h-6 rounded-md border-2 cursor-pointer ${catForm.accentColor === hex ? 'border-slate-900 scale-110' : 'border-white'}`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setCatModal(false)} className="px-4 py-2 rounded-lg border border-slate-300 cursor-pointer">Batal</button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer">{saving ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
