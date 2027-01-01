import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { PublicDocument } from '../../shared/types.ts';
import { authFetch, uploadServerFile } from '../../lib/api.ts';
import { formatFileSize } from '../../shared/format.ts';

interface CmsDocumentsPanelProps {
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const DOC_CATEGORIES = [
  'Renstra',
  'Renja',
  'LKJIP',
  'SOP Pelayanan',
  'Maklumat Pelayanan',
  'Produk Hukum',
] as const;

const EMPTY_FORM = {
  category: 'Renstra' as (typeof DOC_CATEGORIES)[number],
  docNumber: '',
  title: '',
  fiscalYear: String(new Date().getFullYear()),
  description: '',
  sourceType: 'upload' as 'upload' | 'external',
  fileUrl: '',
  fileName: '',
  fileSize: 0,
  mimeType: 'application/pdf',
  publishedAt: new Date().toISOString().slice(0, 10),
  isPublished: true,
};

export function CmsDocumentsPanel({ onNotify }: CmsDocumentsPanelProps) {
  const [docs, setDocs] = useState<PublicDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PublicDocument | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadDocs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/public-documents');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memuat dokumen publik.');
      setDocs(json.documents ?? []);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat dokumen.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadDocs();
  }, [loadDocs]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (d: PublicDocument) => {
    setEditing(d);
    setForm({
      category: (DOC_CATEGORIES.includes(d.category as (typeof DOC_CATEGORIES)[number])
        ? d.category
        : 'Produk Hukum') as (typeof DOC_CATEGORIES)[number],
      docNumber: d.docNumber,
      title: d.title,
      fiscalYear: String(d.fiscalYear),
      description: d.description,
      sourceType: d.sourceType === 'external' ? 'external' : 'upload',
      fileUrl: d.fileUrl,
      fileName: d.fileName,
      fileSize: d.fileSize,
      mimeType: d.mimeType,
      publishedAt: d.publishedAt || new Date().toISOString().slice(0, 10),
      isPublished: d.isPublished,
    });
    setModalOpen(true);
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadServerFile('/api/admin/upload/document', file);
      setForm((prev) => ({
        ...prev,
        sourceType: 'upload',
        fileUrl: uploaded.url,
        fileName: uploaded.name || file.name,
        fileSize: uploaded.sizeBytes || file.size,
        mimeType: uploaded.mimeType || file.type || 'application/pdf',
      }));
      onNotify('success', `Berkas "${file.name}" siap dipublikasikan.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengunggah dokumen.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.fileUrl.trim()) {
      onNotify('error', 'Harap unggah berkas dokumen atau isi URL tautan eksternal.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        docNumber: form.docNumber.trim() || '-',
        fiscalYear: Number(form.fiscalYear) || new Date().getFullYear(),
        fileName: form.fileName.trim() || 'dokumen.pdf',
      };
      const res = await authFetch(
        editing ? `/api/admin/public-documents/${editing.id}` : '/api/admin/public-documents',
        { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan dokumen.');
      setModalOpen(false);
      onNotify('success', json.message || 'Dokumen publik berhasil disimpan.');
      await loadDocs();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan dokumen.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (d: PublicDocument) => {
    try {
      const res = await authFetch(`/api/admin/public-documents/${d.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menghapus dokumen.');
      onNotify('success', 'Dokumen publik dihapus.');
      await loadDocs();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus dokumen.');
    }
  };

  const filtered = docs.filter((d) => {
    if (catFilter !== 'all' && d.category !== catFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${d.title} ${d.docNumber} ${d.category} ${d.fiscalYear}`.toLowerCase().includes(q);
  });

  const totalDownloads = docs.reduce((s, d) => s + Number(d.downloadCount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-xl p-5">
        <div>
          <h2 className="text-lg font-bold text-[#0F294A] flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-600" />
            Produk Hukum &amp; Dokumen Publik
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Publikasi Renstra, Renja, LKJIP, SOP Pelayanan, Maklumat Pelayanan, dan SK Camat agar mudah diunduh masyarakat.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/dokumen-publik"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Lihat Halaman Publik
          </a>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Unggah Dokumen
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Dokumen</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">{docs.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Terpublikasi</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {docs.filter((d) => d.isPublished).length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Unduhan Warga</div>
          <div className="mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums">
            {totalDownloads.toLocaleString('id-ID')}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">SOP &amp; Maklumat</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-800 tabular-nums">
            {docs.filter((d) => d.category === 'SOP Pelayanan' || d.category === 'Maklumat Pelayanan').length}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-0 w-full sm:min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul atau nomor dokumen..."
              className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-2 text-xs"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="all">Semua Kategori</option>
            {DOC_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Judul &amp; Nomor Dokumen</th>
                <th className="px-4 py-3 font-semibold">Kategori / Tahun</th>
                <th className="px-4 py-3 font-semibold">Berkas</th>
                <th className="px-4 py-3 font-semibold text-right">Unduhan</th>
                <th className="px-4 py-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Memuat dokumen publik...</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center">
                    <FileText className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                    <p className="text-slate-600 font-medium">Tidak ada dokumen ditemukan.</p>
                  </td>
                </tr>
              ) : (
                filtered.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 align-top">
                      <div className="font-semibold text-[#0F294A]">{d.title}</div>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                        {d.docNumber} · {d.publishedAt || '-'}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <div className="text-slate-800">{d.category}</div>
                      <div className="text-[11px] font-mono text-slate-500">TA {d.fiscalYear}</div>
                    </td>
                    <td className="px-4 py-3 align-top text-slate-600">
                      <div>{d.sourceType === 'external' ? 'Tautan Eksternal' : 'Unggahan Server'}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {d.sourceType === 'upload' && d.fileSize > 0 ? formatFileSize(d.fileSize) : d.fileName}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top text-right font-mono tabular-nums font-semibold text-slate-700">
                      {d.downloadCount.toLocaleString('id-ID')}
                    </td>
                    <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                      <a
                        href={`/api/public/documents/${d.id}/download`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Unduh"
                        className="inline-flex p-1.5 text-emerald-700 hover:text-emerald-900"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => openEdit(d)}
                        title="Edit"
                        className="p-1.5 text-slate-600 hover:text-[#0F294A] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(d)}
                        title="Hapus"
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

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0F294A]">
                {editing ? 'Ubah Dokumen Publik' : 'Unggah Dokumen Publik Baru'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Judul Dokumen *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Contoh: Renstra Kecamatan Sumedang Utara 2025–2029"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kategori *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as (typeof DOC_CATEGORIES)[number] })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  {DOC_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tahun Anggaran / Terbit</label>
                <input
                  type="number"
                  value={form.fiscalYear}
                  onChange={(e) => setForm({ ...form, fiscalYear: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nomor Dokumen / SK</label>
                <input
                  value={form.docNumber}
                  onChange={(e) => setForm({ ...form, docNumber: e.target.value })}
                  placeholder="000.7/01/Renstra/Kec.SU/2026"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tanggal Publikasi</label>
                <input
                  type="date"
                  value={form.publishedAt}
                  onChange={(e) => setForm({ ...form, publishedAt: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Sumber Berkas</label>
                <div className="inline-flex rounded-lg bg-slate-100 p-1 gap-1 mb-3">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, sourceType: 'upload' })}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold cursor-pointer ${form.sourceType === 'upload' ? 'bg-white text-[#0F294A] shadow-sm' : 'text-slate-600'}`}
                  >
                    <Upload className="w-3.5 h-3.5" /> Unggah ke Server
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, sourceType: 'external' })}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold cursor-pointer ${form.sourceType === 'external' ? 'bg-white text-[#0F294A] shadow-sm' : 'text-slate-600'}`}
                  >
                    <Link2 className="w-3.5 h-3.5" /> URL Eksternal
                  </button>
                </div>

                {form.sourceType === 'upload' ? (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-800 truncate">
                        {form.fileName || 'Belum ada berkas diunggah'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Format: PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX (maks. 15 MB)
                        {form.fileSize > 0 ? ` · ${formatFileSize(form.fileSize)}` : ''}
                      </div>
                    </div>
                    <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      {uploading ? 'Mengunggah...' : 'Pilih Berkas'}
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                ) : (
                  <input
                    type="url"
                    required
                    value={form.fileUrl}
                    onChange={(e) => setForm({ ...form, fileUrl: e.target.value, fileName: 'Tautan Eksternal' })}
                    placeholder="https://drive.google.com/..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Ringkasan Dokumen</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                className="accent-[#0F294A]"
              />
              Publikasikan dokumen agar dapat diunduh warga di /dokumen-publik
            </label>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 cursor-pointer">
                Batal
              </button>
              <button type="submit" disabled={saving || uploading} className="rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white hover:bg-[#193F6F] disabled:opacity-60 cursor-pointer">
                {saving ? 'Menyimpan...' : 'Simpan Dokumen'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
