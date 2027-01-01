import * as XLSX from 'xlsx';
import type { DpaDocument, DpaProgramNode } from '../shared/types.ts';
import { sanitizeSpreadsheetCell } from '../shared/dpaHelpers.ts';

export interface ParsedDpaImportRow {
  rowNumber: number;
  kodeProgram: string;
  namaProgram: string;
  kodeKegiatan: string;
  namaKegiatan: string;
  kodeSubKegiatan: string;
  namaSubKegiatan: string;
  sumberDana: string;
  kodeRekening: string;
  uraianBelanja: string;
  koefisienVolume: number;
  satuan: string;
  hargaSatuan: number;
  ppn: number;
  paguMurni: number;
  paguPerubahan: number;
  realisasiTw1: number;
  realisasiTw2: number;
  realisasiTw3: number;
  realisasiTw4: number;
  errors: string[];
}

function normKey(k: string): string {
  return String(k || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function pickString(row: Record<string, unknown>, aliases: string[], fallback = ''): string {
  const entries = Object.entries(row);
  for (const alias of aliases) {
    const target = normKey(alias);
    const match = entries.find(([k]) => normKey(k) === target);
    if (match && match[1] !== undefined && match[1] !== null && String(match[1]).trim() !== '') {
      return String(match[1]).trim();
    }
  }
  return fallback;
}

function pickNumber(row: Record<string, unknown>, aliases: string[]): number {
  const raw = pickString(row, aliases, '0');
  if (!raw) return 0;
  // Handle Indonesian numeric formatting like "1.500.000,50" or raw Excel numbers
  const stripped = raw.replace(/rp/gi, '').replace(/\s+/g, '');
  if (typeof stripped === 'string' && stripped.includes('.') && stripped.includes(',')) {
    const normalized = stripped.replace(/\./g, '').replace(',', '.');
    const n = Number(normalized);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }
  if (/^\d{1,3}(\.\d{3})+$/.test(stripped)) {
    const n = Number(stripped.replace(/\./g, ''));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }
  const n = Number(stripped.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function downloadDpaExcelTemplate(): void {
  const sampleRows = [
    {
      kode_program: '7.01.01',
      nama_program: 'PROGRAM PENUNJANG URUSAN PEMERINTAHAN DAERAH KABUPATEN/KOTA',
      kode_kegiatan: '7.01.01.2.06',
      nama_kegiatan: 'Administrasi Umum Perangkat Daerah',
      kode_sub_kegiatan: '7.01.01.2.06.0004',
      nama_sub_kegiatan: 'Penyediaan Bahan Logistik Kantor',
      sumber_dana: 'Pendapatan Asli Daerah (PAD)',
      kode_rekening: '5.1.02.01.01.0024',
      uraian_belanja: 'Belanja Alat Tulis Kantor (Contoh Import)',
      koefisien_volume: 12,
      satuan: 'Paket',
      harga_satuan: 3000000,
      ppn: 11,
      pagu_murni: 39960000,
      pagu_perubahan: 45000000,
      realisasi_tw1: 10000000,
      realisasi_tw2: 11000000,
      realisasi_tw3: 9500000,
      realisasi_tw4: 0,
    },
    {
      kode_program: '7.01.01',
      nama_program: 'PROGRAM PENUNJANG URUSAN PEMERINTAHAN DAERAH KABUPATEN/KOTA',
      kode_kegiatan: '7.01.01.2.06',
      nama_kegiatan: 'Administrasi Umum Perangkat Daerah',
      kode_sub_kegiatan: '7.01.01.2.06.0009',
      nama_sub_kegiatan: 'Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD',
      sumber_dana: 'Dana Transfer Umum - DAU',
      kode_rekening: '5.1.02.04.01.0002',
      uraian_belanja: 'Belanja Perjalanan Dinas Tetap (Contoh)',
      koefisien_volume: 10,
      satuan: 'OH',
      harga_satuan: 450000,
      ppn: 0,
      pagu_murni: 4500000,
      pagu_perubahan: 6000000,
      realisasi_tw1: 1500000,
      realisasi_tw2: 1500000,
      realisasi_tw3: 0,
      realisasi_tw4: 0,
    },
  ];

  const ws = XLSX.utils.json_to_sheet(sampleRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_DPA_SIPD');
  XLSX.writeFile(wb, 'Template_Import_DPA_SKPD_Kecamatan.xlsx');
}

export async function parseDpaImportFile(file: File): Promise<ParsedDpaImportRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('Berkas Excel/CSV tidak memiliki sheet data.');
  }
  const sheet = wb.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (rawRows.length === 0) {
    throw new Error('Tidak ditemukan baris data di dalam berkas.');
  }

  return rawRows.map((row, idx) => {
    const errors: string[] = [];
    const kodeProgram = pickString(row, ['kode_program', 'kode program', 'kd_program', 'kd program']);
    const namaProgram = pickString(row, ['nama_program', 'nama program', 'program']);
    const kodeKegiatan = pickString(row, ['kode_kegiatan', 'kode kegiatan', 'kd_kegiatan', 'kd kegiatan']);
    const namaKegiatan = pickString(row, ['nama_kegiatan', 'nama kegiatan', 'kegiatan']);
    const kodeSubKegiatan = pickString(row, ['kode_sub_kegiatan', 'kode sub kegiatan', 'kd_sub_kegiatan', 'kd sub kegiatan']);
    const namaSubKegiatan = pickString(row, ['nama_sub_kegiatan', 'nama sub kegiatan', 'sub kegiatan']);
    const sumberDana = pickString(row, ['sumber_dana', 'sumber dana'], 'Dana Transfer Umum - DAU');
    const kodeRekening = pickString(row, ['kode_rekening', 'kode rekening', 'kd_rekening', 'akun', 'kode akun']);
    const uraianBelanja = pickString(row, ['uraian_belanja', 'uraian belanja', 'uraian', 'nama rekening', 'belanja']);

    const koefisienVolume = pickNumber(row, ['koefisien_volume', 'koefisien', 'volume', 'qty']) || 1;
    const satuan = pickString(row, ['satuan', 'unit'], 'Paket');
    const hargaSatuan = pickNumber(row, ['harga_satuan', 'harga satuan', 'tarif', 'harga']);
    const ppn = pickNumber(row, ['ppn', 'pajak']);
    const paguMurniRaw = pickNumber(row, ['pagu_murni', 'pagu murni', 'pagu', 'jumlah', 'total', 'anggaran']);
    const paguPerubahan = pickNumber(row, ['pagu_perubahan', 'pagu perubahan', 'perubahan']);
    const realisasiTw1 = pickNumber(row, ['realisasi_tw1', 'realisasi tw1', 'tw1', 'triwulan 1']);
    const realisasiTw2 = pickNumber(row, ['realisasi_tw2', 'realisasi tw2', 'tw2', 'triwulan 2']);
    const realisasiTw3 = pickNumber(row, ['realisasi_tw3', 'realisasi tw3', 'tw3', 'triwulan 3']);
    const realisasiTw4 = pickNumber(row, ['realisasi_tw4', 'realisasi tw4', 'tw4', 'triwulan 4']);

    const paguMurni = paguMurniRaw > 0 ? paguMurniRaw : Math.round(koefisienVolume * hargaSatuan * (1 + ppn / 100));

    if (!kodeProgram) errors.push('Kode program kosong');
    if (!namaProgram) errors.push('Nama program kosong');
    if (!kodeSubKegiatan) errors.push('Kode sub-kegiatan kosong');
    if (!namaSubKegiatan) errors.push('Nama sub-kegiatan kosong');
    if (!kodeRekening) errors.push('Kode rekening kosong');
    if (!uraianBelanja) errors.push('Uraian belanja kosong');

    return {
      rowNumber: idx + 2,
      kodeProgram,
      namaProgram,
      kodeKegiatan: kodeKegiatan || kodeSubKegiatan.split('.').slice(0, 4).join('.'),
      namaKegiatan: namaKegiatan || namaSubKegiatan,
      kodeSubKegiatan,
      namaSubKegiatan,
      sumberDana,
      kodeRekening,
      uraianBelanja,
      koefisienVolume,
      satuan,
      hargaSatuan,
      ppn,
      paguMurni,
      paguPerubahan,
      realisasiTw1,
      realisasiTw2,
      realisasiTw3,
      realisasiTw4,
      errors,
    };
  });
}

export function exportDpaToExcel(
  doc: DpaDocument,
  programs: DpaProgramNode[],
  options: { hideUnitPrice?: boolean; summaryOnly?: boolean } = {},
): void {
  const hidePrice = Boolean(options.hideUnitPrice);
  const summaryOnly = Boolean(options.summaryOnly);

  const summaryRows = programs.map((p) => ({
    'Kode Program': sanitizeSpreadsheetCell(p.kodeProgram),
    'Nama Program': sanitizeSpreadsheetCell(p.namaProgram),
    'Pagu Murni (Rp)': p.totals.paguMurni,
    'Pagu Perubahan (Rp)': p.totals.paguPerubahan,
    'Pagu Aktif (Rp)': p.totals.activePagu,
    'Selisih (Rp)': p.totals.selisihPagu,
    'Realisasi TW I (Rp)': p.totals.realisasiTw1,
    'Realisasi TW II (Rp)': p.totals.realisasiTw2,
    'Realisasi TW III (Rp)': p.totals.realisasiTw3,
    'Realisasi TW IV (Rp)': p.totals.realisasiTw4,
    'Total Realisasi (Rp)': p.totals.totalRealisasi,
    'Sisa Anggaran (Rp)': p.totals.sisaAnggaran,
    'Serapan (%)': p.totals.persenSerapan,
  }));

  const detailRows: Record<string, string | number>[] = [];
  for (const p of programs) {
    for (const k of p.kegiatans) {
      for (const s of k.subKegiatans) {
        if (summaryOnly || s.rincian.length === 0) {
          detailRows.push({
            'Kode Program': sanitizeSpreadsheetCell(p.kodeProgram),
            'Nama Program': sanitizeSpreadsheetCell(p.namaProgram),
            'Kode Sub Kegiatan': sanitizeSpreadsheetCell(s.kodeSubKegiatan),
            'Nama Sub Kegiatan': sanitizeSpreadsheetCell(s.namaSubKegiatan),
            'Sumber Dana': sanitizeSpreadsheetCell(s.sumberDana),
            'Pagu Murni (Rp)': s.totals.paguMurni,
            'Pagu Perubahan (Rp)': s.totals.paguPerubahan,
            'Pagu Aktif (Rp)': s.totals.activePagu,
            'Total Realisasi (Rp)': s.totals.totalRealisasi,
            'Sisa Anggaran (Rp)': s.totals.sisaAnggaran,
            'Serapan (%)': s.totals.persenSerapan,
          });
        } else {
          for (const r of s.rincian) {
            const base: Record<string, string | number> = {
              'Kode Program': sanitizeSpreadsheetCell(p.kodeProgram),
              'Nama Program': sanitizeSpreadsheetCell(p.namaProgram),
              'Kode Kegiatan': sanitizeSpreadsheetCell(k.kodeKegiatan),
              'Nama Kegiatan': sanitizeSpreadsheetCell(k.namaKegiatan),
              'Kode Sub Kegiatan': sanitizeSpreadsheetCell(s.kodeSubKegiatan),
              'Nama Sub Kegiatan': sanitizeSpreadsheetCell(s.namaSubKegiatan),
              'Sumber Dana': sanitizeSpreadsheetCell(s.sumberDana),
              'Kode Rekening': sanitizeSpreadsheetCell(r.kodeRekening),
              'Uraian Belanja': sanitizeSpreadsheetCell(r.uraianBelanja),
            };
            if (!hidePrice) {
              base['Koefisien'] = r.koefisienVolume ?? '';
              base['Satuan'] = sanitizeSpreadsheetCell(r.satuan);
              base['Harga Satuan (Rp)'] = r.hargaSatuan ?? '';
              base['PPN (%)'] = r.ppn;
            }
            base['Pagu Murni (Rp)'] = r.paguMurni;
            base['Pagu Perubahan (Rp)'] = r.paguPerubahan;
            base['Pagu Aktif (Rp)'] = r.metrics.activePagu;
            base['Selisih (Rp)'] = r.metrics.selisihPagu;
            base['TW I (Rp)'] = r.realisasiTw1;
            base['TW II (Rp)'] = r.realisasiTw2;
            base['TW III (Rp)'] = r.realisasiTw3;
            base['TW IV (Rp)'] = r.realisasiTw4;
            base['Total Realisasi (Rp)'] = r.metrics.totalRealisasi;
            base['Sisa (Rp)'] = r.metrics.sisaAnggaran;
            base['Serapan (%)'] = r.metrics.persenSerapan;
            detailRows.push(base);
          }
        }
      }
    }
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Ringkasan_Program');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detailRows), summaryOnly ? 'Ringkasan_Sub_Kegiatan' : 'Rincian_Belanja');
  const safeJenis = doc.jenisDpa.replace(/\s+/g, '_');
  XLSX.writeFile(wb, `DPA_SKPD_${safeJenis}_${doc.tahunAnggaran}.xlsx`);
}

export function exportDpaToCsv(
  doc: DpaDocument,
  programs: DpaProgramNode[],
  options: { hideUnitPrice?: boolean; summaryOnly?: boolean } = {},
): void {
  const hidePrice = Boolean(options.hideUnitPrice);
  const summaryOnly = Boolean(options.summaryOnly);

  const headers = summaryOnly
    ? ['Kode Program', 'Nama Program', 'Kode Sub Kegiatan', 'Nama Sub Kegiatan', 'Sumber Dana', 'Pagu Aktif', 'Total Realisasi', 'Sisa', 'Serapan (%)']
    : hidePrice
      ? ['Kode Program', 'Kode Sub Kegiatan', 'Nama Sub Kegiatan', 'Kode Rekening', 'Uraian Belanja', 'Pagu Murni', 'Pagu Perubahan', 'Pagu Aktif', 'TW1', 'TW2', 'TW3', 'TW4', 'Total Realisasi', 'Sisa', 'Serapan (%)']
      : ['Kode Program', 'Kode Sub Kegiatan', 'Nama Sub Kegiatan', 'Kode Rekening', 'Uraian Belanja', 'Koefisien', 'Satuan', 'Harga Satuan', 'PPN %', 'Pagu Murni', 'Pagu Perubahan', 'Pagu Aktif', 'TW1', 'TW2', 'TW3', 'TW4', 'Total Realisasi', 'Sisa', 'Serapan (%)'];

  const rows: (string | number)[][] = [];
  for (const p of programs) {
    for (const k of p.kegiatans) {
      for (const s of k.subKegiatans) {
        if (summaryOnly) {
          rows.push([
            sanitizeSpreadsheetCell(p.kodeProgram),
            sanitizeSpreadsheetCell(p.namaProgram),
            sanitizeSpreadsheetCell(s.kodeSubKegiatan),
            sanitizeSpreadsheetCell(s.namaSubKegiatan),
            sanitizeSpreadsheetCell(s.sumberDana),
            s.totals.activePagu,
            s.totals.totalRealisasi,
            s.totals.sisaAnggaran,
            s.totals.persenSerapan,
          ]);
        } else {
          for (const r of s.rincian) {
            if (hidePrice) {
              rows.push([
                sanitizeSpreadsheetCell(p.kodeProgram),
                sanitizeSpreadsheetCell(s.kodeSubKegiatan),
                sanitizeSpreadsheetCell(s.namaSubKegiatan),
                sanitizeSpreadsheetCell(r.kodeRekening),
                sanitizeSpreadsheetCell(r.uraianBelanja),
                r.paguMurni,
                r.paguPerubahan,
                r.metrics.activePagu,
                r.realisasiTw1,
                r.realisasiTw2,
                r.realisasiTw3,
                r.realisasiTw4,
                r.metrics.totalRealisasi,
                r.metrics.sisaAnggaran,
                r.metrics.persenSerapan,
              ]);
            } else {
              rows.push([
                sanitizeSpreadsheetCell(p.kodeProgram),
                sanitizeSpreadsheetCell(s.kodeSubKegiatan),
                sanitizeSpreadsheetCell(s.namaSubKegiatan),
                sanitizeSpreadsheetCell(r.kodeRekening),
                sanitizeSpreadsheetCell(r.uraianBelanja),
                r.koefisienVolume ?? '',
                sanitizeSpreadsheetCell(r.satuan),
                r.hargaSatuan ?? '',
                r.ppn,
                r.paguMurni,
                r.paguPerubahan,
                r.metrics.activePagu,
                r.realisasiTw1,
                r.realisasiTw2,
                r.realisasiTw3,
                r.realisasiTw4,
                r.metrics.totalRealisasi,
                r.metrics.sisaAnggaran,
                r.metrics.persenSerapan,
              ]);
            }
          }
        }
      }
    }
  }

  const esc = (v: string | number) => {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.setAttribute('download', `DPA_SKPD_${doc.jenisDpa.replace(/\s+/g, '_')}_${doc.tahunAnggaran}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
