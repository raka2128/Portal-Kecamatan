import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CalendarDays, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { DistrictAgenda } from '../../shared/types.ts';
import { authFetch } from '../../lib/api.ts';

interface CmsAgendasPanelProps {
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
  onChanged?: () => void;
}

const CATEGORIES = [
  'Rapat Koordinasi',
  'Kunjungan Kerja',
  'Sosialisasi',
  'Upacara',
  'Lainnya',
] as const;

const STATUSES = ['Terjadwal', 'Berlangsung', 'Selesai', 'Dibatalkan'] as const;

const EMPTY_FORM = {
  title: '',
  category: 'Rapat Koordinasi' as (typeof CATEGORIES)[number],
  eventDate: new Date().toISOString().slice(0, 10),
  startTime: '09:00',
  endTime: '11:30',
  location: 'Pendopo Kantor Kecamatan Sumedang Utara',
  picUnit: 'Sekretariat Kecamatan',
  description: '',
  status: 'Terjadwal' as (typeof STATUSES)[number],
  isPublished: true,
};

function statusTextClass(status: string): string {
  if (status === 'Selesai') return 'text-emerald-700 font-semibold';
  if (status === 'Berlangsung') return 'text-blue-700 font-semibold';
  if (status === 'Dibatalkan') return 'text-rose-700 font-semibold';
  return 'text-amber-700 font-semibold';
}

export function CmsAgendasPanel({ onNotify, onChanged }: CmsAgendasPanelProps) {
  const [agendas, setAgendas] = useState<DistrictAgenda[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DistrictAgenda | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadAgendas = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/agendas');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memuat agenda.');
      setAgendas(json.agendas ?? []);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat agenda Camat.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadAgendas();
  }, [loadAgendas]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (a: DistrictAgenda) => {
    setEditing(a);
    setForm({
      title: a.title,
      category: (CATEGORIES.includes(a.category as (typeof CATEGORIES)[number])
        ? a.category
        : 'Rapat Koordinasi') as (typeof CATEGORIES)[number],
      eventDate: a.eventDate,
      startTime: a.startTime,
      endTime: a.endTime,
      location: a.location,
      picUnit: a.picUnit,
      description: a.description,
      status: (STATUSES.includes(a.status as (typeof STATUSES)[number])
        ? a.status
        : 'Terjadwal') as (typeof STATUSES)[number],
      isPublished: a.isPublished,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch(
        editing ? `/api/admin/agendas/${editing.id}` : '/api/admin/agendas',
        { method: editing ? 'PUT' : 'POST', body: JSON.stringify(form) },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan agenda.');
      setModalOpen(false);
      onNotify('success', json.message || 'Agenda berhasil disimpan.');
      await loadAgendas();
      onChanged?.();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan agenda.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (a: DistrictAgenda) => {
    try {
      const res = await authFetch(`/api/admin/agendas/${a.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menghapus agenda.');
      onNotify('success', 'Agenda berhasil dihapus.');
      await loadAgendas();
      onChanged?.();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus agenda.');
    }
  };

  const filtered = agendas.filter((a) => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${a.title} ${a.location} ${a.picUnit} ${a.category}`.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0 w-full sm:min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul agenda, lokasi, unit..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-2 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="all">Semua Status</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tambah Agenda
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Tanggal &amp; Jam</th>
                <th className="px-4 py-3 font-semibold">Kegiatan &amp; Lokasi</th>
                <th className="px-4 py-3 font-semibold">Kategori / Unit</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Memuat jadwal agenda Camat...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center">
                    <CalendarDays className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                    <p className="text-slate-600 font-medium">Belum ada agenda yang cocok.</p>
                    <p className="text-slate-400 mt-0.5">Tambahkan jadwal rapat koordinasi atau kegiatan pimpinan kecamatan.</p>
                  </td>
                </tr>
              ) : (
                filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap align-top">
                      <div className="font-semibold text-[#0F294A]">{a.eventDate}</div>
                      <div className="text-[11px] text-slate-500">{a.startTime}–{a.endTime} WIB</div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="font-semibold text-slate-900">{a.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{a.location}</div>
                      {!a.isPublished && (
                        <div className="text-[11px] text-slate-400 mt-0.5">Draft (belum tampil publik)</div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-slate-600">
                      <div>{a.category}</div>
                      <div className="text-[11px] text-slate-400">{a.picUnit}</div>
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <span className={statusTextClass(a.status)}>{a.status}</span>
                    </td>
                    <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(a)}
                        aria-label="Edit agenda"
                        className="p-1.5 text-slate-600 hover:text-[#0F294A] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(a)}
                        aria-label="Hapus agenda"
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
            className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0F294A]">
                {editing ? 'Ubah Agenda Camat' : 'Tambah Agenda Camat'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Judul Kegiatan / Rapat *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kategori</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as (typeof CATEGORIES)[number] })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as (typeof STATUSES)[number] })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tanggal *</label>
                <input
                  required
                  type="date"
                  value={form.eventDate}
                  onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mulai</label>
                  <input
                    type="time"
                    value={form.startTime}
                    onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Selesai</label>
                  <input
                    type="time"
                    value={form.endTime}
                    onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Lokasi / Tempat *</label>
                <input
                  required
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Unit / Seksi Penanggung Jawab</label>
                <input
                  value={form.picUnit}
                  onChange={(e) => setForm({ ...form, picUnit: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Keterangan Ringkas</label>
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
              Tampilkan di halaman Portal Publik
            </label>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white hover:bg-[#193F6F] disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Menyimpan...' : 'Simpan Agenda'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
