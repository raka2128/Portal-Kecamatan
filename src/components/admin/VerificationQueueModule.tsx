import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  XCircle,
  Clock,
  X,
  ArrowRight,
} from 'lucide-react';
import type { AdminDashboardData, VerificationItem } from '../../shared/types.ts';
import { formatDateTime, formatRupiah, STATUS_LABELS } from '../../shared/format.ts';
import { authFetch } from '../../lib/api.ts';

interface VerificationQueueModuleProps {
  data: AdminDashboardData;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error', text: string) => void;
}

const FIELD_LABELS: Record<string, string> = {
  totalPopulation: 'Total Penduduk',
  totalHouseholds: 'Kepala Keluarga (KK)',
  maleCount: 'Laki-laki',
  femaleCount: 'Perempuan',
  birthsMonth: 'Kelahiran Bulan Ini',
  deathsMonth: 'Kematian Bulan Ini',
  movedInMonth: 'Pindah Masuk',
  movedOutMonth: 'Pindah Keluar',
  spptPaidCount: 'SPPT Lunas',
  realizedAmount: 'Realisasi PBB (Rp)',
  targetAmount: 'Target PBB (Rp)',
  toddlersCount: 'Jumlah Balita',
  stuntingCases: 'Kasus Stunting',
  immunizationCoverage: 'Cakupan Imunisasi (%)',
  assetCode: 'Kode Aset',
  assetName: 'Nama Aset',
  category: 'Kategori',
  quantity: 'Jumlah',
  unit: 'Satuan',
  valuationAmount: 'Nilai Aset (Rp)',
  conditionStatus: 'Kondisi',
  acquiredYear: 'Tahun Perolehan',
  villageLetterNo: 'Nomor Surat Desa',
  letterType: 'Jenis Surat',
  applicantName: 'Nama Pemohon',
  subject: 'Perihal',
  status: 'Status',
};

function formatFieldVal(key: string, val: unknown): string {
  if (val === undefined || val === null || val === '') return '-';
  if (typeof val === 'number') {
    if (key.toLowerCase().includes('amount')) return formatRupiah(val);
    return new Intl.NumberFormat('id-ID').format(val);
  }
  return String(val);
}

export function VerificationQueueModule({
  data,
  onRefresh,
  onToast,
}: VerificationQueueModuleProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedDiff, setSelectedDiff] = useState<VerificationItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<VerificationItem | null>(null);
  const [revisionNote, setRevisionNote] = useState('');
  const [processingId, setProcessingId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    return data.verificationQueue.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      return true;
    });
  }, [data.verificationQueue, statusFilter, categoryFilter]);

  const handleApprove = async (item: VerificationItem) => {
    setProcessingId(item.id);
    try {
      const res = await authFetch(`/api/admin/queue/${item.id}/approve`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyetujui data.');
      setSelectedDiff(null);
      await onRefresh();
      onToast('success', json.message);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyetujui data.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectSubmit = async () => {
    if (!rejectTarget) return;
    if (revisionNote.trim().length < 5) {
      onToast('error', 'Mohon isi catatan revisi minimal 5 karakter.');
      return;
    }
    setProcessingId(rejectTarget.id);
    try {
      const res = await authFetch(`/api/admin/queue/${rejectTarget.id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ revisionNote: revisionNote.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal mengirim catatan revisi.');
      setRejectTarget(null);
      setSelectedDiff(null);
      setRevisionNote('');
      await onRefresh();
      onToast('success', json.message);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menolak data.');
    } finally {
      setProcessingId(null);
    }
  };

  const diffKeys = useMemo(() => {
    if (!selectedDiff) return [];
    const keys = new Set([
      ...Object.keys(selectedDiff.payloadBefore || {}),
      ...Object.keys(selectedDiff.payloadAfter || {}),
    ]);
    return Array.from(keys);
  }, [selectedDiff]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#0F294A]">Pusat Verifikasi Data (Staging & Approval)</h2>
          <p className="text-sm text-slate-600">
            Periksa perbandingan perubahan data dari portal desa sebelum masuk ke rekapitulasi resmi kecamatan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter kategori verifikasi"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="all">Semua Kategori</option>
            <option value="Mutasi Penduduk">Mutasi Penduduk</option>
            <option value="Setoran PBB">Setoran PBB</option>
            <option value="Laporan Kesehatan/Stunting">Kesehatan & Stunting</option>
            <option value="Aset Desa">Aset Desa</option>
            <option value="Pengantar Surat">Pengantar Surat</option>
          </select>
          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
            {[
              { id: 'pending' as const, label: 'Menunggu' },
              { id: 'approved' as const, label: 'Disetujui' },
              { id: 'rejected' as const, label: 'Revisi' },
              { id: 'all' as const, label: 'Semua' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStatusFilter(s.id)}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  statusFilter === s.id
                    ? 'bg-white text-[#0F294A] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada antrean data pada filter status ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Referensi & Desa</th>
                  <th className="px-4 py-3">Kategori & Ringkasan</th>
                  <th className="px-4 py-3">Pengirim</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi Verifikasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold text-[#0F294A]">
                        {item.referenceNo}
                      </div>
                      <div className="text-xs text-slate-600">{item.villageName}</div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        {formatDateTime(item.submittedAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="text-xs font-medium text-slate-500">
                        {item.category} · {item.periodLabel}
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-slate-900">
                        {item.title}
                      </div>
                      {item.revisionNote && (
                        <p className="mt-1 text-xs text-red-700">
                          Catatan Revisi: {item.revisionNote}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-slate-600">
                      {item.submittedBy}
                    </td>
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          item.status === 'approved'
                            ? 'text-emerald-700'
                            : item.status === 'rejected'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {item.status === 'approved' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : item.status === 'rejected' ? (
                          <XCircle className="h-3.5 w-3.5" />
                        ) : (
                          <Clock className="h-3.5 w-3.5" />
                        )}
                        {STATUS_LABELS[item.status] ?? item.status}
                      </span>
                      {item.reviewerName && (
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          Oleh {item.reviewerName}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedDiff(item)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Detail Diff
                        </button>
                        {item.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              disabled={processingId === item.id}
                              onClick={() => handleApprove(item)}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Setujui (ACC)
                            </button>
                            <button
                              type="button"
                              disabled={processingId === item.id}
                              onClick={() => {
                                setRejectTarget(item);
                                setRevisionNote('');
                              }}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Tolak
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Diff Modal */}
      {selectedDiff && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setSelectedDiff(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <div className="font-mono text-xs text-slate-500">
                  {selectedDiff.referenceNo} · {selectedDiff.villageName} · {selectedDiff.category}
                </div>
                <h3 className="mt-0.5 text-lg font-bold text-[#0F294A]">
                  Detail Perubahan (Diff) Data Desa
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDiff(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6">
              <p className="text-sm font-medium text-slate-800">{selectedDiff.title}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Dikirim oleh: {selectedDiff.submittedBy} · {formatDateTime(selectedDiff.submittedAt)}
              </p>

              <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <tr>
                      <th className="px-4 py-2.5">Atribut Data</th>
                      <th className="px-4 py-2.5">Sebelum Perubahan</th>
                      <th className="px-4 py-2.5 text-center w-8" />
                      <th className="px-4 py-2.5">Sesudah (Usulan Desa)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {diffKeys.map((key) => {
                      const beforeVal = selectedDiff.payloadBefore?.[key];
                      const afterVal = selectedDiff.payloadAfter?.[key];
                      const changed = JSON.stringify(beforeVal) !== JSON.stringify(afterVal);
                      return (
                        <tr key={key} className={changed ? 'bg-emerald-50/40' : ''}>
                          <td className="px-4 py-2.5 font-medium text-slate-700">
                            {FIELD_LABELS[key] ?? key}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-slate-500 tabular-nums">
                            {formatFieldVal(key, beforeVal)}
                          </td>
                          <td className="px-1 py-2.5 text-center text-slate-400">
                            {changed && <ArrowRight className="inline h-3.5 w-3.5 text-emerald-600" />}
                          </td>
                          <td
                            className={`px-4 py-2.5 font-mono tabular-nums ${
                              changed ? 'font-bold text-emerald-800' : 'text-slate-700'
                            }`}
                          >
                            {formatFieldVal(key, afterVal)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {selectedDiff.status === 'pending' && (
                <div className="mt-6 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRejectTarget(selectedDiff);
                      setRevisionNote('');
                    }}
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    Tolak / Minta Revisi
                  </button>
                  <button
                    type="button"
                    disabled={processingId === selectedDiff.id}
                    onClick={() => handleApprove(selectedDiff)}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {processingId === selectedDiff.id ? 'Memproses...' : 'Setujui (ACC) & Perbarui Rekap'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reject Note Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setRejectTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#0F294A]">Tolak / Minta Revisi Data</h3>
            <p className="mt-1 text-xs text-slate-600">
              Catatan di bawah akan dikirim balik ke admin {rejectTarget.villageName} ({rejectTarget.referenceNo}).
            </p>
            <textarea
              rows={4}
              value={revisionNote}
              onChange={(e) => setRevisionNote(e.target.value)}
              placeholder="Contoh: Jumlah balita berubah tanpa berita acara mutasi, mohon lampirkan data Posyandu lengkap."
              className="mt-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={processingId === rejectTarget.id}
                onClick={handleRejectSubmit}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                Kirim Catatan Revisi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
