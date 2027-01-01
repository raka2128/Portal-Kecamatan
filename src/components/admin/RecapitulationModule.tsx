import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  LineChart,
  Line,
} from 'recharts';
import { CheckCircle2, FileSignature, Clock, XCircle } from 'lucide-react';
import type { AdminDashboardData } from '../../shared/types.ts';
import {
  formatDateTime,
  formatNumber,
  formatPercent,
  formatRupiah,
  STATUS_LABELS,
} from '../../shared/format.ts';
import { authFetch } from '../../lib/api.ts';

type RecapTab = 'population' | 'pbb' | 'health' | 'assets' | 'letters';

interface RecapitulationModuleProps {
  data: AdminDashboardData;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function RecapitulationModule({
  data,
  onRefresh,
  onToast,
}: RecapitulationModuleProps) {
  const [activeTab, setActiveTab] = useState<RecapTab>('population');
  const [updatingLetterId, setUpdatingLetterId] = useState<number | null>(null);

  const { population, pbb, health, assets, letters } = data;

  const agePyramidData = useMemo(() => {
    const sum = (k: 'age0To14' | 'age15To24' | 'age25To44' | 'age45To64' | 'age65Plus') =>
      population.reduce((s, r) => s + Number(r[k] || 0), 0);
    return [
      { kelompok: '0–14 Thn', jumlah: sum('age0To14') },
      { kelompok: '15–24 Thn', jumlah: sum('age15To24') },
      { kelompok: '25–44 Thn', jumlah: sum('age25To44') },
      { kelompok: '45–64 Thn', jumlah: sum('age45To64') },
      { kelompok: '65+ Thn', jumlah: sum('age65Plus') },
    ];
  }, [population]);

  const rankedPbb = useMemo(() => {
    return [...pbb]
      .map((r) => ({
        ...r,
        pct: r.targetAmount > 0 ? (r.realizedAmount / r.targetAmount) * 100 : 0,
      }))
      .sort((a, b) => b.pct - a.pct);
  }, [pbb]);

  const healthTrendData = useMemo(() => {
    return health.map((h) => ({
      desa: h.villageName ?? '-',
      sebelumnya: h.stuntingRatePrev,
      saatIni: h.toddlersCount > 0 ? Number(((h.stuntingCases / h.toddlersCount) * 100).toFixed(1)) : 0,
    }));
  }, [health]);

  const assetTotals = useMemo(() => {
    const byCat = new Map<string, number>();
    let grand = 0;
    assets.forEach((a) => {
      grand += Number(a.valuationAmount || 0);
      byCat.set(a.category, (byCat.get(a.category) ?? 0) + Number(a.valuationAmount || 0));
    });
    return { grand, byCat };
  }, [assets]);

  const handleLetterAction = async (id: number, status: 'proses' | 'ditandatangani' | 'revisi') => {
    setUpdatingLetterId(id);
    try {
      const res = await authFetch(`/api/admin/letters/${id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memperbarui status surat.');
      await onRefresh();
      onToast('success', json.message);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal memproses surat.');
    } finally {
      setUpdatingLetterId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0F294A]">Rekapitulasi Data Terpadu</h2>
        <p className="text-sm text-slate-600">
          Agregasi resmi lintas sektor dari seluruh desa yang telah lolos tahap verifikasi kecamatan.
        </p>
      </div>

      {/* Multi-tab bar */}
      <div className="flex flex-wrap gap-1 rounded-xl bg-slate-200/70 p-1">
        {[
          { id: 'population' as const, label: 'Kependudukan' },
          { id: 'pbb' as const, label: 'Realisasi Pajak PBB' },
          { id: 'health' as const, label: 'Kesehatan & Kader' },
          { id: 'assets' as const, label: 'Aset & Inventaris' },
          { id: 'letters' as const, label: 'Layanan Surat' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`whitespace-nowrap shrink-0 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-[#0F294A] text-white shadow-sm'
                : 'text-slate-700 hover:bg-white/70'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Kependudukan */}
      {activeTab === 'population' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-[#0F294A] mb-3">
              Struktur Umur Penduduk Kecamatan Sumedang Utara
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={agePyramidData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="kelompok" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip
                    formatter={(v: unknown) => [`${formatNumber(Number(v))} jiwa`, 'Jumlah']}
                  />
                  <Bar dataKey="jumlah" fill="#0F294A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Desa</th>
                    <th className="px-4 py-3 text-right">Total Jiwa</th>
                    <th className="px-4 py-3 text-right">KK</th>
                    <th className="px-4 py-3 text-right">Laki-laki</th>
                    <th className="px-4 py-3 text-right">Perempuan</th>
                    <th className="px-4 py-3 text-right">Lahir</th>
                    <th className="px-4 py-3 text-right">Wafat</th>
                    <th className="px-4 py-3 text-right">Datang</th>
                    <th className="px-4 py-3 text-right">Pindah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {population.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-sans font-semibold text-slate-900">{r.villageName}</td>
                      <td className="px-4 py-3 text-right font-bold text-[#0F294A]">{formatNumber(r.totalPopulation)}</td>
                      <td className="px-4 py-3 text-right">{formatNumber(r.totalHouseholds)}</td>
                      <td className="px-4 py-3 text-right">{formatNumber(r.maleCount)}</td>
                      <td className="px-4 py-3 text-right">{formatNumber(r.femaleCount)}</td>
                      <td className="px-4 py-3 text-right text-emerald-700">+{r.birthsMonth}</td>
                      <td className="px-4 py-3 text-right text-red-600">-{r.deathsMonth}</td>
                      <td className="px-4 py-3 text-right text-emerald-700">+{r.movedInMonth}</td>
                      <td className="px-4 py-3 text-right text-amber-700">-{r.movedOutMonth}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Realisasi Pajak PBB */}
      {activeTab === 'pbb' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-[#0F294A] mb-3">
              Target vs Realisasi PBB-P2 per Desa (Juta Rp)
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={rankedPbb.map((r) => ({
                    desa: r.villageName ?? '-',
                    target: Number((r.targetAmount / 1_000_000).toFixed(1)),
                    realisasi: Number((r.realizedAmount / 1_000_000).toFixed(1)),
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="desa" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip formatter={(v: unknown) => `Rp ${Number(v).toLocaleString('id-ID')} Jt`} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="target" name="Target" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="realisasi" name="Realisasi" fill="#059669" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3 w-14">Rank</th>
                    <th className="px-4 py-3">Desa</th>
                    <th className="px-4 py-3 text-right">SPPT Lunas / Total</th>
                    <th className="px-4 py-3 text-right">Target (Rp)</th>
                    <th className="px-4 py-3 text-right">Realisasi (Rp)</th>
                    <th className="px-4 py-3 text-right">% Lunas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {rankedPbb.map((r, i) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold text-[#0F294A]">#{i + 1}</td>
                      <td className="px-4 py-3 font-sans font-semibold text-slate-900">{r.villageName}</td>
                      <td className="px-4 py-3 text-right">
                        {formatNumber(r.spptPaidCount)} / {formatNumber(r.spptCount)}
                      </td>
                      <td className="px-4 py-3 text-right">{formatRupiah(r.targetAmount)}</td>
                      <td className="px-4 py-3 text-right font-semibold">{formatRupiah(r.realizedAmount)}</td>
                      <td
                        className={`px-4 py-3 text-right font-bold ${
                          r.pct >= 90
                            ? 'text-emerald-700'
                            : r.pct >= 80
                              ? 'text-[#0F294A]'
                              : 'text-amber-700'
                        }`}
                      >
                        {formatPercent(r.realizedAmount, r.targetAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Kesehatan & Kader Desa */}
      {activeTab === 'health' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-[#0F294A] mb-3">
              Tren Penurunan Prevalensi Stunting (%) per Desa
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={healthTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="desa" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} unit="%" />
                  <Tooltip formatter={(v: unknown) => `${v}%`} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="sebelumnya" name="Semester Lalu" stroke="#D97706" strokeWidth={2} />
                  <Line type="monotone" dataKey="saatIni" name="Saat Ini" stroke="#059669" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Desa</th>
                    <th className="px-4 py-3 text-right">Posyandu</th>
                    <th className="px-4 py-3 text-right">Kader Aktif</th>
                    <th className="px-4 py-3 text-right">Ibu Hamil</th>
                    <th className="px-4 py-3 text-right">Balita</th>
                    <th className="px-4 py-3 text-right">Kasus Stunting</th>
                    <th className="px-4 py-3 text-right">Imunisasi (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {health.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-sans font-semibold text-slate-900">{r.villageName}</td>
                      <td className="px-4 py-3 text-right">{r.posyanduCount}</td>
                      <td className="px-4 py-3 text-right">{r.activeCadres}</td>
                      <td className="px-4 py-3 text-right">{r.pregnantMothers}</td>
                      <td className="px-4 py-3 text-right">{r.toddlersCount}</td>
                      <td className="px-4 py-3 text-right font-bold text-amber-700">{r.stuntingCases}</td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                        {r.immunizationCoverage.toFixed(1).replace('.', ',')}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Aset & Inventaris Desa */}
      {activeTab === 'assets' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Total Valuasi Aset Desa</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#0F294A] tabular-nums">
                {formatRupiah(assetTotals.grand)}
              </p>
            </div>
            {['Tanah', 'Bangunan', 'Jalan & Jembatan'].map((cat) => (
              <div key={cat} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Kategori {cat}</p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-800 tabular-nums">
                  {formatRupiah(assetTotals.byCat.get(cat) ?? 0)}
                </p>
              </div>
            ))}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Kode Aset</th>
                    <th className="px-4 py-3">Desa</th>
                    <th className="px-4 py-3">Nama Inventaris</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3 text-right">Volume</th>
                    <th className="px-4 py-3 text-right">Nilai Perolehan</th>
                    <th className="px-4 py-3">Kondisi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assets.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">{a.assetCode}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">{a.villageName}</td>
                      <td className="px-4 py-3 text-slate-800">{a.assetName}</td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{a.category}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatNumber(a.quantity)} {a.unit}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-[#0F294A] tabular-nums whitespace-nowrap">
                        {formatRupiah(a.valuationAmount)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-medium">
                        <span
                          className={
                            a.conditionStatus === 'Baik' ? 'text-emerald-700' : 'text-amber-700'
                          }
                        >
                          {a.conditionStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Layanan Surat Kecamatan */}
      {activeTab === 'letters' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">No. Surat Desa / Reg. Kecamatan</th>
                  <th className="px-4 py-3">Desa & Pemohon</th>
                  <th className="px-4 py-3">Jenis & Perihal</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi TTE / Registrasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {letters.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <div className="font-mono text-slate-800">{l.villageLetterNo}</div>
                      <div className="font-mono text-[11px] font-semibold text-[#0F294A]">
                        {l.districtRegNo ?? 'Belum diregistrasi'}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-semibold text-slate-900">{l.applicantName}</div>
                      <div className="text-slate-500">
                        {l.villageName} · {formatDateTime(l.requestedAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-semibold text-slate-800">{l.letterType}</div>
                      <div className="text-slate-500">{l.subject}</div>
                      {l.tteHash && (
                        <div className="mt-0.5 font-mono text-[11px] text-emerald-700">
                          TTE: {l.tteHash} ({l.tteSignedBy})
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          l.status === 'ditandatangani'
                            ? 'text-emerald-700'
                            : l.status === 'revisi'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {l.status === 'ditandatangani' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : l.status === 'revisi' ? (
                          <XCircle className="h-3.5 w-3.5" />
                        ) : (
                          <Clock className="h-3.5 w-3.5" />
                        )}
                        {STATUS_LABELS[l.status] ?? l.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                      {l.status !== 'ditandatangani' && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={updatingLetterId === l.id}
                            onClick={() => handleLetterAction(l.id, 'ditandatangani')}
                            className="inline-flex items-center gap-1 rounded-md bg-[#0F294A] px-2.5 py-1.5 font-semibold text-white hover:bg-[#193F6F] disabled:opacity-60"
                          >
                            <FileSignature className="h-3.5 w-3.5" />
                            Terbitkan & TTE
                          </button>
                          {l.status === 'menunggu' && (
                            <button
                              type="button"
                              disabled={updatingLetterId === l.id}
                              onClick={() => handleLetterAction(l.id, 'proses')}
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Proses
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
