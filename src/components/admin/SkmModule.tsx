import React from 'react';
import { Printer, Download, ExternalLink, Trash2, QrCode } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import type { SkmSummary, SkmSurvey } from '../../shared/types';
import { QrCodeSvg } from '../QrCodeSvg';
import { SKM_ELEMENTS, exportToCsv, formatDateTime } from '../../shared/format';
import { authFetch } from '../../lib/api';

interface SkmModuleProps {
  skmSummary?: SkmSummary;
  skmSurveys?: SkmSurvey[];
  districtName: string;
  isSuperAdmin: boolean;
  onRefresh: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const GRADE_STYLE: Record<string, string> = {
  A: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  B: 'bg-blue-50 text-blue-800 border-blue-200',
  C: 'bg-amber-50 text-amber-800 border-amber-200',
  D: 'bg-rose-50 text-rose-800 border-rose-200',
};

export const SkmModule: React.FC<SkmModuleProps> = ({
  skmSummary,
  skmSurveys = [],
  districtName,
  isSuperAdmin,
  onRefresh,
  onNotify,
}) => {
  const surveyUrl = `${window.location.origin}/skm`;

  const handlePrintPoster = () => {
    window.print();
  };

  const handleExportCsv = () => {
    exportToCsv(
      'rekap_skm_kecamatan.csv',
      ['Waktu', 'Jenis Layanan', 'Jenis Kelamin', 'Usia', 'Pendidikan', 'Pekerjaan', 'U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8', 'U9', 'Saran / Masukan'],
      skmSurveys.map((r) => [
        formatDateTime(r.createdAt),
        r.serviceType,
        r.gender,
        r.ageGroup,
        r.education,
        r.occupation,
        r.u1, r.u2, r.u3, r.u4, r.u5, r.u6, r.u7, r.u8, r.u9,
        r.feedback || '-',
      ]),
    );
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await authFetch(`/api/admin/skm/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus data.');
      onNotify('success', data.message);
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus data.');
    }
  };

  const chartData = (skmSummary?.elements ?? []).map((e) => ({
    code: e.code,
    label: e.label,
    nrr: e.nrr,
    score100: e.score100,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-lg font-semibold text-[#0F294A]">Survei Kepuasan Masyarakat (SKM)</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Standar 9 unsur pelayanan sesuai PermenPANRB No. 14 Tahun 2017 lengkap dengan barcode/QR cetak loket dan kalkulasi IKM otomatis.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="/skm"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="w-4 h-4" />
            Buka Form SKM
          </a>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={handlePrintPoster}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0F294A] text-white text-sm font-medium hover:bg-[#173a66] cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Cetak Poster QR SKM
          </button>
        </div>
      </div>

      {/* Top Grid: Printable QR Poster + IKM Summary Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Printable Barcode / QR Standee */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col items-center text-center print:col-span-12 print:border-2 print:border-[#0F294A]">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0F294A] mb-2">
            <QrCode className="w-4 h-4" />
            Pindai untuk Menilai Layanan
          </div>
          <h3 className="text-base font-bold text-[#0F294A]">Survei Kepuasan Masyarakat</h3>
          <p className="text-xs text-slate-600 mb-4">Kecamatan {districtName}</p>
          <div className="p-3 bg-white border-2 border-[#0F294A] rounded-xl shadow-sm">
            <QrCodeSvg value={surveyUrl} size={172} className="border-0 p-0" />
          </div>
          <div className="mt-3 text-[11px] font-mono text-slate-500 break-all max-w-[260px]">{surveyUrl}</div>
          <p className="mt-3 text-xs text-slate-600 leading-relaxed max-w-xs">
            Arahkan kamera ponsel ke kode QR di atas untuk mengisi 9 unsur penilaian pelayanan secara anonim (±1 menit).
          </p>
        </div>

        {/* IKM KPI + Element Bar Chart */}
        <div className="xl:col-span-8 space-y-5 print:hidden">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">IKM Konversi (25–100)</div>
              <div className="text-3xl font-bold text-[#0F294A] font-mono tabular-nums mt-1">
                {skmSummary?.ikmConverted.toFixed(2).replace('.', ',') ?? '0,00'}
              </div>
              <div className="text-xs text-slate-500 mt-0.5 tabular-nums">Nilai IKM: {skmSummary?.ikmValue.toFixed(2) ?? '0.00'} / 4.00</div>
            </div>
            <div className={`border rounded-xl p-4 ${GRADE_STYLE[skmSummary?.serviceQuality ?? 'B']}`}>
              <div className="text-xs font-medium opacity-80">Mutu Pelayanan</div>
              <div className="text-3xl font-bold font-mono mt-1">{skmSummary?.serviceQuality ?? '-'}</div>
              <div className="text-xs font-semibold mt-0.5">{skmSummary?.performanceLabel ?? '-'}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">Total Responden</div>
              <div className="text-3xl font-bold text-[#0F294A] font-mono tabular-nums mt-1">
                {skmSummary?.totalRespondents ?? 0}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Kuesioner terverifikasi</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">Standar Regulasi</div>
              <div className="text-sm font-bold text-[#0F294A] mt-2 leading-snug">PermenPANRB No. 14 / 2017</div>
              <div className="text-xs text-slate-500 mt-1">9 Unsur · Bobot 1/9</div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0F294A] mb-3">Nilai Konversi per Unsur Pelayanan (Skala 25–100)</h3>
            <div className="h-[235px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#334155', fontWeight: 600 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    formatter={(value: unknown) => [`${Number(value).toFixed(2)}`, 'Nilai Konversi']}
                    labelFormatter={(label) => {
                      const found = SKM_ELEMENTS.find((e) => e.code === label);
                      return found ? `${found.code} — ${found.label}` : String(label);
                    }}
                  />
                  <Bar dataKey="score100" radius={[4, 4, 0, 0]} maxBarSize={42}>
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.code}
                        fill={entry.score100 >= 88.31 ? '#059669' : entry.score100 >= 76.61 ? '#0F294A' : '#D97706'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* 9-Element NRR Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print:hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-semibold text-[#0F294A]">
          Rincian Nilai Rata-Rata (NRR) 9 Unsur SKM
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide border-b border-slate-200">
                <th className="py-2.5 px-4">Kode</th>
                <th className="py-2.5 px-4">Unsur Pelayanan</th>
                <th className="py-2.5 px-4 text-right">NRR (1–4)</th>
                <th className="py-2.5 px-4 text-right">Tertimbang (×1/9)</th>
                <th className="py-2.5 px-4 text-right">Konversi (25–100)</th>
                <th className="py-2.5 px-4 text-center">Mutu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(skmSummary?.elements ?? []).map((el) => (
                <tr key={el.key} className="hover:bg-slate-50/60">
                  <td className="py-2.5 px-4 font-mono text-xs font-semibold text-[#0F294A]">{el.code}</td>
                  <td className="py-2.5 px-4 text-slate-800">{el.label}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">{el.nrr.toFixed(2)}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-600">{el.weighted.toFixed(3)}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums text-[#0F294A]">{el.score100.toFixed(2)}</td>
                  <td className="py-2.5 px-4 text-center font-mono text-xs font-bold">{el.grade}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Respondent Feedback Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print:hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-semibold text-[#0F294A]">
          Daftar Respons &amp; Saran Masyarakat ({skmSurveys.length})
        </div>
        <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200">
              <tr className="text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                <th className="py-2.5 px-4">Waktu</th>
                <th className="py-2.5 px-4">Layanan &amp; Profil</th>
                <th className="py-2.5 px-4 text-right">Rerata</th>
                <th className="py-2.5 px-4">Saran / Masukan</th>
                {isSuperAdmin && <th className="py-2.5 px-4 text-right">Hapus</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {skmSurveys.map((r) => {
                const avg = ((r.u1 + r.u2 + r.u3 + r.u4 + r.u5 + r.u6 + r.u7 + r.u8 + r.u9) / 9).toFixed(2);
                return (
                  <tr key={r.id} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatDateTime(r.createdAt)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="text-xs font-semibold text-[#0F294A]">{r.serviceType}</div>
                      <div className="text-[11px] text-slate-500">
                        {r.gender} · {r.ageGroup} thn · {r.education} · {r.occupation}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums text-emerald-700">
                      {avg}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700 max-w-sm">
                      {r.feedback || <span className="text-slate-400 italic">-</span>}
                    </td>
                    {isSuperAdmin && (
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
                          className="p-1 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Hapus respons"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
