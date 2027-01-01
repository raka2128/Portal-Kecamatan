import { useMemo, useState } from 'react';
import { FileText, Printer, X } from 'lucide-react';
import type {
  DistrictProfile,
  DpaDocument,
  DpaProgramNode,
  DpaSubKegiatanNode,
  DpaTotals,
} from '../../shared/types.ts';
import { formatDateLong, formatRupiah } from '../../shared/format.ts';
import { DistrictEmblem } from '../DistrictEmblem.tsx';

interface DpaPrintPreviewModalProps {
  doc: DpaDocument;
  profile: DistrictProfile;
  programs: DpaProgramNode[];
  grandTotals: DpaTotals;
  hideUnitPriceForPrint?: boolean;
  onClose: () => void;
}

export function DpaPrintPreviewModal({
  doc,
  profile,
  programs,
  grandTotals,
  hideUnitPriceForPrint = false,
  onClose,
}: DpaPrintPreviewModalProps) {
  const [format, setFormat] = useState<'summary' | 'sub_detail'>('summary');
  const [paperSize, setPaperSize] = useState<'f4' | 'a4'>('f4');

  const allSubNodes = useMemo<DpaSubKegiatanNode[]>(() => {
    const out: DpaSubKegiatanNode[] = [];
    for (const p of programs) {
      for (const k of p.kegiatans) {
        for (const s of k.subKegiatans) {
          out.push(s);
        }
      }
    }
    return out;
  }, [programs]);

  const [selectedSubId, setSelectedSubId] = useState<number>(allSubNodes[0]?.id ?? 0);
  const selectedSub = allSubNodes.find((s) => s.id === selectedSubId) ?? allSubNodes[0] ?? null;

  const pageClass =
    paperSize === 'f4'
      ? 'print-page-f4 max-w-[215mm] min-h-[330mm]'
      : 'print-page-a4 max-w-[210mm] min-h-[297mm]';

  const Letterhead = () => (
    <div className="mb-4 border-b-[3px] border-double border-slate-900 pb-3">
      <div className="flex items-center gap-4">
        <div className="shrink-0">
          <DistrictEmblem
            logoUrl={profile.logoUrl}
            alt={`Logo ${profile.districtName}`}
            sizeClass="h-14 w-14"
          />
        </div>
        <div className="flex-1 text-center leading-snug text-slate-900">
          <div className="text-[11px] font-bold uppercase tracking-wider">
            Pemerintah {profile.regencyName || 'Kabupaten Sumedang'}
          </div>
          <div className="text-base font-extrabold uppercase tracking-wide">
            {doc.namaOrganisasi || `Kecamatan ${profile.districtName}`}
          </div>
          <div className="text-[10px] text-slate-700">
            {profile.address} · Telp. {profile.phone} · Email: {profile.email}
          </div>
        </div>
        <div className="w-14 shrink-0 text-right font-mono text-[9px] text-slate-600 leading-tight">
          Lampiran<br />Permendagri<br />77/2020
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-slate-900/80">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 bg-[#0F294A] px-4 py-3 text-white">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="h-5 w-5 text-amber-300 shrink-0" />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold">
              Pratinjau Cetak Resmi DPA-SKPD — {doc.nomorDpa}
            </div>
            <div className="truncate text-[11px] text-slate-300">
              {doc.jenisDpa} TA {doc.tahunAnggaran} · Format Lampiran Permendagri No. 77 Tahun 2020
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Cetak / Simpan PDF ({paperSize.toUpperCase()})
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/10 p-2 text-white hover:bg-white/20 cursor-pointer"
            aria-label="Tutup pratinjau cetak"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 bg-slate-100 px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFormat('summary')}
            className={`rounded-md px-3 py-1.5 font-semibold cursor-pointer ${
              format === 'summary'
                ? 'bg-[#0F294A] text-white'
                : 'bg-white text-slate-700 border border-slate-300'
            }`}
          >
            1. Ringkasan DPA-SKPD
          </button>
          <button
            type="button"
            onClick={() => setFormat('sub_detail')}
            className={`rounded-md px-3 py-1.5 font-semibold cursor-pointer ${
              format === 'sub_detail'
                ? 'bg-[#0F294A] text-white'
                : 'bg-white text-slate-700 border border-slate-300'
            }`}
          >
            2. Rincian Belanja Sub-Kegiatan
          </button>

          {format === 'sub_detail' && allSubNodes.length > 0 && (
            <select
              value={selectedSub?.id ?? 0}
              onChange={(e) => setSelectedSubId(Number(e.target.value))}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 max-w-xs"
            >
              {allSubNodes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.kodeSubKegiatan} — {s.namaSubKegiatan}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-slate-600">Kertas:</span>
          <button
            type="button"
            onClick={() => setPaperSize('f4')}
            className={`rounded px-2.5 py-1 font-bold cursor-pointer ${
              paperSize === 'f4' ? 'bg-[#0F294A] text-white' : 'bg-white border border-slate-300 text-slate-700'
            }`}
          >
            F4 / Folio
          </button>
          <button
            type="button"
            onClick={() => setPaperSize('a4')}
            className={`rounded px-2.5 py-1 font-bold cursor-pointer ${
              paperSize === 'a4' ? 'bg-[#0F294A] text-white' : 'bg-white border border-slate-300 text-slate-700'
            }`}
          >
            A4
          </button>
        </div>
      </div>

      {/* Printable Sheet */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className={`print-only-container ${pageClass} mx-auto w-full bg-white p-[12mm] text-slate-900 shadow-2xl font-serif text-[10.5px] leading-snug`}>
          <Letterhead />

          <div className="text-center mb-3">
            <div className="text-xs font-bold uppercase">
              {format === 'summary'
                ? `Dokumen Pelaksanaan Anggaran Satuan Kerja Perangkat Daerah (${doc.jenisDpa})`
                : `Rincian Belanja Sub-Kegiatan — ${doc.jenisDpa}`}
            </div>
            <div className="text-[11px] font-semibold uppercase">
              Tahun Anggaran {doc.tahunAnggaran}
            </div>
            <div className="font-mono text-[10px] mt-0.5">Nomor: {doc.nomorDpa}</div>
          </div>

          <table className="w-full border border-slate-900 border-collapse text-[10px] mb-3">
            <tbody>
              <tr>
                <td className="w-36 border border-slate-900 px-2 py-1 font-semibold bg-slate-50">Urusan Pemerintahan</td>
                <td className="border border-slate-900 px-2 py-1 font-mono">
                  {doc.kodeUrusan} — {doc.namaUrusan}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-900 px-2 py-1 font-semibold bg-slate-50">Bidang Urusan</td>
                <td className="border border-slate-900 px-2 py-1 font-mono">
                  {doc.kodeBidang} — {doc.namaBidang}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-900 px-2 py-1 font-semibold bg-slate-50">Organisasi / SKPD</td>
                <td className="border border-slate-900 px-2 py-1">
                  <span className="font-mono">{doc.kodeOrganisasi}</span> — {doc.namaOrganisasi}
                </td>
              </tr>
              {format === 'sub_detail' && selectedSub && (
                <>
                  <tr>
                    <td className="border border-slate-900 px-2 py-1 font-semibold bg-slate-50">Program</td>
                    <td className="border border-slate-900 px-2 py-1">
                      <span className="font-mono">{selectedSub.kodeProgram}</span> — {selectedSub.namaProgram}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 px-2 py-1 font-semibold bg-slate-50">Kegiatan / Sub-Keg.</td>
                    <td className="border border-slate-900 px-2 py-1">
                      <div className="font-semibold">
                        <span className="font-mono">{selectedSub.kodeKegiatan}</span> — {selectedSub.namaKegiatan}
                      </div>
                      <div>
                        <span className="font-mono">{selectedSub.kodeSubKegiatan}</span> — {selectedSub.namaSubKegiatan}
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 px-2 py-1 font-semibold bg-slate-50">Indikator &amp; Target</td>
                    <td className="border border-slate-900 px-2 py-1">
                      {selectedSub.indikatorKinerja || '-'} ({selectedSub.targetKinerja} {selectedSub.satuan}) · Sumber: {selectedSub.sumberDana} · Lokasi: {selectedSub.lokasiKegiatan}
                    </td>
                  </tr>
                </>
              )}
            </tbody>
          </table>

          {format === 'summary' ? (
            <>
              <table className="w-full border border-slate-900 border-collapse text-[9.5px] mb-4">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-900 px-2 py-1.5 w-24 text-left">Kode</th>
                    <th className="border border-slate-900 px-2 py-1.5 text-left">Uraian Program / Kegiatan</th>
                    <th className="border border-slate-900 px-2 py-1.5 text-right w-28">Pagu Murni</th>
                    <th className="border border-slate-900 px-2 py-1.5 text-right w-28">Pagu Perubahan</th>
                    <th className="border border-slate-900 px-2 py-1.5 text-right w-24">Selisih (+/-)</th>
                    <th className="border border-slate-900 px-2 py-1.5 text-right w-24">Realisasi</th>
                    <th className="border border-slate-900 px-2 py-1.5 text-right w-14">Serapan</th>
                  </tr>
                </thead>
                <tbody>
                  {programs.map((p) => (
                    <tr key={p.kodeProgram} className="font-bold bg-slate-50/80">
                      <td className="border border-slate-900 px-2 py-1.5 font-mono">{p.kodeProgram}</td>
                      <td className="border border-slate-900 px-2 py-1.5">{p.namaProgram}</td>
                      <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">{formatRupiah(p.totals.paguMurni)}</td>
                      <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">{formatRupiah(p.totals.paguPerubahan)}</td>
                      <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">{formatRupiah(p.totals.selisihPagu)}</td>
                      <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">{formatRupiah(p.totals.totalRealisasi)}</td>
                      <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">{p.totals.persenSerapan}%</td>
                    </tr>
                  ))}
                  <tr className="bg-slate-200 font-extrabold">
                    <td colSpan={2} className="border border-slate-900 px-2 py-1.5 text-right uppercase">
                      Jumlah Total Belanja SKPD
                    </td>
                    <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">{formatRupiah(grandTotals.paguMurni)}</td>
                    <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">{formatRupiah(grandTotals.paguPerubahan)}</td>
                    <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">{formatRupiah(grandTotals.selisihPagu)}</td>
                    <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">{formatRupiah(grandTotals.totalRealisasi)}</td>
                    <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">{grandTotals.persenSerapan}%</td>
                  </tr>
                </tbody>
              </table>

              <div className="mb-4">
                <div className="font-bold text-[10px] uppercase mb-1">Rencana Penarikan Dana per Triwulan (Kas SKPD)</div>
                <table className="w-full border border-slate-900 border-collapse text-[9.5px]">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-900 px-2 py-1 text-left">Uraian</th>
                      <th className="border border-slate-900 px-2 py-1 text-right">Triwulan I</th>
                      <th className="border border-slate-900 px-2 py-1 text-right">Triwulan II</th>
                      <th className="border border-slate-900 px-2 py-1 text-right">Triwulan III</th>
                      <th className="border border-slate-900 px-2 py-1 text-right">Triwulan IV</th>
                      <th className="border border-slate-900 px-2 py-1 text-right">Jumlah</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-900 px-2 py-1 font-semibold">Rencana Penarikan</td>
                      <td className="border border-slate-900 px-2 py-1 text-right font-mono tabular-nums">{formatRupiah(grandTotals.rencanaTw1)}</td>
                      <td className="border border-slate-900 px-2 py-1 text-right font-mono tabular-nums">{formatRupiah(grandTotals.rencanaTw2)}</td>
                      <td className="border border-slate-900 px-2 py-1 text-right font-mono tabular-nums">{formatRupiah(grandTotals.rencanaTw3)}</td>
                      <td className="border border-slate-900 px-2 py-1 text-right font-mono tabular-nums">{formatRupiah(grandTotals.rencanaTw4)}</td>
                      <td className="border border-slate-900 px-2 py-1 text-right font-mono font-bold tabular-nums">
                        {formatRupiah(grandTotals.rencanaTw1 + grandTotals.rencanaTw2 + grandTotals.rencanaTw3 + grandTotals.rencanaTw4)}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-slate-900 px-2 py-1 font-semibold">Realisasi Penyerapan</td>
                      <td className="border border-slate-900 px-2 py-1 text-right font-mono tabular-nums">{formatRupiah(grandTotals.realisasiTw1)}</td>
                      <td className="border border-slate-900 px-2 py-1 text-right font-mono tabular-nums">{formatRupiah(grandTotals.realisasiTw2)}</td>
                      <td className="border border-slate-900 px-2 py-1 text-right font-mono tabular-nums">{formatRupiah(grandTotals.realisasiTw3)}</td>
                      <td className="border border-slate-900 px-2 py-1 text-right font-mono tabular-nums">{formatRupiah(grandTotals.realisasiTw4)}</td>
                      <td className="border border-slate-900 px-2 py-1 text-right font-mono font-bold tabular-nums">{formatRupiah(grandTotals.totalRealisasi)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          ) : selectedSub ? (
            <>
              <table className="w-full border border-slate-900 border-collapse text-[9.5px] mb-4">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-900 px-1.5 py-1.5 w-28 text-left">Kode Rekening</th>
                    <th className="border border-slate-900 px-1.5 py-1.5 text-left">Uraian Belanja</th>
                    {!hideUnitPriceForPrint && (
                      <>
                        <th className="border border-slate-900 px-1.5 py-1.5 w-16 text-center">Koef.</th>
                        <th className="border border-slate-900 px-1.5 py-1.5 w-22 text-right">Harga Satuan</th>
                      </>
                    )}
                    <th className="border border-slate-900 px-1.5 py-1.5 w-24 text-right">Pagu Murni</th>
                    <th className="border border-slate-900 px-1.5 py-1.5 w-24 text-right">Pagu Perubahan</th>
                    <th className="border border-slate-900 px-1.5 py-1.5 w-24 text-right">Realisasi</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedSub.rincian.length === 0 ? (
                    <tr>
                      <td colSpan={hideUnitPriceForPrint ? 5 : 7} className="border border-slate-900 p-3 text-center italic">
                        Rincian kode rekening tidak ditampilkan (kebijakan publikasi ringkasan PPID).
                      </td>
                    </tr>
                  ) : (
                    selectedSub.rincian.map((r) => (
                      <tr key={r.id}>
                        <td className="border border-slate-900 px-1.5 py-1 font-mono">{r.kodeRekening}</td>
                        <td className="border border-slate-900 px-1.5 py-1">{r.uraianBelanja}</td>
                        {!hideUnitPriceForPrint && (
                          <>
                            <td className="border border-slate-900 px-1.5 py-1 text-center font-mono tabular-nums">
                              {r.koefisienVolume} {r.satuan}
                            </td>
                            <td className="border border-slate-900 px-1.5 py-1 text-right font-mono tabular-nums">
                              {r.hargaSatuan !== null ? formatRupiah(r.hargaSatuan) : '-'}
                            </td>
                          </>
                        )}
                        <td className="border border-slate-900 px-1.5 py-1 text-right font-mono tabular-nums">{formatRupiah(r.paguMurni)}</td>
                        <td className="border border-slate-900 px-1.5 py-1 text-right font-mono tabular-nums">{formatRupiah(r.paguPerubahan)}</td>
                        <td className="border border-slate-900 px-1.5 py-1 text-right font-mono tabular-nums">{formatRupiah(r.metrics.totalRealisasi)}</td>
                      </tr>
                    ))
                  )}
                  <tr className="bg-slate-200 font-bold">
                    <td colSpan={hideUnitPriceForPrint ? 2 : 4} className="border border-slate-900 px-1.5 py-1.5 text-right uppercase">
                      Jumlah Belanja Sub-Kegiatan
                    </td>
                    <td className="border border-slate-900 px-1.5 py-1.5 text-right font-mono tabular-nums">{formatRupiah(selectedSub.totals.paguMurni)}</td>
                    <td className="border border-slate-900 px-1.5 py-1.5 text-right font-mono tabular-nums">{formatRupiah(selectedSub.totals.paguPerubahan)}</td>
                    <td className="border border-slate-900 px-1.5 py-1.5 text-right font-mono tabular-nums">{formatRupiah(selectedSub.totals.totalRealisasi)}</td>
                  </tr>
                </tbody>
              </table>

              <div className="mb-4">
                <div className="font-bold text-[10px] uppercase mb-1">Rencana Penarikan Dana Sub-Kegiatan per Triwulan</div>
                <table className="w-full border border-slate-900 border-collapse text-[9.5px]">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-900 px-2 py-1 text-right">Triwulan I</th>
                      <th className="border border-slate-900 px-2 py-1 text-right">Triwulan II</th>
                      <th className="border border-slate-900 px-2 py-1 text-right">Triwulan III</th>
                      <th className="border border-slate-900 px-2 py-1 text-right">Triwulan IV</th>
                      <th className="border border-slate-900 px-2 py-1 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-900 px-2 py-1 text-right font-mono tabular-nums">{formatRupiah(selectedSub.totals.rencanaTw1)}</td>
                      <td className="border border-slate-900 px-2 py-1 text-right font-mono tabular-nums">{formatRupiah(selectedSub.totals.rencanaTw2)}</td>
                      <td className="border border-slate-900 px-2 py-1 text-right font-mono tabular-nums">{formatRupiah(selectedSub.totals.rencanaTw3)}</td>
                      <td className="border border-slate-900 px-2 py-1 text-right font-mono tabular-nums">{formatRupiah(selectedSub.totals.rencanaTw4)}</td>
                      <td className="border border-slate-900 px-2 py-1 text-right font-mono font-bold tabular-nums">
                        {formatRupiah(selectedSub.totals.rencanaTw1 + selectedSub.totals.rencanaTw2 + selectedSub.totals.rencanaTw3 + selectedSub.totals.rencanaTw4)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          ) : null}

          {doc.catatanPpid && (
            <div className="mb-5 border border-slate-400 bg-slate-50 px-2.5 py-1.5 text-[9.5px] italic text-slate-700">
              Catatan PPID: {doc.catatanPpid}
            </div>
          )}

          {/* Dual signature block: PPKD/BUD & Camat PA */}
          <div className="mt-6 grid grid-cols-2 gap-8 text-[10px]">
            <div className="text-center">
              <div>Mengesahkan,</div>
              <div className="font-bold uppercase">Pejabat Pengelola Keuangan Daerah (PPKD / BUD)</div>
              <div className="h-16" />
              <div className="font-bold underline">{doc.namaPpkdBud || 'Kepala BKAD'}</div>
              <div className="font-mono">NIP. {doc.nipPpkdBud || '-'}</div>
            </div>
            <div className="text-center">
              <div>
                {profile.districtName}, {formatDateLong(doc.tanggalPengesahan || new Date().toISOString().slice(0, 10))}
              </div>
              <div className="font-bold uppercase">Pengguna Anggaran / Camat {profile.districtName}</div>
              <div className="h-16" />
              <div className="font-bold underline">{doc.namaCamatPa || `Camat ${profile.districtName}`}</div>
              <div className="font-mono">NIP. {doc.nipCamat || '-'}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
