import * as XLSX from 'xlsx';
import { sanitizeSpreadsheetCell } from '../shared/dpaHelpers.ts';

function normalizeHeader(h: unknown): string {
  return String(h ?? '')
    .trim()
    .toLowerCase()
    .replace(/[._/\-()]+/g, ' ')
    .replace(/\s+/g, ' ');
}

function getField(row: Record<string, unknown>, aliases: string[]): string {
  const entries = Object.entries(row);
  for (const alias of aliases) {
    const norm = normalizeHeader(alias);
    const hit = entries.find(([k]) => normalizeHeader(k) === norm);
    if (hit && hit[1] !== undefined && hit[1] !== null && String(hit[1]).trim() !== '') {
      return String(hit[1]).trim();
    }
  }
  for (const alias of aliases) {
    const norm = normalizeHeader(alias);
    const hit = entries.find(([k]) => normalizeHeader(k).includes(norm));
    if (hit && hit[1] !== undefined && hit[1] !== null && String(hit[1]).trim() !== '') {
      return String(hit[1]).trim();
    }
  }
  return '';
}

function parseNumber(val: string, fallback = 0): number {
  if (!val) return fallback;
  const cleaned = val
    .replace(/rp\.?/gi, '')
    .replace(/\s+/g, '')
    .replace(/\.(?=\d{3}(\D|$))/g, '')
    .replace(',', '.');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : fallback;
}

function parseBoolId(val: string): boolean {
  const s = val.trim().toLowerCase();
  return ['ya', 'yes', 'true', '1', 'ada', 'sudah', 'aktif'].includes(s);
}

export async function readSpreadsheetRows(file: File): Promise<Record<string, unknown>[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return [];
  const ws = wb.Sheets[sheetName];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
}

export function downloadExcelTemplate(
  fileName: string,
  sheetName: string,
  headers: string[],
  sampleRows: (string | number)[][],
  guideRows?: string[][],
) {
  const wb = XLSX.utils.book_new();
  const wsData = [headers, ...sampleRows];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = headers.map((h) => ({ wch: Math.max(16, Math.min(34, h.length + 6)) }));
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  if (guideRows && guideRows.length > 0) {
    const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
    wsGuide['!cols'] = [{ wch: 28 }, { wch: 62 }];
    XLSX.utils.book_append_sheet(wb, wsGuide, 'Petunjuk');
  }
  XLSX.writeFile(wb, fileName);
}

export function exportRowsToExcel(
  fileName: string,
  sheetName: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][],
) {
  const wb = XLSX.utils.book_new();
  const safeRows = rows.map((r) =>
    r.map((cell) => (typeof cell === 'string' ? sanitizeSpreadsheetCell(cell) : cell ?? '')),
  );
  const ws = XLSX.utils.aoa_to_sheet([headers, ...safeRows]);
  ws['!cols'] = headers.map((h) => ({ wch: Math.max(14, Math.min(36, h.length + 6)) }));
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, fileName);
}

// ---------- 1. SDM DESA TEMPLATES & PARSERS ----------

export type SdmImportKind = 'perangkat' | 'pkk' | 'kader';

export function downloadSdmTemplate(kind: SdmImportKind, sampleVillageName = 'Margamukti') {
  if (kind === 'perangkat') {
    downloadExcelTemplate(
      'template-impor-perangkat-desa.xlsx',
      'Perangkat Desa',
      ['Nama Desa', 'Nama Lengkap', 'Jabatan', 'Tanggal Pengangkatan', 'Tanggal Lahir', 'Pendidikan', 'Telepon', 'Status Aktif'],
      [[sampleVillageName, 'Ahmad Hidayat', 'Sekretaris Desa', '2021-02-01', '1986-05-12', 'S1', '081220001122', 'Ya']],
      [
        ['Kolom', 'Keterangan'],
        ['Nama Desa', 'Harus sesuai nama desa/kelurahan di sistem (atau isi Kode Kemendagri).'],
        ['Tanggal', 'Gunakan format YYYY-MM-DD (contoh: 2021-02-01).'],
        ['Status Aktif', 'Isi Ya / Tidak.'],
      ],
    );
  } else if (kind === 'pkk') {
    downloadExcelTemplate(
      'template-impor-pkk.xlsx',
      'TP-PKK',
      ['Nama Desa', 'Nama Lengkap', 'Jabatan', 'Pokja', 'Tanggal Pengangkatan', 'Tanggal Lahir', 'Pendidikan', 'Telepon', 'Status Aktif'],
      [[sampleVillageName, 'Siti Aminah', 'Ketua Pokja II', 'Pokja II', '2022-01-10', '1984-08-19', 'SMA/SMK', '081320002233', 'Ya']],
      [
        ['Kolom', 'Keterangan'],
        ['Pokja', 'Pilihan: Pengurus Inti, Pokja I, Pokja II, Pokja III, Pokja IV.'],
        ['Tanggal', 'Gunakan format YYYY-MM-DD.'],
      ],
    );
  } else {
    downloadExcelTemplate(
      'template-impor-kader-kesehatan.xlsx',
      'Kader Kesehatan',
      ['Nama Desa', 'Nama Lengkap', 'Jenis Kader', 'Nama Posyandu', 'Nomor SK', 'Tanggal Pengangkatan', 'Tanggal Lahir', 'Pendidikan', 'Telepon', 'Status Aktif'],
      [[sampleVillageName, 'Dewi Lestari', 'Kader Posyandu', 'Posyandu Melati I', 'SK/014/2023', '2023-01-05', '1990-03-22', 'SMA/SMK', '085220003344', 'Ya']],
      [
        ['Kolom', 'Keterangan'],
        ['Jenis Kader', 'Contoh: Kader Posyandu, KPM Stunting, Kader KB, Kader Lansia, Jumantik.'],
      ],
    );
  }
}

export function parseSdmImportRows(kind: SdmImportKind, rows: Record<string, unknown>[]) {
  return rows
    .map((r) => {
      const villageName = getField(r, ['nama desa', 'desa', 'kelurahan', 'kode kemendagri', 'village']);
      const fullName = getField(r, ['nama lengkap', 'nama', 'full name']);
      const education = getField(r, ['pendidikan', 'education']) || 'SMA/SMK';
      const phone = getField(r, ['telepon', 'no hp', 'hp', 'wa', 'phone']) || '-';
      const appointedDate = getField(r, ['tanggal pengangkatan', 'tgl sk', 'tmt', 'appointed date']) || '2024-01-01';
      const birthDate = getField(r, ['tanggal lahir', 'tgl lahir', 'birth date']) || '1990-01-01';
      const isActiveRaw = getField(r, ['status aktif', 'aktif', 'status']);
      const isActive = isActiveRaw ? parseBoolId(isActiveRaw) : true;

      if (kind === 'perangkat') {
        return {
          villageName,
          fullName,
          position: getField(r, ['jabatan', 'position']) || 'Kaur Umum',
          appointedDate,
          birthDate,
          education,
          phone,
          isActive,
        };
      }
      if (kind === 'pkk') {
        return {
          villageName,
          fullName,
          position: getField(r, ['jabatan', 'position']) || 'Anggota',
          pokja: getField(r, ['pokja', 'kelompok kerja']) || 'Pokja I',
          appointedDate,
          birthDate,
          education,
          phone,
          isActive,
        };
      }
      return {
        villageName,
        fullName,
        cadreType: getField(r, ['jenis kader', 'kategori kader', 'cadre type']) || 'Kader Posyandu',
        posyanduName: getField(r, ['nama posyandu', 'posyandu']) || '-',
        skNumber: getField(r, ['nomor sk', 'no sk', 'sk']) || '-',
        appointedDate,
        birthDate,
        education,
        phone,
        isActive,
      };
    })
    .filter((item) => item.fullName.length > 0 && item.villageName.length > 0);
}

// ---------- 2. BIDANG EKONOMI TEMPLATES & PARSERS ----------

export type EconomyImportKind = 'bumdesa' | 'umkm' | 'kdmp';

export function downloadEconomyTemplate(kind: EconomyImportKind, sampleVillageName = 'Margamukti') {
  if (kind === 'bumdesa') {
    downloadExcelTemplate(
      'template-impor-bumdesa.xlsx',
      'BUMDesa',
      [
        'Nama Desa', 'Nama BUMDesa', 'Alamat Kantor', 'Status Badan Hukum', 'No Badan Hukum', 'No SK Penetapan',
        'Direktur', 'Sekretaris', 'Bendahara', 'Pengawas', 'Unit Usaha', 'Visi', 'Misi', 'Produk Unggulan',
        'Modal Awal', 'Omzet Tahunan', 'Jumlah Pegawai', 'Telepon', 'Status Operasional', 'Latitude', 'Longitude',
      ],
      [[
        sampleVillageName, 'BUMDesa Maju Bersama', 'Jl. Raya Desa No. 5', 'Berbadan Hukum', 'AHU-001234.AH.01.33', '141/05/SK/2023',
        'H. Dede Suryana', 'Rina Kartika', 'Ujang Rohman', 'Budi Santoso', 'Air Bersih; Pertashop; Wisata Desa',
        'Menjadi penggerak ekonomi desa mandiri', 'Mengelola potensi lokal secara profesional', 'Air Mineral Desa',
        250000000, 480000000, 12, '081234567890', 'Aktif', -6.842, 107.921,
      ]],
    );
  } else if (kind === 'umkm') {
    downloadExcelTemplate(
      'template-impor-umkm.xlsx',
      'UMKM',
      [
        'Nama Desa', 'Nama Usaha', 'Pemilik', 'Kategori', 'Alamat', 'Telepon',
        'Produk Utama', 'Punya NIB', 'Nomor NIB', 'Sertifikat Halal', 'Nomor Halal',
        'Pemasaran', 'Link Pemasaran', 'Omzet Bulanan', 'Latitude', 'Longitude',
      ],
      [[
        sampleVillageName, 'Tahu Crispy Kalong', 'Asep Sunandar', 'Kuliner', 'Dusun Kalong RT 02/03', '081398765432',
        'Tahu Crispy Khas Sumedang', 'Ya', '1209230011223', 'Ya', 'ID3211000012345',
        'Keduanya', 'https://instagram.com/tahucrispy', 18000000, -6.847, 107.928,
      ]],
    );
  } else {
    downloadExcelTemplate(
      'template-impor-kdmp-kkmp.xlsx',
      'KDMP KKMP',
      [
        'Nama Desa', 'Jenis', 'Nama Koperasi', 'Alamat', 'No Musdesus', 'No Akta Notaris', 'No AHU Kemenkumham',
        'NIB', 'NPWP', 'Ketua', 'Sekretaris', 'Bendahara', 'Pengawas Ex Officio',
        'Anggota L', 'Anggota P', 'Simpanan Pokok', 'Simpanan Wajib', 'Modal Kerja',
        'Gerai Usaha', 'Status Simkopdes', 'Status Operasional', 'Latitude', 'Longitude',
      ],
      [[
        sampleVillageName, 'KDMP', 'KDMP Merah Putih Margamukti', 'Kompleks Balai Desa', 'BA-01/MUSDESUS/2025', '012/NOT/2025', 'AHU-0088123.AH.01.29',
        '9120201122334', '01.234.567.8-446.000', 'Yusuf Maulana', 'Neni Marlina', 'Dian Pratama', 'Kepala Desa',
        120, 95, 21500000, 43000000, 150000000,
        'Gerai Sembako; Apotek Desa; Simpan Pinjam', 'Terdaftar', 'Aktif', -6.843, 107.924,
      ]],
    );
  }
}

export function parseEconomyImportRows(kind: EconomyImportKind, rows: Record<string, unknown>[]) {
  if (kind === 'bumdesa') {
    return rows
      .map((r) => ({
        villageName: getField(r, ['nama desa', 'desa', 'kelurahan']),
        name: getField(r, ['nama bumdesa', 'nama usaha', 'nama']),
        officeAddress: getField(r, ['alamat kantor', 'alamat']) || '-',
        legalEntityStatus: getField(r, ['status badan hukum', 'badan hukum']) || 'Berbadan Hukum',
        legalEntityNo: getField(r, ['no badan hukum', 'nomor ahu', 'ahu']) || '-',
        skNumber: getField(r, ['no sk penetapan', 'nomor sk', 'sk']) || '-',
        managementJson: {
          direktur: getField(r, ['direktur', 'ketua']) || '-',
          sekretaris: getField(r, ['sekretaris']) || '-',
          bendahara: getField(r, ['bendahara']) || '-',
          pengawas: getField(r, ['pengawas']) || '-',
          penasihat: getField(r, ['penasihat', 'kades']) || 'Kepala Desa',
        },
        businessUnitsJson: getField(r, ['unit usaha', 'usaha'])
          .split(/[;,]/)
          .map((x) => x.trim())
          .filter(Boolean),
        vision: getField(r, ['visi']),
        mission: getField(r, ['misi']),
        featuredProducts: getField(r, ['produk unggulan', 'produk']),
        initialCapital: Math.round(parseNumber(getField(r, ['modal awal', 'modal']))),
        annualRevenue: Math.round(parseNumber(getField(r, ['omzet tahunan', 'omzet', 'pendapatan']))),
        employeeCount: Math.round(parseNumber(getField(r, ['jumlah pegawai', 'pegawai', 'karyawan']))),
        phone: getField(r, ['telepon', 'hp', 'kontak']) || '-',
        operationalStatus: getField(r, ['status operasional', 'status']) || 'Aktif',
        latitude: getField(r, ['latitude', 'lat']) ? parseNumber(getField(r, ['latitude', 'lat'])) : null,
        longitude: getField(r, ['longitude', 'lng', 'lon']) ? parseNumber(getField(r, ['longitude', 'lng', 'lon'])) : null,
      }))
      .filter((x) => x.name && x.villageName);
  }
  if (kind === 'umkm') {
    return rows
      .map((r) => ({
        villageName: getField(r, ['nama desa', 'desa', 'kelurahan']),
        businessName: getField(r, ['nama usaha', 'umkm', 'nama']),
        ownerName: getField(r, ['pemilik', 'owner']) || '-',
        category: getField(r, ['kategori', 'jenis']) || 'Kuliner',
        address: getField(r, ['alamat']) || '-',
        phone: getField(r, ['telepon', 'hp', 'kontak']) || '-',
        productName: getField(r, ['produk utama', 'produk']) || '-',
        hasNib: parseBoolId(getField(r, ['punya nib', 'nib ya tidak', 'memiliki nib'])),
        nibNumber: getField(r, ['nomor nib', 'no nib']),
        hasHalal: parseBoolId(getField(r, ['sertifikat halal', 'halal ya tidak', 'halal'])),
        halalNumber: getField(r, ['nomor halal', 'no halal']),
        marketingChannel: getField(r, ['pemasaran', 'channel']) || 'Offline',
        marketingLink: getField(r, ['link pemasaran', 'url', 'sosmed']),
        monthlyTurnover: Math.round(parseNumber(getField(r, ['omzet bulanan', 'omzet']))),
        latitude: getField(r, ['latitude', 'lat']) ? parseNumber(getField(r, ['latitude', 'lat'])) : null,
        longitude: getField(r, ['longitude', 'lng', 'lon']) ? parseNumber(getField(r, ['longitude', 'lng', 'lon'])) : null,
      }))
      .filter((x) => x.businessName && x.villageName);
  }
  return rows
    .map((r) => ({
      villageName: getField(r, ['nama desa', 'desa', 'kelurahan']),
      entityType: getField(r, ['jenis', 'tipe']).toUpperCase() === 'KKMP' ? 'KKMP' : 'KDMP',
      name: getField(r, ['nama koperasi', 'nama']),
      address: getField(r, ['alamat']) || '-',
      musdesusNo: getField(r, ['no musdesus', 'musdesus']) || '-',
      notaryActNo: getField(r, ['no akta notaris', 'akta notaris']) || '-',
      ahuLegalNo: getField(r, ['no ahu kemenkumham', 'no ahu', 'ahu']) || '-',
      nib: getField(r, ['nib']) || '-',
      npwp: getField(r, ['npwp']) || '-',
      managementJson: {
        ketua: getField(r, ['ketua']) || '-',
        sekretaris: getField(r, ['sekretaris']) || '-',
        bendahara: getField(r, ['bendahara']) || '-',
        pengawasExOfficio: getField(r, ['pengawas ex officio', 'pengawas']) || 'Kepala Desa',
        pengawasInternal: '-',
      },
      membersMale: Math.round(parseNumber(getField(r, ['anggota l', 'laki']))),
      membersFemale: Math.round(parseNumber(getField(r, ['anggota p', 'perempuan']))),
      principalSavings: Math.round(parseNumber(getField(r, ['simpanan pokok']))),
      mandatorySavings: Math.round(parseNumber(getField(r, ['simpanan wajib']))),
      workingCapital: Math.round(parseNumber(getField(r, ['modal kerja', 'modal']))),
      geraiUnitsJson: getField(r, ['gerai usaha', 'gerai', 'unit usaha'])
        .split(/[;,]/)
        .map((x) => x.trim())
        .filter(Boolean),
      simkopdesStatus: getField(r, ['status simkopdes', 'simkopdes']) || 'Terdaftar',
      operationalStatus: getField(r, ['status operasional', 'status']) || 'Aktif',
      latitude: getField(r, ['latitude', 'lat']) ? parseNumber(getField(r, ['latitude', 'lat'])) : null,
      longitude: getField(r, ['longitude', 'lng', 'lon']) ? parseNumber(getField(r, ['longitude', 'lng', 'lon'])) : null,
    }))
    .filter((x) => x.name && x.villageName);
}

// ---------- 3. SIPADES / KIB A-F ASET KECAMATAN ----------

export function downloadSipadesAssetTemplate() {
  downloadExcelTemplate(
    'template-sipades-aset-kecamatan.xlsx',
    'KIB A-F SIPADES',
    [
      'Jenis KIB', 'Kode Lokasi', 'Kode Barang', 'Nomor Register', 'Kode Referensi SIPADES',
      'Nama Barang', 'Merk / Type', 'Bahan', 'Tahun Perolehan', 'Tanggal Perolehan',
      'Asal Usul Perolehan', 'Luas / Panjang / Ukuran', 'Satuan', 'Jumlah',
      'Nilai Perolehan', 'Nilai Buku', 'Kondisi', 'No Sertifikat / IMB', 'Nomor Polisi',
      'Ruangan / Lokasi', 'Penanggung Jawab', 'Latitude', 'Longitude', 'Keterangan',
    ],
    [
      [
        'KIB A', '12.10.32.11.18.0001', '1.3.1.01.01.01.001', '0001', 'SIPADES-A-001',
        'Tanah Kantor Kecamatan Sumedang Utara', '-', '-', 1988, '1988-06-15',
        'APBD Kabupaten', '2450 m2', 'Bidang', 1, 3675000000, 3675000000, 'Baik', 'SHP No. 00142/Talun', '',
        'Jl. Pendopo Tegal Kalong No. 1', 'Camat Sumedang Utara', -6.848898, 107.927494, 'Lahan utama kantor',
      ],
      [
        'KIB B', '12.10.32.11.18.0001', '1.3.2.05.01.05.002', '0001', 'SIPADES-B-001',
        'Komputer Desktop Pelayanan PATEN', 'HP ProDesk 400 G9', 'Metal/Plastik', 2025, '2025-04-10',
        'APBD Kabupaten', '-', 'Unit', 1, 14500000, 12800000, 'Baik', '', '',
        'Ruang PATEN', 'Kasubbag Umum', '', '', 'Digunakan untuk layanan KTP/KK',
      ],
    ],
    [
      ['Kolom', 'Keterangan'],
      ['Jenis KIB', 'Pilihan: KIB A (Tanah), KIB B (Peralatan & Mesin), KIB C (Gedung & Bangunan), KIB D (Jalan/Irigasi/Jaringan), KIB E (Aset Tetap Lainnya), KIB F (KDP).'],
      ['Kondisi', 'Pilihan: Baik, Kurang Baik, Rusak Berat.'],
      ['Kompatibilitas', 'Mendukung file ekspor langsung dari aplikasi SIPADES 3.0 / Simda BMD (header dicocokkan otomatis).'],
    ],
  );
}

export function parseSipadesAssetRows(rows: Record<string, unknown>[]) {
  return rows
    .map((r, idx) => {
      const kibRaw = getField(r, ['jenis kib', 'kib', 'golongan kib', 'kategori']).toUpperCase();
      let kibType = 'KIB B';
      if (kibRaw.includes('A') || kibRaw.includes('TANAH')) kibType = 'KIB A';
      else if (kibRaw.includes('C') || kibRaw.includes('GEDUNG') || kibRaw.includes('BANGUNAN')) kibType = 'KIB C';
      else if (kibRaw.includes('D') || kibRaw.includes('JALAN') || kibRaw.includes('IRIGASI') || kibRaw.includes('JARINGAN')) kibType = 'KIB D';
      else if (kibRaw.includes('E') || kibRaw.includes('LAIN')) kibType = 'KIB E';
      else if (kibRaw.includes('F') || kibRaw.includes('KONSTRUKSI') || kibRaw.includes('KDP')) kibType = 'KIB F';
      else if (kibRaw.includes('B') || kibRaw.includes('PERALATAN') || kibRaw.includes('MESIN')) kibType = 'KIB B';

      const assetCode = getField(r, ['kode barang', 'kode aset', 'nup kode', 'kode']) || `1.3.2.01.${String(idx + 1).padStart(3, '0')}`;
      const registerNo = getField(r, ['nomor register', 'no register', 'register', 'nup']) || String(idx + 1).padStart(4, '0');
      const condRaw = getField(r, ['kondisi', 'status kondisi']).toLowerCase();
      const condition = condRaw.includes('berat') ? 'Rusak Berat' : condRaw.includes('kurang') || condRaw.includes('ringan') ? 'Kurang Baik' : 'Baik';
      const acquisitionValue = Math.round(parseNumber(getField(r, ['nilai perolehan', 'harga perolehan', 'harga', 'nilai'])));
      const bookValue = Math.round(parseNumber(getField(r, ['nilai buku']), acquisitionValue));

      return {
        kibType,
        locationCode: getField(r, ['kode lokasi', 'lokasi kode']) || '12.10.32.11.18.0001',
        assetCode,
        registerNo,
        sipadesRefCode: getField(r, ['kode referensi sipades', 'id sipades', 'ref sipades', 'kode sipades']),
        barcodeValue: `KEC-${kibType.replace(/\s+/g, '')}-${assetCode.replace(/[^A-Za-z0-9]/g, '')}-${registerNo}`,
        assetName: getField(r, ['nama barang', 'nama aset', 'uraian barang', 'uraian']),
        brandType: getField(r, ['merk type', 'merk', 'type', 'spesifikasi']) || '-',
        material: getField(r, ['bahan', 'material', 'konstruksi']) || '-',
        yearAcquired: Math.round(parseNumber(getField(r, ['tahun perolehan', 'tahun pembelian', 'tahun']), 2025)),
        acquiredDate: getField(r, ['tanggal perolehan', 'tgl perolehan']),
        originSource: getField(r, ['asal usul perolehan', 'asal usul', 'sumber perolehan', 'sumber dana']) || 'APBD Kabupaten',
        areaOrLength: getField(r, ['luas panjang ukuran', 'luas', 'panjang', 'ukuran']),
        unit: getField(r, ['satuan']) || 'Unit',
        quantity: Math.max(1, Math.round(parseNumber(getField(r, ['jumlah', 'qty', 'volume']), 1))),
        acquisitionValue,
        bookValue,
        condition,
        certificateNo: getField(r, ['no sertifikat imb', 'no sertifikat', 'sertifikat', 'imb']),
        licensePlate: getField(r, ['nomor polisi', 'nopol', 'no polisi']),
        roomLocation: getField(r, ['ruangan lokasi', 'ruangan', 'lokasi', 'alamat']) || 'Kantor Kecamatan',
        responsiblePerson: getField(r, ['penanggung jawab', 'pengguna', 'pic']),
        latitude: getField(r, ['latitude', 'lat']) ? parseNumber(getField(r, ['latitude', 'lat'])) : null,
        longitude: getField(r, ['longitude', 'lng', 'lon']) ? parseNumber(getField(r, ['longitude', 'lng', 'lon'])) : null,
        notes: getField(r, ['keterangan', 'catatan']),
      };
    })
    .filter((a) => a.assetName.length > 0);
}

// ---------- 4. KEPEGAWAIAN: REKAP KEHADIRAN & KINERJA ----------

export function downloadAttendanceTemplate() {
  downloadExcelTemplate(
    'template-kehadiran-kinerja-pegawai.xlsx',
    'Kehadiran Kinerja',
    [
      'NIP / Nama Pegawai', 'Periode (YYYY-MM)', 'Hari Kerja', 'Hadir', 'Izin', 'Sakit', 'Cuti', 'Alpa',
      'Nilai Kinerja (0-100)', 'Predikat', 'Catatan',
    ],
    [['19750412 200003 1 004', '2026-12', 22, 21, 1, 0, 0, 0, 94, 'Sangat Baik', 'Disiplin apel dan capaian SKP optimal']],
  );
}

export function parseAttendanceImportRows(rows: Record<string, unknown>[]) {
  return rows
    .map((r) => ({
      identifier: getField(r, ['nip nama pegawai', 'nip', 'nama pegawai', 'nama']),
      periodMonth: getField(r, ['periode yyyy mm', 'periode', 'bulan']) || new Date().toISOString().slice(0, 7),
      workDays: Math.round(parseNumber(getField(r, ['hari kerja']), 22)),
      presentDays: Math.round(parseNumber(getField(r, ['hadir']), 22)),
      permitDays: Math.round(parseNumber(getField(r, ['izin']), 0)),
      sickDays: Math.round(parseNumber(getField(r, ['sakit']), 0)),
      leaveDays: Math.round(parseNumber(getField(r, ['cuti']), 0)),
      alphaDays: Math.round(parseNumber(getField(r, ['alpa', 'tanpa keterangan']), 0)),
      performanceScore: parseNumber(getField(r, ['nilai kinerja', 'skor kinerja', 'skor']), 90),
      performancePredicate: getField(r, ['predikat']) || 'Baik',
      notes: getField(r, ['catatan', 'keterangan']),
    }))
    .filter((x) => x.identifier.length > 0);
}
