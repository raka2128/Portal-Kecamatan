import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  FileText,
  RefreshCw,
  Search,
} from 'lucide-react';
import type { DistrictProfile, PublicDocument } from '../shared/types.ts';
import {
  formatDateLong,
  formatFileSize,
  formatNumber,
  sanitizeExternalUrl,
} from '../shared/format.ts';
import { DistrictEmblem } from './DistrictEmblem.tsx';
import { SumedangBackdrop, ThemeToggleButton } from './SumedangBackdrop.tsx';

interface PublicDocumentsPageProps {
  profile: DistrictProfile | null;
  onNavigateHome: () => void;
  onNavigate?: (path: string) => void;
}

const CATEGORIES = [
  'all',
  'Renstra',
  'Renja',
  'LKJIP',
  'SOP Pelayanan',
  'Maklumat Pelayanan',
  'Produk Hukum',
] as const;

export function PublicDocumentsPage({
  profile,
  onNavigateHome,
  onNavigate,
}: PublicDocumentsPageProps) {
  const [documents, setDocuments] = useState<PublicDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/public/documents');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memuat dokumen publik.');
      setDocuments(json.documents ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat dokumen publik.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const availableYears = useMemo(() => {
    const years = Array.from(new Set(documents.map((d) => d.fiscalYear))).sort(
      (a, b) => b - a,
    );
    return years;
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      if (category !== 'all' && d.category !== category) return false;
      if (yearFilter !== 'all' && String(d.fiscalYear) !== yearFilter) return false;
      if (!q) return true;
      return `${d.title} ${d.docNumber} ${d.category} ${d.description}`
        .toLowerCase()
        .includes(q);
    });
  }, [documents, category, yearFilter, search]);

  const totalDownloads = useMemo(
    () => documents.reduce((acc, d) => acc + (d.downloadCount || 0), 0),
    [documents],
  );

  const handleLink = (e: React.MouseEvent, path: string) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  const handleDownloadClick = (docId: number) => {
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === docId ? { ...d, downloadCount: (d.downloadCount || 0) + 1 } : d,
      ),
    );
  };

  const districtName = profile?.districtName || 'Sumedang Utara';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 relative">
      <SumedangBackdrop />
      <div className="civic-shell">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-2 sm:gap-8 px-3 sm:px-6 lg:px-8">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateHome();
              }}
              className="flex items-center gap-2 text-sm sm:text-base font-bold tracking-tight text-[#0F294A] whitespace-nowrap min-w-0"
            >
              <DistrictEmblem
                logoUrl={profile?.logoUrl ?? ''}
                alt={`Logo ${districtName}`}
                sizeClass="h-7 w-7 sm:h-8 sm:w-8 shrink-0"
              />
              <span className="truncate">Kec. {districtName}</span>
            </a>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <a
                href="/dokumen-publik"
                className="font-semibold text-[#0F294A] underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Dokumen Publik
              </a>
              <a
                href="/pengaduan"
                onClick={(e) => handleLink(e, '/pengaduan')}
                className="hover:text-[#0F294A] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Pengaduan
              </a>
              <a
                href="/galeri"
                onClick={(e) => handleLink(e, '/galeri')}
                className="hover:text-[#0F294A] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Galeri
              </a>
              <a
                href="/transparansi-anggaran"
                onClick={(e) => handleLink(e, '/transparansi-anggaran')}
                className="hover:text-[#0F294A] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Anggaran
              </a>
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <ThemeToggleButton compact />
              <button
                type="button"
                onClick={onNavigateHome}
                className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 sm:px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Beranda</span>
              </button>
            </div>
          </div>
          <nav
            aria-label="Navigasi informasi publik"
            className="flex md:hidden items-center gap-1 overflow-x-auto border-t border-slate-100 bg-slate-50/90 px-3 py-1.5 text-xs font-semibold"
          >
            <a href="/dokumen-publik" className="whitespace-nowrap shrink-0 rounded-md bg-[#0F294A] px-2.5 py-1.5 text-white">Dokumen</a>
            <a href="/pengaduan" onClick={(e) => handleLink(e, '/pengaduan')} className="whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-slate-600 hover:bg-white">Pengaduan</a>
            <a href="/galeri" onClick={(e) => handleLink(e, '/galeri')} className="whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-slate-600 hover:bg-white">Galeri</a>
            <a href="/transparansi-anggaran" onClick={(e) => handleLink(e, '/transparansi-anggaran')} className="whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-slate-600 hover:bg-white">Anggaran</a>
          </nav>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
          {/* Page Header */}
          <div className="border-b border-slate-200 pb-8">
            <p className="text-xs font-semibold text-slate-500">
              Keterbukaan Informasi Publik · PPID Kecamatan {districtName}
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#0F294A] sm:text-4xl [text-wrap:balance]">
              Produk Hukum &amp; Dokumen Publik
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Akses dan unduh dokumen perencanaan, pelaporan kinerja, standar operasional prosedur (SOP), maklumat pelayanan, serta produk hukum resmi Kecamatan {districtName}.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-3 max-w-2xl">
              <div className="bg-white p-4">
                <div className="text-xs font-medium text-slate-500">Total Dokumen Terbit</div>
                <div className="mt-1 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                  {formatNumber(documents.length)}
                </div>
              </div>
              <div className="bg-white p-4">
                <div className="text-xs font-medium text-slate-500">Total Unduhan Warga</div>
                <div className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {formatNumber(totalDownloads)}
                </div>
              </div>
              <div className="bg-white p-4">
                <div className="text-xs font-medium text-slate-500">Rentang Tahun</div>
                <div className="mt-1 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                  {availableYears.length > 0
                    ? availableYears.length === 1
                      ? availableYears[0]
                      : `${availableYears[availableYears.length - 1]}–${availableYears[0]}`
                    : '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="mt-8 space-y-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari judul, nomor dokumen, atau deskripsi..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-4 text-sm text-slate-900 placeholder:text-slate-400"
                />
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="doc-year-filter" className="text-xs font-semibold text-slate-600">
                  Tahun:
                </label>
                <select
                  id="doc-year-filter"
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="all">Semua Tahun</option>
                  {availableYears.map((y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void loadDocuments()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  Muat Ulang
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full border-b border-slate-200 pb-3 sm:flex-wrap">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`whitespace-nowrap shrink-0 min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0F294A] text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-300 hover:text-[#0F294A]'
                    }`}
                  >
                    {cat === 'all' ? 'Semua Kategori' : cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Document Catalog */}
          <div className="mt-6">
            {loading ? (
              <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#0F294A]" />
                <p className="mt-3 text-sm text-slate-600">Memuat katalog dokumen publik...</p>
              </div>
            ) : error ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
                <p className="text-sm font-semibold text-rose-700">{error}</p>
                <button
                  type="button"
                  onClick={() => void loadDocuments()}
                  className="mt-3 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Coba Lagi
                </button>
              </div>
            ) : filteredDocuments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <FileText className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-3 text-sm font-semibold text-slate-700">
                  Tidak ada dokumen yang sesuai filter pencarian.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCategory('all');
                    setYearFilter('all');
                  }}
                  className="mt-2 text-xs font-semibold text-[#0F294A] underline cursor-pointer"
                >
                  Reset semua filter
                </button>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="px-5 py-3.5">Dokumen &amp; Uraian</th>
                        <th className="px-4 py-3.5 whitespace-nowrap">Kategori</th>
                        <th className="px-4 py-3.5 whitespace-nowrap">Tahun</th>
                        <th className="px-4 py-3.5 whitespace-nowrap text-right">Ukuran / Unduhan</th>
                        <th className="px-5 py-3.5 whitespace-nowrap text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredDocuments.map((doc) => {
                        const isExternal = doc.sourceType === 'external' && !doc.fileUrl.startsWith('/uploads/');
                        const downloadHref = isExternal
                          ? sanitizeExternalUrl(doc.fileUrl)
                          : `/api/public/documents/${doc.id}/download`;

                        return (
                          <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="px-5 py-4 align-top">
                              <div className="flex items-start gap-3">
                                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#0F294A]">
                                  <FileText className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 leading-snug">
                                    {doc.title}
                                  </div>
                                  <div className="mt-1 text-xs text-slate-500">
                                    {doc.docNumber ? (
                                      <>
                                        <span className="font-mono">{doc.docNumber}</span>
                                        <span className="mx-1.5" aria-hidden="true">·</span>
                                      </>
                                    ) : null}
                                    <span>Terbit {formatDateLong(doc.publishedAt)}</span>
                                  </div>
                                  {doc.description ? (
                                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 max-w-2xl">
                                      {doc.description}
                                    </p>
                                  ) : null}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-4 align-top whitespace-nowrap text-xs font-semibold text-[#0F294A]">
                              {doc.category}
                            </td>
                            <td className="px-4 py-4 align-top whitespace-nowrap font-mono text-xs font-semibold text-slate-700 tabular-nums">
                              {doc.fiscalYear}
                            </td>
                            <td className="px-4 py-4 align-top whitespace-nowrap text-right text-xs text-slate-500 tabular-nums">
                              <div className="font-mono text-slate-700">
                                {doc.fileSize > 0 ? formatFileSize(doc.fileSize) : isExternal ? 'Tautan Eksternal' : 'PDF'}
                              </div>
                              <div className="mt-0.5">
                                {formatNumber(doc.downloadCount || 0)} unduhan
                              </div>
                            </td>
                            <td className="px-5 py-4 align-top whitespace-nowrap text-right">
                              <a
                                href={downloadHref}
                                target={isExternal ? '_blank' : undefined}
                                rel={isExternal ? 'noopener noreferrer' : undefined}
                                onClick={() => handleDownloadClick(doc.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#193F6F] transition-colors"
                              >
                                {isExternal ? (
                                  <>
                                    Buka <ExternalLink className="h-3.5 w-3.5" />
                                  </>
                                ) : (
                                  <>
                                    <Download className="h-3.5 w-3.5" /> Unduh
                                  </>
                                )}
                              </a>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
