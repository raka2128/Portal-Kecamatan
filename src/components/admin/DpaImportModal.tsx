import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import {
  downloadDpaExcelTemplate,
  parseDpaImportFile,
  type ParsedDpaImportRow,
} from '../../lib/dpaExcel.ts';
import { authFetch } from '../../lib/api.ts';
import { formatRupiah } from '../../shared/format.ts';
import type { DpaDocument, DpaRincianBelanja, DpaSubKegiatan } from '../../shared/types.ts';

interface DpaImportModalProps {
  doc: DpaDocument;
  existingSubs: DpaSubKegiatan[];
  existingRincian: DpaRincianBelanja[];
  onClose: () => void;
  onImported: () => Promise<void>;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function DpaImportModal({
  doc,
  existingSubs,
  existingRincian,
  onClose,
  onImported,
  onToast,
}: DpaImportModalProps) {
  const [rows, setRows] = useState<ParsedDpaImportRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [onDuplicate, setOnDuplicate] = useState<'skip' | 'update'>('skip');
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [parseError, setParseError] = useState('');

  const existingKeys = useMemo(() => {
    const subCodeById = new Map(existingSubs.map((s) => [s.id, s.kodeSubKegiatan]));
    const set = new Set<string>();
    for (const r of existingRincian) {
      const subCode = subCodeById.get(r.subKegiatanId);
      if (subCode) set.add(`${subCode}::${r.kodeRekening}`);
    }
    return set;
  }, [existingSubs, existingRincian]);

  const validatedRows = useMemo(() => {
    const seenInFile = new Set<string>();
    return rows.map((r) => {
      const key = `${r.kodeSubKegiatan}::${r.kodeRekening}`;
      const isExistingDup = existingKeys.has(key);
      const isFileDup = seenInFile.has(key);
      seenInFile.add(key);
      return { ...r, isExistingDup, isFileDup };
    });
  }, [rows, existingKeys]);

  const validRows = validatedRows.filter((r) => r.errors.length === 0);
  const errorCount = validatedRows.length - validRows.length;
  const dupCount = validatedRows.filter((r) => r.isExistingDup || r.isFileDup).length;

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setParsing(true);
    setParseError('');
    try {
      const parsed = await parseDpaImportFile(file);
      setRows(parsed);
      setFileName(file.name);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Gagal membaca berkas.');
      setRows([]);
    } finally {
      setParsing(false);
    }
  };

  const handleCommit = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    try {
      const res = await authFetch('/api/admin/dpa/import', {
        method: 'POST',
        body: JSON.stringify({
          dpaId: doc.id,
          onDuplicate,
          rows: validRows.map(({ errors: _e, rowNumber: _rn, isExistingDup: _d1, isFileDup: _d2, ...rest }) => rest),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal mengimpor data DPA.');
      onToast('success', json.message || 'Data DPA berhasil diimpor.');
      await onImported();
      onClose();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengimpor data.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/70 p-4">
      <div className="w-full max-w-5xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between bg-[#0F294A] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-300" />
            <div>
              <h2 className="text-sm font-bold">Impor Excel / CSV Rincian DPA-SKPD (SIPD RI)</h2>
              <p className="text-[11px] text-slate-300">
                Target Dokumen: {doc.nomorDpa} ({doc.jenisDpa} {doc.tahunAnggaran})
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded bg-white/10 p-1.5 hover:bg-white/20 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#0F294A]">1. Siapkan Berkas Template Excel (.xlsx) atau Ekspor CSV SIPD RI</div>
              <p className="text-[11px] text-slate-600">
                Sistem otomatis mendeteksi header standar template maupun variasi SIPD RI dan memeriksa duplikasi kode rekening sebelum disimpan.
              </p>
            </div>
            <button
              type="button"
              onClick={downloadDpaExcelTemplate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F294A] bg-white px-3.5 py-2 text-xs font-bold text-[#0F294A] hover:bg-blue-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download Template Excel DPA
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-bold text-white hover:bg-[#193F6F] cursor-pointer">
              <Upload className="h-4 w-4" />
              {parsing ? 'Membaca berkas...' : fileName ? `Ganti Berkas (${fileName})` : 'Pilih File .xlsx / .csv'}
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => void handleFileChange(e.target.files?.[0] ?? null)}
              />
            </label>

            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-600">Jika kode rekening duplikat:</span>
              <select
                value={onDuplicate}
                onChange={(e) => setOnDuplicate(e.target.value as 'skip' | 'update')}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="skip">Lewati baris duplikat</option>
                <option value="update">Perbarui nominal yang ada</option>
              </select>
            </div>
          </div>

          {parseError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {parseError}
            </div>
          )}

          {validatedRows.length > 0 && (
            <>
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
                <span className="text-slate-700">Total terbaca: <b className="font-mono">{validatedRows.length}</b> baris</span>
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Valid: <b className="font-mono">{validRows.length}</b>
                </span>
                {dupCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-amber-700">
                    <AlertTriangle className="h-3.5 w-3.5" /> Duplikat: <b className="font-mono">{dupCount}</b>
                  </span>
                )}
                {errorCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-red-600">
                    <AlertTriangle className="h-3.5 w-3.5" /> Galat: <b className="font-mono">{errorCount}</b>
                  </span>
                )}
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[820px] border-collapse text-left text-[11px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                      <th className="px-3 py-2">Baris</th>
                      <th className="px-3 py-2">Sub-Kegiatan</th>
                      <th className="px-3 py-2">Kode Rekening &amp; Uraian</th>
                      <th className="px-3 py-2 text-right">Pagu Murni</th>
                      <th className="px-3 py-2 text-right">Pagu Perubahan</th>
                      <th className="px-3 py-2">Validasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {validatedRows.slice(0, 100).map((r) => (
                      <tr key={r.rowNumber} className={r.errors.length > 0 ? 'bg-red-50/60' : r.isExistingDup ? 'bg-amber-50/50' : ''}>
                        <td className="px-3 py-2 font-mono text-slate-500">#{r.rowNumber}</td>
                        <td className="px-3 py-2">
                          <div className="font-mono text-[10px] font-bold text-[#0F294A]">{r.kodeSubKegiatan}</div>
                          <div className="text-slate-600 line-clamp-1">{r.namaSubKegiatan}</div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-mono text-[10px] font-bold">{r.kodeRekening}</div>
                          <div className="text-slate-700 line-clamp-1">{r.uraianBelanja}</div>
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{formatRupiah(r.paguMurni)}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{formatRupiah(r.paguPerubahan)}</td>
                        <td className="px-3 py-2">
                          {r.errors.length > 0 ? (
                            <span className="font-semibold text-red-700">{r.errors.join(', ')}</span>
                          ) : r.isFileDup ? (
                            <span className="font-semibold text-amber-700">Duplikat di file</span>
                          ) : r.isExistingDup ? (
                            <span className="font-semibold text-amber-700">Sudah ada ({onDuplicate === 'update' ? 'Perbarui' : 'Lewati'})</span>
                          ) : (
                            <span className="font-semibold text-emerald-700">Siap Impor</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer">
            Batal
          </button>
          <button
            type="button"
            disabled={validRows.length === 0 || importing}
            onClick={() => void handleCommit()}
            className="civic-3d-btn rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            {importing ? 'Menyimpan...' : `Simpan ${validRows.length} Baris Valid`}
          </button>
        </div>
      </div>
    </div>
  );
}
