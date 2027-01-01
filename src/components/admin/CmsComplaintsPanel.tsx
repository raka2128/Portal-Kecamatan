import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Download,
  ExternalLink,
  Megaphone,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { CitizenComplaint } from '../../shared/types.ts';
import { authFetch } from '../../lib/api.ts';
import { formatDateTime, safeImageUrl } from '../../shared/format.ts';
import { exportRowsToExcel } from '../../lib/excelTemplates.ts';

interface CmsComplaintsPanelProps {
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
  onChanged?: () => void;
}

const COMPLAINT_STATUSES = [
  'Baru',
  'Diverifikasi',
  'Diproses',
  'Dialihkan ke SP4N-LAPOR!',
  'Selesai',
  'Ditolak',
] as const;

const UNIT_OPTIONS = [
  'Pengelola Pengaduan Kecamatan',
  'Seksi Pelayanan Publik',
  'Seksi Pemerintahan',
  'Seksi Ketenteraman & Ketertiban Umum',
  'Seksi Kesejahteraan Sosial',
  'Seksi Pemberdayaan Masyarakat',
  'Sekretariat Kecamatan',
];

function statusColorClass(st: string): string {
  if (st === 'Selesai') return 'text-emerald-700 font-semibold';
  if (st === 'Dialihkan ke SP4N-LAPOR!') return 'text-indigo-700 font-semibold';
  if (st === 'Diproses' || st === 'Diverifikasi') return 'text-amber-700 font-semibold';
  if (st === 'Ditolak') return 'text-slate-500 font-semibold';
  return 'text-rose-700 font-semibold';
}

export function CmsComplaintsPanel({ onNotify, onChanged }: CmsComplaintsPanelProps) {
  const [items, setItems] = useState<CitizenComplaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [selected, setSelected] = useState<CitizenComplaint | null>(null);
  const [status, setStatus] = useState<string>('Diverifikasi');
  const [assignedUnit, setAssignedUnit] = useState(UNIT_OPTIONS[0]);
  const [responseNote, setResponseNote] = useState('');
  const [sp4nTicketNo, setSp4nTicketNo] = useState('');
  const [saving, setSaving] = useState(false);

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/complaints');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memuat laporan pengaduan.');
      setItems(json.complaints ?? []);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat pengaduan.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadComplaints();
  }, [loadComplaints]);

  const openDetail = (c: CitizenComplaint) => {
    setSelected(c);
    setStatus(c.status);
    setAssignedUnit(c.assignedUnit || UNIT_OPTIONS[0]);
    setResponseNote(c.responseNote || '');
    setSp4nTicketNo(c.sp4nTicketNo || '');
  };

  const handleSaveFollowUp = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await authFetch(`/api/admin/complaints/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, assignedUnit, responseNote, sp4nTicketNo }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memperbarui tindak lanjut.');
      setSelected(null);
      onNotify('success', json.message || 'Tindak lanjut laporan disimpan.');
      await loadComplaints();
      onChanged?.();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c: CitizenComplaint) => {
    try {
      const res = await authFetch(`/api/admin/complaints/${c.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menghapus laporan.');
      onNotify('success', 'Laporan pengaduan dihapus.');
      await loadComplaints();
      onChanged?.();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus.');
    }
  };

  const handleExport = () => {
    exportRowsToExcel(
      'rekap-pengaduan-warga.xlsx',
      'Pengaduan & Aspirasi',
      ['Kode Tiket', 'Tanggal', 'Pelapor', 'Kontak', 'Kategori', 'Subjek', 'Lokasi', 'Status', 'Unit Pengelola', 'No SP4N-LAPOR!', 'Tanggapan'],
      items.map((c) => [
        c.ticketCode,
        c.createdAt ? formatDateTime(c.createdAt) : '-',
        c.isAnonymous ? 'Anonim' : c.reporterName,
        c.isAnonymous ? '-' : c.reporterContact,
        c.category,
        c.subject,
        c.location,
        c.status,
        c.assignedUnit,
        c.sp4nTicketNo,
        c.responseNote,
      ]),
    );
  };

  const filtered = items.filter((c) => {
    if (statusFilter !== 'all' && c.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${c.ticketCode} ${c.subject} ${c.reporterName} ${c.category} ${c.location} ${c.sp4nTicketNo}`
      .toLowerCase()
      .includes(q);
  });

  const countBy = (st: string) => items.filter((i) => i.status === st).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-xl p-5">
        <div>
          <h2 className="text-lg font-bold text-[#0F294A] flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-emerald-600" />
            Kotak Masuk Pengaduan &amp; Aspirasi Warga
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola tindak lanjut laporan warga, simpan nomor referensi eskalasi SP4N-LAPOR!, dan sampaikan tanggapan resmi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="https://www.lapor.go.id"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Portal SP4N-LAPOR!
          </a>
          <a
            href="/pengaduan"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Form Publik
          </a>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#193F6F] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Ekspor Excel
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Laporan Baru</div>
          <div className="mt-1 font-mono text-2xl font-bold text-rose-700 tabular-nums">{countBy('Baru')}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Sedang Diproses</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            {countBy('Diverifikasi') + countBy('Diproses')}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Dialihkan SP4N-LAPOR!</div>
          <div className="mt-1 font-mono text-2xl font-bold text-indigo-700 tabular-nums">
            {countBy('Dialihkan ke SP4N-LAPOR!')}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Selesai Ditindaklanjuti</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">{countBy('Selesai')}</div>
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
              placeholder="Cari kode tiket, subjek, pelapor, lokasi..."
              className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-2 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="all">Semua Status</option>
            {COMPLAINT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Tiket &amp; Tanggal</th>
                <th className="px-4 py-3 font-semibold">Subjek Laporan &amp; Pelapor</th>
                <th className="px-4 py-3 font-semibold">Kategori / Unit</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Memuat kotak masuk aduan...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Tidak ada laporan pada filter ini.</td></tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono tabular-nums align-top whitespace-nowrap">
                      <div className="font-bold text-[#0F294A]">{c.ticketCode}</div>
                      <div className="text-[11px] text-slate-500">
                        {c.createdAt ? formatDateTime(c.createdAt) : '-'}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="font-semibold text-slate-900">{c.subject}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {c.isAnonymous ? 'Anonim' : c.reporterName}
                        {c.location ? ` · ${c.location}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top text-slate-600">
                      <div>{c.category}</div>
                      <div className="text-[11px] text-slate-400">{c.assignedUnit}</div>
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <div className={statusColorClass(c.status)}>{c.status}</div>
                      {c.sp4nTicketNo && (
                        <div className="font-mono text-[10px] text-indigo-600 mt-0.5">{c.sp4nTicketNo}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openDetail(c)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-[11px] font-semibold text-[#0F294A] hover:bg-slate-100 cursor-pointer mr-1"
                      >
                        Tindak Lanjut
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(c)}
                        aria-label="Hapus laporan"
                        className="p-1.5 text-rose-600 hover:text-rose-800 cursor-pointer align-middle"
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

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setSelected(null)}
        >
          <form
            onSubmit={handleSaveFollowUp}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4 text-xs"
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-3 gap-3">
              <div>
                <div className="font-mono text-[11px] text-slate-500">
                  {selected.ticketCode} · {selected.category} · {selected.createdAt ? formatDateTime(selected.createdAt) : ''}
                </div>
                <h3 className="text-base font-bold text-[#0F294A] mt-0.5">{selected.subject}</h3>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 p-4 space-y-2">
              <div className="text-slate-500">
                Pelapor: <strong className="text-slate-800">{selected.isAnonymous ? 'Anonim (Dirahasiakan)' : selected.reporterName}</strong>
                {!selected.isAnonymous && selected.reporterContact !== '-' && ` · ${selected.reporterContact}`}
                {selected.location && ` · Lokasi: ${selected.location}`}
              </div>
              <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">{selected.message}</p>
              {safeImageUrl(selected.attachmentUrl) && (
                <img
                  src={safeImageUrl(selected.attachmentUrl)}
                  alt="Lampiran bukti pengaduan"
                  referrerPolicy="no-referrer"
                  className="mt-2 max-h-56 rounded-lg border border-slate-200 object-cover"
                />
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status Tindak Lanjut</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  {COMPLAINT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Unit Pengelola</label>
                <select
                  value={assignedUnit}
                  onChange={(e) => setAssignedUnit(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  {UNIT_OPTIONS.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  Nomor Tiket SP4N-LAPOR! (Opsional — isi bila dialihkan ke lapor.go.id)
                </label>
                <input
                  value={sp4nTicketNo}
                  onChange={(e) => setSp4nTicketNo(e.target.value)}
                  placeholder="Contoh: SP4N-2027-SMDG-09124"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Tanggapan Resmi Petugas (Tampil ke Pelapor)</label>
                <textarea
                  rows={4}
                  value={responseNote}
                  onChange={(e) => setResponseNote(e.target.value)}
                  placeholder="Tuliskan langkah verifikasi, hasil koordinasi, atau keterangan tindak lanjut..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" onClick={() => setSelected(null)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 cursor-pointer">
                Tutup
              </button>
              <button type="submit" disabled={saving} className="rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white hover:bg-[#193F6F] disabled:opacity-60 cursor-pointer">
                {saving ? 'Menyimpan...' : 'Simpan Tindak Lanjut'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
