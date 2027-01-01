import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BookOpenCheck,
  Download,
  ExternalLink,
  LogOut,
  Plus,
  Printer,
  QrCode,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { DistrictOfficial, GuestbookEntry } from '../../shared/types.ts';
import { authFetch } from '../../lib/api.ts';
import { formatDateTime, safeImageUrl } from '../../shared/format.ts';
import { QrCodeSvg } from '../QrCodeSvg.tsx';
import { exportRowsToExcel } from '../../lib/excelTemplates.ts';

interface GuestbookModuleProps {
  officials: DistrictOfficial[];
  districtName: string;
  address: string;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function GuestbookModule({
  officials,
  districtName,
  address,
  onNotify,
}: GuestbookModuleProps) {
  const [entries, setEntries] = useState<GuestbookEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [tab, setTab] = useState<'log' | 'qr'>('log');
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    visitorType: 'Tamu Umum' as 'Kunjungan Dinas' | 'Tamu Umum',
    visitorName: '',
    institution: '',
    phone: '',
    targetOfficialId: '',
    targetUnit: 'Pelayanan Terpadu (PATEN)',
    purpose: '',
    notes: '',
  });

  const loadEntries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/guestbook');
      const json = await res.json();
      if (res.ok) setEntries(json.entries ?? []);
    } catch {
      onNotify('error', 'Gagal memuat buku tamu digital.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const off = officials.find((o) => String(o.id) === form.targetOfficialId);
      const res = await authFetch('/api/admin/guestbook', {
        method: 'POST',
        body: JSON.stringify({
          visitorType: form.visitorType,
          visitorName: form.visitorName,
          institution: form.institution || '-',
          phone: form.phone || '-',
          targetOfficialId: off?.id ?? null,
          targetOfficialName: off?.fullName || '',
          targetUnit: off?.section || form.targetUnit,
          purpose: form.purpose,
          notes: form.notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal mencatat tamu.');
      setAddOpen(false);
      setForm({
        visitorType: 'Tamu Umum',
        visitorName: '',
        institution: '',
        phone: '',
        targetOfficialId: '',
        targetUnit: 'Pelayanan Terpadu (PATEN)',
        purpose: '',
        notes: '',
      });
      onNotify('success', 'Data tamu berhasil dicatat di meja resepsionis.');
      await loadEntries();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  const handleCheckout = async (id: number) => {
    try {
      const res = await authFetch(`/api/admin/guestbook/${id}/checkout`, { method: 'PATCH' });
      if (!res.ok) throw new Error('Gagal mencatat jam pulang.');
      onNotify('success', 'Tamu ditandai selesai / checkout.');
      await loadEntries();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal checkout.');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await authFetch(`/api/admin/guestbook/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus catatan tamu.');
      onNotify('success', 'Catatan tamu dihapus.');
      await loadEntries();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus.');
    }
  };

  const filtered = entries.filter((e) => {
    if (typeFilter !== 'all' && e.visitorType !== typeFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${e.visitorName} ${e.institution} ${e.purpose} ${e.targetOfficialName} ${e.targetUnit}`.toLowerCase().includes(q);
  });

  const qrUrl = `${window.location.origin}/buku-tamu`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-xl p-5 no-print">
        <div>
          <h2 className="text-lg font-bold text-[#0F294A] flex items-center gap-2">
            <BookOpenCheck className="w-5 h-5 text-emerald-600" />
            Buku Tamu Digital Berbasis QR Code &amp; Kamera
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pencatatan Kunjungan Dinas &amp; Tamu Umum via QR Lobi (/buku-tamu) atau input cepat meja resepsionis.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/buku-tamu"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Form Publik QR
          </a>
          <button
            type="button"
            onClick={() =>
              exportRowsToExcel(
                'buku-tamu-digital.xlsx',
                'Buku Tamu',
                ['Waktu Masuk', 'Jenis', 'Nama Tamu', 'Instansi', 'Telepon', 'Pejabat Tujuan', 'Unit', 'Keperluan', 'Waktu Pulang'],
                filtered.map((e) => [
                  formatDateTime(e.checkInAt), e.visitorType, e.visitorName, e.institution, e.phone,
                  e.targetOfficialName, e.targetUnit, e.purpose, e.checkOutAt ? formatDateTime(e.checkOutAt) : '-',
                ]),
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Ekspor Excel
          </button>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857] cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Input Resepsionis
          </button>
        </div>
      </div>

      <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 no-print">
        <button
          type="button"
          onClick={() => setTab('log')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${
            tab === 'log' ? 'bg-[#0F294A] text-white' : 'text-slate-600'
          }`}
        >
          <BookOpenCheck className="w-3.5 h-3.5" /> Log Kunjungan ({entries.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('qr')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${
            tab === 'qr' ? 'bg-[#0F294A] text-white' : 'text-slate-600'
          }`}
        >
          <QrCode className="w-3.5 h-3.5" /> Cetak Poster QR Lobi
        </button>
      </div>

      {tab === 'log' ? (
        <div className="civic-card bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama tamu, instansi, keperluan..." className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs" />
            </div>
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
              <option value="all">Semua Jenis Tamu</option>
              <option value="Kunjungan Dinas">Kunjungan Dinas</option>
              <option value="Tamu Umum">Tamu Umum</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Foto</th>
                  <th className="px-4 py-2.5 font-semibold">Tamu &amp; Instansi</th>
                  <th className="px-4 py-2.5 font-semibold">Tujuan</th>
                  <th className="px-4 py-2.5 font-semibold">Keperluan</th>
                  <th className="px-4 py-2.5 font-semibold">Waktu Masuk / Pulang</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">Memuat buku tamu...</td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">Belum ada kunjungan tamu.</td></tr>
                ) : (
                  filtered.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5">
                        {safeImageUrl(e.photoUrl) ? (
                          <img src={safeImageUrl(e.photoUrl)} alt={e.visitorName} className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-400">
                            {e.visitorName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-bold text-[#0F294A]">{e.visitorName}</div>
                        <div className="text-[11px] text-slate-500">{e.visitorType} · {e.institution}</div>
                        <div className="font-mono text-[10px] text-slate-400">{e.phone}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-800">{e.targetUnit}</div>
                        <div className="text-[11px] text-slate-500">{e.targetOfficialName || '-'}</div>
                      </td>
                      <td className="px-4 py-2.5 max-w-[240px] text-slate-700">{e.purpose}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] tabular-nums">
                        <div className="text-slate-700">{formatDateTime(e.checkInAt)}</div>
                        {e.checkOutAt ? (
                          <div className="text-emerald-700">Pulang: {formatDateTime(e.checkOutAt)}</div>
                        ) : (
                          <div className="text-amber-700 font-semibold">Sedang Berkunjung</div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        {!e.checkOutAt && (
                          <button type="button" onClick={() => handleCheckout(e.id)} title="Tandai Selesai" className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer">
                            <LogOut className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button type="button" onClick={() => handleDelete(e.id)} title="Hapus" className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer">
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
      ) : (
        <div className="flex flex-col items-center space-y-4">
          <button type="button" onClick={() => window.print()} className="no-print inline-flex items-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
            <Printer className="w-4 h-4" /> Cetak Poster QR Lobi
          </button>
          <div className="w-full max-w-md rounded-2xl border-4 border-[#0F294A] bg-white p-8 text-center shadow-lg space-y-4">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">Pemerintah Kabupaten Sumedang</div>
            <h3 className="text-2xl font-extrabold text-[#0F294A]">BUKU TAMU DIGITAL</h3>
            <p className="text-sm font-semibold text-slate-700">Kecamatan {districtName}</p>
            <div className="inline-block rounded-2xl border-2 border-slate-200 p-4 bg-white">
              <QrCodeSvg value={qrUrl} size={200} />
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Pindai kode QR di atas dengan kamera ponsel Anda untuk mengisi Buku Tamu Digital (Kunjungan Dinas / Tamu Umum) beserta foto kehadiran.
            </p>
            <div className="font-mono text-[11px] text-slate-500 break-all">{qrUrl}</div>
            <div className="border-t border-slate-200 pt-3 text-[11px] text-slate-500">{address}</div>
          </div>
        </div>
      )}

      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print" onClick={() => setAddOpen(false)}>
          <form onSubmit={handleCreate} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0F294A]">Input Tamu Resepsionis</h3>
              <button type="button" onClick={() => setAddOpen(false)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Jenis Tamu</label>
                <select value={form.visitorType} onChange={(e) => setForm({ ...form, visitorType: e.target.value as typeof form.visitorType })} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="Tamu Umum">Tamu Umum</option>
                  <option value="Kunjungan Dinas">Kunjungan Dinas</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Telepon / WA</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
            </div>
            <div><label className="block font-semibold mb-1">Nama Lengkap *</label><input required value={form.visitorName} onChange={(e) => setForm({ ...form, visitorName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" /></div>
            <div><label className="block font-semibold mb-1">Instansi / Alamat</label><input value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Pejabat Tujuan</label>
                <select value={form.targetOfficialId} onChange={(e) => setForm({ ...form, targetOfficialId: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="">-- Umum / Loket --</option>
                  {officials.map((o) => <option key={o.id} value={String(o.id)}>{o.fullName}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Unit / Seksi</label>
                <input value={form.targetUnit} onChange={(e) => setForm({ ...form, targetUnit: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            </div>
            <div><label className="block font-semibold mb-1">Keperluan *</label><textarea required rows={2} value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" /></div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setAddOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold cursor-pointer">Batal</button>
              <button type="submit" disabled={saving} className="rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white cursor-pointer">{saving ? 'Menyimpan...' : 'Simpan'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
