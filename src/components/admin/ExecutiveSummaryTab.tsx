import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { ArrowRight, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import type { AdminDashboardData } from '../../shared/types.ts';
import {
  formatCompactRupiah,
  formatDateTime,
  formatNumber,
} from '../../shared/format.ts';

interface ExecutiveSummaryTabProps {
  data: AdminDashboardData;
  onNavigate: (tab: string) => void;
}

export function ExecutiveSummaryTab({ data, onNavigate }: ExecutiveSummaryTabProps) {
  const { stats, pbb, population, health, verificationQueue, syncLogs } = data;

  const pbbChartData = pbb.map((row) => ({
    desa: row.villageName ?? '-',
    targetJt: Number((row.targetAmount / 1_000_000).toFixed(1)),
    realisasiJt: Number((row.realizedAmount / 1_000_000).toFixed(1)),
    pct: row.targetAmount > 0 ? Number(((row.realizedAmount / row.targetAmount) * 100).toFixed(1)) : 0,
  }));

  const popStuntingData = population.map((row) => {
    const h = health.find((item) => item.villageId === row.villageId);
    return {
      desa: row.villageName ?? '-',
      penduduk: row.totalPopulation,
      stunting: h?.stuntingCases ?? 0,
    };
  });

  const pendingItems = verificationQueue.filter((q) => q.status === 'pending').slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Penduduk Kecamatan</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
            {formatNumber(stats.totalPopulation)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {formatNumber(stats.totalHouseholds)} KK · {stats.totalVillages} desa terdata
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Realisasi PBB-P2 2026</p>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {stats.pbbPercentage.toFixed(1).replace('.', ',')}%
          </p>
          <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            {formatCompactRupiah(stats.pbbRealized)} / {formatCompactRupiah(stats.pbbTarget)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('verification')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-amber-500"
        >
          <p className="text-xs font-medium text-slate-500">Antrean Verifikasi Masuk</p>
          <p className="mt-2 font-mono text-2xl font-bold text-amber-600 tabular-nums">
            {stats.pendingVerifications}
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#0F294A]">
            Periksa Detail Diff <ArrowRight className="h-3.5 w-3.5" />
          </p>
        </button>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Nilai Aset Desa</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
            {formatCompactRupiah(stats.totalAssetValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {stats.totalAssetCount} kode inventaris · {stats.totalStuntingCases} balita stunting
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0F294A]">
                Perbandingan Target vs Realisasi PBB-P2 per Desa
              </h3>
              <p className="text-xs text-slate-500">Dalam satuan Juta Rupiah (Tahun Anggaran 2026)</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('recap')}
              className="text-xs font-semibold text-[#0F294A] hover:underline"
            >
              Buka Rekap
            </button>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pbbChartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="desa" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    `Rp ${Number(value).toLocaleString('id-ID')} Jt`,
                    name === 'targetJt' ? 'Target' : 'Realisasi',
                  ]}
                  contentStyle={{ borderRadius: 8, borderColor: '#CBD5E1', fontSize: 12 }}
                />
                <Legend
                  formatter={(v) => (v === 'targetJt' ? 'Target PBB' : 'Realisasi Lunas')}
                  wrapperStyle={{ fontSize: 12 }}
                />
                <Bar dataKey="targetJt" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="realisasiJt" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0F294A]">
                Sebaran Penduduk per Desa
              </h3>
              <p className="text-xs text-slate-500">Data terverifikasi periode Desember 2026</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-semibold text-[#0F294A] hover:underline"
            >
              Cetak Laporan
            </button>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={popStuntingData} layout="vertical" margin={{ top: 4, right: 16, left: 16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis type="category" dataKey="desa" width={82} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip
                  formatter={(value: unknown) => [`${formatNumber(Number(value))} jiwa`, 'Penduduk']}
                  contentStyle={{ borderRadius: 8, borderColor: '#CBD5E1', fontSize: 12 }}
                />
                <Bar dataKey="penduduk" fill="#0F294A" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Pending Verification & Latest Sync Logs */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-6 rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F294A]">Antrean Verifikasi Prioritas</h3>
            <button
              type="button"
              onClick={() => onNavigate('verification')}
              className="text-xs font-semibold text-[#0F294A] hover:underline"
            >
              Lihat semua ({stats.pendingVerifications})
            </button>
          </div>

          {pendingItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
              <CheckCircle2 className="mb-2 h-6 w-6 text-emerald-600" />
              Seluruh laporan desa telah selesai diverifikasi.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingItems.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500">
                      <span className="font-mono">{item.referenceNo}</span> · {item.villageName} ·{' '}
                      <span className="font-medium text-amber-700">{item.category}</span>
                    </div>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900 truncate">
                      {item.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('verification')}
                    className="shrink-0 whitespace-nowrap rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
                  >
                    Tinjau
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="xl:col-span-6 rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F294A]">Aktivitas Sinkronisasi API Terbaru</h3>
            <button
              type="button"
              onClick={() => onNavigate('integrations')}
              className="text-xs font-semibold text-[#0F294A] hover:underline"
            >
              Kelola Node Desa
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {syncLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                    {log.httpStatus === 200 ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    )}
                    <span>{log.villageName}</span>
                    <span className="font-normal text-slate-400">· {log.category}</span>
                  </div>
                  <p className="mt-0.5 text-slate-500 truncate">{log.message}</p>
                </div>
                <div className="shrink-0 text-right font-mono text-[11px] tabular-nums">
                  <div className={log.httpStatus === 200 ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                    HTTP {log.httpStatus}
                  </div>
                  <div className="text-slate-400 inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatDateTime(log.syncedAt)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
