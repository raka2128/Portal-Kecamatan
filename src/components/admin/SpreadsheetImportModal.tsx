import { useRef, useState } from 'react';
import { Download, FileSpreadsheet, Upload, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { readSpreadsheetRows } from '../../lib/excelTemplates.ts';

interface SpreadsheetImportModalProps<T> {
  open: boolean;
  title: string;
  description: string;
  onClose: () => void;
  onDownloadTemplate: () => void;
  parseRows: (rawRows: Record<string, unknown>[]) => T[];
  previewColumns: Array<{ header: string; getValue: (row: T) => string }>;
  onCommit: (rows: T[]) => Promise<{ message: string; unmatched?: string[] }>;
}

export function SpreadsheetImportModal<T>({
  open,
  title,
  description,
  onClose,
  onDownloadTemplate,
  parseRows,
  previewColumns,
  onCommit,
}: SpreadsheetImportModalProps<T>) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [parsed, setParsed] = useState<T[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; unmatched?: string[] } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleFile = async (file: File) => {
    setError(null);
    setResult(null);
    try {
      const raw = await readSpreadsheetRows(file);
      const rows = parseRows(raw);
      if (rows.length === 0) {
        setError('Tidak ditemukan baris data valid di file. Pastikan header sesuai template.');
        setParsed([]);
      } else {
        setParsed(rows);
        setFileName(file.name);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file Excel/CSV.');
      setParsed([]);
    }
  };

  const handleCommit = async () => {
    if (parsed.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await onCommit(parsed);
      setResult(res);
      setParsed([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengimpor data ke server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-[#0F294A] flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
              {title}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{description}</p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <button
            type="button"
            onClick={onDownloadTemplate}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F294A] hover:bg-slate-100 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Unduh Template Excel (.xlsx)
          </button>

          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193F6F] cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Pilih File Excel / CSV
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div className="space-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-900">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{result.message}</span>
            </div>
            {result.unmatched && result.unmatched.length > 0 && (
              <div className="text-[11px] text-amber-800 pl-6">
                Baris tidak cocok nama desa/pegawai: {result.unmatched.slice(0, 8).join(', ')}
                {result.unmatched.length > 8 ? ` (+${result.unmatched.length - 8} lainnya)` : ''}
              </div>
            )}
          </div>
        )}

        {parsed.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#0F294A]">
                Pratinjau Data: {parsed.length} baris dari <span className="font-mono">{fileName}</span>
              </span>
              <span className="text-slate-500">Menampilkan maks. 10 baris pertama</span>
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    {previewColumns.map((c) => (
                      <th key={c.header} className="px-3 py-2 font-semibold whitespace-nowrap">{c.header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsed.slice(0, 10).map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      {previewColumns.map((c) => (
                        <td key={c.header} className="px-3 py-1.5 text-slate-700 whitespace-nowrap">
                          {c.getValue(row)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={handleCommit}
            disabled={parsed.length === 0 || submitting}
            className="rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Mengimpor...' : `Sinkronkan ${parsed.length} Baris ke Database`}
          </button>
        </div>
      </div>
    </div>
  );
}
