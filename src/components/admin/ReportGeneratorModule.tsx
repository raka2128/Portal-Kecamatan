import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import type { AdminDashboardData } from '../../shared/types.ts';
import {
  exportToCsv,
  formatDateLong,
  formatNumber,
  formatPercent,
  formatRupiah,
} from '../../shared/format.ts';
import { DistrictEmblem } from '../DistrictEmblem.tsx';
import { QrCodeSvg } from '../QrCodeSvg.tsx';

type ReportType = 'semua' | 'kependudukan' | 'pbb' | 'kesehatan' | 'aset';
type ReportPeriod = 'Bulanan' | 'Triwulan' | 'Semester' | 'Tahunan';
type PaperSize = 'A4' | 'F4';

interface ReportGeneratorModuleProps {
  data: AdminDashboardData;
  onToast: (type: 'success' | 'error', text: string) => void;
}

const REPORT_TITLES: Record<ReportType, string> = {
  semua: 'LAPORAN REKAPITULASI TERPADU LINTAS SEKTOR',
  kependudukan: 'LAPORAN REKAPITULASI DATA KEPENDUDUKAN & MUTASI',
  pbb: 'LAPORAN REALISASI PENERIMAAN PBB-P2 DESA',
  kesehatan: 'LAPORAN KESEHATAN, POSYANDU & PENURUNAN STUNTING',
  aset: 'LAPORAN INVENTARISASI ASET & KEKAYAAN DESA',
};

export function ReportGeneratorModule({ data, onToast }: ReportGeneratorModuleProps) {
  const { profile, officials, villages, population, pbb, health, assets } = data;

  const [reportType, setReportType] = useState<ReportType>('semua');
  const [period, setPeriod] = useState<ReportPeriod>('Bulanan');
  const [villageFilter, setVillageFilter] = useState<string>('all');
  const [paperSize, setPaperSize] = useState<PaperSize>('A4');

  const signer = useMemo(
    () =>
      officials.find((o) => o.isPrimarySigner && o.isActive) ??
      officials.find((o) => o.isActive) ??
      null,
    [officials],
  );

  const selectedVillageObj = useMemo(
    () => (villageFilter === 'all' ? null : villages.find((v) => String(v.id) === villageFilter) ?? null),
    [villageFilter, villages],
  );

  const fPop = useMemo(
    () => (villageFilter === 'all' ? population : population.filter((r) => String(r.villageId) === villageFilter)),
    [population, villageFilter],
  );
  const fPbb = useMemo(
    () => (villageFilter === 'all' ? pbb : pbb.filter((r) => String(r.villageId) === villageFilter)),
    [pbb, villageFilter],
  );
  const fHealth = useMemo(
    () => (villageFilter === 'all' ? health : health.filter((r) => String(r.villageId) === villageFilter)),
    [health, villageFilter],
  );
  const fAssets = useMemo(
    () => (villageFilter === 'all' ? assets : assets.filter((r) => String(r.villageId) === villageFilter)),
    [assets, villageFilter],
  );

  const totalPop = fPop.reduce((s, r) => s + Number(r.totalPopulation || 0), 0);
  const totalHh = fPop.reduce((s, r) => s + Number(r.totalHouseholds || 0), 0);
  const totalTargetPbb = fPbb.reduce((s, r) => s + Number(r.targetAmount || 0), 0);
  const totalRealPbb = fPbb.reduce((s, r) => s + Number(r.realizedAmount || 0), 0);
  const totalStunting = fHealth.reduce((s, r) => s + Number(r.stuntingCases || 0), 0);
  const totalPosyandu = fHealth.reduce((s, r) => s + Number(r.posyanduCount || 0), 0);
  const totalAssetVal = fAssets.reduce((s, r) => s + Number(r.valuationAmount || 0), 0);

  const autoAnalysis = useMemo(() => {
    const scopeText = selectedVillageObj
      ? `${selectedVillageObj.statusType} ${selectedVillageObj.name}`
      : `seluruh ${villages.length} desa terintegrasi di Kecamatan ${profile.districtName}`;
    const pbbPct = totalTargetPbb > 0 ? ((totalRealPbb / totalTargetPbb) * 100).toFixed(1).replace('.', ',') : '0,0';
    return `Berdasarkan data terverifikasi periode ${period} Tahun Anggaran 2026 untuk cakupan ${scopeText}, tercatat jumlah penduduk sebanyak ${formatNumber(totalPop)} jiwa (${formatNumber(totalHh)} KK). Realisasi penerimaan PBB-P2 mencapai ${formatRupiah(totalRealPbb)} atau ${pbbPct}% dari target ketetapan sebesar ${formatRupiah(totalTargetPbb)}. Pada sektor kesehatan masyarakat terdapat ${totalPosyandu} unit Posyandu aktif dengan pemantauan ${totalStunting} kasus balita stunting, serta total valuasi aset desa tercatat sebesar ${formatRupiah(totalAssetVal)}.`;
  }, [
    selectedVillageObj,
    villages.length,
    profile.districtName,
    period,
    totalPop,
    totalHh,
    totalTargetPbb,
    totalRealPbb,
    totalPosyandu,
    totalStunting,
    totalAssetVal,
  ]);

  const docNumber = `005/LAP-${reportType.toUpperCase().slice(0, 3)}/${period.slice(0, 3).toUpperCase()}/Kec.${profile.districtCode.slice(-2)}/2026`;
  const qrPayload = `TTE|${profile.letterheadLine2}|${docNumber}|${signer?.fullName ?? 'Camat'}|NIP:${signer?.nip ?? '-'}|${new Date().toISOString().slice(0, 10)}`;

  const handlePrint = () => {
    window.print();
  };

  const handleExportCsv = () => {
    const filename = `laporan_${reportType}_${period.toLowerCase()}_${profile.districtName.toLowerCase().replace(/\s+/g, '_')}.csv`;

    if (reportType === 'kependudukan') {
      exportToCsv(
        filename,
        ['Desa', 'Total Jiwa', 'KK', 'Laki-laki', 'Perempuan', 'Lahir', 'Meninggal', 'Datang', 'Pindah'],
        fPop.map((r) => [
          r.villageName ?? '-',
          r.totalPopulation,
          r.totalHouseholds,
          r.maleCount,
          r.femaleCount,
          r.birthsMonth,
          r.deathsMonth,
          r.movedInMonth,
          r.movedOutMonth,
        ]),
      );
    } else if (reportType === 'pbb') {
      exportToCsv(
        filename,
        ['Desa', 'SPPT Total', 'SPPT Lunas', 'Target (Rp)', 'Realisasi (Rp)', 'Persentase'],
        fPbb.map((r) => [
          r.villageName ?? '-',
          r.spptCount,
          r.spptPaidCount,
          r.targetAmount,
          r.realizedAmount,
          formatPercent(r.realizedAmount, r.targetAmount),
        ]),
      );
    } else if (reportType === 'kesehatan') {
      exportToCsv(
        filename,
        ['Desa', 'Posyandu', 'Kader Aktif', 'Ibu Hamil', 'Balita', 'Kasus Stunting', 'Imunisasi (%)'],
        fHealth.map((r) => [
          r.villageName ?? '-',
          r.posyanduCount,
          r.activeCadres,
          r.pregnantMothers,
          r.toddlersCount,
          r.stuntingCases,
          r.immunizationCoverage,
        ]),
      );
    } else if (reportType === 'aset') {
      exportToCsv(
        filename,
        ['Kode Aset', 'Desa', 'Nama Aset', 'Kategori', 'Volume', 'Satuan', 'Nilai (Rp)', 'Kondisi', 'Tahun'],
        fAssets.map((r) => [
          r.assetCode,
          r.villageName ?? '-',
          r.assetName,
          r.category,
          r.quantity,
          r.unit,
          r.valuationAmount,
          r.conditionStatus,
          r.acquiredYear,
        ]),
      );
    } else {
      exportToCsv(
        filename,
        ['Desa', 'Penduduk (Jiwa)', 'KK', 'Target PBB (Rp)', 'Realisasi PBB (Rp)', 'PBB (%)', 'Posyandu', 'Stunting'],
        (villageFilter === 'all' ? villages : villages.filter((v) => String(v.id) === villageFilter)).map((v) => {
          const p = population.find((x) => x.villageId === v.id);
          const t = pbb.find((x) => x.villageId === v.id);
          const h = health.find((x) => x.villageId === v.id);
          return [
            v.name,
            p?.totalPopulation ?? 0,
            p?.totalHouseholds ?? 0,
            t?.targetAmount ?? 0,
            t?.realizedAmount ?? 0,
            formatPercent(t?.realizedAmount ?? 0, t?.targetAmount ?? 0),
            h?.posyanduCount ?? 0,
            h?.stuntingCases ?? 0,
          ];
        }),
      );
    }

    onToast('success', `Berkas Excel/CSV (${filename}) berhasil diunduh.`);
  };

  return (
    <div className="space-y-6">
      {/* Control Bar (hidden when printing) */}
      <div className="no-print space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#0F294A]">Modul Cetak Laporan Berkala</h2>
            <p className="text-sm text-slate-600">
              Live preview naskah dinas siap cetak A4/F4 dengan Kop Surat otomatis dan QR Code TTE.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-600 bg-white px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
            >
              <Download className="h-4 w-4" />
              Export Excel / CSV
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193F6F]"
            >
              <Printer className="h-4 w-4" />
              Cetak / Export PDF ({paperSize})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Jenis Laporan</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value as ReportType)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800"
            >
              <option value="semua">Semua Sektor (Ringkas Terpadu)</option>
              <option value="kependudukan">Kependudukan & Mutasi</option>
              <option value="pbb">Realisasi Pajak PBB-P2</option>
              <option value="kesehatan">Kesehatan & Stunting</option>
              <option value="aset">Aset & Inventaris Desa</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Periode Laporan</label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as ReportPeriod)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800"
            >
              <option value="Bulanan">Bulanan</option>
              <option value="Triwulan">Triwulan</option>
              <option value="Semester">Semester</option>
              <option value="Tahunan">Tahunan</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Cakupan Wilayah</label>
            <select
              value={villageFilter}
              onChange={(e) => setVillageFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800"
            >
              <option value="all">Semua Desa ({villages.length} Desa)</option>
              {villages.map((v) => (
                <option key={v.id} value={String(v.id)}>
                  {v.statusType} {v.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Ukuran Kertas Cetak</label>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              {(['A4', 'F4'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setPaperSize(sz)}
                  className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                    paperSize === sz ? 'bg-white text-[#0F294A] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {sz === 'A4' ? 'A4 (210×297)' : 'F4 (215×330)'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Live Preview Sheet (Official Print Container) */}
      <div className="overflow-x-auto pb-4">
        <div
          className={`print-only-container mx-auto border border-slate-300 bg-white text-slate-900 shadow-sm ${
            paperSize === 'A4' ? 'print-page-a4 max-w-[210mm]' : 'print-page-f4 max-w-[215mm]'
          } p-8 sm:p-10 font-serif`}
        >
          {/* Official Indonesian Kop Surat */}
          <div className="flex items-center gap-4 border-b-[3px] border-double border-slate-900 pb-3">
            <DistrictEmblem
              logoUrl={profile.logoUrl}
              alt={`Lambang ${profile.districtName}`}
              sizeClass="h-16 w-16"
            />
            <div className="flex-1 text-center">
              <div className="text-sm font-semibold tracking-wider uppercase">
                {profile.letterheadLine1}
              </div>
              <div className="text-xl font-bold tracking-wide uppercase">
                {profile.letterheadLine2}
              </div>
              <div className="mt-0.5 text-[11px] font-sans text-slate-700">
                {profile.address}, Kode Pos {profile.postalCode} · Telp. {profile.phone}
              </div>
              <div className="text-[11px] font-sans text-slate-600">
                Pos-el: {profile.email} · Laman: {profile.website}
              </div>
            </div>
            <div className="hidden sm:block w-16 shrink-0" />
          </div>

          {/* Document Heading */}
          <div className="mt-6 text-center">
            <h3 className="text-base font-bold underline underline-offset-4">
              {REPORT_TITLES[reportType]}
            </h3>
            <p className="mt-1 font-sans text-xs text-slate-700">
              Nomor: <span className="font-mono">{docNumber}</span>
            </p>
            <p className="font-sans text-xs text-slate-600">
              Periode: {period} Tahun 2026 · Cakupan:{' '}
              {selectedVillageObj ? `${selectedVillageObj.statusType} ${selectedVillageObj.name}` : `Seluruh Desa (${villages.length} Desa)`}
            </p>
          </div>

          {/* Auto-generated Executive Analysis */}
          <div className="mt-6">
            <h4 className="font-sans text-xs font-bold uppercase tracking-wide text-slate-800">
              I. Ringkasan Eksekutif & Analisis Otomatis
            </h4>
            <p className="mt-1.5 text-justify text-[13px] leading-relaxed text-slate-800">
              {autoAnalysis}
            </p>
          </div>

          {/* Recap Tables */}
          <div className="mt-6">
            <h4 className="font-sans text-xs font-bold uppercase tracking-wide text-slate-800 mb-2">
              II. Rincian Data Rekapitulasi Terverifikasi
            </h4>

            {reportType === 'kependudukan' && (
              <table className="w-full border-collapse border border-slate-400 font-sans text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 px-2 py-1.5 text-left">Desa</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Penduduk</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">KK</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">L</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">P</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Lahir</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Wafat</th>
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums">
                  {fPop.map((r) => (
                    <tr key={r.id}>
                      <td className="border border-slate-400 px-2 py-1 font-sans">{r.villageName}</td>
                      <td className="border border-slate-400 px-2 py-1 text-right">{formatNumber(r.totalPopulation)}</td>
                      <td className="border border-slate-400 px-2 py-1 text-right">{formatNumber(r.totalHouseholds)}</td>
                      <td className="border border-slate-400 px-2 py-1 text-right">{formatNumber(r.maleCount)}</td>
                      <td className="border border-slate-400 px-2 py-1 text-right">{formatNumber(r.femaleCount)}</td>
                      <td className="border border-slate-400 px-2 py-1 text-right">{r.birthsMonth}</td>
                      <td className="border border-slate-400 px-2 py-1 text-right">{r.deathsMonth}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {reportType === 'pbb' && (
              <table className="w-full border-collapse border border-slate-400 font-sans text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 px-2 py-1.5 text-left">Desa</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">SPPT Lunas</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Target (Rp)</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Realisasi (Rp)</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">% Lunas</th>
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums">
                  {fPbb.map((r) => (
                    <tr key={r.id}>
                      <td className="border border-slate-400 px-2 py-1 font-sans">{r.villageName}</td>
                      <td className="border border-slate-400 px-2 py-1 text-right">
                        {formatNumber(r.spptPaidCount)} / {formatNumber(r.spptCount)}
                      </td>
                      <td className="border border-slate-400 px-2 py-1 text-right">{formatRupiah(r.targetAmount)}</td>
                      <td className="border border-slate-400 px-2 py-1 text-right">{formatRupiah(r.realizedAmount)}</td>
                      <td className="border border-slate-400 px-2 py-1 text-right">
                        {formatPercent(r.realizedAmount, r.targetAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {reportType === 'kesehatan' && (
              <table className="w-full border-collapse border border-slate-400 font-sans text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 px-2 py-1.5 text-left">Desa</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Posyandu</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Kader</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Bumil</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Balita</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Stunting</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Imunisasi</th>
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums">
                  {fHealth.map((r) => (
                    <tr key={r.id}>
                      <td className="border border-slate-400 px-2 py-1 font-sans">{r.villageName}</td>
                      <td className="border border-slate-400 px-2 py-1 text-right">{r.posyanduCount}</td>
                      <td className="border border-slate-400 px-2 py-1 text-right">{r.activeCadres}</td>
                      <td className="border border-slate-400 px-2 py-1 text-right">{r.pregnantMothers}</td>
                      <td className="border border-slate-400 px-2 py-1 text-right">{r.toddlersCount}</td>
                      <td className="border border-slate-400 px-2 py-1 text-right">{r.stuntingCases}</td>
                      <td className="border border-slate-400 px-2 py-1 text-right">
                        {r.immunizationCoverage.toFixed(1).replace('.', ',')}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {reportType === 'aset' && (
              <table className="w-full border-collapse border border-slate-400 font-sans text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 px-2 py-1.5 text-left">Kode Aset</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-left">Desa</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-left">Nama Aset</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-left">Kondisi</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Nilai (Rp)</th>
                  </tr>
                </thead>
                <tbody>
                  {fAssets.map((r) => (
                    <tr key={r.id}>
                      <td className="border border-slate-400 px-2 py-1 font-mono text-[10px]">{r.assetCode}</td>
                      <td className="border border-slate-400 px-2 py-1">{r.villageName}</td>
                      <td className="border border-slate-400 px-2 py-1">{r.assetName}</td>
                      <td className="border border-slate-400 px-2 py-1">{r.conditionStatus}</td>
                      <td className="border border-slate-400 px-2 py-1 text-right font-mono tabular-nums">
                        {formatRupiah(r.valuationAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {reportType === 'semua' && (
              <table className="w-full border-collapse border border-slate-400 font-sans text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 px-2 py-1.5 text-left">Desa</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Penduduk</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">KK</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Realisasi PBB</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">% PBB</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Posyandu</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Stunting</th>
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums">
                  {(selectedVillageObj ? [selectedVillageObj] : villages).map((v) => {
                    const p = population.find((x) => x.villageId === v.id);
                    const t = pbb.find((x) => x.villageId === v.id);
                    const h = health.find((x) => x.villageId === v.id);
                    return (
                      <tr key={v.id}>
                        <td className="border border-slate-400 px-2 py-1 font-sans">{v.name}</td>
                        <td className="border border-slate-400 px-2 py-1 text-right">{formatNumber(p?.totalPopulation ?? 0)}</td>
                        <td className="border border-slate-400 px-2 py-1 text-right">{formatNumber(p?.totalHouseholds ?? 0)}</td>
                        <td className="border border-slate-400 px-2 py-1 text-right">{formatRupiah(t?.realizedAmount ?? 0)}</td>
                        <td className="border border-slate-400 px-2 py-1 text-right">
                          {formatPercent(t?.realizedAmount ?? 0, t?.targetAmount ?? 0)}
                        </td>
                        <td className="border border-slate-400 px-2 py-1 text-right">{h?.posyanduCount ?? 0}</td>
                        <td className="border border-slate-400 px-2 py-1 text-right">{h?.stuntingCases ?? 0}</td>
                      </tr>
                    );
                  })}
                  <tr className="bg-slate-100 font-bold">
                    <td className="border border-slate-400 px-2 py-1 font-sans">TOTAL</td>
                    <td className="border border-slate-400 px-2 py-1 text-right">{formatNumber(totalPop)}</td>
                    <td className="border border-slate-400 px-2 py-1 text-right">{formatNumber(totalHh)}</td>
                    <td className="border border-slate-400 px-2 py-1 text-right">{formatRupiah(totalRealPbb)}</td>
                    <td className="border border-slate-400 px-2 py-1 text-right">
                      {formatPercent(totalRealPbb, totalTargetPbb)}
                    </td>
                    <td className="border border-slate-400 px-2 py-1 text-right">{totalPosyandu}</td>
                    <td className="border border-slate-400 px-2 py-1 text-right">{totalStunting}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>

          {/* Signature Block with Dynamic QR Code TTE */}
          <div className="mt-10 flex items-end justify-between gap-6">
            <div className="max-w-xs font-sans text-[10px] text-slate-600 leading-relaxed">
              <p className="font-semibold text-slate-800">Catatan Verifikasi Elektronik:</p>
              <p>
                Dokumen ini ditandatangani secara elektronik menggunakan QR Code TTE Portal Resmi Kecamatan {profile.districtName}. Pindai kode di samping untuk memvalidasi keaslian nomor registrasi dokumen.
              </p>
            </div>
            <div className="flex flex-col items-center text-center min-w-[230px]">
              <p className="text-xs">
                {profile.districtName}, {formatDateLong(new Date())}
              </p>
              <p className="mt-0.5 text-xs font-semibold">
                {signer?.position ?? `Camat ${profile.districtName}`}
              </p>
              <div className="my-2.5 flex flex-col items-center">
                <QrCodeSvg value={qrPayload} size={84} />
                <span className="mt-1 font-mono text-[9px] text-emerald-700">
                  Ditandatangani Elektronik (TTE)
                </span>
              </div>
              <p className="text-xs font-bold underline underline-offset-2">
                {signer?.fullName ?? 'Drs. H. Asep Suryana, M.Si.'}
              </p>
              <p className="font-mono text-[10px] text-slate-700">
                {signer?.rankGrade ?? 'Pembina Tk. I (IV/b)'}
              </p>
              <p className="font-mono text-[10px] text-slate-700 tabular-nums">
                NIP. {signer?.nip ?? '-'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
