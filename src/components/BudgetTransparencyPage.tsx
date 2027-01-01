import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  Search,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DistrictProfile, PublicDpaResponse } from '../shared/types.ts';
import { formatCompactRupiah, formatDateLong, formatRupiah } from '../shared/format.ts';
import { DistrictEmblem } from './DistrictEmblem.tsx';
import { SumedangBackdrop, ThemeToggleButton } from './SumedangBackdrop.tsx';

const EXPENSE_COLORS = ['#0F294A', '#059669', '#D97706', '#2563EB', '#7C3AED'];

interface BudgetTransparencyPageProps {
  profile?: DistrictProfile | null;
  onNavigateHome: () => void;
}

export function BudgetTransparencyPage({ profile, onNavigateHome }: BudgetTransparencyPageProps) {
  const [data, setData] = useState<PublicDpaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDocId, setSelectedDocId] = useState<number>(0);
  const [search, setSearch] = useState('');
  const [expandedSubs, setExpandedSubs] = useState<Set<number>>(new Set());

  const loadData = useCallback(async (dpaId?: number) => {
    setLoading(true);
    setError('');
    try {
      const url = dpaId ? `/api/public/dpa?dpaId=${dpaId}` : '/api/public/dpa';
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memuat transparansi anggaran.');
      setData(json);
      if (json.document?.id) setSelectedDocId(json.document.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const doc = data?.document ?? null;
  const hidePrice = Boolean(doc?.hideUnitPrice || doc?.publicDisplayMode === 'detail_no_price');
  const summaryOnly = doc?.publicDisplayMode === 'summary_only';

  const chartByProgram = useMemo(() => {
    return (data?.byProgramSummary ?? []).map((p) => ({
      name: p.kode,
      fullName: p.nama,
      Pagu: p.pagu,
      Realisasi: p.realisasi,
    }));
  }, [data]);

  const filteredRows = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    const out: {
      kodeProgram: string;
      namaProgram: string;
      sub: (typeof data.programs)[0]['kegiatans'][0]['subKegiatans'][0];
    }[] = [];

    for (const p of data.programs) {
      for (const k of p.kegiatans) {
        for (const s of k.subKegiatans) {
          if (!q) {
            out.push({ kodeProgram: p.kodeProgram, namaProgram: p.namaProgram, sub: s });
          } else {
            const subHit =
              p.namaProgram.toLowerCase().includes(q) ||
              p.kodeProgram.toLowerCase().includes(q) ||
              k.namaKegiatan.toLowerCase().includes(q) ||
              s.namaSubKegiatan.toLowerCase().includes(q) ||
              s.kodeSubKegiatan.toLowerCase().includes(q) ||
              s.rincian.some(
                (r) =>
                  r.kodeRekening.toLowerCase().includes(q) ||
                  r.uraianBelanja.toLowerCase().includes(q),
              );
            if (subHit) out.push({ kodeProgram: p.kodeProgram, namaProgram: p.namaProgram, sub: s });
          }
        }
      }
    }
    return out;
  }, [data, search]);

  const printableProfile = profile;
  void printableProfile;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 relative">
      <SumedangBackdrop />
      <div className="civic-shell">
        {/* Clean 3-zone header */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-2 sm:gap-6 px-3 sm:px-6 lg:px-8">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateHome();
              }}
              className="flex items-center gap-2 text-sm sm:text-base font-bold tracking-tight text-[#0F294A] whitespace-nowrap min-w-0"
            >
              <DistrictEmblem
                logoUrl={data?.logoUrl || profile?.logoUrl || ''}
                alt={`Logo Kecamatan ${data?.districtName ?? 'Sumedang Utara'}`}
                sizeClass="h-7 w-7 sm:h-8 sm:w-8 shrink-0"
              />
              <span className="truncate">Kec. {data?.districtName ?? 'Sumedang Utara'}</span>
            </a>

            <div className="hidden md:flex items-center gap-2 text-xs font-semibold text-slate-600 whitespace-nowrap">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
              Transparansi Anggaran · PPID Pembantu
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <ThemeToggleButton compact />
              <button
                type="button"
                onClick={onNavigateHome}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 sm:px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Beranda Portal</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
          {/* Intro + Filter */}
          <div className="civic-card rounded-2xl border border-slate-200 bg-white p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-xs font-semibold text-slate-500">
                Keterbukaan Informasi Berkala · UU No. 14 Tahun 2008 · Permendagri No. 77/2020 &amp; 90/2019
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F294A]">
                Transparansi Anggaran DPA-SKPD Kecamatan
              </h1>
              <p className="text-sm text-slate-600">
                Akses terbuka ringkasan pagu anggaran, realisasi belanja triwulanan, serta perbandingan program kerja Pemerintah Kecamatan {data?.districtName ?? 'Sumedang Utara'}.
              </p>
            </div>

            {data && data.availableDocuments.length > 0 && (
              <div className="flex flex-col gap-2 w-full sm:w-auto sm:min-w-[260px]">
                <label className="text-[11px] font-bold text-slate-600">
                  Pilih Tahun &amp; Jenis Dokumen DPA
                </label>
                <select
                  value={selectedDocId}
                  onChange={(e) => {
                    const nextId = Number(e.target.value);
                    setSelectedDocId(nextId);
                    void loadData(nextId);
                  }}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#0F294A]"
                >
                  {data.availableDocuments.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      TA {opt.tahunAnggaran} — {opt.jenisDpa} ({formatDateLong(opt.tanggalPengesahan)})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {loading ? (
            <div className="civic-card rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-600">
              <RefreshCw className="mx-auto h-6 w-6 animate-spin text-[#0F294A] mb-2" />
              Memuat data transparansi anggaran...
            </div>
          ) : error ? (
            <div className="civic-card rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
              {error}
            </div>
          ) : !doc || !data ? (
            <div className="civic-card rounded-xl border border-slate-200 bg-white p-12 text-center space-y-2">
              <Wallet className="mx-auto h-10 w-10 text-slate-400" />
              <div className="text-sm font-bold text-slate-700">Belum Ada Dokumen DPA yang Dipublikasikan</div>
              <p className="text-xs text-slate-500">
                Admin PPID Kecamatan belum mengaktifkan publikasi dokumen DPA untuk periode ini.
              </p>
            </div>
          ) : (
            <>
              {/* 4 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="civic-card rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs font-semibold text-slate-500">Total Pagu Anggaran</div>
                  <div className="mt-2 font-mono text-xl font-extrabold text-[#0F294A] tabular-nums">
                    {formatRupiah(data.grandTotals.activePagu)}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    {doc.jenisDpa} TA {doc.tahunAnggaran}
                  </div>
                </div>
                <div className="civic-card rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs font-semibold text-slate-500">Total Realisasi Belanja</div>
                  <div className="mt-2 font-mono text-xl font-extrabold text-emerald-700 tabular-nums">
                    {formatRupiah(data.grandTotals.totalRealisasi)}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Akumulasi TW I s.d. TW IV
                  </div>
                </div>
                <div className="civic-card rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs font-semibold text-slate-500">Sisa Anggaran</div>
                  <div className="mt-2 font-mono text-xl font-extrabold text-slate-800 tabular-nums">
                    {formatRupiah(data.grandTotals.sisaAnggaran)}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Belum direalisasikan
                  </div>
                </div>
                <div className="civic-card rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs font-semibold text-slate-500">Capaian Serapan</div>
                  <div className="mt-2 font-mono text-2xl font-extrabold text-blue-700 tabular-nums">
                    {data.grandTotals.persenSerapan.toFixed(2)}%
                  </div>
                  <div className="mt-2 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: `${Math.min(100, data.grandTotals.persenSerapan)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="civic-card lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="text-sm font-bold text-[#0F294A] mb-1">
                    Belanja Operasi vs Belanja Modal
                  </h2>
                  <p className="text-[11px] text-slate-500 mb-3">
                    Komposisi alokasi pagu berdasarkan kelompok akun Permendagri 90/2019
                  </p>
                  <div className="h-[260px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.byExpenseGroup}
                          dataKey="pagu"
                          nameKey="name"
                          cx="50%"
                          cy="48%"
                          innerRadius={52}
                          outerRadius={86}
                          paddingAngle={2}
                        >
                          {data.byExpenseGroup.map((_, idx) => (
                            <Cell key={idx} fill={EXPENSE_COLORS[idx % EXPENSE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val) => formatRupiah(Number(val))} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="civic-card lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="text-sm font-bold text-[#0F294A] mb-1">
                    Perbandingan Pagu vs Realisasi per Program
                  </h2>
                  <p className="text-[11px] text-slate-500 mb-3">
                    Seluruh program unsur kewilayahan Kecamatan (Bidang 7.01)
                  </p>
                  <div className="h-[260px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartByProgram} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis tickFormatter={(v) => formatCompactRupiah(Number(v)).replace('Rp ', '')} tick={{ fontSize: 11 }} />
                        <Tooltip
                          formatter={(val) => formatRupiah(Number(val))}
                          labelFormatter={(label) => {
                            const hit = chartByProgram.find((x) => x.name === label);
                            return hit ? `${hit.name} — ${hit.fullName}` : String(label);
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar dataKey="Pagu" fill="#0F294A" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Realisasi" fill="#059669" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* PPID Notice */}
              {doc.catatanPpid && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-slate-700 flex items-start gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-[#0F294A] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-[#0F294A]">Catatan PPID Pembantu: </span>
                    {doc.catatanPpid}
                  </div>
                </div>
              )}

              {/* Searchable Public Table */}
              <div className="civic-card overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
                  <div>
                    <h2 className="text-sm font-bold text-[#0F294A]">Tabel Transparansi Anggaran Publik</h2>
                    <p className="text-[11px] text-slate-500">
                      {summaryOnly
                        ? 'Menampilkan ringkasan per sub-kegiatan sesuai kebijakan PPID.'
                        : hidePrice
                          ? 'Menampilkan rincian rekening tanpa harga satuan sesuai kebijakan PPID.'
                          : 'Menampilkan rincian anggaran lengkap.'}
                    </p>
                  </div>
                  <div className="relative w-full sm:w-80">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari program, sub-kegiatan, rekening..."
                      className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                        <th className="px-4 py-3">Program / Sub-Kegiatan / Rekening</th>
                        <th className="px-3 py-3">Sumber Dana</th>
                        <th className="px-3 py-3 text-right">Pagu Anggaran</th>
                        <th className="px-3 py-3 text-right">Realisasi</th>
                        <th className="px-3 py-3 text-right">Sisa</th>
                        <th className="px-4 py-3 text-right">Serapan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                            Tidak ditemukan data yang sesuai kata kunci pencarian.
                          </td>
                        </tr>
                      ) : (
                        filteredRows.map(({ kodeProgram, sub }) => {
                          const isOpen = expandedSubs.has(sub.id);
                          const canExpand = !summaryOnly && sub.rincian.length > 0;
                          return (
                            <Fragment key={`pub-sub-group-${sub.id}`}>
                              <tr key={`pub-sub-${sub.id}`} className="hover:bg-slate-50/80">
                                <td className="px-4 py-3">
                                  <div className="flex items-start gap-1.5">
                                    {canExpand ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedSubs((prev) => {
                                            const n = new Set(prev);
                                            if (n.has(sub.id)) n.delete(sub.id);
                                            else n.add(sub.id);
                                            return n;
                                          })
                                        }
                                        className="mt-0.5 cursor-pointer text-[#0F294A]"
                                      >
                                        {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                      </button>
                                    ) : null}
                                    <div>
                                      <div className="font-mono text-[10px] font-bold text-slate-500">
                                        {kodeProgram} · {sub.kodeSubKegiatan}
                                      </div>
                                      <div className="font-bold text-[#0F294A]">{sub.namaSubKegiatan}</div>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-3 py-3 text-[11px] text-slate-600">{sub.sumberDana}</td>
                                <td className="px-3 py-3 text-right font-mono font-bold tabular-nums">{formatRupiah(sub.totals.activePagu)}</td>
                                <td className="px-3 py-3 text-right font-mono font-bold text-emerald-700 tabular-nums">{formatRupiah(sub.totals.totalRealisasi)}</td>
                                <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">{formatRupiah(sub.totals.sisaAnggaran)}</td>
                                <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">{sub.totals.persenSerapan.toFixed(1)}%</td>
                              </tr>
                              {canExpand && isOpen && sub.rincian.map((r) => (
                                <tr key={`pub-r-${r.id}`} className="bg-slate-50/70 text-[11px]">
                                  <td className="pl-11 pr-4 py-2">
                                    <div className="font-mono text-[10px] text-slate-500">{r.kodeRekening}</div>
                                    <div className="text-slate-800">{r.uraianBelanja}</div>
                                    {!hidePrice && r.hargaSatuan !== null && (
                                      <div className="font-mono text-[10px] text-slate-500">
                                        {r.koefisienVolume} {r.satuan} × {formatRupiah(r.hargaSatuan)}
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-3 py-2 text-[10px] text-slate-500">{r.metrics.belanjaSubGroup}</td>
                                  <td className="px-3 py-2 text-right font-mono tabular-nums">{formatRupiah(r.metrics.activePagu)}</td>
                                  <td className="px-3 py-2 text-right font-mono text-emerald-700 tabular-nums">{formatRupiah(r.metrics.totalRealisasi)}</td>
                                  <td className="px-3 py-2 text-right font-mono tabular-nums">{formatRupiah(r.metrics.sisaAnggaran)}</td>
                                  <td className="px-4 py-2 text-right font-mono tabular-nums">{r.metrics.persenSerapan.toFixed(1)}%</td>
                                </tr>
                              ))}
                            </Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </main>

        <footer className="mt-10 border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
          PPID Pembantu Pemerintah Kecamatan {data?.districtName ?? 'Sumedang Utara'} · Kabupaten {data?.regencyName ?? 'Sumedang'}
        </footer>
      </div>
    </div>
  );
}
