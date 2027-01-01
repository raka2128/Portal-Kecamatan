import { useState } from 'react';
import { FileText, Printer, X } from 'lucide-react';
import type {
  DistrictOfficial,
  DistrictProfile,
  SppdRecord,
  SppdSettings,
} from '../../shared/types.ts';
import {
  formatDateLong,
  formatRupiah,
  safeImageUrl,
} from '../../shared/format.ts';
import { formatTerbilangRupiah } from '../../shared/sppdHelpers.ts';
import { DistrictEmblem } from '../DistrictEmblem.tsx';

type PrintDocTab = 'st' | 'front' | 'visum' | 'cost' | 'report';

const DOC_TABS: { id: PrintDocTab; label: string }[] = [
  { id: 'st', label: '1. Surat Tugas (ST)' },
  { id: 'front', label: '2. SPPD Hal. Depan' },
  { id: 'visum', label: '3. SPPD Visum (I–VI)' },
  { id: 'cost', label: '4. Rincian Biaya & Kwitansi' },
  { id: 'report', label: '5. Laporan Hasil' },
];

interface SppdPrintPreviewModalProps {
  record: SppdRecord;
  profile: DistrictProfile;
  settings: SppdSettings | null;
  officials: DistrictOfficial[];
  onClose: () => void;
}

export function SppdPrintPreviewModal({
  record,
  profile,
  settings,
  officials,
  onClose,
}: SppdPrintPreviewModalProps) {
  const [activeDoc, setActiveDoc] = useState<PrintDocTab>('st');

  const camat =
    officials.find((o) => o.isPrimarySigner) ??
    officials.find((o) => o.position.toLowerCase().includes('camat')) ??
    officials[0];
  const camatSignerName = camat?.fullName || `Camat ${profile.districtName}`;
  const camatSignerNip = camat?.nip || '-';

  const legalBasisLines = (
    settings?.legalBasisText ??
    '1. Peraturan Presiden Nomor 72 Tahun 2025 tentang Standar Harga Satuan Regional;\n2. Peraturan Menteri Dalam Negeri Nomor 1 Tahun 2023 tentang Tata Naskah Dinas di Lingkungan Pemerintah Daerah;\n3. Peraturan Bupati Sumedang tentang Standar Biaya Umum dan Perjalanan Dinas.'
  )
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const treasurerName = settings?.treasurerName || 'Bendahara Pengeluaran';
  const treasurerNip = settings?.treasurerNip || '-';
  const issuedDateText = formatDateLong(record.issuedDate || record.tglBerangkat);

  const Letterhead = () => (
    <div className="mb-5 border-b-[3px] border-double border-slate-900 pb-3">
      <div className="flex items-center gap-4">
        <div className="shrink-0">
          <DistrictEmblem
            logoUrl={profile.logoUrl}
            alt={`Logo ${profile.districtName}`}
            sizeClass="h-16 w-16"
          />
        </div>
        <div className="flex-1 text-center leading-snug text-slate-900">
          <div className="text-xs font-semibold uppercase tracking-wider">
            Pemerintah {profile.regencyName || 'Kabupaten Sumedang'}
          </div>
          <div className="text-lg font-extrabold uppercase tracking-wide">
            Kecamatan {profile.districtName}
          </div>
          <div className="text-[11px] text-slate-700">
            {profile.address} · Telp. {profile.phone} · Email: {profile.email}
          </div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
            {profile.provinceName || 'Jawa Barat'} — Kode Wilayah {profile.districtCode}
          </div>
        </div>
        <div className="w-16 shrink-0" />
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-slate-900/80">
      {/* Toolbar (hidden when printing) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 bg-[#0F294A] px-4 py-3 text-white">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="h-5 w-5 text-amber-300 shrink-0" />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold">
              Pratinjau Cetak F4 / Folio (215 × 330 mm) — {record.noSppd}
            </div>
            <div className="truncate text-[11px] text-slate-300">
              {record.lokasiTujuanNama} · {record.pejabatUtamaName}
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
            Cetak / Simpan PDF (F4)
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

      {/* Document selector tabs (hidden when printing) */}
      <div className="no-print flex flex-wrap items-center gap-1.5 border-b border-slate-300 bg-slate-100 px-4 py-2">
        {DOC_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveDoc(tab.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              activeDoc === tab.id
                ? 'bg-[#0F294A] text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Scrollable F4 canvas */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="print-only-container print-page-f4 mx-auto w-full max-w-[215mm] min-h-[330mm] bg-white p-[14mm] text-slate-900 shadow-2xl font-serif text-[12px] leading-relaxed">
          {/* 1. SURAT TUGAS */}
          {activeDoc === 'st' && (
            <div>
              <Letterhead />
              <div className="text-center mb-6">
                <h2 className="text-base font-bold uppercase underline tracking-wider">
                  Surat Perintah Tugas
                </h2>
                <div className="text-xs font-sans mt-0.5">
                  Nomor: <span className="font-semibold">{record.noSuratTugas}</span>
                </div>
              </div>

              <table className="w-full border-collapse mb-4">
                <tbody>
                  <tr className="align-top">
                    <td className="w-28 py-1 font-semibold">Dasar</td>
                    <td className="w-4 py-1">:</td>
                    <td className="py-1 space-y-1">
                      {legalBasisLines.map((line, idx) => (
                        <div key={idx}>{line}</div>
                      ))}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="text-center font-bold uppercase tracking-widest my-4">
                Memerintahkan :
              </div>

              <table className="w-full border-collapse mb-5">
                <tbody>
                  <tr className="align-top">
                    <td className="w-28 py-1 font-semibold">Kepada</td>
                    <td className="w-4 py-1">:</td>
                    <td className="py-1 space-y-2.5">
                      <div>
                        <div className="font-bold">1. {record.pejabatUtamaName}</div>
                        <div className="pl-4 text-[11px]">
                          NIP : {record.pejabatUtamaNip || '-'} <br />
                          Pangkat / Gol. : {record.pejabatUtamaRank || '-'} <br />
                          Jabatan : {record.pejabatUtamaPosition || '-'} (Pelaksana Utama)
                        </div>
                      </div>
                      {record.followers.map((f, idx) => (
                        <div key={f.id ?? idx}>
                          <div className="font-bold">
                            {idx + 2}. {f.pejabatName}
                          </div>
                          <div className="pl-4 text-[11px]">
                            NIP : {f.pejabatNip || '-'} <br />
                            Pangkat / Gol. : {f.pejabatRank || '-'} <br />
                            Jabatan : {f.pejabatPosition || '-'} ({f.keterangan || 'Pengikut'})
                          </div>
                        </div>
                      ))}
                    </td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-2 font-semibold">Untuk</td>
                    <td className="py-2">:</td>
                    <td className="py-2 space-y-1.5">
                      <p className="text-justify">{record.maksudPerjalanan}</p>
                      <table className="w-full text-[11px] mt-2">
                        <tbody>
                          <tr>
                            <td className="w-36 py-0.5">Tempat Tujuan</td>
                            <td className="w-3">:</td>
                            <td className="font-semibold">{record.lokasiTujuanNama}</td>
                          </tr>
                          <tr>
                            <td className="py-0.5">Hari / Tanggal</td>
                            <td>:</td>
                            <td>
                              {formatDateLong(record.tglBerangkat)} s.d.{' '}
                              {formatDateLong(record.tglKembali)} ({record.lamaHari} hari)
                            </td>
                          </tr>
                          <tr>
                            <td className="py-0.5">Alat Angkut</td>
                            <td>:</td>
                            <td>{record.alatAngkut}</td>
                          </tr>
                          <tr>
                            <td className="py-0.5">Kode Rekening</td>
                            <td>:</td>
                            <td className="font-mono">{record.kodeRekeningApbdes}</td>
                          </tr>
                        </tbody>
                      </table>
                    </td>
                  </tr>
                </tbody>
              </table>

              <p className="mb-8 text-justify">
                Demikian Surat Perintah Tugas ini diberikan kepada yang bersangkutan untuk
                dilaksanakan dengan penuh rasa tanggung jawab, dan setelah selesai melaksanakan
                tugas wajib menyampaikan laporan tertulis.
              </p>

              <div className="flex justify-end">
                <div className="w-72 text-center">
                  <div>
                    Ditetapkan di {profile.districtName} <br />
                    Pada tanggal {issuedDateText}
                  </div>
                  <div className="font-bold uppercase mt-1">
                    {camat?.position || `Camat ${profile.districtName}`}
                  </div>
                  <div className="h-20" />
                  <div className="font-bold underline">
                    {camatSignerName}
                  </div>
                  <div className="text-[11px]">
                    {camat?.rankGrade ? `${camat.rankGrade}` : ''}
                  </div>
                  <div className="text-[11px]">NIP. {camatSignerNip}</div>
                </div>
              </div>
            </div>
          )}

          {/* 2. LEMBAR SPPD (HALAMAN DEPAN) */}
          {activeDoc === 'front' && (
            <div>
              <Letterhead />
              <div className="flex justify-end text-[11px] mb-3">
                <table className="w-64 border-collapse">
                  <tbody>
                    <tr>
                      <td className="w-24">Lembar ke</td>
                      <td className="w-3">:</td>
                      <td>I (Satu)</td>
                    </tr>
                    <tr>
                      <td>Kode No.</td>
                      <td>:</td>
                      <td className="font-mono">094</td>
                    </tr>
                    <tr>
                      <td>Nomor SPPD</td>
                      <td>:</td>
                      <td className="font-semibold">{record.noSppd}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="text-center mb-4">
                <h2 className="text-base font-bold uppercase underline tracking-wider">
                  Surat Perjalanan Dinas (SPD)
                </h2>
              </div>

              <table className="w-full border border-slate-900 border-collapse text-[11px]">
                <tbody>
                  <tr>
                    <td className="w-8 border border-slate-900 p-2 text-center font-semibold">1</td>
                    <td className="w-[42%] border border-slate-900 p-2">
                      Pejabat Pembuat Komitmen / Pengguna Anggaran
                    </td>
                    <td className="border border-slate-900 p-2 font-semibold">
                      {camatSignerName} <br />
                      <span className="font-normal text-[10px]">
                        NIP. {camatSignerNip} — {camat?.position || 'Camat'}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 p-2 text-center font-semibold">2</td>
                    <td className="border border-slate-900 p-2">
                      Nama / NIP Pegawai yang diperintahkan
                    </td>
                    <td className="border border-slate-900 p-2 font-semibold">
                      {record.pejabatUtamaName} <br />
                      <span className="font-normal text-[10px]">
                        NIP. {record.pejabatUtamaNip || '-'}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 p-2 text-center font-semibold">3</td>
                    <td className="border border-slate-900 p-2">
                      a. Pangkat dan Golongan <br />
                      b. Jabatan / Instansi <br />
                      c. Tingkat Biaya Perjalanan Dinas
                    </td>
                    <td className="border border-slate-900 p-2">
                      a. {record.pejabatUtamaRank || '-'} <br />
                      b. {record.pejabatUtamaPosition || '-'} / Kec. {profile.districtName} <br />
                      c. {record.tingkatBiaya}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 p-2 text-center font-semibold">4</td>
                    <td className="border border-slate-900 p-2">Maksud Perjalanan Dinas</td>
                    <td className="border border-slate-900 p-2">{record.maksudPerjalanan}</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 p-2 text-center font-semibold">5</td>
                    <td className="border border-slate-900 p-2">Alat Angkut yang dipergunakan</td>
                    <td className="border border-slate-900 p-2">{record.alatAngkut}</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 p-2 text-center font-semibold">6</td>
                    <td className="border border-slate-900 p-2">
                      a. Tempat Berangkat <br />
                      b. Tempat Tujuan
                    </td>
                    <td className="border border-slate-900 p-2">
                      a. {record.lokasiBerangkat} <br />
                      b. {record.lokasiTujuanNama} <br />
                      <span className="text-[10px] text-slate-600 font-mono">
                        Koordinat: {record.tujuanLat.toFixed(5)}, {record.tujuanLng.toFixed(5)} (Jarak estimasi ±{record.estimasiJarakKm} km)
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 p-2 text-center font-semibold">7</td>
                    <td className="border border-slate-900 p-2">
                      a. Lamanya Perjalanan Dinas <br />
                      b. Tanggal Berangkat <br />
                      c. Tanggal Harus Kembali
                    </td>
                    <td className="border border-slate-900 p-2">
                      a. {record.lamaHari} ({record.lamaHari === 1 ? 'satu' : record.lamaHari}) hari <br />
                      b. {formatDateLong(record.tglBerangkat)} <br />
                      c. {formatDateLong(record.tglKembali)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 p-2 text-center font-semibold align-top">8</td>
                    <td className="border border-slate-900 p-2 align-top">
                      Pengikut : Nama / NIP / Jabatan
                    </td>
                    <td className="border border-slate-900 p-2">
                      {record.followers.length === 0 ? (
                        <span className="italic text-slate-600">Tidak ada pengikut</span>
                      ) : (
                        <ol className="list-decimal pl-4 space-y-1">
                          {record.followers.map((f, idx) => (
                            <li key={f.id ?? idx}>
                              <span className="font-semibold">{f.pejabatName}</span> — NIP.{' '}
                              {f.pejabatNip || '-'} ({f.pejabatPosition || f.keterangan})
                            </li>
                          ))}
                        </ol>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 p-2 text-center font-semibold">9</td>
                    <td className="border border-slate-900 p-2">
                      Pembebanan Anggaran <br />
                      a. Instansi <br />
                      b. Akun / Kode Rekening DPA/APBDes
                    </td>
                    <td className="border border-slate-900 p-2">
                      <br />
                      a. Kecamatan {profile.districtName} <br />
                      b. <span className="font-mono font-semibold">{record.kodeRekeningApbdes}</span>
                      {record.budgetCodeName ? ` (${record.budgetCodeName})` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 p-2 text-center font-semibold">10</td>
                    <td className="border border-slate-900 p-2">Keterangan Lain-lain</td>
                    <td className="border border-slate-900 p-2">
                      Dasar ST: {record.noSuratTugas}
                      {record.keteranganLain ? ` · ${record.keteranganLain}` : ''}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="mt-7 flex justify-end">
                <div className="w-72 text-center text-[11px]">
                  <div>
                    Dikeluarkan di {profile.districtName} <br />
                    Tanggal {issuedDateText}
                  </div>
                  <div className="font-bold uppercase mt-1">
                    Pejabat Pembuat Komitmen / {camat?.position || 'Camat'}
                  </div>
                  <div className="h-20" />
                  <div className="font-bold underline">{camatSignerName}</div>
                  <div>NIP. {camatSignerNip}</div>
                </div>
              </div>
            </div>
          )}

          {/* 3. LEMBAR SPPD (HALAMAN BELAKANG / VISUM I s.d. VI) */}
          {activeDoc === 'visum' && (
            <div>
              <div className="text-center text-xs font-bold uppercase tracking-wider mb-3">
                Lembar Visum / Pengesahan Perjalanan Dinas (Halaman Belakang SPD)
              </div>
              <div className="text-[10px] font-sans text-slate-600 mb-3 text-center">
                Nomor SPPD: <span className="font-mono font-semibold">{record.noSppd}</span> · Pelaksana: {record.pejabatUtamaName}
              </div>

              <table className="w-full border border-slate-900 border-collapse text-[10.5px]">
                <tbody>
                  {/* Row I */}
                  <tr>
                    <td className="w-1/2 border border-slate-900 p-2.5 align-top">
                      <div className="text-slate-600 italic text-[10px]">Kolom I — Keberangkatan Awal</div>
                    </td>
                    <td className="w-1/2 border border-slate-900 p-2.5 align-top">
                      <div>I. Berangkat dari : {record.lokasiBerangkat}</div>
                      <div className="pl-3">Ke : {record.lokasiTujuanNama}</div>
                      <div className="pl-3">Pada tanggal : {formatDateLong(record.tglBerangkat)}</div>
                      <div className="mt-2 text-center">
                        Kepala / Pejabat Berwenang
                        <div className="h-14" />
                        <div className="font-bold underline">({camatSignerName})</div>
                        <div>NIP. {camatSignerNip}</div>
                      </div>
                    </td>
                  </tr>

                  {/* Rows II - IV */}
                  {(['II', 'III', 'IV'] as const).map((roman, idx) => (
                    <tr key={roman}>
                      <td className="border border-slate-900 p-2.5 align-top">
                        <div>
                          {roman}. Tiba di : {idx === 0 ? record.lokasiTujuanNama : '...........................................'}
                        </div>
                        <div className="pl-4">
                          Pada tanggal : {idx === 0 ? formatDateLong(record.tglBerangkat) : '..................................'}
                        </div>
                        <div className="mt-2 text-center">
                          Pejabat / Instansi Tujuan
                          <div className="h-14" />
                          <div>( ........................................ )</div>
                          <div>NIP. ...................................</div>
                        </div>
                      </td>
                      <td className="border border-slate-900 p-2.5 align-top">
                        <div>
                          Berangkat dari : {idx === 0 ? record.lokasiTujuanNama : '.....................................'}
                        </div>
                        <div>Ke : {idx === 0 ? record.lokasiBerangkat : '.................................................'}</div>
                        <div>
                          Pada tanggal : {idx === 0 ? formatDateLong(record.tglKembali) : '..................................'}
                        </div>
                        <div className="mt-2 text-center">
                          Pejabat / Instansi Tujuan
                          <div className="h-14" />
                          <div>( ........................................ )</div>
                          <div>NIP. ...................................</div>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {/* Row V */}
                  <tr>
                    <td className="border border-slate-900 p-2.5 align-top">
                      <div>V. Tiba di : {record.lokasiBerangkat}</div>
                      <div className="pl-4">(Tempat Kedudukan)</div>
                      <div className="pl-4">Pada tanggal : {formatDateLong(record.tglKembali)}</div>
                      <div className="mt-2 text-center">
                        Pejabat Pembuat Komitmen
                        <div className="h-14" />
                        <div className="font-bold underline">({camatSignerName})</div>
                        <div>NIP. {camatSignerNip}</div>
                      </div>
                    </td>
                    <td className="border border-slate-900 p-2.5 align-top">
                      <p className="text-[10px] text-justify leading-snug">
                        Telah diperiksa dengan keterangan bahwa perjalanan tersebut di atas
                        benar dilakukan atas perintahnya dan semata-mata untuk kepentingan
                        jabatan dalam waktu yang sesingkat-singkatnya.
                      </p>
                      <div className="mt-2 text-center">
                        Pejabat Pembuat Komitmen
                        <div className="h-14" />
                        <div className="font-bold underline">({camatSignerName})</div>
                        <div>NIP. {camatSignerNip}</div>
                      </div>
                    </td>
                  </tr>

                  {/* Row VI */}
                  <tr>
                    <td colSpan={2} className="border border-slate-900 p-2.5">
                      <div className="font-bold mb-1">VI. Catatan Lain-lain</div>
                      <div className="min-h-[28px] text-slate-700">
                        {record.keteranganLain || '-'}
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={2} className="border border-slate-900 p-2.5 bg-slate-50 text-[10px]">
                      <div className="font-bold uppercase">VII. Perhatian</div>
                      <p className="text-justify mt-0.5">
                        PPK yang menerbitkan SPD, pegawai yang melakukan perjalanan dinas, para
                        pejabat yang mengesahkan tanggal berangkat/tiba, serta bendahara
                        pengeluaran bertanggung jawab berdasarkan peraturan-peraturan Keuangan
                        Negara apabila negara menderita rugi akibat kesalahan, kelalaian, dan
                        kealpaannya.
                      </p>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {/* 4. RINCIAN BIAYA & KWITANSI */}
          {activeDoc === 'cost' && (
            <div>
              <Letterhead />
              <div className="text-center mb-4">
                <h2 className="text-base font-bold uppercase underline tracking-wider">
                  Rincian Biaya Perjalanan Dinas
                </h2>
                <div className="text-[11px] font-sans mt-0.5">
                  Lampiran SPD Nomor: <span className="font-semibold">{record.noSppd}</span> · Tanggal: {issuedDateText}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-[11px] mb-4">
                <div><span className="text-slate-600">Pelaksana Utama:</span> <b>{record.pejabatUtamaName}</b></div>
                <div><span className="text-slate-600">Kode Rekening:</span> <span className="font-mono font-semibold">{record.kodeRekeningApbdes}</span></div>
                <div><span className="text-slate-600">Tujuan:</span> {record.lokasiTujuanNama}</div>
                <div><span className="text-slate-600">Tanggal / Lama:</span> {formatDateLong(record.tglBerangkat)} ({record.lamaHari} hari)</div>
              </div>

              <table className="w-full border border-slate-900 border-collapse text-[11px] mb-3">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-900 p-2 w-8">No</th>
                    <th className="border border-slate-900 p-2 text-left">Jenis / Perincian Biaya</th>
                    <th className="border border-slate-900 p-2 w-20">Volume</th>
                    <th className="border border-slate-900 p-2 w-28 text-right">Harga Satuan</th>
                    <th className="border border-slate-900 p-2 w-28 text-right">Jumlah (Rp)</th>
                    <th className="border border-slate-900 p-2 w-24">Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {record.costs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="border border-slate-900 p-3 text-center italic text-slate-500">
                        Belum ada komponen biaya yang diinput.
                      </td>
                    </tr>
                  ) : (
                    record.costs.map((c, idx) => (
                      <tr key={c.id ?? idx}>
                        <td className="border border-slate-900 p-2 text-center">{idx + 1}</td>
                        <td className="border border-slate-900 p-2">
                          <div className="font-semibold">{c.jenisBiaya}</div>
                          {c.uraian && <div className="text-[10px] text-slate-600">{c.uraian}</div>}
                        </td>
                        <td className="border border-slate-900 p-2 text-center tabular-nums">
                          {c.volume} {c.satuan}
                        </td>
                        <td className="border border-slate-900 p-2 text-right font-mono tabular-nums">
                          {formatRupiah(c.hargaSatuan)}
                        </td>
                        <td className="border border-slate-900 p-2 text-right font-mono font-semibold tabular-nums">
                          {formatRupiah(c.subtotal)}
                        </td>
                        <td className="border border-slate-900 p-2 text-center text-[10px]">
                          {c.buktiFile ? 'Ada Bukti' : 'Riil/SHSR'}
                        </td>
                      </tr>
                    ))
                  )}
                  <tr className="bg-slate-100 font-bold">
                    <td colSpan={4} className="border border-slate-900 p-2 text-right uppercase">
                      Jumlah Total
                    </td>
                    <td className="border border-slate-900 p-2 text-right font-mono tabular-nums">
                      {formatRupiah(record.totalCost)}
                    </td>
                    <td className="border border-slate-900 p-2" />
                  </tr>
                </tbody>
              </table>

              <div className="mb-6 rounded border border-slate-400 bg-slate-50 px-3 py-2 text-[11px]">
                <span className="font-semibold">Terbilang:</span>{' '}
                <span className="italic">{formatTerbilangRupiah(record.totalCost)}</span>
              </div>

              <div className="grid grid-cols-2 gap-8 text-[11px] mb-6">
                <div className="text-center">
                  <div>Telah dibayar sejumlah</div>
                  <div className="font-bold font-mono">{formatRupiah(record.totalCost)}</div>
                  <div className="mt-1">Bendahara Pengeluaran</div>
                  <div className="h-16" />
                  <div className="font-bold underline">{treasurerName}</div>
                  <div>NIP. {treasurerNip}</div>
                </div>
                <div className="text-center">
                  <div>
                    {profile.districtName}, {issuedDateText} <br />
                    Telah menerima jumlah uang sebesar
                  </div>
                  <div className="font-bold font-mono">{formatRupiah(record.totalCost)}</div>
                  <div>Yang Menerima</div>
                  <div className="h-16" />
                  <div className="font-bold underline">{record.pejabatUtamaName}</div>
                  <div>NIP. {record.pejabatUtamaNip || '-'}</div>
                </div>
              </div>

              {/* Kwitansi Resmi */}
              <div className="mt-4 border-t-2 border-dashed border-slate-400 pt-5">
                <div className="border-2 border-slate-900 p-4">
                  <div className="text-center font-bold uppercase tracking-widest underline text-sm mb-3">
                    Kwitansi Pembayaran
                  </div>
                  <table className="w-full text-[11px]">
                    <tbody>
                      <tr className="align-top">
                        <td className="w-40 py-1">Sudah terima dari</td>
                        <td className="w-3 py-1">:</td>
                        <td className="py-1 font-semibold">
                          Bendahara Pengeluaran Kecamatan {profile.districtName}
                        </td>
                      </tr>
                      <tr className="align-top">
                        <td className="py-1">Banyaknya uang</td>
                        <td className="py-1">:</td>
                        <td className="py-1 italic font-semibold">
                          === {formatTerbilangRupiah(record.totalCost)} ===
                        </td>
                      </tr>
                      <tr className="align-top">
                        <td className="py-1">Untuk pembayaran</td>
                        <td className="py-1">:</td>
                        <td className="py-1">
                          Biaya perjalanan dinas ke {record.lokasiTujuanNama} dalam rangka{' '}
                          {record.maksudPerjalanan} sesuai ST Nomor {record.noSuratTugas} dan
                          SPPD Nomor {record.noSppd} (Kode Rekening {record.kodeRekeningApbdes}).
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <div className="mt-4 flex items-end justify-between">
                    <div className="border-2 border-slate-900 px-4 py-1.5 font-mono text-sm font-extrabold tabular-nums">
                      Jumlah: {formatRupiah(record.totalCost)}
                    </div>
                    <div className="text-center text-[11px] w-60">
                      <div>Menyetujui / Setuju dibayar,</div>
                      <div className="font-bold uppercase">{camat?.position || 'Camat'}</div>
                      <div className="h-14" />
                      <div className="font-bold underline">{camatSignerName}</div>
                      <div>NIP. {camatSignerNip}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5. LAPORAN HASIL PERJALANAN DINAS */}
          {activeDoc === 'report' && (
            <div>
              <Letterhead />
              <div className="text-center mb-5">
                <h2 className="text-base font-bold uppercase underline tracking-wider">
                  Laporan Hasil Perjalanan Dinas
                </h2>
                <div className="text-[11px] font-sans mt-0.5">
                  Berdasarkan ST No. {record.noSuratTugas} · SPPD No. {record.noSppd}
                </div>
              </div>

              <table className="w-full border border-slate-900 border-collapse text-[11px] mb-5">
                <tbody>
                  <tr>
                    <td className="w-44 border border-slate-900 p-2 bg-slate-50 font-semibold">Pelaksana Utama</td>
                    <td className="border border-slate-900 p-2">
                      <b>{record.pejabatUtamaName}</b> (NIP. {record.pejabatUtamaNip || '-'}) — {record.pejabatUtamaPosition}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 p-2 bg-slate-50 font-semibold">Pengikut</td>
                    <td className="border border-slate-900 p-2">
                      {record.followers.length === 0
                        ? '-'
                        : record.followers.map((f) => `${f.pejabatName} (${f.pejabatPosition || f.keterangan})`).join('; ')}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 p-2 bg-slate-50 font-semibold">Maksud Perjalanan</td>
                    <td className="border border-slate-900 p-2">{record.maksudPerjalanan}</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 p-2 bg-slate-50 font-semibold">Lokasi Tujuan</td>
                    <td className="border border-slate-900 p-2">
                      {record.lokasiTujuanNama} ({record.tujuanLat.toFixed(5)}, {record.tujuanLng.toFixed(5)}) — ±{record.estimasiJarakKm} km
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 p-2 bg-slate-50 font-semibold">Waktu Pelaksanaan</td>
                    <td className="border border-slate-900 p-2">
                      {formatDateLong(record.tglBerangkat)} s.d. {formatDateLong(record.tglKembali)} ({record.lamaHari} hari)
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 p-2 bg-slate-50 font-semibold">Tanggal Pelaporan</td>
                    <td className="border border-slate-900 p-2">
                      {record.report ? formatDateLong(record.report.tglLapor) : 'Belum dilaporkan'}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="mb-4">
                <h3 className="font-bold uppercase text-xs mb-1.5 border-b border-slate-400 pb-0.5">
                  I. Ringkasan Hasil Kegiatan
                </h3>
                <p className="text-justify whitespace-pre-line min-h-[70px]">
                  {record.report?.ringkasanHasil ||
                    'Belum ada laporan hasil kegiatan. Silakan lengkapi melalui tombol "Input Laporan" pada daftar SPPD.'}
                </p>
              </div>

              <div className="mb-5">
                <h3 className="font-bold uppercase text-xs mb-1.5 border-b border-slate-400 pb-0.5">
                  II. Saran dan Tindak Lanjut
                </h3>
                <p className="text-justify whitespace-pre-line min-h-[50px]">
                  {record.report?.saranTindakLanjut || '-'}
                </p>
              </div>

              {record.report?.fotoDokumentasi && safeImageUrl(record.report.fotoDokumentasi) && (
                <div className="mb-6">
                  <h3 className="font-bold uppercase text-xs mb-2 border-b border-slate-400 pb-0.5">
                    III. Dokumentasi Kegiatan
                  </h3>
                  <img
                    src={safeImageUrl(record.report.fotoDokumentasi)}
                    alt="Dokumentasi perjalanan dinas"
                    className="max-h-72 rounded border border-slate-400 object-contain"
                  />
                </div>
              )}

              <div className="mt-8 grid grid-cols-2 gap-8 text-[11px]">
                <div className="text-center">
                  <div>Mengetahui,</div>
                  <div className="font-bold uppercase">{camat?.position || 'Camat'}</div>
                  <div className="h-18" />
                  <div className="font-bold underline">{camatSignerName}</div>
                  <div>NIP. {camatSignerNip}</div>
                </div>
                <div className="text-center">
                  <div>
                    {profile.districtName},{' '}
                    {record.report ? formatDateLong(record.report.tglLapor) : issuedDateText}
                  </div>
                  <div className="font-bold uppercase">Pelaksana Perjalanan Dinas</div>
                  <div className="h-18" />
                  <div className="font-bold underline">{record.pejabatUtamaName}</div>
                  <div>NIP. {record.pejabatUtamaNip || '-'}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
