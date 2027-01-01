import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { db } from './index.ts';
import {
  districtProfile,
  districtOfficials,
  villages,
  apiKeys,
  syncLogs,
  verificationQueue,
  recapPopulation,
  recapPbb,
  recapHealth,
  recapAssets,
  districtLetters,
  newsItems,
  serviceSops,
  adminAccounts,
  populationDemographics,
  skmSurveys,
  digitalSignageConfig,
  villageStaff,
  pkkMembers,
  healthCadres,
  bumdesaEntities,
  umkmEntities,
  kdmpEntities,
  awardCategories,
  districtAwards,
  budgetCodes,
  sppdSettings,
  sppdMaster,
  sppdPengikut,
  sppdBiaya,
  sppdLaporan,
  dpaDokumen,
  dpaSubKegiatan,
  dpaRincianBelanja,
  poiCategories,
  mapPois,
  districtAssets,
  villageMonev,
  villageAggregateRecaps,
  guestbookEntries,
  employees,
  employeeAttendancePerf,
  districtAgendas,
  publicDocuments,
  citizenComplaints,
  galleryItems,
  externalLinks,
} from './schema.ts';
import { count, eq } from 'drizzle-orm';
import { hashPassword } from '../lib/password.ts';

function hashSecret(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex');
}

function makeRect(lat: number, lng: number, dLat: number, dLng: number, skew = 0.002) {
  return {
    type: 'Polygon' as const,
    coordinates: [
      [
        [lng - dLng, lat - dLat + skew],
        [lng - dLng * 0.2, lat - dLat - skew * 0.6],
        [lng + dLng, lat - dLat + skew * 0.4],
        [lng + dLng + skew * 0.5, lat + dLat * 0.3],
        [lng + dLng * 0.7, lat + dLat],
        [lng - dLng * 0.6, lat + dLat - skew * 0.4],
        [lng - dLng - skew * 0.3, lat + dLat * 0.1],
        [lng - dLng, lat - dLat + skew],
      ],
    ],
  };
}

export async function ensureSuperAdminSeeded(): Promise<void> {
  const adminUsername = (process.env['SUPER_ADMIN_USERNAME'] || 'Admin').trim();
  const adminPassword = process.env['SUPER_ADMIN_PASSWORD'] || 'sumut';

  const existing = await db
    .select({ id: adminAccounts.id })
    .from(adminAccounts)
    .where(eq(adminAccounts.username, adminUsername))
    .limit(1);

  if (existing.length > 0) {
    return;
  }

  await db
    .insert(adminAccounts)
    .values({
      username: adminUsername,
      passwordHash: hashPassword(adminPassword),
      email: 'admin@sumedangutara.go.id',
      displayName: 'Super Admin Kecamatan',
      role: 'super_admin',
      section: 'Pimpinan Kecamatan',
      isActive: true,
      isVerified: true,
      verifiedBy: 'Sistem',
      verifiedAt: new Date(),
      createdBy: 'Sistem',
    })
    .onConflictDoNothing();
}

export async function ensureSeeded(): Promise<void> {
  await ensureSuperAdminSeeded();

  const [{ value: profileCount }] = await db.select({ value: count() }).from(districtProfile);
  if (Number(profileCount) > 0) {
    await ensureExtendedModulesSeeded();
    return;
  }

  console.log('Seeding Kecamatan Sumedang Utara database...');

  await db.insert(districtProfile).values({
    districtCode: '32.11.18',
    districtName: 'Sumedang Utara',
    regencyName: 'Sumedang',
    provinceName: 'Jawa Barat',
    letterheadLine1: 'PEMERINTAH KABUPATEN SUMEDANG',
    letterheadLine2: 'KECAMATAN SUMEDANG UTARA',
    address: 'Jl. Prabu Gajah Agung No. 12, Kelurahan Situ, Sumedang Utara',
    postalCode: '45323',
    phone: '(0261) 201445',
    email: 'kec.sumedangutara@sumedangkab.go.id',
    website: 'https://sumedangutara.sumedangkab.go.id',
    serviceHours: 'Senin–Kamis 08.00–15.30 WIB · Jumat 08.00–15.00 WIB',
    tagline: 'Pusat Integrasi Data Desa & Pelayanan Publik Terpadu Kecamatan Sumedang Utara',
    vision:
      'Terwujudnya tata kelola pemerintahan Kecamatan Sumedang Utara yang bersih, responsif, dan terintegrasi berbasis data desa yang akurat.',
    mission:
      '1. Menghubungkan seluruh portal desa mandiri ke dalam satu basis data kecamatan yang terverifikasi.\n2. Mempercepat pelayanan administrasi kependudukan, perizinan, dan surat pengantar berbasis TTE.\n3. Mengoptimalkan realisasi PBB-P2 serta percepatan penurunan angka stunting di seluruh desa.',
    logoUrl: '/src/assets/images/emblem_sumedang_utara_1798724194006.jpg',
    heroImageUrl: '/src/assets/images/hero_sumedang_highlands_1798724405246.jpg',
    mapCenterLat: -6.834,
    mapCenterLng: 107.926,
  });

  await db.insert(districtOfficials).values([
    {
      fullName: 'Drs. H. Asep Suryana, M.Si.',
      position: 'Camat Sumedang Utara',
      nip: '19710412 199303 1 006',
      rankGrade: 'Pembina Tk. I (IV/b)',
      section: 'Pimpinan Kecamatan',
      roleKey: 'camat',
      phone: '0812-2011-8801',
      sortOrder: 1,
      isPrimarySigner: true,
      isActive: true,
    },
    {
      fullName: 'Hj. Rina Marlina, S.Sos., M.AP.',
      position: 'Sekretaris Kecamatan',
      nip: '19760819 200112 2 003',
      rankGrade: 'Pembina (IV/a)',
      section: 'Sekretariat Kecamatan',
      roleKey: 'sekmat',
      phone: '0812-2011-8802',
      sortOrder: 2,
      isPrimarySigner: false,
      isActive: true,
    },
    {
      fullName: 'Deden Kurniawan, S.IP.',
      position: 'Kepala Seksi Pemerintahan',
      nip: '19810305 200604 1 011',
      rankGrade: 'Penata Tk. I (III/d)',
      section: 'Seksi Pemerintahan',
      roleKey: 'kasi_pem',
      phone: '0813-2240-1003',
      sortOrder: 3,
      isPrimarySigner: false,
      isActive: true,
    },
    {
      fullName: 'Siti Nurjanah, S.K.M.',
      position: 'Kepala Seksi Kesejahteraan Rakyat',
      nip: '19840722 200902 2 007',
      rankGrade: 'Penata Tk. I (III/d)',
      section: 'Seksi Kesejahteraan Rakyat',
      roleKey: 'kasi_kesra',
      phone: '0813-2240-1004',
      sortOrder: 4,
      isPrimarySigner: false,
      isActive: true,
    },
    {
      fullName: 'Bambang Hermawan, S.H.',
      position: 'Kepala Seksi Ketenteraman & Ketertiban',
      nip: '19791114 200501 1 009',
      rankGrade: 'Penata (III/c)',
      section: 'Seksi Trantib',
      roleKey: 'kasi_trantib',
      phone: '0813-2240-1005',
      sortOrder: 5,
      isPrimarySigner: false,
      isActive: true,
    },
    {
      fullName: 'Yudi Prasetyo, S.E., M.M.',
      position: 'Kepala Seksi Ekonomi & Pembangunan',
      nip: '19830510 200801 1 005',
      rankGrade: 'Penata Tk. I (III/d)',
      section: 'Seksi Ekonomi & Pembangunan',
      roleKey: 'kasi_ekbang',
      phone: '0813-2240-1006',
      sortOrder: 6,
      isPrimarySigner: false,
      isActive: true,
    },
    {
      fullName: 'Raka Pratama, A.Md.Kom.',
      position: 'Operator Data & Integrasi Desa',
      nip: '19940218 202012 1 004',
      rankGrade: 'Pengatur Tk. I (II/d)',
      section: 'Subbag Umum & Kepegawaian',
      roleKey: 'operator',
      phone: '0852-9410-7712',
      sortOrder: 7,
      isPrimarySigner: false,
      isActive: true,
    },
  ]);

  const now = Date.now();
  const minAgo = (m: number) => new Date(now - m * 60_000);

  const insertedVillages = await db
    .insert(villages)
    .values([
      {
        kemendagriCode: '32.11.18.2008',
        name: 'Margamukti',
        statusType: 'Desa',
        domainUrl: 'margamukti.web.id',
        headName: 'H. Tatang Sudrajat',
        headTitle: 'Kepala Desa',
        postalCode: '45321',
        areaKm2: 3.12,
        hamletCount: 5,
        rwCount: 9,
        rtCount: 32,
        syncStatus: 'online',
        lastSyncAt: minAgo(6),
        centerLat: -6.8245,
        centerLng: 107.921,
        polygonGeojson: makeRect(-6.8245, 107.921, 0.0082, 0.0105, 0.0018),
      },
      {
        kemendagriCode: '32.11.18.2006',
        name: 'Girimukti',
        statusType: 'Desa',
        domainUrl: 'girimukti.sumedangkab.go.id',
        headName: 'Ujang Rohman',
        headTitle: 'Kepala Desa',
        postalCode: '45321',
        areaKm2: 2.86,
        hamletCount: 4,
        rwCount: 8,
        rtCount: 27,
        syncStatus: 'online',
        lastSyncAt: minAgo(18),
        centerLat: -6.8195,
        centerLng: 107.943,
        polygonGeojson: makeRect(-6.8195, 107.943, 0.0078, 0.0102, -0.0012),
      },
      {
        kemendagriCode: '32.11.18.2007',
        name: 'Mekarjaya',
        statusType: 'Desa',
        domainUrl: 'mekarjaya.desa.id',
        headName: 'Ade Supriatna',
        headTitle: 'Kepala Desa',
        postalCode: '45321',
        areaKm2: 2.45,
        hamletCount: 4,
        rwCount: 7,
        rtCount: 24,
        syncStatus: 'online',
        lastSyncAt: minAgo(24),
        centerLat: -6.8295,
        centerLng: 107.902,
        polygonGeojson: makeRect(-6.8295, 107.902, 0.0074, 0.0088, 0.0012),
      },
      {
        kemendagriCode: '32.11.18.2005',
        name: 'Mulyasari',
        statusType: 'Desa',
        domainUrl: 'mulyasari.desa.id',
        headName: 'Nandang Hidayat',
        headTitle: 'Kepala Desa',
        postalCode: '45321',
        areaKm2: 2.68,
        hamletCount: 4,
        rwCount: 8,
        rtCount: 26,
        syncStatus: 'warning',
        lastSyncAt: minAgo(195),
        centerLat: -6.8355,
        centerLng: 107.948,
        polygonGeojson: makeRect(-6.8355, 107.948, 0.0076, 0.0095, 0.001),
      },
      {
        kemendagriCode: '32.11.18.2011',
        name: 'Jatihurip',
        statusType: 'Desa',
        domainUrl: 'jatihurip.web.id',
        headName: 'Agus Setiawan',
        headTitle: 'Kepala Desa',
        postalCode: '45321',
        areaKm2: 3.04,
        hamletCount: 5,
        rwCount: 10,
        rtCount: 35,
        syncStatus: 'online',
        lastSyncAt: minAgo(12),
        centerLat: -6.8425,
        centerLng: 107.916,
        polygonGeojson: makeRect(-6.8425, 107.916, 0.0075, 0.0092, -0.0015),
      },
      {
        kemendagriCode: '32.11.18.2012',
        name: 'Jatimulya',
        statusType: 'Desa',
        domainUrl: 'jatimulya.desa.id',
        headName: 'Darmawan Putra',
        headTitle: 'Kepala Desa',
        postalCode: '45321',
        areaKm2: 2.21,
        hamletCount: 3,
        rwCount: 6,
        rtCount: 21,
        syncStatus: 'online',
        lastSyncAt: minAgo(31),
        centerLat: -6.8465,
        centerLng: 107.934,
        polygonGeojson: makeRect(-6.8465, 107.934, 0.007, 0.0085, 0.0014),
      },
      {
        kemendagriCode: '32.11.18.2010',
        name: 'Kebonjati',
        statusType: 'Desa',
        domainUrl: 'kebonjati.desa.id',
        headName: 'Encep Gunawan',
        headTitle: 'Kepala Desa',
        postalCode: '45321',
        areaKm2: 1.94,
        hamletCount: 3,
        rwCount: 7,
        rtCount: 22,
        syncStatus: 'online',
        lastSyncAt: minAgo(45),
        centerLat: -6.845,
        centerLng: 107.899,
        polygonGeojson: makeRect(-6.845, 107.899, 0.0068, 0.0078, -0.001),
      },
      {
        kemendagriCode: '32.11.18.2004',
        name: 'Padasuka',
        statusType: 'Desa',
        domainUrl: 'padasuka.web.id',
        headName: 'Wawan Mulyadi',
        headTitle: 'Kepala Desa',
        postalCode: '45321',
        areaKm2: 2.52,
        hamletCount: 4,
        rwCount: 9,
        rtCount: 29,
        syncStatus: 'online',
        lastSyncAt: minAgo(15),
        centerLat: -6.8355,
        centerLng: 107.928,
        polygonGeojson: makeRect(-6.8355, 107.928, 0.0066, 0.0084, 0.0008),
      },
    ])
    .returning();

  const vByName = new Map(insertedVillages.map((v) => [v.name, v]));

  // Seed API Keys (only hashes + prefixes stored)
  await db.insert(apiKeys).values(
    insertedVillages.map((v, idx) => {
      const seedKey = `smu_live_${v.name.toLowerCase().slice(0, 4)}_${String(1040 + idx * 73)}`;
      const seedSecret = `whsec_${v.name.toLowerCase().slice(0, 4)}_${String(8821 + idx * 91)}`;
      return {
        villageId: v.id,
        keyLabel: `Portal ${v.name}`,
        keyPrefix: seedKey.slice(0, 14) + '••••',
        apiKeyHash: hashSecret(seedKey),
        webhookSecretPrefix: seedSecret.slice(0, 11) + '••••',
        webhookSecretHash: hashSecret(seedSecret),
        isActive: true,
        lastUsedAt: v.lastSyncAt,
      };
    }),
  );

  // Seed Population
  const popRows = [
    { name: 'Margamukti', pop: 4812, hh: 1528, m: 2436, f: 2376, a1: 1020, a2: 810, a3: 1590, a4: 1012, a5: 380, bi: 6, de: 2, mi: 5, mo: 3 },
    { name: 'Girimukti', pop: 4240, hh: 1352, m: 2140, f: 2100, a1: 910, a2: 705, a3: 1410, a4: 895, a5: 320, bi: 4, de: 1, mi: 3, mo: 2 },
    { name: 'Mekarjaya', pop: 3985, hh: 1274, m: 2012, f: 1973, a1: 860, a2: 670, a3: 1320, a4: 830, a5: 305, bi: 3, de: 2, mi: 4, mo: 3 },
    { name: 'Mulyasari', pop: 4510, hh: 1420, m: 2275, f: 2235, a1: 980, a2: 740, a3: 1480, a4: 950, a5: 360, bi: 5, de: 3, mi: 2, mo: 4 },
    { name: 'Jatihurip', pop: 5620, hh: 1795, m: 2830, f: 2790, a1: 1185, a2: 940, a3: 1860, a4: 1190, a5: 445, bi: 8, de: 2, mi: 9, mo: 5 },
    { name: 'Jatimulya', pop: 3490, hh: 1126, m: 1758, f: 1732, a1: 720, a2: 590, a3: 1165, a4: 740, a5: 275, bi: 4, de: 1, mi: 5, mo: 2 },
    { name: 'Kebonjati', pop: 3765, hh: 1205, m: 1898, f: 1867, a1: 785, a2: 635, a3: 1245, a4: 795, a5: 305, bi: 3, de: 1, mi: 3, mo: 2 },
    { name: 'Padasuka', pop: 4680, hh: 1492, m: 2354, f: 2326, a1: 990, a2: 780, a3: 1550, a4: 985, a5: 375, bi: 7, de: 2, mi: 6, mo: 4 },
  ];
  await db.insert(recapPopulation).values(
    popRows.map((r) => ({
      villageId: vByName.get(r.name)!.id,
      periodMonth: '2026-12',
      totalPopulation: r.pop,
      totalHouseholds: r.hh,
      maleCount: r.m,
      femaleCount: r.f,
      age0To14: r.a1,
      age15To24: r.a2,
      age25To44: r.a3,
      age45To64: r.a4,
      age65Plus: r.a5,
      birthsMonth: r.bi,
      deathsMonth: r.de,
      movedInMonth: r.mi,
      movedOutMonth: r.mo,
    })),
  );

  // Seed PBB
  const pbbRows = [
    { name: 'Margamukti', sppt: 1842, paid: 1715, target: 312_500_000, realized: 294_680_000 },
    { name: 'Girimukti', sppt: 1520, paid: 1368, target: 248_000_000, realized: 223_450_000 },
    { name: 'Mekarjaya', sppt: 1390, paid: 1185, target: 215_400_000, realized: 184_210_000 },
    { name: 'Mulyasari', sppt: 1645, paid: 1218, target: 274_800_000, realized: 201_900_000 },
    { name: 'Jatihurip', sppt: 2110, paid: 1990, target: 386_200_000, realized: 368_150_000 },
    { name: 'Jatimulya', sppt: 1280, paid: 1192, target: 198_500_000, realized: 186_420_000 },
    { name: 'Kebonjati', sppt: 1340, paid: 1138, target: 210_000_000, realized: 179_850_000 },
    { name: 'Padasuka', sppt: 1760, paid: 1615, target: 296_400_000, realized: 274_920_000 },
  ];
  await db.insert(recapPbb).values(
    pbbRows.map((r) => ({
      villageId: vByName.get(r.name)!.id,
      fiscalYear: 2026,
      spptCount: r.sppt,
      spptPaidCount: r.paid,
      targetAmount: r.target,
      realizedAmount: r.realized,
    })),
  );

  // Seed Health / Stunting
  const healthRows = [
    { name: 'Margamukti', pos: 6, cad: 32, preg: 54, tod: 342, stunt: 18, prev: 7.4, imm: 96.2 },
    { name: 'Girimukti', pos: 5, cad: 26, preg: 48, tod: 298, stunt: 21, prev: 8.8, imm: 93.5 },
    { name: 'Mekarjaya', pos: 5, cad: 25, preg: 42, tod: 276, stunt: 19, prev: 8.4, imm: 92.8 },
    { name: 'Mulyasari', pos: 6, cad: 29, preg: 51, tod: 325, stunt: 29, prev: 10.6, imm: 88.4 },
    { name: 'Jatihurip', pos: 7, cad: 38, preg: 63, tod: 398, stunt: 20, prev: 6.9, imm: 96.8 },
    { name: 'Jatimulya', pos: 4, cad: 22, preg: 38, tod: 245, stunt: 14, prev: 7.2, imm: 94.6 },
    { name: 'Kebonjati', pos: 4, cad: 21, preg: 41, tod: 262, stunt: 17, prev: 8.1, imm: 93.0 },
    { name: 'Padasuka', pos: 6, cad: 31, preg: 52, tod: 334, stunt: 19, prev: 7.5, imm: 95.4 },
  ];
  await db.insert(recapHealth).values(
    healthRows.map((r) => ({
      villageId: vByName.get(r.name)!.id,
      periodMonth: '2026-12',
      posyanduCount: r.pos,
      activeCadres: r.cad,
      pregnantMothers: r.preg,
      toddlersCount: r.tod,
      stuntingCases: r.stunt,
      stuntingRatePrev: r.prev,
      immunizationCoverage: r.imm,
    })),
  );

  // Seed Village Assets
  await db.insert(recapAssets).values([
    {
      villageId: vByName.get('Margamukti')!.id,
      assetCode: 'AST-3211182008-001',
      assetName: 'Tanah Kas Desa Blok Cikoneng',
      category: 'Tanah',
      quantity: 2,
      unit: 'Bidang',
      valuationAmount: 1_850_000_000,
      conditionStatus: 'Baik',
      acquiredYear: 2005,
    },
    {
      villageId: vByName.get('Margamukti')!.id,
      assetCode: 'AST-3211182008-002',
      assetName: 'Gedung Kantor & Bale Desa Margamukti',
      category: 'Bangunan',
      quantity: 1,
      unit: 'Unit',
      valuationAmount: 1_240_000_000,
      conditionStatus: 'Baik',
      acquiredYear: 2021,
    },
    {
      villageId: vByName.get('Margamukti')!.id,
      assetCode: 'AST-3211182008-003',
      assetName: 'Jalan Lingkungan Hotmix Dusun Sukamaju',
      category: 'Jalan & Jembatan',
      quantity: 1450,
      unit: 'Meter',
      valuationAmount: 685_000_000,
      conditionStatus: 'Baik',
      acquiredYear: 2024,
    },
    {
      villageId: vByName.get('Margamukti')!.id,
      assetCode: 'AST-3211182008-004',
      assetName: 'Mobil Siaga Desa & Ambulans',
      category: 'Peralatan & Mesin',
      quantity: 1,
      unit: 'Unit',
      valuationAmount: 245_000_000,
      conditionStatus: 'Baik',
      acquiredYear: 2023,
    },
    {
      villageId: vByName.get('Jatihurip')!.id,
      assetCode: 'AST-3211182011-001',
      assetName: 'Pasar Desa Jatihurip & Kios UMKM',
      category: 'Bangunan',
      quantity: 1,
      unit: 'Kompleks',
      valuationAmount: 2_310_000_000,
      conditionStatus: 'Baik',
      acquiredYear: 2020,
    },
    {
      villageId: vByName.get('Jatihurip')!.id,
      assetCode: 'AST-3211182011-002',
      assetName: 'Jembatan Penghubung RW 04 - RW 07',
      category: 'Jalan & Jembatan',
      quantity: 1,
      unit: 'Unit',
      valuationAmount: 790_000_000,
      conditionStatus: 'Rusak Ringan',
      acquiredYear: 2018,
    },
    {
      villageId: vByName.get('Girimukti')!.id,
      assetCode: 'AST-3211182006-001',
      assetName: 'Tanah Bengkok & Lapangan Olahraga',
      category: 'Tanah',
      quantity: 1,
      unit: 'Bidang',
      valuationAmount: 1_420_000_000,
      conditionStatus: 'Baik',
      acquiredYear: 2008,
    },
    {
      villageId: vByName.get('Padasuka')!.id,
      assetCode: 'AST-3211182004-001',
      assetName: 'Gedung Posyandu Terpadu & PAUD',
      category: 'Bangunan',
      quantity: 2,
      unit: 'Unit',
      valuationAmount: 610_000_000,
      conditionStatus: 'Baik',
      acquiredYear: 2022,
    },
    {
      villageId: vByName.get('Mulyasari')!.id,
      assetCode: 'AST-3211182005-001',
      assetName: 'Peralatan Server & Kiosk Anjungan Desa',
      category: 'Peralatan & Mesin',
      quantity: 3,
      unit: 'Paket',
      valuationAmount: 98_000_000,
      conditionStatus: 'Perlu Perbaikan',
      acquiredYear: 2020,
    },
    {
      villageId: vByName.get('Mekarjaya')!.id,
      assetCode: 'AST-3211182007-001',
      assetName: 'Jalan Usaha Tani Blok Pasir',
      category: 'Jalan & Jembatan',
      quantity: 980,
      unit: 'Meter',
      valuationAmount: 412_000_000,
      conditionStatus: 'Baik',
      acquiredYear: 2023,
    },
    {
      villageId: vByName.get('Jatimulya')!.id,
      assetCode: 'AST-3211182012-001',
      assetName: 'Gedung Serbaguna Desa Jatimulya',
      category: 'Bangunan',
      quantity: 1,
      unit: 'Unit',
      valuationAmount: 880_000_000,
      conditionStatus: 'Baik',
      acquiredYear: 2021,
    },
    {
      villageId: vByName.get('Kebonjati')!.id,
      assetCode: 'AST-3211182010-001',
      assetName: 'Motor Operasional Bhabinkamtibmas & Perangkat',
      category: 'Peralatan & Mesin',
      quantity: 2,
      unit: 'Unit',
      valuationAmount: 64_000_000,
      conditionStatus: 'Baik',
      acquiredYear: 2024,
    },
  ]);

  // Seed Sync Logs
  await db.insert(syncLogs).values([
    {
      villageId: vByName.get('Margamukti')!.id,
      direction: 'inbound_webhook',
      endpoint: '/api/webhooks/village-data',
      category: 'Mutasi Penduduk',
      recordsReceived: 14,
      httpStatus: 200,
      durationMs: 118,
      message: 'Payload mutasi Desember dari margamukti.web.id masuk antrean verifikasi.',
      syncedAt: minAgo(6),
    },
    {
      villageId: vByName.get('Jatihurip')!.id,
      direction: 'inbound_webhook',
      endpoint: '/api/webhooks/village-data',
      category: 'Setoran PBB',
      recordsReceived: 42,
      httpStatus: 200,
      durationMs: 142,
      message: 'Rekap pelunasan SPPT PBB-P2 tahap akhir berhasil diterima.',
      syncedAt: minAgo(12),
    },
    {
      villageId: vByName.get('Padasuka')!.id,
      direction: 'inbound_webhook',
      endpoint: '/api/webhooks/village-data',
      category: 'Laporan Kesehatan/Stunting',
      recordsReceived: 18,
      httpStatus: 200,
      durationMs: 136,
      message: 'Data penimbangan Posyandu bulan berjalan berhasil diterima.',
      syncedAt: minAgo(15),
    },
    {
      villageId: vByName.get('Girimukti')!.id,
      direction: 'manual_pull',
      endpoint: '/api/webhooks/village-data',
      category: 'Aset Desa',
      recordsReceived: 5,
      httpStatus: 200,
      durationMs: 204,
      message: 'Sinkronisasi manual inventaris tanah dan bangunan berhasil.',
      syncedAt: minAgo(18),
    },
    {
      villageId: vByName.get('Mulyasari')!.id,
      direction: 'inbound_webhook',
      endpoint: '/api/webhooks/village-data',
      category: 'Setoran PBB',
      recordsReceived: 0,
      httpStatus: 504,
      durationMs: 3000,
      message: 'Timeout saat menghubungi node mulyasari.desa.id. Menunggu kirim ulang.',
      syncedAt: minAgo(195),
    },
  ]);

  // Seed Verification Queue (Staging & Approval)
  await db.insert(verificationQueue).values([
    {
      referenceNo: 'VER-202612-001',
      villageId: vByName.get('Margamukti')!.id,
      category: 'Mutasi Penduduk',
      title: 'Pembaruan Data Mutasi Penduduk & Kelahiran Desember 2026',
      periodLabel: 'Desember 2026',
      submittedBy: 'Sekretaris Desa Margamukti (margamukti.web.id)',
      payloadBefore: {
        totalPopulation: 4812,
        totalHouseholds: 1528,
        maleCount: 2436,
        femaleCount: 2376,
        birthsMonth: 6,
        deathsMonth: 2,
        movedInMonth: 5,
        movedOutMonth: 3,
      },
      payloadAfter: {
        totalPopulation: 4820,
        totalHouseholds: 1531,
        maleCount: 2440,
        femaleCount: 2380,
        birthsMonth: 10,
        deathsMonth: 2,
        movedInMonth: 8,
        movedOutMonth: 4,
      },
      status: 'pending',
      submittedAt: minAgo(6),
    },
    {
      referenceNo: 'VER-202612-002',
      villageId: vByName.get('Jatihurip')!.id,
      category: 'Setoran PBB',
      title: 'Rekap Setoran Pelunasan PBB-P2 Pekan ke-4 Desember',
      periodLabel: 'Desember 2026',
      submittedBy: 'Kolektor PBB Desa Jatihurip',
      payloadBefore: {
        spptPaidCount: 1990,
        realizedAmount: 368_150_000,
        targetAmount: 386_200_000,
      },
      payloadAfter: {
        spptPaidCount: 2032,
        realizedAmount: 375_900_000,
        targetAmount: 386_200_000,
      },
      status: 'pending',
      submittedAt: minAgo(12),
    },
    {
      referenceNo: 'VER-202612-003',
      villageId: vByName.get('Padasuka')!.id,
      category: 'Laporan Kesehatan/Stunting',
      title: 'Hasil Pengukuran Serentak Posyandu Melati & Cempaka',
      periodLabel: 'Desember 2026',
      submittedBy: 'Bidan Desa & Kader KPM Padasuka',
      payloadBefore: {
        toddlersCount: 334,
        stuntingCases: 19,
        immunizationCoverage: 95.4,
      },
      payloadAfter: {
        toddlersCount: 339,
        stuntingCases: 16,
        immunizationCoverage: 96.8,
      },
      status: 'pending',
      submittedAt: minAgo(15),
    },
    {
      referenceNo: 'VER-202612-004',
      villageId: vByName.get('Mekarjaya')!.id,
      category: 'Aset Desa',
      title: 'Penambahan Inventaris Laptop Pelayanan & Printer TTE',
      periodLabel: 'Triwulan IV 2026',
      submittedBy: 'Kaur Umum & Perencanaan Mekarjaya',
      payloadBefore: {
        assetCode: 'AST-3211182007-002',
        assetName: 'Perangkat Kerja Pelayanan Desa',
        category: 'Peralatan & Mesin',
        quantity: 0,
        valuationAmount: 0,
        conditionStatus: 'Baru',
      },
      payloadAfter: {
        assetCode: 'AST-3211182007-002',
        assetName: 'Perangkat Kerja Pelayanan Desa',
        category: 'Peralatan & Mesin',
        quantity: 2,
        unit: 'Unit',
        valuationAmount: 28_500_000,
        conditionStatus: 'Baik',
        acquiredYear: 2026,
      },
      status: 'pending',
      submittedAt: minAgo(48),
    },
    {
      referenceNo: 'VER-202612-005',
      villageId: vByName.get('Girimukti')!.id,
      category: 'Pengantar Surat',
      title: 'Permohonan Registrasi Rekomendasi Izin UMKM Pangan',
      periodLabel: 'Desember 2026',
      submittedBy: 'Kasi Pelayanan Desa Girimukti',
      payloadBefore: {
        villageLetterNo: '503/088/Ds.GRM/XII/2026',
        status: 'Draft Desa',
      },
      payloadAfter: {
        villageLetterNo: '503/088/Ds.GRM/XII/2026',
        letterType: 'Rekomendasi Izin UMKM',
        applicantName: 'Siti Aminah (Kripik Singkong Barokah)',
        subject: 'Rekomendasi Sertifikasi Halal & PIRT Kecamatan',
      },
      status: 'approved',
      reviewerName: 'Deden Kurniawan, S.IP.',
      submittedAt: minAgo(260),
      reviewedAt: minAgo(180),
    },
    {
      referenceNo: 'VER-202612-006',
      villageId: vByName.get('Mulyasari')!.id,
      category: 'Laporan Kesehatan/Stunting',
      title: 'Rekap Balita Bulan Desember (Lampiran Posyandu 04 Kosong)',
      periodLabel: 'Desember 2026',
      submittedBy: 'Operator Desa Mulyasari',
      payloadBefore: { stuntingCases: 29, toddlersCount: 325 },
      payloadAfter: { stuntingCases: 24, toddlersCount: 280 },
      status: 'rejected',
      revisionNote: 'Jumlah balita turun 45 jiwa tanpa berita acara pindah atau kelengkapan Posyandu 04. Mohon lengkapi lalu kirim ulang.',
      reviewerName: 'Siti Nurjanah, S.K.M.',
      submittedAt: minAgo(420),
      reviewedAt: minAgo(350),
    },
  ]);

  // Seed District Letters
  await db.insert(districtLetters).values([
    {
      villageId: vByName.get('Margamukti')!.id,
      villageLetterNo: '470/142/Ds.MRG/XII/2026',
      districtRegNo: 'REG-470/814/Kec.SU/2026',
      letterType: 'Legalisasi SKTM Pendidikan',
      applicantName: 'Rendi Pratama',
      subject: 'Pengantar Beasiswa Perguruan Tinggi Negeri',
      status: 'ditandatangani',
      tteSignedBy: 'Drs. H. Asep Suryana, M.Si.',
      tteHash: 'TTE-SMU-2026-9A84C21F',
      requestedAt: minAgo(1200),
      signedAt: minAgo(980),
    },
    {
      villageId: vByName.get('Jatihurip')!.id,
      villageLetterNo: '503/071/Ds.JTH/XII/2026',
      districtRegNo: 'REG-503/815/Kec.SU/2026',
      letterType: 'Rekomendasi Izin Usaha Mikro',
      applicantName: 'Hendra Wijaya',
      subject: 'Pengajuan NIB & PIRT Usaha Kuliner',
      status: 'ditandatangani',
      tteSignedBy: 'Drs. H. Asep Suryana, M.Si.',
      tteHash: 'TTE-SMU-2026-7F12D04E',
      requestedAt: minAgo(920),
      signedAt: minAgo(740),
    },
    {
      villageId: vByName.get('Padasuka')!.id,
      villageLetterNo: '474/053/Ds.PDS/XII/2026',
      districtRegNo: null,
      letterType: 'Pengantar Dispensasi Nikah',
      applicantName: 'Fajar Nugraha',
      subject: 'Registrasi Kecamatan Administrasi KUA',
      status: 'menunggu',
      requestedAt: minAgo(85),
    },
    {
      villageId: vByName.get('Margamukti')!.id,
      villageLetterNo: '145/156/Ds.MRG/XII/2026',
      districtRegNo: null,
      letterType: 'Pengesahan Akta Hibah Tanah',
      applicantName: 'H. Komarudin',
      subject: 'Verifikasi Riwayat Kepemilikan Tanah Blok Cikoneng',
      status: 'proses',
      requestedAt: minAgo(160),
    },
    {
      villageId: vByName.get('Kebonjati')!.id,
      villageLetterNo: '300/029/Ds.KBJ/XII/2026',
      districtRegNo: 'REG-300/816/Kec.SU/2026',
      letterType: 'Rekomendasi Izin Keramaian',
      applicantName: 'Karang Taruna Kebonjati',
      subject: 'Kegiatan Turnamen Olahraga Akhir Tahun',
      status: 'ditandatangani',
      tteSignedBy: 'Drs. H. Asep Suryana, M.Si.',
      tteHash: 'TTE-SMU-2026-4E91B55A',
      requestedAt: minAgo(1800),
      signedAt: minAgo(1640),
    },
    {
      villageId: vByName.get('Mulyasari')!.id,
      villageLetterNo: '470/098/Ds.MLS/XII/2026',
      districtRegNo: null,
      letterType: 'Legalisasi Ahli Waris',
      applicantName: 'Keluarga Alm. Sutisna',
      subject: 'Kurang fotokopi KTP salah satu saksi RT',
      status: 'revisi',
      requestedAt: minAgo(540),
    },
  ]);

  // Seed News & Announcements
  await db.insert(newsItems).values([
    {
      slug: 'integrasi-portal-desa-margamukti-sumedang-utara',
      title: 'Rakor Evaluasi Integrasi Data Desa & Perencanaan Pembangunan 2027',
      category: 'Berita',
      excerpt:
        'Seluruh Kepala Desa dan operator portal desa mandiri—termasuk Desa Margamukti—berkumpul menyamakan standar validasi kependudukan dan realisasi PBB.',
      content:
        'Pemerintah Kecamatan Sumedang Utara menyelenggarakan Rapat Koordinasi evaluasi integrasi data lintas desa pada akhir tahun 2026. Dalam forum ini, setiap pemerintah desa didorong mengoptimalkan pengiriman data otomatis melalui webhook terenkripsi agar rekapitulasi tingkat kecamatan dapat tersaji real-time.\n\nDesa Margamukti (margamukti.web.id) menjadi salah satu desa percontohan yang telah berhasil menyambungkan modul mutasi penduduk, realisasi PBB-P2, dan pencatatan Posyandu secara berkesinambungan. Selanjutnya, proses verifikasi berjenjang oleh Kasi Pemerintahan, Kesra, dan Ekbang memastikan setiap angka resmi sebelum dicetak menjadi laporan berkala kecamatan.',
      imageUrl: '/src/assets/images/berita_musrenbang_1798724192898.jpg',
      authorName: 'Humas Kecamatan Sumedang Utara',
      isFeatured: true,
      publishedAt: minAgo(1440),
    },
    {
      slug: 'konvergensi-posyandu-tekan-stunting-2026',
      title: 'Akselerasi Penimbangan Serentak Posyandu Menurunkan Angka Stunting',
      category: 'Pengumuman',
      excerpt:
        'Cakupan imunisasi dasar dan pelaporan kader KPM dari 8 desa terintegrasi mencatat tren penurunan kasus stunting signifikan sepanjang tahun 2026.',
      content:
        'Melalui pemantauan berbasis dashboard kesehatan kecamatan, seluruh kader Posyandu aktif melaporkan data ibu hamil, balita, dan status gizi setiap bulan. Integrasi ini memudahkan Seksi Kesejahteraan Rakyat bersama Puskesmas menentukan prioritas pemberian makanan tambahan tepat sasaran.',
      imageUrl: '/src/assets/images/berita_posyandu_1798724192914.jpg',
      authorName: 'Seksi Kesra Kecamatan',
      isFeatured: false,
      publishedAt: minAgo(2880),
    },
    {
      slug: 'layanan-pbb-dan-administrasi-satu-pintu',
      title: 'Loket Pelayanan Terpadu Kecamatan Kini Terhubung Registrasi Surat Desa',
      category: 'Publikasi Data',
      excerpt:
        'Warga tidak perlu membawa berkas berulang; nomor surat pengantar dari portal desa otomatis terverifikasi dan memperoleh nomor registrasi kecamatan ber-QR TTE.',
      content:
        'Optimalisasi loket pelayanan terpadu memangkas waktu legalisasi surat pengantar desa hingga 60%. Bukti verifikasi digital menggunakan QR Code Tanda Tangan Elektronik memudahkan instansi penerima memeriksa keaslian dokumen kapan saja.',
      imageUrl: '/src/assets/images/berita_pbb_digital_1798724192467.jpg',
      authorName: 'Seksi Pemerintahan',
      isFeatured: false,
      publishedAt: minAgo(4320),
    },
    {
      slug: 'jadwal-apel-dan-rekonsiliasi-pbb-desember',
      title: 'Pengumuman Batas Akhir Rekonsiliasi Pelunasan PBB-P2 Tahun Anggaran 2026',
      category: 'Agenda',
      excerpt:
        'Dimohon kepada kolektor PBB seluruh desa agar mengirimkan pembaruan terakhir setoran SPPT paling lambat 31 Desember 2026 pukul 15.00 WIB.',
      content:
        'Rekonsiliasi data akhir tahun akan menjadi dasar pemeringkatan capaian PBB antar desa serta penyusunan laporan tahunan kepada Bupati Sumedang.',
      imageUrl: null,
      authorName: 'Seksi Ekonomi & Pembangunan',
      isFeatured: false,
      publishedAt: minAgo(5760),
    },
  ]);

  // Seed Service SOPs
  await db.insert(serviceSops).values([
    {
      code: 'SOP-PEM-01',
      serviceName: 'Legalisasi Surat Keterangan Tidak Mampu (SKTM)',
      section: 'Seksi Pemerintahan',
      requirements:
        'Surat pengantar asli dari portal desa (sudah terdaftar)\nFotokopi KTP-el & Kartu Keluarga pemohon\nPernyataan penghasilan atau rekomendasi RT/RW setempat',
      durationLabel: '30 Menit',
      feeLabel: 'Gratis (Rp 0)',
      legalBasis: 'Perbup Sumedang No. 48 Tahun 2023',
      sortOrder: 1,
    },
    {
      code: 'SOP-EKB-02',
      serviceName: 'Rekomendasi Izin Usaha Mikro & Kecil (IUMK)',
      section: 'Seksi Ekonomi & Pembangunan',
      requirements:
        'Surat keterangan domisili usaha dari desa\nFotokopi KTP-el & NPWP (jika ada)\nFoto tempat usaha terbaru dan uraian jenis produk',
      durationLabel: '1 Hari Kerja',
      feeLabel: 'Gratis (Rp 0)',
      legalBasis: 'PP No. 5 Tahun 2021 tentang Perizinan Berusaha',
      sortOrder: 2,
    },
    {
      code: 'SOP-PEM-03',
      serviceName: 'Verifikasi & Registrasi Surat Keterangan Ahli Waris',
      section: 'Seksi Pemerintahan',
      requirements:
        'Surat pernyataan ahli waris bermeterai ditandatangani seluruh ahli waris\nFotokopi akta kematian pewaris\nFotokopi KTP-el & KK seluruh ahli waris serta dua orang saksi\nSurat pengantar resmi dari Kepala Desa',
      durationLabel: '2 Hari Kerja',
      feeLabel: 'Gratis (Rp 0)',
      legalBasis: 'Permendagri No. 4 Tahun 2010 tentang PATEN',
      sortOrder: 3,
    },
    {
      code: 'SOP-TRT-04',
      serviceName: 'Rekomendasi Izin Keramaian / Kegiatan Masyarakat',
      section: 'Seksi Trantib',
      requirements:
        'Proposal singkat kegiatan (waktu, lokasi, estimasi peserta)\nSurat pengantar persetujuan RT/RW dan Kepala Desa\nFotokopi KTP-el penanggung jawab kegiatan',
      durationLabel: '1 Hari Kerja',
      feeLabel: 'Gratis (Rp 0)',
      legalBasis: 'Perda Kab. Sumedang tentang Ketertiban Umum',
      sortOrder: 4,
    },
    {
      code: 'SOP-KES-05',
      serviceName: 'Pengantar Dispensasi Nikah & Administrasi KUA',
      section: 'Seksi Kesejahteraan Rakyat',
      requirements:
        'Surat pengantar N1–N4 dari pemerintah desa\nFotokopi KTP-el, KK, dan Akta Kelahiran calon pengantin\nBukti pendaftaran dari KUA tujuan',
      durationLabel: '30 Menit',
      feeLabel: 'Gratis (Rp 0)',
      legalBasis: 'PMA No. 20 Tahun 2019 tentang Pencatatan Pernikahan',
      sortOrder: 5,
    },
  ]);

  await ensureExtendedModulesSeeded();
  console.log('Seed completed successfully.');
}

export async function ensureExtendedModulesSeeded(): Promise<void> {
  // 1. Update village GIS elevation & distinct official map colors (if still defaults)
  const villageMeta: Record<string, { elev: number; color: string }> = {
    Margamukti: { elev: 525, color: '#0F294A' },
    Girimukti: { elev: 610, color: '#059669' },
    Mekarjaya: { elev: 495, color: '#2563EB' },
    Mulyasari: { elev: 540, color: '#D97706' },
    Jatihurip: { elev: 465, color: '#0D9488' },
    Jatimulya: { elev: 452, color: '#4F46E5' },
    Kebonjati: { elev: 478, color: '#7C3AED' },
    Padasuka: { elev: 505, color: '#0284C7' },
  };
  const allVillages = await db.select().from(villages);
  for (const v of allVillages) {
    const meta = villageMeta[v.name];
    if (meta && (v.mapColor === '#0F294A' && v.name !== 'Margamukti' || v.elevationM === 480)) {
      await db
        .update(villages)
        .set({ elevationM: meta.elev, mapColor: meta.color })
        .where(eq(villages.id, v.id));
    }
  }

  // 2. Update officials with portraits & PP No. 17/2018 Tipe A hierarchy
  const officialUpdates: Record<string, { orgUnitKey: string; parentRoleKey: string; photoUrl: string }> = {
    camat: {
      orgUnitKey: 'camat',
      parentRoleKey: '',
      photoUrl: '/src/assets/images/pejabat_camat_portrait_1798728485960.jpg',
    },
    sekmat: {
      orgUnitKey: 'sekmat',
      parentRoleKey: 'camat',
      photoUrl: '/src/assets/images/pejabat_sekmat_portrait_1798728486732.jpg',
    },
    kasi_pem: {
      orgUnitKey: 'seksi',
      parentRoleKey: 'camat',
      photoUrl: '/src/assets/images/pejabat_kasi_male_1798728487579.jpg',
    },
    kasi_kesra: {
      orgUnitKey: 'seksi',
      parentRoleKey: 'camat',
      photoUrl: '/src/assets/images/pejabat_kasi_female_1798728487360.jpg',
    },
    kasi_trantib: {
      orgUnitKey: 'seksi',
      parentRoleKey: 'camat',
      photoUrl: '/src/assets/images/pejabat_kasi_male_1798728487579.jpg',
    },
    kasi_ekbang: {
      orgUnitKey: 'seksi',
      parentRoleKey: 'camat',
      photoUrl: '/src/assets/images/pejabat_kasi_male_1798728487579.jpg',
    },
    operator: {
      orgUnitKey: 'fungsional',
      parentRoleKey: 'kasubbag_umum',
      photoUrl: '/src/assets/images/pejabat_kasi_male_1798728487579.jpg',
    },
  };

  const existingOfficials = await db.select().from(districtOfficials);
  for (const off of existingOfficials) {
    const upd = officialUpdates[off.roleKey];
    if (upd && !off.photoUrl) {
      await db
        .update(districtOfficials)
        .set({
          orgUnitKey: upd.orgUnitKey,
          parentRoleKey: upd.parentRoleKey,
          photoUrl: upd.photoUrl,
        })
        .where(eq(districtOfficials.id, off.id));
    }
  }

  const existingRoleKeys = new Set(existingOfficials.map((o) => o.roleKey));
  const missingOfficials = [
    {
      roleKey: 'kasubbag_prog',
      fullName: 'Neni Suryani, S.E.',
      position: 'Kasubbag Program, Perencanaan & Keuangan',
      nip: '19820611 200701 2 008',
      rankGrade: 'Penata (III/c)',
      section: 'Sekretariat Kecamatan',
      orgUnitKey: 'subbag',
      parentRoleKey: 'sekmat',
      photoUrl: '/src/assets/images/pejabat_kasi_female_1798728487360.jpg',
      phone: '0813-2240-1007',
      sortOrder: 8,
      isPrimarySigner: false,
      isActive: true,
    },
    {
      roleKey: 'kasubbag_umum',
      fullName: 'Irfan Maulana, S.AP.',
      position: 'Kasubbag Umum & Kepegawaian',
      nip: '19860904 201001 1 006',
      rankGrade: 'Penata (III/c)',
      section: 'Sekretariat Kecamatan',
      orgUnitKey: 'subbag',
      parentRoleKey: 'sekmat',
      photoUrl: '/src/assets/images/pejabat_kasi_male_1798728487579.jpg',
      phone: '0813-2240-1008',
      sortOrder: 9,
      isPrimarySigner: false,
      isActive: true,
    },
    {
      roleKey: 'kasi_pmd',
      fullName: 'Euis Kartika, S.Sos.',
      position: 'Kepala Seksi Pemberdayaan Masyarakat',
      nip: '19850127 200903 2 012',
      rankGrade: 'Penata Tk. I (III/d)',
      section: 'Seksi Pemberdayaan Masyarakat',
      orgUnitKey: 'seksi',
      parentRoleKey: 'camat',
      photoUrl: '/src/assets/images/pejabat_kasi_female_1798728487360.jpg',
      phone: '0813-2240-1009',
      sortOrder: 10,
      isPrimarySigner: false,
      isActive: true,
    },
  ].filter((o) => !existingRoleKeys.has(o.roleKey));

  if (missingOfficials.length > 0) {
    await db.insert(districtOfficials).values(missingOfficials);
  }

  // 3. Seed Population Demographics per village (proportional to recap_population)
  const existingDemographics = await db.select({ villageId: populationDemographics.villageId }).from(populationDemographics);
  const demoVillageIds = new Set(existingDemographics.map((d) => d.villageId));
  const popRows = await db.select().from(recapPopulation);
  const popByVillage = new Map(popRows.map((p) => [p.villageId, p]));

  const demoToInsert = allVillages
    .filter((v) => !demoVillageIds.has(v.id))
    .map((v, idx) => {
      const pop = popByVillage.get(v.id);
      const total = pop?.totalPopulation ?? 4000;
      const male = pop?.maleCount ?? Math.round(total * 0.505);
      const female = pop?.femaleCount ?? total - male;
      const jitter = (idx % 3) * 0.01;

      const jobs = [
        { label: 'Wiraswasta / UMKM', value: Math.round(total * (0.24 + jitter)) },
        { label: 'Karyawan Swasta', value: Math.round(total * 0.21) },
        { label: 'Petani / Pekebun', value: Math.round(total * (0.16 - jitter * 0.5)) },
        { label: 'Pelajar / Mahasiswa', value: Math.round(total * 0.17) },
        { label: 'Mengurus Rumah Tangga', value: Math.round(total * 0.11) },
        { label: 'ASN / TNI / Polri', value: Math.round(total * 0.05) },
        { label: 'Lainnya / Belum Bekerja', value: 0 },
      ];
      jobs[jobs.length - 1].value = Math.max(0, total - jobs.slice(0, -1).reduce((s, j) => s + j.value, 0));

      const religions = [
        { label: 'Islam', value: Math.round(total * 0.968) },
        { label: 'Kristen Protestan', value: Math.round(total * 0.018) },
        { label: 'Katolik', value: Math.round(total * 0.009) },
        { label: 'Hindu', value: Math.round(total * 0.002) },
        { label: 'Buddha', value: Math.round(total * 0.002) },
        { label: 'Konghucu', value: 0 },
      ];
      religions[religions.length - 1].value = Math.max(0, total - religions.slice(0, -1).reduce((s, r) => s + r.value, 0));

      const marital = [
        { label: 'Kawin', value: Math.round(total * 0.52) },
        { label: 'Belum Kawin', value: Math.round(total * 0.39) },
        { label: 'Cerai Mati', value: Math.round(total * 0.06) },
        { label: 'Cerai Hidup', value: 0 },
      ];
      marital[marital.length - 1].value = Math.max(0, total - marital.slice(0, -1).reduce((s, m) => s + m.value, 0));

      const ageShares = [
        { ageGroup: '0–9', share: 0.135 },
        { ageGroup: '10–19', share: 0.155 },
        { ageGroup: '20–29', share: 0.165 },
        { ageGroup: '30–39', share: 0.16 },
        { ageGroup: '40–49', share: 0.145 },
        { ageGroup: '50–59', share: 0.115 },
        { ageGroup: '60–69', share: 0.075 },
        { ageGroup: '70+', share: 0.05 },
      ];
      const pyramid = ageShares.map((a) => ({
        ageGroup: a.ageGroup,
        male: Math.round(male * a.share),
        female: Math.round(female * a.share),
      }));

      return {
        villageId: v.id,
        periodMonth: '2026-12',
        jobsJson: jobs,
        religionsJson: religions,
        maritalJson: marital,
        pyramidJson: pyramid,
      };
    });

  if (demoToInsert.length > 0) {
    await db.insert(populationDemographics).values(demoToInsert).onConflictDoNothing();
  }

  // 4. Seed SKM Surveys (PermenPANRB No. 14 Tahun 2017)
  const [{ value: skmCount }] = await db.select({ value: count() }).from(skmSurveys);
  if (Number(skmCount) === 0) {
    const sampleSurveys = [
      { serviceType: 'Legalisasi SKTM', gender: 'Perempuan', ageGroup: '26-35', education: 'SMA/SMK', occupation: 'Ibu Rumah Tangga', u1: 4, u2: 4, u3: 3, u4: 4, u5: 4, u6: 4, u7: 4, u8: 3, u9: 3, feedback: 'Pelayanan cepat dan petugas ramah menjelaskan syaratnya.' },
      { serviceType: 'Rekomendasi IUMK', gender: 'Laki-laki', ageGroup: '36-45', education: 'D3/S1', occupation: 'Wiraswasta', u1: 4, u2: 3, u3: 3, u4: 4, u5: 4, u6: 4, u7: 4, u8: 4, u9: 4, feedback: 'Sangat membantu pelaku usaha mikro, tanpa biaya.' },
      { serviceType: 'Pengantar Dispensasi Nikah', gender: 'Laki-laki', ageGroup: '26-35', education: 'SMA/SMK', occupation: 'Karyawan Swasta', u1: 4, u2: 4, u3: 4, u4: 4, u5: 4, u6: 4, u7: 4, u8: 3, u9: 3, feedback: 'Proses tidak berbelit-belit.' },
      { serviceType: 'Verifikasi Ahli Waris', gender: 'Perempuan', ageGroup: '46-55', education: 'D3/S1', occupation: 'ASN / Guru', u1: 3, u2: 3, u3: 3, u4: 4, u5: 3, u6: 4, u7: 4, u8: 3, u9: 3, feedback: 'Mohon loket ruang tunggu ditambah kipas/AC saat jam ramai.' },
      { serviceType: 'Rekomendasi Izin Keramaian', gender: 'Laki-laki', ageGroup: '17-25', education: 'D3/S1', occupation: 'Mahasiswa', u1: 4, u2: 4, u3: 4, u4: 4, u5: 4, u6: 4, u7: 4, u8: 4, u9: 4, feedback: 'Koordinasi dengan desa sangat lancar.' },
      { serviceType: 'Legalisasi SKTM', gender: 'Laki-laki', ageGroup: '36-45', education: 'SMP', occupation: 'Petani', u1: 3, u2: 4, u3: 4, u4: 4, u5: 4, u6: 3, u7: 4, u8: 3, u9: 3, feedback: 'Alhamdulillah selesai hari yang sama.' },
      { serviceType: 'Rekomendasi IUMK', gender: 'Perempuan', ageGroup: '26-35', education: 'SMA/SMK', occupation: 'Pedagang', u1: 4, u2: 4, u3: 3, u4: 4, u5: 4, u6: 4, u7: 4, u8: 4, u9: 3, feedback: 'QR TTE memudahkan pengajuan ke dinas.' },
      { serviceType: 'Administrasi PBB-P2', gender: 'Laki-laki', ageGroup: '>55', education: 'SMA/SMK', occupation: 'Pensiunan', u1: 4, u2: 4, u3: 3, u4: 4, u5: 3, u6: 4, u7: 4, u8: 3, u9: 4, feedback: 'Tempat duduk nyaman dan petugas sopan.' },
      { serviceType: 'Legalisasi SKTM', gender: 'Perempuan', ageGroup: '17-25', education: 'SMA/SMK', occupation: 'Pelajar/Mahasiswa', u1: 4, u2: 4, u3: 4, u4: 4, u5: 4, u6: 4, u7: 4, u8: 4, u9: 3, feedback: 'Untuk keperluan beasiswa kuliah sangat terbantu.' },
      { serviceType: 'Verifikasi Ahli Waris', gender: 'Laki-laki', ageGroup: '46-55', education: 'SMA/SMK', occupation: 'Wiraswasta', u1: 3, u2: 3, u3: 2, u4: 4, u5: 3, u6: 3, u7: 4, u8: 3, u9: 3, feedback: 'Waktu verifikasi agak menunggu karena ada saksi kurang.' },
      { serviceType: 'Rekomendasi IUMK', gender: 'Perempuan', ageGroup: '36-45', education: 'D3/S1', occupation: 'UMKM Kuliner', u1: 4, u2: 4, u3: 4, u4: 4, u5: 4, u6: 4, u7: 4, u8: 4, u9: 4, feedback: 'Layanan digital sangat praktis.' },
      { serviceType: 'Pengantar Dispensasi Nikah', gender: 'Perempuan', ageGroup: '17-25', education: 'D3/S1', occupation: 'Karyawan Swasta', u1: 4, u2: 4, u3: 4, u4: 4, u5: 4, u6: 4, u7: 4, u8: 4, u9: 3, feedback: 'Informasi persyaratan di portal jelas.' },
      { serviceType: 'Administrasi PBB-P2', gender: 'Laki-laki', ageGroup: '36-45', education: 'D3/S1', occupation: 'Karyawan Swasta', u1: 4, u2: 3, u3: 3, u4: 4, u5: 4, u6: 4, u7: 3, u8: 3, u9: 3, feedback: 'Cukup baik, mohon tambah papan petunjuk loket.' },
      { serviceType: 'Legalisasi SKTM', gender: 'Laki-laki', ageGroup: '46-55', education: 'SD', occupation: 'Buruh Harian', u1: 4, u2: 4, u3: 4, u4: 4, u5: 4, u6: 4, u7: 4, u8: 3, u9: 4, feedback: 'Tidak dipungut biaya sepeser pun.' },
      { serviceType: 'Rekomendasi Izin Keramaian', gender: 'Laki-laki', ageGroup: '26-35', education: 'SMA/SMK', occupation: 'Karang Taruna', u1: 4, u2: 4, u3: 3, u4: 4, u5: 4, u6: 4, u7: 4, u8: 4, u9: 3, feedback: 'Mantap dan profesional.' },
      { serviceType: 'Rekomendasi IUMK', gender: 'Laki-laki', ageGroup: '46-55', education: 'SMA/SMK', occupation: 'Pedagang', u1: 3, u2: 4, u3: 4, u4: 4, u5: 4, u6: 4, u7: 4, u8: 3, u9: 4, feedback: 'Terima kasih atas kemudahannya.' },
      { serviceType: 'Legalisasi SKTM', gender: 'Perempuan', ageGroup: '36-45', education: 'SMP', occupation: 'Ibu Rumah Tangga', u1: 4, u2: 4, u3: 4, u4: 4, u5: 4, u6: 4, u7: 4, u8: 4, u9: 3, feedback: 'Petugas sangat sabar membantu.' },
      { serviceType: 'Pengantar Dispensasi Nikah', gender: 'Laki-laki', ageGroup: '26-35', education: 'D3/S1', occupation: 'Karyawan Swasta', u1: 4, u2: 4, u3: 4, u4: 4, u5: 4, u6: 4, u7: 4, u8: 4, u9: 4, feedback: 'Layanan cepat dan bersih.' },
    ];
    await db.insert(skmSurveys).values(sampleSurveys);
  }

  // 5. Seed Digital Signage Configuration (max 5 YouTube videos)
  const [{ value: signageCount }] = await db.select({ value: count() }).from(digitalSignageConfig);
  if (Number(signageCount) === 0) {
    await db.insert(digitalSignageConfig).values({
      playlistJson: [
        { title: 'Profil Pelayanan Publik Digital Terpadu', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' },
        { title: 'Sosialisasi Pencegahan Stunting & Posyandu', url: 'https://www.youtube.com/watch?v=ScMzIvxBSi4' },
      ],
      maklumatText:
        'Dengan ini kami menyatakan sanggup menyelenggarakan pelayanan sesuai standar pelayanan yang telah ditetapkan dan apabila tidak menepati janji ini, kami siap menerima sanksi sesuai peraturan perundang-undangan yang berlaku.',
      announcementsJson: [
        {
          tag: 'Layanan Gratis',
          title: 'Seluruh Layanan Administrasi Kecamatan Rp 0',
          body: 'Tidak ada pungutan biaya untuk legalisasi SKTM, pengantar KUA, rekomendasi IUMK, dan registrasi surat desa.',
        },
        {
          tag: 'PBB-P2 2026',
          title: 'Batas Akhir Rekonsiliasi PBB Desa',
          body: 'Kolektor PBB dari seluruh 8 desa diharapkan menyelesaikan laporan setoran SPPT paling lambat 31 Desember 2026 pukul 15.00 WIB.',
        },
        {
          tag: 'Survei SKM',
          title: 'Pindai QR Code untuk Menilai Layanan Kami',
          body: 'Penilaian Bapak/Ibu melalui Survei Kepuasan Masyarakat membantu peningkatan mutu pelayanan Kecamatan Sumedang Utara.',
        },
      ],
      agendaTickerText:
        'Rakor Evaluasi Integrasi Data Desa · Senin, 09.00 WIB di Aula Kecamatan   •   Penimbangan Serentak Posyandu 8 Desa · Rabu pekan ke-2   •   Loket PATEN Buka Senin–Kamis 08.00–15.30 WIB & Jumat 08.00–15.00 WIB   •   Warga dapat memindai Barcode SKM di meja pelayanan',
      serviceInfoText:
        'Bawa surat pengantar asli dari portal desa (sudah terdaftar), KTP-el, dan Kartu Keluarga. Estimasi penyelesaian legalisasi surat standar 30 menit–1 hari kerja dengan Tanda Tangan Elektronik (TTE).',
      rotateIntervalSec: 180,
    });
  }

  // 6. Seed Village Staff (Perangkat Desa) across all villages
  const [{ value: staffCount }] = await db.select({ value: count() }).from(villageStaff);
  if (Number(staffCount) === 0 && allVillages.length > 0) {
    const staffTemplates: Array<{ position: string; names: string[]; appointedYears: number[]; birthYears: number[]; edu: string }> = [
      {
        position: 'Kepala Desa',
        names: ['H. Tatang Sudrajat', 'Ujang Rohman', 'Ade Supriatna', 'Nandang Hidayat', 'Agus Setiawan', 'Darmawan Putra', 'Encep Gunawan', 'Wawan Mulyadi'],
        appointedYears: [2019, 2020, 2019, 2021, 2018, 2020, 2021, 2019],
        birthYears: [1972, 1975, 1974, 1978, 1971, 1976, 1979, 1973],
        edu: 'S1',
      },
      {
        position: 'Sekretaris Desa',
        names: ['Asep Kurnia', 'Rina Hartati', 'Dedi Mulyana', 'Tati Rohaeti', 'Budi Santoso', 'Lilis Suryani', 'Yayat Hidayat', 'Nia Kurniasih'],
        appointedYears: [2017, 2018, 2016, 2020, 2015, 2019, 2018, 2017],
        birthYears: [1984, 1986, 1982, 1989, 1981, 1987, 1985, 1983],
        edu: 'S1',
      },
      {
        position: 'Kaur Keuangan',
        names: ['Siti Rahmawati', 'Hendra Kusuma', 'Eka Permata', 'Rudi Hermawan', 'Dewi Lestari', 'Fajar Sidik', 'Yanti Susanti', 'Iwan Setiawan'],
        appointedYears: [2019, 2021, 2018, 2022, 2019, 2020, 2021, 2018],
        birthYears: [1990, 1991, 1988, 1993, 1990, 1992, 1991, 1987],
        edu: 'D3',
      },
      {
        position: 'Kasi Pemerintahan',
        names: ['Dadan Ramdani', 'Agung Nugroho', 'Solehudin', 'Cecep Supriyadi', 'Maman Suryaman', 'Rizal Fauzi', 'Oman Abdurahman', 'Udin Syahrudin'],
        appointedYears: [2018, 2020, 2017, 2019, 2016, 2021, 2019, 2020],
        birthYears: [1985, 1987, 1983, 1986, 1980, 1989, 1984, 1986],
        edu: 'SMA/SMK',
      },
      {
        position: 'Kasi Pelayanan & Kesra',
        names: ['Nining Yuningsih', 'Tini Kartini', 'Wati Kurniawati', 'Ai Rohimah', 'Yuyun Yunia', 'Ela Nurlaela', 'Mimin Mintarsih', 'Sari Puspita'],
        appointedYears: [2020, 2019, 2021, 2018, 2022, 2020, 2017, 2021],
        birthYears: [1988, 1986, 1990, 1985, 1992, 1989, 1983, 1991],
        edu: 'S1',
      },
    ];

    const staffValues: Array<{
      villageId: number;
      fullName: string;
      position: string;
      appointedDate: string;
      birthDate: string;
      education: string;
      phone: string;
      isActive: boolean;
    }> = [];

    allVillages.forEach((v, vIdx) => {
      staffTemplates.forEach((tpl, tIdx) => {
        const name = tpl.names[vIdx % tpl.names.length];
        const appYear = tpl.appointedYears[vIdx % tpl.appointedYears.length];
        const bYear = tpl.birthYears[vIdx % tpl.birthYears.length];
        const month = String(((vIdx + tIdx) % 12) + 1).padStart(2, '0');
        const day = String(((vIdx * 3 + tIdx * 5) % 27) + 1).padStart(2, '0');
        staffValues.push({
          villageId: v.id,
          fullName: tIdx === 0 ? v.headName : name,
          position: tpl.position,
          appointedDate: `${appYear}-${month}-${day}`,
          birthDate: `${bYear}-${month}-${day}`,
          education: tpl.edu,
          phone: `081${(vIdx + 2) % 9}-${1100 + tIdx * 123}-${2000 + vIdx * 31}`,
          isActive: true,
        });
      });
    });

    await db.insert(villageStaff).values(staffValues);
  }

  // 7. Seed PKK Members (SDM Desa)
  const [{ value: pkkCount }] = await db.select({ value: count() }).from(pkkMembers);
  if (Number(pkkCount) === 0 && allVillages.length > 0) {
    const pkkRows: Array<typeof pkkMembers.$inferInsert> = [];
    const pkkTemplates = [
      { position: 'Ketua TP-PKK', pokja: 'Pengurus Inti', edu: 'S1', names: ['Hj. Euis Ratnasari', 'Neng Rohimah', 'Tati Maryati', 'Yulianti', 'Ema Rahmawati', 'Rina Nurhayati', 'Susi Susanti', 'Neneng Suryani'] },
      { position: 'Sekretaris TP-PKK', pokja: 'Pengurus Inti', edu: 'S1', names: ['Dewi Sartika', 'Lia Amalia', 'Siti Aminah', 'Dina Mariana', 'Mira Lestari', 'Novianti', 'Heni Herawati', 'Iis Aisyah'] },
      { position: 'Bendahara TP-PKK', pokja: 'Pengurus Inti', edu: 'D3', names: ['Wulan Dari', 'Fitriani', 'Ai Nurjanah', 'Yati Suryati', 'Mega Puspita', 'Rini Anggraini', 'Euis Komariah', 'Tika Kartika'] },
      { position: 'Ketua Pokja I', pokja: 'Pokja I', edu: 'SMA/SMK', names: ['Ucu Sumiati', 'Imas Masitoh', 'Mimin Aminah', 'Lilis Rohaeti', 'Entin Kartini', 'Pipit Pitriani', 'Cucu Cahyati', 'Ijah Hodijah'] },
      { position: 'Ketua Pokja IV', pokja: 'Pokja IV', edu: 'S1', names: ['Bd. Ani Suryani', 'Popon Komala', 'Nining Nuraeni', 'Yuyun Yuningsih', 'Aam Amalia', 'Kokom Komariah', 'Ida Farida', 'Enung Nurjanah'] },
    ];
    allVillages.forEach((v, vIdx) => {
      pkkTemplates.forEach((tpl, tIdx) => {
        const yApp = 2020 + ((vIdx + tIdx) % 5);
        const yBirth = 1974 + ((vIdx * 3 + tIdx * 4) % 20);
        const m = String(((vIdx + tIdx) % 12) + 1).padStart(2, '0');
        const d = String(((vIdx * 2 + tIdx * 5) % 26) + 1).padStart(2, '0');
        pkkRows.push({
          villageId: v.id,
          fullName: tpl.names[vIdx % tpl.names.length],
          position: tpl.position,
          pokja: tpl.pokja,
          appointedDate: `${yApp}-${m}-${d}`,
          birthDate: `${yBirth}-${m}-${d}`,
          education: tpl.edu,
          phone: `085${(vIdx + 1) % 9}-${2200 + tIdx * 115}-${3100 + vIdx * 29}`,
          isActive: true,
        });
      });
    });
    await db.insert(pkkMembers).values(pkkRows);
  }

  // 8. Seed Health Cadres (Kader Kesehatan)
  const [{ value: cadreCount }] = await db.select({ value: count() }).from(healthCadres);
  if (Number(cadreCount) === 0 && allVillages.length > 0) {
    const cadreRows: Array<typeof healthCadres.$inferInsert> = [];
    const cadreTypes = [
      { type: 'Kader Posyandu', posyandu: 'Melati', edu: 'SMA/SMK' },
      { type: 'KPM Stunting', posyandu: 'Cempaka', edu: 'D3' },
      { type: 'Kader KB', posyandu: 'Mawar', edu: 'SMA/SMK' },
      { type: 'Kader Lansia', posyandu: 'Anggrek', edu: 'SMP' },
      { type: 'Jumantik', posyandu: 'Kenanga', edu: 'SMA/SMK' },
    ];
    const cadreNames = [
      'Aisyah Nurhayati', 'Nenden Kartika', 'Siti Masruroh', 'Elis Suryani', 'Maya Puspitasari',
      'Kurniasih', 'Nani Suryani', 'Rismawati', 'Dede Rohayati', 'Tuti Alawiyah',
      'Oom Komariah', 'Sri Rahayu', 'Epon Saadah', 'Iin Indriyani', 'Yani Suryani',
      'Lela Nurlaila', 'Siti Jenab', 'Rika Mustika', 'Nina Marlina', 'Ade Kartini',
    ];
    allVillages.forEach((v, vIdx) => {
      cadreTypes.forEach((ct, cIdx) => {
        const yApp = 2018 + ((vIdx + cIdx) % 7);
        const yBirth = 1978 + ((vIdx * 2 + cIdx * 3) % 18);
        const m = String(((vIdx + cIdx * 2) % 12) + 1).padStart(2, '0');
        const d = String(((vIdx * 3 + cIdx * 4) % 26) + 1).padStart(2, '0');
        cadreRows.push({
          villageId: v.id,
          fullName: cadreNames[(vIdx * 3 + cIdx) % cadreNames.length],
          cadreType: ct.type,
          posyanduName: `Posyandu ${ct.posyandu} 0${(vIdx % 4) + 1}`,
          skNumber: `440/SK-${String(vIdx + 1).padStart(2, '0')}${cIdx + 1}/Ds.${v.name.slice(0, 3).toUpperCase()}/${yApp}`,
          appointedDate: `${yApp}-${m}-${d}`,
          birthDate: `${yBirth}-${m}-${d}`,
          education: ct.edu,
          phone: `082${(vIdx + 3) % 9}-${3300 + cIdx * 107}-${4100 + vIdx * 41}`,
          isActive: true,
        });
      });
    });
    await db.insert(healthCadres).values(cadreRows);
  }

  // 9. Seed BUMDesa (Bidang Ekonomi)
  const [{ value: bumdesaCount }] = await db.select({ value: count() }).from(bumdesaEntities);
  if (Number(bumdesaCount) === 0 && allVillages.length > 0) {
    const bumdesaTemplates = [
      { suffix: 'Mukti Sejahtera', units: ['Air Bersih Desa', 'Perdagangan & Sembako', 'Pengelolaan Sampah Terpadu'], product: 'Air Minum Kemasan Desa & Kompos Organik', capital: 350_000_000, rev: 215_000_000 },
      { suffix: 'Karya Mandiri', units: ['Wisata Edukasi Desa', 'Kafe & Kuliner Lokal', 'Penyewaan Tenda'], product: 'Paket Wisata Bukit & Kopi Sangrai', capital: 280_000_000, rev: 164_000_000 },
      { suffix: 'Berdaya Bersama', units: ['Pertanian Hidroponik', 'Agen BRILink & PPOB', 'Distributor Gas LPG'], product: 'Sayuran Segar Hidroponik & Telur Ayam', capital: 225_000_000, rev: 148_000_000 },
      { suffix: 'Maju Lestari', units: ['Pengolahan Pangan Lokal', 'Unit Simpan Pinjam', 'Pengangkutan Material'], product: 'Keripik Ubi Cilembu & Gula Aren', capital: 310_000_000, rev: 192_000_000 },
    ];
    const bumdesaRows: Array<typeof bumdesaEntities.$inferInsert> = allVillages.slice(0, 6).map((v, idx) => {
      const tpl = bumdesaTemplates[idx % bumdesaTemplates.length];
      return {
        villageId: v.id,
        name: `BUMDesa ${tpl.suffix} ${v.name}`,
        officeAddress: `Jl. Raya ${v.name} No. ${12 + idx * 5}, Kec. Sumedang Utara`,
        latitude: Number((v.centerLat + 0.0012).toFixed(6)),
        longitude: Number((v.centerLng - 0.0009).toFixed(6)),
        legalEntityStatus: idx < 5 ? 'Berbadan Hukum' : 'Dalam Proses',
        legalEntityNo: idx < 5 ? `AHU-0${120 + idx}.AH.01.33.TAHUN 2024` : 'Proses Verifikasi Kemenkumham',
        legalEntityDate: idx < 5 ? `2024-0${idx + 2}-14` : '',
        skNumber: `141.1/SK-BUMD/${v.name.slice(0, 3).toUpperCase()}/2023`,
        skDate: `2023-0${(idx % 9) + 1}-10`,
        managementJson: {
          direktur: ['H. Endang Kuswara', 'Asep Sunandar', 'Ridwan Kamiluddin', 'Yusuf Hidayat', 'Taufik Rahman', 'Dede Kurnia'][idx],
          sekretaris: ['Rina Marlina', 'Nisa Fauziah', 'Sri Wulandari', 'Fitria Dewi', 'Widi Astuti', 'Eka Yulianti'][idx],
          bendahara: ['Dina Lestari', 'Ai Kartika', 'Siti Fatimah', 'Lilis Komariah', 'Yanti Rohaeti', 'Maya Sari'][idx],
          pengawas: ['H. Maman Suparman', 'Drs. Wahyudin', 'Oman Rohman', 'Cecep Suryadi', 'Dadan Ramdan', 'Ujang Suryana'][idx],
          penasihat: v.headName,
        },
        businessUnitsJson: tpl.units,
        vision: `Menjadi penggerak ekonomi desa ${v.name} yang mandiri, transparan, dan meningkatkan kesejahteraan masyarakat.`,
        mission: '1. Mengembangkan unit usaha berbasis potensi lokal unggulan.\n2. Membuka lapangan kerja bagi warga desa.\n3. Meningkatkan Pendapatan Asli Desa secara berkelanjutan.',
        featuredProducts: tpl.product,
        initialCapital: tpl.capital,
        annualRevenue: tpl.rev,
        employeeCount: 6 + idx * 2,
        phone: `0813-220${idx}-88${10 + idx}`,
        operationalStatus: idx < 4 ? 'Aktif' : idx === 4 ? 'Berkembang' : 'Perlu Pembinaan',
      };
    });
    await db.insert(bumdesaEntities).values(bumdesaRows);
  }

  // 10. Seed UMKM (Bidang Ekonomi)
  const [{ value: umkmCount }] = await db.select({ value: count() }).from(umkmEntities);
  if (Number(umkmCount) === 0 && allVillages.length > 0) {
    const vMarg = allVillages.find((v) => v.name === 'Margamukti') ?? allVillages[0];
    const vJati = allVillages.find((v) => v.name === 'Jatihurip') ?? allVillages[1] ?? vMarg;
    const vGiri = allVillages.find((v) => v.name === 'Girimukti') ?? allVillages[2] ?? vMarg;
    const vMek = allVillages.find((v) => v.name === 'Mekarjaya') ?? allVillages[3] ?? vMarg;
    const vPada = allVillages.find((v) => v.name === 'Padasuka') ?? allVillages[4] ?? vMarg;
    const vMuly = allVillages.find((v) => v.name === 'Mulyasari') ?? allVillages[5] ?? vMarg;

    await db.insert(umkmEntities).values([
      {
        villageId: vMarg.id,
        businessName: 'Tahu Sumedang Bongsang Mukti',
        ownerName: 'H. Dadang Hermawan',
        category: 'Kuliner',
        address: 'Jl. Prabu Gajah Agung No. 45, Margamukti',
        latitude: Number((vMarg.centerLat + 0.0008).toFixed(6)),
        longitude: Number((vMarg.centerLng + 0.0014).toFixed(6)),
        phone: '0812-2345-6780',
        productName: 'Tahu Renyah Khas Sumedang & Sambal Kecap',
        productPhotoUrl: '/src/assets/images/umkm_tahu_sumedang_1798732059991.jpg',
        hasNib: true,
        nibNumber: '9120301841225',
        hasHalal: true,
        halalNumber: 'ID32110004829100524',
        marketingChannel: 'Keduanya',
        marketingLink: 'https://instagram.com/tahubongsangmukti',
        monthlyTurnover: 42_000_000,
        isActive: true,
      },
      {
        villageId: vJati.id,
        businessName: 'Kopi Lereng Tampomas',
        ownerName: 'Rizal Fauzi',
        category: 'Pertanian/Olahan',
        address: 'Dusun Cijolang RT 03/02, Jatihurip',
        latitude: Number((vJati.centerLat - 0.0011).toFixed(6)),
        longitude: Number((vJati.centerLng + 0.0009).toFixed(6)),
        phone: '0852-1988-4421',
        productName: 'Kopi Arabika & Robusta Roasted Bean 250g',
        productPhotoUrl: '',
        hasNib: true,
        nibNumber: '9120402991032',
        hasHalal: true,
        halalNumber: 'ID32110005112030724',
        marketingChannel: 'Online',
        marketingLink: 'https://tokopedia.com/kopilerengtampomas',
        monthlyTurnover: 28_500_000,
        isActive: true,
      },
      {
        villageId: vGiri.id,
        businessName: 'Keripik Singkong & Ubi Barokah',
        ownerName: 'Siti Aminah',
        category: 'Kuliner',
        address: 'Kampung Babakan RT 02/04, Girimukti',
        latitude: Number((vGiri.centerLat + 0.0015).toFixed(6)),
        longitude: Number((vGiri.centerLng - 0.0012).toFixed(6)),
        phone: '0878-2211-9034',
        productName: 'Keripik Ubi Cilembu Aneka Rasa',
        productPhotoUrl: '',
        hasNib: true,
        nibNumber: '9120503318944',
        hasHalal: false,
        halalNumber: '',
        marketingChannel: 'Keduanya',
        marketingLink: '',
        monthlyTurnover: 19_000_000,
        isActive: true,
      },
      {
        villageId: vMek.id,
        businessName: 'Batik Sunda Lingga Craft',
        ownerName: 'Dewi Anggraeni',
        category: 'Fashion',
        address: 'Jl. Mekar Indah No. 8, Mekarjaya',
        latitude: Number((vMek.centerLat - 0.0007).toFixed(6)),
        longitude: Number((vMek.centerLng - 0.0008).toFixed(6)),
        phone: '0813-9456-1122',
        productName: 'Kain Batik Tulis Motif Binokasih & Kasumedangan',
        productPhotoUrl: '',
        hasNib: true,
        nibNumber: '9120208843210',
        hasHalal: false,
        halalNumber: '',
        marketingChannel: 'Online',
        marketingLink: 'https://shopee.co.id/linggacraft',
        monthlyTurnover: 35_000_000,
        isActive: true,
      },
      {
        villageId: vPada.id,
        businessName: 'Anyaman Bambu Padasuka',
        ownerName: 'Ujang Suryadi',
        category: 'Kerajinan',
        address: 'Dusun Hegarmanah RT 01/03, Padasuka',
        latitude: Number((vPada.centerLat + 0.0009).toFixed(6)),
        longitude: Number((vPada.centerLng + 0.0011).toFixed(6)),
        phone: '0857-2300-7765',
        productName: 'Bongsang Tahu, Boboko & Lampu Hias Bambu',
        productPhotoUrl: '',
        hasNib: false,
        nibNumber: '',
        hasHalal: false,
        halalNumber: '',
        marketingChannel: 'Offline',
        marketingLink: '',
        monthlyTurnover: 12_500_000,
        isActive: true,
      },
      {
        villageId: vMuly.id,
        businessName: 'Madu Hutan & Jahe Merah Alami',
        ownerName: 'H. Komarudin',
        category: 'Pertanian/Olahan',
        address: 'Dusun Sukamulya RT 04/01, Mulyasari',
        latitude: Number((vMuly.centerLat - 0.0013).toFixed(6)),
        longitude: Number((vMuly.centerLng + 0.0006).toFixed(6)),
        phone: '0821-1654-3390',
        productName: 'Madu Asli Odeng & Serbuk Jahe Merah Instan',
        productPhotoUrl: '',
        hasNib: true,
        nibNumber: '9120604471822',
        hasHalal: true,
        halalNumber: 'ID32110006298010925',
        marketingChannel: 'Keduanya',
        marketingLink: '',
        monthlyTurnover: 24_000_000,
        isActive: true,
      },
    ]);
  }

  // 11. Seed KDMP / KKMP (Koperasi Desa/Kelurahan Merah Putih - Inpres No. 9/2025)
  const [{ value: kdmpCount }] = await db.select({ value: count() }).from(kdmpEntities);
  if (Number(kdmpCount) === 0 && allVillages.length > 0) {
    const kdmpRows: Array<typeof kdmpEntities.$inferInsert> = allVillages.slice(0, 6).map((v, idx) => {
      const isKelurahan = v.statusType.toLowerCase().includes('kelurahan');
      const eType = isKelurahan ? 'KKMP' : 'KDMP';
      return {
        villageId: v.id,
        entityType: eType,
        name: `Koperasi ${isKelurahan ? 'Kelurahan' : 'Desa'} Merah Putih ${v.name}`,
        address: `Komplek Kantor ${v.statusType} ${v.name}, Kec. Sumedang Utara`,
        latitude: Number((v.centerLat - 0.0005).toFixed(6)),
        longitude: Number((v.centerLng + 0.0004).toFixed(6)),
        musdesusNo: `BA-MUSDESUS/0${idx + 1}/${v.name.slice(0, 3).toUpperCase()}/2025`,
        musdesusDate: `2025-05-${String(10 + idx * 2).padStart(2, '0')}`,
        notaryActNo: `Akta No. ${18 + idx} / Notaris H. Asep Rahmat, S.H., M.Kn.`,
        ahuLegalNo: idx < 5 ? `AHU-000${412 + idx * 7}.AH.01.29.TAHUN 2025` : 'Proses Pengesahan AHU',
        nib: idx < 5 ? `02203091840${idx + 11}` : '-',
        npwp: idx < 5 ? `94.812.30${idx}.7-446.000` : '-',
        managementJson: {
          ketua: ['Agus Salim', 'Budi Hermawan', 'Deni Suryadi', 'Eko Prasetyo', 'Farhan Hakim', 'Ginanjar'][idx],
          sekretaris: ['Lestari Putri', 'Melati Indah', 'Nadia Safitri', 'Octavia Sari', 'Putri Rahma', 'Qori Aulia'][idx],
          bendahara: ['Rina Susanti', 'Sinta Bella', 'Tania Wijaya', 'Umi Kulsum', 'Vina Agustin', 'Winda Sari'][idx],
          pengawasExOfficio: v.headName,
          pengawasInternal: ['H. Tarman', 'H. Omon', 'Drs. Dedi', 'H. Jajang', 'H. Adang', 'H. Udin'][idx],
        },
        membersMale: 85 + idx * 14,
        membersFemale: 96 + idx * 11,
        principalSavings: (181 + idx * 25) * 100_000,
        mandatorySavings: (181 + idx * 25) * 35_000 * 6,
        workingCapital: 250_000_000 + idx * 40_000_000,
        geraiUnitsJson:
          idx % 2 === 0
            ? ['Gerai Sembako Murah', 'Unit Simpan Pinjam (USP)', 'Apotek / Klinik Desa']
            : ['Gerai Sembako Murah', 'Logistik & Gudang Beku (Cold Storage)', 'Unit Simpan Pinjam (USP)', 'Agen Pupuk & Sarana Tani'],
        simkopdesStatus: idx < 4 ? 'Terdaftar' : idx === 4 ? 'Proses Verifikasi' : 'Belum',
        operationalStatus: idx < 4 ? 'Aktif' : idx === 4 ? 'Pembentukan' : 'Perlu Pembinaan',
        notes: 'Terbentuk melalui Musyawarah Desa Khusus sesuai Inpres No. 9 Tahun 2025 tentang Percepatan Pembentukan Koperasi Desa/Kelurahan Merah Putih.',
      };
    });
    await db.insert(kdmpEntities).values(kdmpRows);
  }

  // 12. Seed Editable Award Categories & District Awards
  const [{ value: catCount }] = await db.select({ value: count() }).from(awardCategories);
  if (Number(catCount) === 0) {
    const insertedCats = await db
      .insert(awardCategories)
      .values([
        { name: 'Pelayanan Publik', slug: 'pelayanan-publik', description: 'Kualitas loket PATEN, IKM, dan inovasi layanan masyarakat.', accentColor: '#1D4ED8', sortOrder: 1 },
        { name: 'Tata Kelola & Digitalisasi', slug: 'tata-kelola-digital', description: 'Integrasi sistem informasi desa dan keterbukaan informasi publik.', accentColor: '#059669', sortOrder: 2 },
        { name: 'Kesehatan & Stunting', slug: 'kesehatan-stunting', description: 'Konvergensi Posyandu dan percepatan penurunan stunting.', accentColor: '#EA580C', sortOrder: 3 },
        { name: 'Ekonomi & PBB', slug: 'ekonomi-pbb', description: 'Optimalisasi pelunasan PBB-P2, BUMDesa, dan UMKM lokal.', accentColor: '#D97706', sortOrder: 4 },
      ])
      .returning();

    const catBySlug = new Map(insertedCats.map((c) => [c.slug, c.id]));
    await db.insert(districtAwards).values([
      {
        categoryId: catBySlug.get('pelayanan-publik')!,
        title: 'Kecamatan Terbaik I Pelayanan Terpadu (PATEN) Kabupaten Sumedang',
        year: 2026,
        level: 'Kabupaten',
        issuer: 'Bupati Sumedang',
        description: 'Penghargaan atas pencapaian Indeks Kepuasan Masyarakat (IKM) kategori A (Sangat Baik) dan percepatan layanan administrasi ber-QR TTE.',
        photoUrl: '/src/assets/images/award_pelayanan_publik_1798732058422.jpg',
        receivedDate: '2026-08-17',
        isPublished: true,
      },
      {
        categoryId: catBySlug.get('tata-kelola-digital')!,
        title: 'Inovasi Integrasi Data Desa Mandiri (E-Kecamatan Award)',
        year: 2026,
        level: 'Provinsi',
        issuer: 'Pemerintah Provinsi Jawa Barat',
        description: 'Apresiasi atas keberhasilan menyatukan seluruh database desa (termasuk Desa Margamukti) melalui dashboard pemantauan terpusat real-time.',
        photoUrl: '/src/assets/images/berita_pbb_digital_1798724192467.jpg',
        receivedDate: '2026-10-12',
        isPublished: true,
      },
      {
        categoryId: catBySlug.get('kesehatan-stunting')!,
        title: 'Apresiasi Konvergensi Penurunan Stunting Tercepat',
        year: 2025,
        level: 'Kabupaten',
        issuer: 'TPPS Kabupaten Sumedang',
        description: 'Keberhasilan kolaborasi kader KPM, Posyandu, dan Seksi Kesra dalam meningkatkan cakupan penimbangan balita dan menurunkan prevalensi stunting.',
        photoUrl: '/src/assets/images/berita_posyandu_1798724192914.jpg',
        receivedDate: '2025-11-28',
        isPublished: true,
      },
      {
        categoryId: catBySlug.get('ekonomi-pbb')!,
        title: 'Penghargaan Realisasi PBB-P2 Tertinggi & Pembinaan UMKM',
        year: 2026,
        level: 'Kabupaten',
        issuer: 'Bappenda Kabupaten Sumedang',
        description: 'Capaian pelunasan PBB-P2 melampaui 94% sebelum jatuh tempo serta fasilitasi NIB dan sertifikasi halal bagi pelaku UMKM desa.',
        photoUrl: '/src/assets/images/umkm_tahu_sumedang_1798732059991.jpg',
        receivedDate: '2026-09-20',
        isPublished: true,
      },
    ]);
  }

  // 13. Seed SPPD Budget Codes (Permendagri 77/2020 / Kepmendagri 900.1.15.5)
  const [{ value: bcCount }] = await db.select({ value: count() }).from(budgetCodes);
  if (Number(bcCount) === 0) {
    await db.insert(budgetCodes).values([
      {
        code: '5.1.02.04.01.0001',
        name: 'Belanja Perjalanan Dinas Biasa (Luar Daerah)',
        category: 'Luar Daerah',
        fiscalYear: 2027,
        annualBudget: 120_000_000,
        description: 'Perjalanan dinas luar kabupaten/provinsi untuk koordinasi, rakor, dan konsultasi.',
        isActive: true,
      },
      {
        code: '5.1.02.04.01.0002',
        name: 'Belanja Perjalanan Dinas Tetap',
        category: 'Dalam Negeri',
        fiscalYear: 2027,
        annualBudget: 35_000_000,
        description: 'Pelaksanaan tugas rutin wilayah kerja kecamatan.',
        isActive: true,
      },
      {
        code: '5.1.02.04.01.0003',
        name: 'Belanja Perjalanan Dinas Dalam Kota',
        category: 'Dalam Kota',
        fiscalYear: 2027,
        annualBudget: 65_000_000,
        description: 'Kunjungan kerja/monitoring ke desa, kelurahan, dan OPD Kabupaten Sumedang.',
        isActive: true,
      },
      {
        code: '5.1.02.04.01.0004',
        name: 'Belanja Perjalanan Dinas Paket Meeting Dalam Kota',
        category: 'Paket Meeting',
        fiscalYear: 2027,
        annualBudget: 25_000_000,
        description: 'Rapat kerja atau bimtek berpaket di dalam kabupaten.',
        isActive: true,
      },
      {
        code: '5.1.02.04.01.0005',
        name: 'Belanja Perjalanan Dinas Paket Meeting Luar Kota',
        category: 'Paket Meeting',
        fiscalYear: 2027,
        annualBudget: 40_000_000,
        description: 'Rakor/diklat teknis yang dilaksanakan di luar daerah.',
        isActive: true,
      },
    ]);
  }

  // 14. Seed SPPD Settings (Perpres No. 72 Tahun 2025 SHSR Jawa Barat & Permendagri 1/2023)
  const [{ value: ssCount }] = await db.select({ value: count() }).from(sppdSettings);
  if (Number(ssCount) === 0) {
    await db.insert(sppdSettings).values({
      regulationTitle: 'Perpres No. 72 Tahun 2025 (SHSR) jo. Permendagri No. 1 Tahun 2023',
      legalBasisText:
        '1. Peraturan Presiden Nomor 72 Tahun 2025 tentang Standar Harga Satuan Regional;\n2. Peraturan Menteri Dalam Negeri Nomor 1 Tahun 2023 tentang Tata Naskah Dinas di Lingkungan Pemerintah Daerah;\n3. Peraturan Menteri Dalam Negeri Nomor 77 Tahun 2020 tentang Pedoman Teknis Pengelolaan Keuangan Daerah;\n4. Peraturan Bupati Sumedang tentang Standar Biaya Umum dan Perjalanan Dinas.',
      roadFactor: 1.3,
      fuelRatePerKm: 2500,
      dailyAllowanceInRegion: 170000,
      dailyAllowanceOutRegion: 430000,
      lodgingCap: 650000,
      representationCap: 150000,
      defaultOriginName: 'Kantor Kecamatan Sumedang Utara',
      treasurerName: 'Rina Rahmawati, S.E.',
      treasurerNip: '19860412 201101 2 008',
    });
  }

  // 15. Seed sample SPPD trips linked to districtOfficials & budgetCodes
  const [{ value: sppdCount }] = await db.select({ value: count() }).from(sppdMaster);
  if (Number(sppdCount) === 0) {
    const allOfficials = await db.select().from(districtOfficials).orderBy(districtOfficials.sortOrder);
    const allBudgetCodes = await db.select().from(budgetCodes);
    const bcByCode = new Map(allBudgetCodes.map((b) => [b.code, b.id]));
    const camat = allOfficials[0];
    const sekmat = allOfficials[1] ?? camat;
    const kasi1 = allOfficials[2] ?? camat;
    const kasi2 = allOfficials[3] ?? sekmat;

    if (camat) {
      const sampleTrips = [
        {
          noSuratTugas: '000.1.2.3/014/ST/Kec.SU/2027',
          noSppd: '000.1.2.3/014/SPPD/Kec.SU/2027',
          pejabatUtamaId: camat.id,
          tingkatBiaya: 'Tingkat B',
          maksudPerjalanan: 'Menghadiri Rapat Koordinasi Evaluasi Kinerja Kecamatan & Integrasi Data Desa Tingkat Provinsi Jawa Barat.',
          alatAngkut: 'Kendaraan Dinas Roda 4',
          lokasiBerangkat: 'Kantor Kecamatan Sumedang Utara',
          originLat: -6.8355,
          originLng: 107.9255,
          lokasiTujuanNama: 'Gedung Sate, Kota Bandung',
          tujuanLat: -6.9025,
          tujuanLng: 107.6188,
          jarakLurusKm: 34.7,
          estimasiJarakKm: 45.1,
          tglBerangkat: '2026-12-08',
          tglKembali: '2026-12-09',
          lamaHari: 2,
          budgetCodeId: bcByCode.get('5.1.02.04.01.0001') ?? null,
          kodeRekeningApbdes: '5.1.02.04.01.0001',
          keteranganLain: 'Membawa laporan capaian kinerja triwulan IV.',
          issuedDate: '2026-12-05',
          statusSppd: 'Selesai',
          followers: [sekmat.id],
          costs: [
            { jenisBiaya: 'Uang Harian', uraian: 'Uang Harian Luar Daerah (Camat & Sekmat)', satuan: 'OH', volume: 4, hargaSatuan: 430000, subtotal: 1720000 },
            { jenisBiaya: 'Transport', uraian: 'BBM PP Sumedang Utara – Bandung (±90 km)', satuan: 'PP', volume: 1, hargaSatuan: 225000, subtotal: 225000 },
            { jenisBiaya: 'Penginapan', uraian: 'Hotel 1 malam (2 kamar)', satuan: 'Malam', volume: 2, hargaSatuan: 600000, subtotal: 1200000 },
            { jenisBiaya: 'Uang Representasi', uraian: 'Uang Representasi Camat', satuan: 'OH', volume: 2, hargaSatuan: 150000, subtotal: 300000 },
          ],
          report: {
            ringkasanHasil: 'Rakor menghasilkan standar interoperabilitas portal desa-kecamatan tahun 2027 dan evaluasi capaian PBB.',
            saranTindakLanjut: 'Menyelenggarakan sosialisasi teknis ke 8 operator desa pada pekan kedua Januari 2027.',
            fotoDokumentasi: '/src/assets/images/berita_musrenbang_1798724192898.jpg',
            tglLapor: '2026-12-11',
          },
        },
        {
          noSuratTugas: '000.1.2.3/018/ST/Kec.SU/2027',
          noSppd: '000.1.2.3/018/SPPD/Kec.SU/2027',
          pejabatUtamaId: kasi1.id,
          tingkatBiaya: 'Tingkat C',
          maksudPerjalanan: 'Monitoring Administrasi Desa, Validasi Data Kependudukan, dan Realisasi PBB-P2 di Desa Margamukti.',
          alatAngkut: 'Kendaraan Dinas Roda 2',
          lokasiBerangkat: 'Kantor Kecamatan Sumedang Utara',
          originLat: -6.8355,
          originLng: 107.9255,
          lokasiTujuanNama: 'Kantor Desa Margamukti',
          tujuanLat: -6.8215,
          tujuanLng: 107.9345,
          jarakLurusKm: 1.8,
          estimasiJarakKm: 2.3,
          tglBerangkat: '2026-12-18',
          tglKembali: '2026-12-18',
          lamaHari: 1,
          budgetCodeId: bcByCode.get('5.1.02.04.01.0003') ?? null,
          kodeRekeningApbdes: '5.1.02.04.01.0003',
          keteranganLain: 'Verifikasi lapangan akhir tahun.',
          issuedDate: '2026-12-16',
          statusSppd: 'Disetujui',
          followers: [],
          costs: [
            { jenisBiaya: 'Uang Harian', uraian: 'Uang Harian Dalam Kota', satuan: 'OH', volume: 1, hargaSatuan: 170000, subtotal: 170000 },
            { jenisBiaya: 'Transport', uraian: 'BBM Lokal PP', satuan: 'PP', volume: 1, hargaSatuan: 25000, subtotal: 25000 },
          ],
          report: null,
        },
        {
          noSuratTugas: '000.1.2.3/021/ST/Kec.SU/2027',
          noSppd: '000.1.2.3/021/SPPD/Kec.SU/2027',
          pejabatUtamaId: kasi2.id,
          tingkatBiaya: 'Tingkat C',
          maksudPerjalanan: 'Koordinasi Percepatan Penurunan Stunting dan Integrasi Posyandu dengan Bappeda/Dinkes di Pusat Pemerintahan Kabupaten Sumedang.',
          alatAngkut: 'Kendaraan Dinas Roda 4',
          lokasiBerangkat: 'Kantor Kecamatan Sumedang Utara',
          originLat: -6.8355,
          originLng: 107.9255,
          lokasiTujuanNama: 'PPS Kabupaten Sumedang',
          tujuanLat: -6.8602,
          tujuanLng: 107.9182,
          jarakLurusKm: 2.9,
          estimasiJarakKm: 3.8,
          tglBerangkat: '2026-12-22',
          tglKembali: '2026-12-22',
          lamaHari: 1,
          budgetCodeId: bcByCode.get('5.1.02.04.01.0003') ?? null,
          kodeRekeningApbdes: '5.1.02.04.01.0003',
          keteranganLain: 'Rapat teknis TPPS.',
          issuedDate: '2026-12-19',
          statusSppd: 'Selesai',
          followers: [],
          costs: [
            { jenisBiaya: 'Uang Harian', uraian: 'Uang Harian Dalam Kota', satuan: 'OH', volume: 1, hargaSatuan: 170000, subtotal: 170000 },
            { jenisBiaya: 'Transport', uraian: 'Transport Dalam Kota PP', satuan: 'PP', volume: 1, hargaSatuan: 50000, subtotal: 50000 },
          ],
          report: {
            ringkasanHasil: 'Data rekapitulasi balita 8 desa telah disinkronkan dengan sistem TPPS Kabupaten Sumedang.',
            saranTindakLanjut: 'Prioritaskan pendampingan PMT pada 2 lokus Posyandu bulan depan.',
            fotoDokumentasi: '/src/assets/images/berita_posyandu_1798724192914.jpg',
            tglLapor: '2026-12-23',
          },
        },
        {
          noSuratTugas: '000.1.2.3/002/ST/Kec.SU/2027',
          noSppd: '000.1.2.3/002/SPPD/Kec.SU/2027',
          pejabatUtamaId: sekmat.id,
          tingkatBiaya: 'Tingkat C',
          maksudPerjalanan: 'Konsultasi Penyusunan Standar Pelayanan Publik dan Tata Naskah Dinas ke Bakorwil / Pemkab Garut.',
          alatAngkut: 'Kendaraan Dinas Roda 4',
          lokasiBerangkat: 'Kantor Kecamatan Sumedang Utara',
          originLat: -6.8355,
          originLng: 107.9255,
          lokasiTujuanNama: 'Sekretariat Daerah Kab. Garut',
          tujuanLat: -7.2162,
          tujuanLng: 107.9012,
          jarakLurusKm: 42.4,
          estimasiJarakKm: 55.1,
          tglBerangkat: '2027-01-06',
          tglKembali: '2027-01-06',
          lamaHari: 1,
          budgetCodeId: bcByCode.get('5.1.02.04.01.0001') ?? null,
          kodeRekeningApbdes: '5.1.02.04.01.0001',
          keteranganLain: 'Studi tiru pelayanan digital.',
          issuedDate: '2027-01-01',
          statusSppd: 'Draft',
          followers: [kasi1.id],
          costs: [
            { jenisBiaya: 'Uang Harian', uraian: 'Uang Harian Luar Daerah (2 orang)', satuan: 'OH', volume: 2, hargaSatuan: 430000, subtotal: 860000 },
            { jenisBiaya: 'Transport', uraian: 'BBM PP Sumedang – Garut (±110 km)', satuan: 'PP', volume: 1, hargaSatuan: 275000, subtotal: 275000 },
          ],
          report: null,
        },
        {
          noSuratTugas: '000.1.2.3/005/ST/Kec.SU/2027',
          noSppd: '000.1.2.3/005/SPPD/Kec.SU/2027',
          pejabatUtamaId: camat.id,
          tingkatBiaya: 'Tingkat B',
          maksudPerjalanan: 'Rapat Kerja Regional Koperasi Desa Merah Putih & Ketahanan Pangan Wilayah Ciayumajakuning.',
          alatAngkut: 'Kendaraan Dinas Roda 4',
          lokasiBerangkat: 'Kantor Kecamatan Sumedang Utara',
          originLat: -6.8355,
          originLng: 107.9255,
          lokasiTujuanNama: 'Kantor Bakorwil Cirebon',
          tujuanLat: -6.7063,
          tujuanLng: 108.557,
          jarakLurusKm: 71.2,
          estimasiJarakKm: 92.6,
          tglBerangkat: '2027-01-12',
          tglKembali: '2027-01-13',
          lamaHari: 2,
          budgetCodeId: bcByCode.get('5.1.02.04.01.0005') ?? null,
          kodeRekeningApbdes: '5.1.02.04.01.0005',
          keteranganLain: 'Mengundang koordinator KDMP.',
          issuedDate: '2027-01-01',
          statusSppd: 'Disetujui',
          followers: [],
          costs: [
            { jenisBiaya: 'Uang Harian', uraian: 'Uang Harian Paket Meeting Luar Kota', satuan: 'OH', volume: 2, hargaSatuan: 430000, subtotal: 860000 },
            { jenisBiaya: 'Transport', uraian: 'BBM Tol Cisumdawu/Cipali PP', satuan: 'PP', volume: 1, hargaSatuan: 465000, subtotal: 465000 },
            { jenisBiaya: 'Penginapan', uraian: 'Hotel 1 malam', satuan: 'Malam', volume: 1, hargaSatuan: 650000, subtotal: 650000 },
          ],
          report: null,
        },
      ];

      for (const trip of sampleTrips) {
        const [inserted] = await db
          .insert(sppdMaster)
          .values({
            noSuratTugas: trip.noSuratTugas,
            noSppd: trip.noSppd,
            pejabatUtamaId: trip.pejabatUtamaId,
            tingkatBiaya: trip.tingkatBiaya,
            maksudPerjalanan: trip.maksudPerjalanan,
            alatAngkut: trip.alatAngkut,
            lokasiBerangkat: trip.lokasiBerangkat,
            originLat: trip.originLat,
            originLng: trip.originLng,
            lokasiTujuanNama: trip.lokasiTujuanNama,
            tujuanLat: trip.tujuanLat,
            tujuanLng: trip.tujuanLng,
            jarakLurusKm: trip.jarakLurusKm,
            estimasiJarakKm: trip.estimasiJarakKm,
            tglBerangkat: trip.tglBerangkat,
            tglKembali: trip.tglKembali,
            lamaHari: trip.lamaHari,
            budgetCodeId: trip.budgetCodeId,
            kodeRekeningApbdes: trip.kodeRekeningApbdes,
            keteranganLain: trip.keteranganLain,
            issuedDate: trip.issuedDate,
            statusSppd: trip.statusSppd,
          })
          .returning();

        for (const fid of trip.followers) {
          if (fid !== trip.pejabatUtamaId) {
            await db.insert(sppdPengikut).values({
              sppdId: inserted.id,
              pejabatId: fid,
              keterangan: 'Pendamping Tugas',
            });
          }
        }
        if (trip.costs.length > 0) {
          await db.insert(sppdBiaya).values(
            trip.costs.map((c) => ({ ...c, sppdId: inserted.id, buktiFile: '' })),
          );
        }
        if (trip.report) {
          await db.insert(sppdLaporan).values({ ...trip.report, sppdId: inserted.id });
        }
      }
    }
  }

  // 16. Seed DPA-SKPD Murni 2026 & DPPA Perubahan 2026 (Permendagri 90/2019 / SIPD RI)
  const [{ total: existingDpaCount }] = await db.select({ total: count() }).from(dpaDokumen);
  if (Number(existingDpaCount) === 0) {
    const officialsAll = await db.select().from(districtOfficials);
    const camatOff = officialsAll.find((o) => o.roleKey === 'camat') ?? officialsAll[0];
    const sekmatOff = officialsAll.find((o) => o.roleKey === 'sekmat') ?? officialsAll[1] ?? officialsAll[0];
    const kasiPem = officialsAll.find((o) => o.roleKey === 'kasi_pem') ?? sekmatOff;
    const kasiKesra = officialsAll.find((o) => o.roleKey === 'kasi_kesra') ?? sekmatOff;
    const kasiTrantib = officialsAll.find((o) => o.roleKey === 'kasi_trantib') ?? sekmatOff;

    const [murniDoc] = await db
      .insert(dpaDokumen)
      .values({
        tahunAnggaran: 2026,
        nomorDpa: 'DPA/A.1/7.01.0.00.0.00.01.0000/001/2026',
        jenisDpa: 'DPA Murni',
        kodeUrusan: '7',
        namaUrusan: 'UNSUR KEWILAYAHAN',
        kodeBidang: '7.01',
        namaBidang: 'KECAMATAN',
        kodeOrganisasi: '7.01.0.00.0.00.01.0000',
        namaOrganisasi: 'Kecamatan Sumedang Utara',
        namaCamatPa: camatOff?.fullName ?? 'Drs. H. Asep Suryana, M.Si.',
        nipCamat: camatOff?.nip ?? '19700814 199503 1 004',
        namaPpkSkpd: sekmatOff?.fullName ?? 'Deden Kurniawan, S.IP., M.M.',
        nipPpkSkpd: sekmatOff?.nip ?? '19780311 200312 1 006',
        namaBendahara: 'Rina Rahmawati, S.E.',
        nipBendahara: '19860412 201101 2 008',
        namaPpkdBud: 'Kepala BKAD Kab. Sumedang',
        nipPpkdBud: '19740518 199803 1 004',
        tanggalPengesahan: '2026-01-05',
        statusPublikasi: 'Terpublikasi',
        hideUnitPrice: true,
        publicDisplayMode: 'detail_no_price',
        catatanPpid: 'Dokumen DPA Murni Tahun Anggaran 2026 telah ditetapkan. Sesuai kebijakan PPID Pembantu, rincian harga satuan disamarkan dan dapat dimintakan melalui permohonan informasi resmi.',
      })
      .returning();

    const [perubahanDoc] = await db
      .insert(dpaDokumen)
      .values({
        tahunAnggaran: 2026,
        nomorDpa: 'DPPA/A.1/7.01.0.00.0.00.01.0000/002/2026',
        jenisDpa: 'DPPA Perubahan',
        kodeUrusan: '7',
        namaUrusan: 'UNSUR KEWILAYAHAN',
        kodeBidang: '7.01',
        namaBidang: 'KECAMATAN',
        kodeOrganisasi: '7.01.0.00.0.00.01.0000',
        namaOrganisasi: 'Kecamatan Sumedang Utara',
        namaCamatPa: camatOff?.fullName ?? 'Drs. H. Asep Suryana, M.Si.',
        nipCamat: camatOff?.nip ?? '19700814 199503 1 004',
        namaPpkSkpd: sekmatOff?.fullName ?? 'Deden Kurniawan, S.IP., M.M.',
        nipPpkSkpd: sekmatOff?.nip ?? '19780311 200312 1 006',
        namaBendahara: 'Rina Rahmawati, S.E.',
        nipBendahara: '19860412 201101 2 008',
        namaPpkdBud: 'Kepala BKAD Kab. Sumedang',
        nipPpkdBud: '19740518 199803 1 004',
        tanggalPengesahan: '2026-09-18',
        statusPublikasi: 'Terpublikasi',
        hideUnitPrice: true,
        publicDisplayMode: 'detail_no_price',
        catatanPpid: 'Dokumen Pergeseran/Perubahan Anggaran (DPPA) TA 2026 dipublikasikan secara berkala sesuai UU No. 14 Tahun 2008 tentang Keterbukaan Informasi Publik.',
      })
      .returning();

    type SeedRincian = {
      kodeRekening: string;
      uraianBelanja: string;
      koefisienVolume: number;
      satuan: string;
      hargaSatuan: number;
      ppn: number;
      paguMurni: number;
      paguPerubahan: number;
      rTw: [number, number, number, number];
      realTw: [number, number, number, number];
    };

    type SeedSub = {
      kodeProgram: string;
      namaProgram: string;
      kodeKegiatan: string;
      namaKegiatan: string;
      kodeSubKegiatan: string;
      namaSubKegiatan: string;
      indikatorKinerja: string;
      targetKinerja: string;
      satuan: string;
      lokasiKegiatan: string;
      sumberDana: string;
      pptkId: number | null;
      items: SeedRincian[];
    };

    const seedSubs: SeedSub[] = [
      {
        kodeProgram: '7.01.01',
        namaProgram: 'PROGRAM PENUNJANG URUSAN PEMERINTAHAN DAERAH KABUPATEN/KOTA',
        kodeKegiatan: '7.01.01.2.02',
        namaKegiatan: 'Administrasi Keuangan Perangkat Daerah',
        kodeSubKegiatan: '7.01.01.2.02.0001',
        namaSubKegiatan: 'Penyediaan Gaji dan Tunjangan ASN',
        indikatorKinerja: 'Jumlah Orang yang Menerima Gaji dan Tunjangan ASN',
        targetKinerja: '28',
        satuan: 'Orang/Bulan',
        lokasiKegiatan: 'Kantor Kecamatan Sumedang Utara',
        sumberDana: 'Dana Transfer Umum - DAU',
        pptkId: sekmatOff?.id ?? null,
        items: [
          {
            kodeRekening: '5.1.01.01.01.0001',
            uraianBelanja: 'Belanja Gaji Pokok PNS Kecamatan',
            koefisienVolume: 12,
            satuan: 'Bulan',
            hargaSatuan: 132_000_000,
            ppn: 0,
            paguMurni: 1_584_000_000,
            paguPerubahan: 1_620_000_000,
            rTw: [405_000_000, 405_000_000, 405_000_000, 405_000_000],
            realTw: [396_000_000, 401_500_000, 404_000_000, 398_200_000],
          },
          {
            kodeRekening: '5.1.01.02.01.0001',
            uraianBelanja: 'Tambahan Penghasilan ASN Berdasarkan Beban Kerja',
            koefisienVolume: 12,
            satuan: 'Bulan',
            hargaSatuan: 48_500_000,
            ppn: 0,
            paguMurni: 582_000_000,
            paguPerubahan: 600_000_000,
            rTw: [150_000_000, 150_000_000, 150_000_000, 150_000_000],
            realTw: [144_000_000, 148_500_000, 149_000_000, 142_800_000],
          },
        ],
      },
      {
        kodeProgram: '7.01.01',
        namaProgram: 'PROGRAM PENUNJANG URUSAN PEMERINTAHAN DAERAH KABUPATEN/KOTA',
        kodeKegiatan: '7.01.01.2.06',
        namaKegiatan: 'Administrasi Umum Perangkat Daerah',
        kodeSubKegiatan: '7.01.01.2.06.0004',
        namaSubKegiatan: 'Penyediaan Bahan Logistik Kantor',
        indikatorKinerja: 'Jumlah Paket Bahan Logistik Kantor yang Disediakan',
        targetKinerja: '12',
        satuan: 'Paket',
        lokasiKegiatan: 'Kantor Kecamatan Sumedang Utara',
        sumberDana: 'Pendapatan Asli Daerah (PAD)',
        pptkId: sekmatOff?.id ?? null,
        items: [
          {
            kodeRekening: '5.1.02.01.01.0024',
            uraianBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor - Alat Tulis Kantor (ATK)',
            koefisienVolume: 12,
            satuan: 'Paket',
            hargaSatuan: 3_500_000,
            ppn: 11,
            paguMurni: 46_620_000,
            paguPerubahan: 52_000_000,
            rTw: [13_000_000, 13_000_000, 13_000_000, 13_000_000],
            realTw: [11_800_000, 12_400_000, 13_100_000, 12_250_000],
          },
          {
            kodeRekening: '5.1.02.01.01.0052',
            uraianBelanja: 'Belanja Makanan dan Minuman Rapat Koordinasi Rutin',
            koefisienVolume: 480,
            satuan: 'Kotak',
            hargaSatuan: 35_000,
            ppn: 0,
            paguMurni: 16_800_000,
            paguPerubahan: 19_500_000,
            rTw: [4_500_000, 5_000_000, 5_000_000, 5_000_000],
            realTw: [4_200_000, 4_850_000, 4_750_000, 4_350_000],
          },
        ],
      },
      {
        kodeProgram: '7.01.01',
        namaProgram: 'PROGRAM PENUNJANG URUSAN PEMERINTAHAN DAERAH KABUPATEN/KOTA',
        kodeKegiatan: '7.01.01.2.06',
        namaKegiatan: 'Administrasi Umum Perangkat Daerah',
        kodeSubKegiatan: '7.01.01.2.06.0009',
        namaSubKegiatan: 'Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD',
        indikatorKinerja: 'Jumlah Laporan Penyelenggaraan Rapat Koordinasi dan Konsultasi',
        targetKinerja: '12',
        satuan: 'Laporan',
        lokasiKegiatan: 'Kecamatan & Luar Daerah',
        sumberDana: 'Dana Transfer Umum - DAU',
        pptkId: sekmatOff?.id ?? null,
        items: [
          {
            kodeRekening: '5.1.02.04.01.0001',
            uraianBelanja: 'Belanja Perjalanan Dinas Biasa',
            koefisienVolume: 20,
            satuan: 'OH',
            hargaSatuan: 1_250_000,
            ppn: 0,
            paguMurni: 25_000_000,
            paguPerubahan: 30_000_000,
            rTw: [7_500_000, 7_500_000, 7_500_000, 7_500_000],
            realTw: [6_400_000, 7_200_000, 5_900_000, 4_100_000],
          },
          {
            kodeRekening: '5.1.02.04.01.0003',
            uraianBelanja: 'Belanja Perjalanan Dinas Dalam Kota',
            koefisienVolume: 60,
            satuan: 'OH',
            hargaSatuan: 250_000,
            ppn: 0,
            paguMurni: 15_000_000,
            paguPerubahan: 18_000_000,
            rTw: [4_500_000, 4_500_000, 4_500_000, 4_500_000],
            realTw: [3_800_000, 4_150_000, 3_650_000, 2_900_000],
          },
        ],
      },
      {
        kodeProgram: '7.01.01',
        namaProgram: 'PROGRAM PENUNJANG URUSAN PEMERINTAHAN DAERAH KABUPATEN/KOTA',
        kodeKegiatan: '7.01.01.2.07',
        namaKegiatan: 'Pengadaan Barang Milik Daerah Penunjang Urusan Pemerintah Daerah',
        kodeSubKegiatan: '7.01.01.2.07.0006',
        namaSubKegiatan: 'Pengadaan Peralatan dan Mesin Lainnya',
        indikatorKinerja: 'Jumlah Unit Peralatan Pelayanan Digital Kecamatan yang Disediakan',
        targetKinerja: '6',
        satuan: 'Unit',
        lokasiKegiatan: 'Loket PATEN Kecamatan',
        sumberDana: 'Dana Bagi Hasil (DBH)',
        pptkId: sekmatOff?.id ?? null,
        items: [
          {
            kodeRekening: '5.2.02.10.01.0002',
            uraianBelanja: 'Belanja Modal Personal Computer / Perangkat Loket PATEN & Layar Antrean',
            koefisienVolume: 6,
            satuan: 'Unit',
            hargaSatuan: 14_500_000,
            ppn: 11,
            paguMurni: 96_570_000,
            paguPerubahan: 112_000_000,
            rTw: [0, 62_000_000, 50_000_000, 0],
            realTw: [0, 58_400_000, 48_900_000, 0],
          },
        ],
      },
      {
        kodeProgram: '7.01.02',
        namaProgram: 'PROGRAM PENYELENGGARAAN PEMERINTAHAN DAN PELAYANAN PUBLIK',
        kodeKegiatan: '7.01.02.2.04',
        namaKegiatan: 'Pelaksanaan Urusan Pemerintahan yang Dilimpahkan kepada Camat',
        kodeSubKegiatan: '7.01.02.2.04.0002',
        namaSubKegiatan: 'Pelaksanaan Urusan Pemerintahan yang Terkait dengan Nonperizinan',
        indikatorKinerja: 'Jumlah Dokumen Layanan Nonperizinan PATEN yang Diterbitkan',
        targetKinerja: '4500',
        satuan: 'Dokumen',
        lokasiKegiatan: 'Kecamatan Sumedang Utara',
        sumberDana: 'Dana Transfer Umum - DAU',
        pptkId: kasiPem?.id ?? null,
        items: [
          {
            kodeRekening: '5.1.02.02.01.0063',
            uraianBelanja: 'Belanja Kawat/Faksimili/Internet/TV Berlangganan Pelayanan Terpadu',
            koefisienVolume: 12,
            satuan: 'Bulan',
            hargaSatuan: 2_200_000,
            ppn: 11,
            paguMurni: 29_304_000,
            paguPerubahan: 32_000_000,
            rTw: [8_000_000, 8_000_000, 8_000_000, 8_000_000],
            realTw: [7_200_000, 7_600_000, 7_850_000, 7_450_000],
          },
          {
            kodeRekening: '5.1.02.01.01.0026',
            uraianBelanja: 'Belanja Bahan Cetak Formulir, Register & Blanko SKM',
            koefisienVolume: 1,
            satuan: 'Tahun',
            hargaSatuan: 24_000_000,
            ppn: 11,
            paguMurni: 26_640_000,
            paguPerubahan: 28_500_000,
            rTw: [7_000_000, 7_500_000, 7_000_000, 7_000_000],
            realTw: [6_100_000, 7_150_000, 6_800_000, 6_200_000],
          },
        ],
      },
      {
        kodeProgram: '7.01.03',
        namaProgram: 'PROGRAM PEMBERDAYAAN MASYARAKAT DESA DAN KELURAHAN',
        kodeKegiatan: '7.01.03.2.01',
        namaKegiatan: 'Koordinasi Kegiatan Pemberdayaan Desa',
        kodeSubKegiatan: '7.01.03.2.01.0002',
        namaSubKegiatan: 'Peningkatan Efektivitas Kegiatan Pemberdayaan Masyarakat di Wilayah Kecamatan',
        indikatorKinerja: 'Jumlah Desa/Kelurahan dan Pokja PKK/Posyandu Terbina',
        targetKinerja: '8',
        satuan: 'Desa/Kel',
        lokasiKegiatan: '8 Desa Wilayah Kecamatan',
        sumberDana: 'Dana Transfer Umum - DAU',
        pptkId: kasiKesra?.id ?? null,
        items: [
          {
            kodeRekening: '5.1.02.02.01.0003',
            uraianBelanja: 'Honorarium Narasumber Pelatihan Kader Posyandu & Percepatan Penurunan Stunting',
            koefisienVolume: 16,
            satuan: 'OJ',
            hargaSatuan: 900_000,
            ppn: 0,
            paguMurni: 14_400_000,
            paguPerubahan: 21_600_000,
            rTw: [5_400_000, 5_400_000, 5_400_000, 5_400_000],
            realTw: [4_500_000, 5_400_000, 5_400_000, 4_500_000],
          },
          {
            kodeRekening: '5.1.02.04.01.0004',
            uraianBelanja: 'Belanja Perjalanan Dinas Paket Meeting Dalam Kota (Rakor Pemberdayaan & UMKM)',
            koefisienVolume: 1,
            satuan: 'Kegiatan',
            hargaSatuan: 24_000_000,
            ppn: 0,
            paguMurni: 24_000_000,
            paguPerubahan: 28_000_000,
            rTw: [0, 14_000_000, 14_000_000, 0],
            realTw: [0, 12_800_000, 11_900_000, 0],
          },
        ],
      },
      {
        kodeProgram: '7.01.04',
        namaProgram: 'PROGRAM KOORDINASI KETENTRAMAN DAN KETERTIBAN UMUM',
        kodeKegiatan: '7.01.04.2.01',
        namaKegiatan: 'Koordinasi Upaya Penyelenggaraan Ketenteraman dan Ketertiban Umum',
        kodeSubKegiatan: '7.01.04.2.01.0001',
        namaSubKegiatan: 'Sinergitas dengan Kepolisian Negara RI, TNI, dan Instansi Vertikal',
        indikatorKinerja: 'Jumlah Kegiatan Patroli dan Koordinasi Trantibum Terpadu',
        targetKinerja: '24',
        satuan: 'Kegiatan',
        lokasiKegiatan: 'Wilayah Kecamatan Sumedang Utara',
        sumberDana: 'Pendapatan Asli Daerah (PAD)',
        pptkId: kasiTrantib?.id ?? null,
        items: [
          {
            kodeRekening: '5.1.02.01.01.0004',
            uraianBelanja: 'Belanja Bahan Bakar Minyak (BBM) Operasional Patroli Trantibum',
            koefisienVolume: 1800,
            satuan: 'Liter',
            hargaSatuan: 13_500,
            ppn: 0,
            paguMurni: 24_300_000,
            paguPerubahan: 26_500_000,
            rTw: [6_500_000, 6_500_000, 6_500_000, 7_000_000],
            realTw: [6_100_000, 6_350_000, 6_400_000, 5_900_000],
          },
          {
            kodeRekening: '5.2.02.05.02.0004',
            uraianBelanja: 'Belanja Modal Peralatan Komunikasi Handy Talky (HT) Linmas & Trantib',
            koefisienVolume: 8,
            satuan: 'Unit',
            hargaSatuan: 2_800_000,
            ppn: 11,
            paguMurni: 24_864_000,
            paguPerubahan: 29_000_000,
            rTw: [0, 0, 29_000_000, 0],
            realTw: [0, 0, 27_600_000, 0],
          },
        ],
      },
    ];

    // Insert for DPA Murni (paguPerubahan = 0, partial early-year realization)
    for (let i = 0; i < seedSubs.length; i++) {
      const s = seedSubs[i];
      const [subRow] = await db
        .insert(dpaSubKegiatan)
        .values({
          dpaId: murniDoc.id,
          kodeProgram: s.kodeProgram,
          namaProgram: s.namaProgram,
          kodeKegiatan: s.kodeKegiatan,
          namaKegiatan: s.namaKegiatan,
          kodeSubKegiatan: s.kodeSubKegiatan,
          namaSubKegiatan: s.namaSubKegiatan,
          indikatorKinerja: s.indikatorKinerja,
          targetKinerja: s.targetKinerja,
          satuan: s.satuan,
          lokasiKegiatan: s.lokasiKegiatan,
          sumberDana: s.sumberDana,
          pptkId: s.pptkId,
          sortOrder: i + 1,
        })
        .returning();

      await db.insert(dpaRincianBelanja).values(
        s.items.map((it) => ({
          subKegiatanId: subRow.id,
          kodeRekening: it.kodeRekening,
          uraianBelanja: it.uraianBelanja,
          koefisienVolume: it.koefisienVolume,
          satuan: it.satuan,
          hargaSatuan: it.hargaSatuan,
          ppn: it.ppn,
          paguMurni: it.paguMurni,
          paguPerubahan: 0,
          rencanaTw1: Math.round(it.paguMurni * 0.25),
          rencanaTw2: Math.round(it.paguMurni * 0.25),
          rencanaTw3: Math.round(it.paguMurni * 0.25),
          rencanaTw4: it.paguMurni - Math.round(it.paguMurni * 0.25) * 3,
          realisasiTw1: it.realTw[0],
          realisasiTw2: it.realTw[1],
          realisasiTw3: 0,
          realisasiTw4: 0,
          isExcludedPpid: false,
        })),
      );
    }

    // Insert for DPPA Perubahan (full paguPerubahan + TW1-TW4 realization) and link SPPD travel accounts
    const existingBudgetCodes = await db.select().from(budgetCodes);
    const bcByCode = new Map(existingBudgetCodes.map((b) => [b.code, b]));

    for (let i = 0; i < seedSubs.length; i++) {
      const s = seedSubs[i];
      const [subRow] = await db
        .insert(dpaSubKegiatan)
        .values({
          dpaId: perubahanDoc.id,
          kodeProgram: s.kodeProgram,
          namaProgram: s.namaProgram,
          kodeKegiatan: s.kodeKegiatan,
          namaKegiatan: s.namaKegiatan,
          kodeSubKegiatan: s.kodeSubKegiatan,
          namaSubKegiatan: s.namaSubKegiatan,
          indikatorKinerja: s.indikatorKinerja,
          targetKinerja: s.targetKinerja,
          satuan: s.satuan,
          lokasiKegiatan: s.lokasiKegiatan,
          sumberDana: s.sumberDana,
          pptkId: s.pptkId,
          sortOrder: i + 1,
        })
        .returning();

      const insertedItems = await db
        .insert(dpaRincianBelanja)
        .values(
          s.items.map((it) => ({
            subKegiatanId: subRow.id,
            kodeRekening: it.kodeRekening,
            uraianBelanja: it.uraianBelanja,
            koefisienVolume: it.koefisienVolume,
            satuan: it.satuan,
            hargaSatuan: it.hargaSatuan,
            ppn: it.ppn,
            paguMurni: it.paguMurni,
            paguPerubahan: it.paguPerubahan,
            rencanaTw1: it.rTw[0],
            rencanaTw2: it.rTw[1],
            rencanaTw3: it.rTw[2],
            rencanaTw4: it.rTw[3],
            realisasiTw1: it.realTw[0],
            realisasiTw2: it.realTw[1],
            realisasiTw3: it.realTw[2],
            realisasiTw4: it.realTw[3],
            isExcludedPpid: false,
          })),
        )
        .returning();

      // Sync travel expense accounts (5.1.02.04.01.*) with Manajemen SPPD budget_codes
      for (const rinc of insertedItems) {
        if (rinc.kodeRekening.startsWith('5.1.02.04.01')) {
          const matchBc = bcByCode.get(rinc.kodeRekening);
          if (matchBc) {
            await db
              .update(budgetCodes)
              .set({
                dpaRincianId: rinc.id,
                dpaSubKegiatanLabel: `${s.kodeSubKegiatan} · ${s.namaSubKegiatan}`,
                dpaSourceNomor: perubahanDoc.nomorDpa,
                annualBudget: rinc.paguPerubahan > 0 ? rinc.paguPerubahan : rinc.paguMurni,
                updatedAt: new Date(),
              })
              .where(eq(budgetCodes.id, matchBc.id));
          }
        }
      }
    }
  }

  // 17. Update official address & coordinates + Seed POI, Aset Kecamatan (KIB A-F), Monev/Agregat, Kepegawaian, Buku Tamu
  const NEW_ADDR = 'Jl. Pendopo Tegal Kalong No. 1, Talun, Kec. Sumedang Utara, Kabupaten Sumedang, Jawa Barat 45621';
  const NEW_POSTAL = '45621';
  const NEW_LAT = -6.848898192839715;
  const NEW_LNG = 107.92749372520612;

  const existingProfiles = await db.select().from(districtProfile).limit(1);
  if (existingProfiles.length > 0) {
    const p = existingProfiles[0];
    if (p.address.includes('Prabu Gajah Agung') || Math.abs(p.mapCenterLat - -6.8355) < 0.001) {
      await db
        .update(districtProfile)
        .set({
          address: NEW_ADDR,
          postalCode: NEW_POSTAL,
          mapCenterLat: NEW_LAT,
          mapCenterLng: NEW_LNG,
          updatedAt: new Date(),
        })
        .where(eq(districtProfile.id, p.id));
    }
  }

  // Sync SPPD default origin name & existing records that still used legacy coordinate
  const existingSppdSettings = await db.select().from(sppdSettings).limit(1);
  if (existingSppdSettings.length > 0) {
    const ss = existingSppdSettings[0];
    if (!ss.defaultOriginName.includes('Tegal Kalong')) {
      await db
        .update(sppdSettings)
        .set({
          defaultOriginName: 'Kantor Kecamatan Sumedang Utara (Jl. Pendopo Tegal Kalong No. 1)',
          updatedAt: new Date(),
        })
        .where(eq(sppdSettings.id, ss.id));
    }
  }

  // 17a. 16 Default POI Categories + Sample POIs
  const [{ value: poiCatCount }] = await db.select({ value: count() }).from(poiCategories);
  if (Number(poiCatCount) === 0) {
    const defaultCats = [
      { name: 'Tempat Wisata', slug: 'tempat-wisata', iconKey: 'Mountain', color: '#0284C7' },
      { name: 'Tempat Ibadah', slug: 'tempat-ibadah', iconKey: 'MoonStar', color: '#059669' },
      { name: 'Pasar', slug: 'pasar', iconKey: 'ShoppingBasket', color: '#D97706' },
      { name: 'Sekolah', slug: 'sekolah', iconKey: 'GraduationCap', color: '#2563EB' },
      { name: 'Pesantren', slug: 'pesantren', iconKey: 'BookOpen', color: '#0D9488' },
      { name: 'Bengkel', slug: 'bengkel', iconKey: 'Wrench', color: '#475569' },
      { name: 'UMKM', slug: 'umkm', iconKey: 'Store', color: '#EA580C' },
      { name: 'Pabrik', slug: 'pabrik', iconKey: 'Factory', color: '#64748B' },
      { name: 'Sarana Olahraga', slug: 'sarana-olahraga', iconKey: 'Trophy', color: '#16A34A' },
      { name: 'Ruang Publik', slug: 'ruang-publik', iconKey: 'Trees', color: '#15803D' },
      { name: 'Grosir', slug: 'grosir', iconKey: 'Warehouse', color: '#7C3AED' },
      { name: 'Kantor Pemerintahan', slug: 'kantor-pemerintahan', iconKey: 'Landmark', color: '#0F294A' },
      { name: 'Kantor Dinas', slug: 'kantor-dinas', iconKey: 'Building2', color: '#1E40AF' },
      { name: 'Gedung Pemerintahan', slug: 'gedung-pemerintahan', iconKey: 'Building', color: '#334155' },
      { name: 'Kantor Lembaga/Organisasi', slug: 'kantor-lembaga', iconKey: 'Users', color: '#BE123C' },
      { name: 'Lain-lain', slug: 'lain-lain', iconKey: 'MapPin', color: '#6B7280' },
    ];
    const insertedCats = await db
      .insert(poiCategories)
      .values(defaultCats.map((c, idx) => ({ ...c, sortOrder: idx + 1 })))
      .returning();

    const catBySlug = new Map(insertedCats.map((c) => [c.slug, c.id]));
    const allVillages = await db.select().from(villages);
    const v0 = allVillages[0]?.id ?? null;
    const v1 = allVillages[1]?.id ?? v0;

    await db.insert(mapPois).values([
      {
        categoryId: catBySlug.get('kantor-pemerintahan')!,
        villageId: v0,
        name: 'Kantor Kecamatan Sumedang Utara',
        address: NEW_ADDR,
        description: 'Pusat pemerintahan dan pelayanan terpadu (PATEN) Kecamatan Sumedang Utara.',
        phone: '(0261) 201445',
        latitude: NEW_LAT,
        longitude: NEW_LNG,
        isPublished: true,
      },
      {
        categoryId: catBySlug.get('ruang-publik')!,
        villageId: v0,
        name: 'Alun-Alun Sumedang & Monumen Lingga',
        address: 'Jl. Prabu Geusan Ulun, Sumedang',
        description: 'Ikon bersejarah dan ruang terbuka publik Kabupaten Sumedang.',
        phone: '-',
        latitude: -6.8588,
        longitude: 107.9212,
        isPublished: true,
      },
      {
        categoryId: catBySlug.get('tempat-ibadah')!,
        villageId: v0,
        name: 'Masjid Agung Sumedang',
        address: 'Jl. Mayor Abdurrahman, Sumedang Utara',
        description: 'Masjid bersejarah pusat kegiatan keagamaan masyarakat.',
        phone: '-',
        latitude: -6.8581,
        longitude: 107.9203,
        isPublished: true,
      },
      {
        categoryId: catBySlug.get('pasar')!,
        villageId: v1,
        name: 'Pasar Inpres Sumedang',
        address: 'Jl. Prabu Geusan Ulun, Sumedang',
        description: 'Pusat perdagangan kebutuhan pokok masyarakat Sumedang Utara.',
        phone: '-',
        latitude: -6.8535,
        longitude: 107.9225,
        isPublished: true,
      },
      {
        categoryId: catBySlug.get('sekolah')!,
        villageId: v1,
        name: 'SMAN 1 Sumedang',
        address: 'Jl. Prabu Geusan Ulun No. 39, Sumedang Utara',
        description: 'Sekolah menengah atas negeri unggulan di wilayah Kecamatan Sumedang Utara.',
        phone: '(0261) 201894',
        latitude: -6.8511,
        longitude: 107.9248,
        isPublished: true,
      },
      {
        categoryId: catBySlug.get('tempat-wisata')!,
        villageId: v0,
        name: 'Kawasan Budaya Tegal Kalong',
        address: 'Talun, Kec. Sumedang Utara',
        description: 'Situs cagar budaya dan kawasan pendopo bersejarah Sumedang Utara.',
        phone: '-',
        latitude: -6.8479,
        longitude: 107.9286,
        isPublished: true,
      },
    ]);
  }

  // 17b. District Assets (KIB A-F, SIPADES-compatible, separate from Village Assets)
  const [{ value: distAssetCount }] = await db.select({ value: count() }).from(districtAssets);
  if (Number(distAssetCount) === 0) {
    await db.insert(districtAssets).values([
      {
        kibType: 'KIB A',
        locationCode: '12.10.32.11.18.0001',
        assetCode: '1.3.1.01.01.01.001',
        registerNo: '0001',
        barcodeValue: 'KEC-KIBA-131010101001-0001',
        sipadesRefCode: 'SIPADES-SMD-A001',
        assetName: 'Tanah Kantor Kecamatan Sumedang Utara',
        brandType: 'Hak Pakai',
        material: 'Tanah Darat',
        yearAcquired: 1986,
        acquiredDate: '1986-08-17',
        originSource: 'APBD Kabupaten',
        areaOrLength: '2.450 m²',
        unit: 'Bidang',
        quantity: 1,
        acquisitionValue: 3675000000,
        bookValue: 3675000000,
        condition: 'Baik',
        certificateNo: 'SHP No. 00142/Talun',
        roomLocation: 'Jl. Pendopo Tegal Kalong No. 1, Talun',
        responsiblePerson: 'Camat Sumedang Utara',
        latitude: NEW_LAT,
        longitude: NEW_LNG,
        notes: 'Lahan kompleks kantor kecamatan dan pendopo pelayanan.',
      },
      {
        kibType: 'KIB B',
        locationCode: '12.10.32.11.18.0001',
        assetCode: '1.3.2.02.01.01.003',
        registerNo: '0001',
        barcodeValue: 'KEC-KIBB-132020101003-0001',
        sipadesRefCode: 'SIPADES-SMD-B001',
        assetName: 'Kendaraan Dinas Operasional Camat (Minibus)',
        brandType: 'Toyota Avanza Veloz 1.5 AT',
        material: 'Baja/Metal',
        yearAcquired: 2023,
        acquiredDate: '2023-05-12',
        originSource: 'APBD Kabupaten',
        areaOrLength: '1.500 cc',
        unit: 'Unit',
        quantity: 1,
        acquisitionValue: 285000000,
        bookValue: 228000000,
        condition: 'Baik',
        licensePlate: 'Z 1018 A',
        roomLocation: 'Garasi Kantor Kecamatan',
        responsiblePerson: 'Kasubbag Umum & Kepegawaian',
        notes: 'Kendaraan operasional kedinasan kecamatan.',
      },
      {
        kibType: 'KIB B',
        locationCode: '12.10.32.11.18.0001',
        assetCode: '1.3.2.05.01.05.002',
        registerNo: '0002',
        barcodeValue: 'KEC-KIBB-132050105002-0002',
        sipadesRefCode: 'SIPADES-SMD-B002',
        assetName: 'Perangkat Komputer & Antrean PATEN',
        brandType: 'HP ProDesk 400 G9 + Monitor 24"',
        material: 'Metal/Plastik',
        yearAcquired: 2025,
        acquiredDate: '2025-03-20',
        originSource: 'APBD Kabupaten',
        areaOrLength: 'Set Lengkap',
        unit: 'Unit',
        quantity: 4,
        acquisitionValue: 58000000,
        bookValue: 52200000,
        condition: 'Baik',
        roomLocation: 'Loket PATEN / Pelayanan Umum',
        responsiblePerson: 'Kasi Pelayanan Publik',
        notes: 'Digunakan untuk layanan KTP-el, KK, dan surat keterangan.',
      },
      {
        kibType: 'KIB C',
        locationCode: '12.10.32.11.18.0001',
        assetCode: '1.3.3.01.01.01.001',
        registerNo: '0001',
        barcodeValue: 'KEC-KIBC-133010101001-0001',
        sipadesRefCode: 'SIPADES-SMD-C001',
        assetName: 'Gedung Utama Kantor Kecamatan & Aula Pendopo',
        brandType: 'Bangunan Permanen 2 Lantai',
        material: 'Beton Bertulang',
        yearAcquired: 2012,
        acquiredDate: '2012-11-30',
        originSource: 'APBD Kabupaten',
        areaOrLength: '920 m²',
        unit: 'Unit',
        quantity: 1,
        acquisitionValue: 4850000000,
        bookValue: 3880000000,
        condition: 'Baik',
        certificateNo: 'IMB 503/214/BPPT/2012',
        roomLocation: 'Kompleks Kantor Kecamatan Sumedang Utara',
        responsiblePerson: 'Sekretaris Kecamatan',
        latitude: -6.84896,
        longitude: 107.92756,
        notes: 'Mencakup ruang pelayanan PATEN, ruang kerja seksi, dan aula rapat.',
      },
      {
        kibType: 'KIB D',
        locationCode: '12.10.32.11.18.0001',
        assetCode: '1.3.4.01.01.01.004',
        registerNo: '0001',
        barcodeValue: 'KEC-KIBD-134010101004-0001',
        sipadesRefCode: 'SIPADES-SMD-D001',
        assetName: 'Paving Blok Halaman & Drainase Lingkungan Kantor',
        brandType: 'Paving K-300 & U-Ditch',
        material: 'Beton Pracetak',
        yearAcquired: 2021,
        acquiredDate: '2021-10-15',
        originSource: 'APBD Kabupaten',
        areaOrLength: '640 m² / 120 m',
        unit: 'Paket',
        quantity: 1,
        acquisitionValue: 420000000,
        bookValue: 357000000,
        condition: 'Baik',
        roomLocation: 'Halaman Parkir & Akses Gerbang Utama',
        responsiblePerson: 'Kasubbag Umum & Kepegawaian',
        latitude: -6.84878,
        longitude: 107.92738,
        notes: 'Area parkir masyarakat dan jalur drainase barat.',
      },
      {
        kibType: 'KIB E',
        locationCode: '12.10.32.11.18.0001',
        assetCode: '1.3.5.01.01.01.002',
        registerNo: '0001',
        barcodeValue: 'KEC-KIBE-135010101002-0001',
        sipadesRefCode: 'SIPADES-SMD-E001',
        assetName: 'Koleksi Buku Arsip & Regulasi Perundang-Undangan',
        brandType: 'Lembaran Daerah & Perbup',
        material: 'Kertas',
        yearAcquired: 2024,
        acquiredDate: '2024-06-05',
        originSource: 'Hibah',
        areaOrLength: '240 Eksemplar',
        unit: 'Set',
        quantity: 1,
        acquisitionValue: 36000000,
        bookValue: 36000000,
        condition: 'Baik',
        roomLocation: 'Ruang Perpustakaan Mini / Arsip',
        responsiblePerson: 'Kasubbag Perencanaan & Keuangan',
        notes: 'Referensi hukum dan tata pemerintahan.',
      },
      {
        kibType: 'KIB F',
        locationCode: '12.10.32.11.18.0001',
        assetCode: '1.3.6.01.01.01.001',
        registerNo: '0001',
        barcodeValue: 'KEC-KIBF-136010101001-0001',
        sipadesRefCode: 'SIPADES-SMD-F001',
        assetName: 'Renovasi Kanopi Ruang Tunggu Pelayanan Ramah Lansia',
        brandType: 'Konstruksi Baja Ringan',
        material: 'Baja/Polycarbonate',
        yearAcquired: 2026,
        acquiredDate: '2026-10-01',
        originSource: 'APBD Kabupaten',
        areaOrLength: '72 m² (Progres 85%)',
        unit: 'Paket',
        quantity: 1,
        acquisitionValue: 185000000,
        bookValue: 157250000,
        condition: 'Baik',
        roomLocation: 'Sayap Selatan Gedung PATEN',
        responsiblePerson: 'Kasubbag Umum & Kepegawaian',
        latitude: -6.84905,
        longitude: 107.92745,
        notes: 'Konstruksi dalam pengerjaan TA 2026.',
      },
    ]);
  }

  // 17c. Village Monev & Aggregate Recaps
  const allVillagesForCoord = await db.select().from(villages);
  const [{ value: monevCount }] = await db.select({ value: count() }).from(villageMonev);
  if (Number(monevCount) === 0 && allVillagesForCoord.length > 0) {
    const pbbRows = await db.select().from(recapPbb);
    const popRows = await db.select().from(recapPopulation);
    const pbbMap = new Map(pbbRows.map((p) => [p.villageId, p]));
    const popMap = new Map(popRows.map((p) => [p.villageId, p]));

    await db.insert(villageMonev).values(
      allVillagesForCoord.map((v, i) => ({
        villageId: v.id,
        fiscalYear: 2026,
        apbdesStatus: i % 4 === 3 ? 'Disampaikan' : 'Terverifikasi',
        apbdesDate: `2026-01-${String(12 + (i % 15)).padStart(2, '0')}`,
        lppdStatus: i % 5 === 4 ? 'Proses' : 'Terverifikasi',
        lppdDate: `2026-03-${String(10 + (i % 18)).padStart(2, '0')}`,
        lkpjStatus: i % 3 === 2 ? 'Disampaikan' : 'Terverifikasi',
        ddTarget: v.statusType === 'Kelurahan' ? 0 : 980000000 + (i % 4) * 145000000,
        ddRealized: v.statusType === 'Kelurahan' ? 0 : Math.round((980000000 + (i % 4) * 145000000) * (0.82 + (i % 3) * 0.08)),
        addTarget: v.statusType === 'Kelurahan' ? 240000000 : 480000000 + (i % 3) * 65000000,
        addRealized: v.statusType === 'Kelurahan' ? 228000000 : Math.round((480000000 + (i % 3) * 65000000) * (0.88 + (i % 2) * 0.07)),
        notes: v.statusType === 'Kelurahan' ? 'Pendanaan melalui DPA Kelurahan' : 'Pelaporan tepat waktu sesuai jadwal kecamatan',
      })),
    );

    await db.insert(villageAggregateRecaps).values(
      allVillagesForCoord.map((v, i) => {
        const pbb = pbbMap.get(v.id);
        const pop = popMap.get(v.id);
        const totalHh = pop?.totalHouseholds ?? 1200;
        return {
          villageId: v.id,
          periodLabel: '2026-Q4',
          pbbTarget: pbb?.targetAmount ?? 180000000,
          pbbRealized: pbb?.realizedAmount ?? 155000000,
          povertyCount: Math.round(totalHh * 0.075),
          kpmBansosCount: Math.round(totalHh * 0.14),
          trantibumIncidents: i % 4 === 0 ? 1 : 0,
          disasterIncidents: i % 5 === 0 ? 1 : 0,
          trantibumNotes: i % 5 === 0 ? 'Genangan air saat hujan lebat, sudah ditangani BPBD & Linmas.' : 'Situasi wilayah aman dan kondusif.',
        };
      }),
    );
  }

  // 17d. Employees (synced from district_officials + 2 Non-ASN) & Attendance
  const [{ value: empCount }] = await db.select({ value: count() }).from(employees);
  if (Number(empCount) === 0) {
    const offs = await db.select().from(districtOfficials);
    const insertedEmps = await db
      .insert(employees)
      .values([
        ...offs.map((o) => ({
          officialId: o.id,
          employeeStatus: 'PNS',
          nip: o.nip || '-',
          fullName: o.fullName,
          gender: o.fullName.toLowerCase().includes('hj.') || o.fullName.toLowerCase().includes('rina') || o.fullName.toLowerCase().includes('siti') || o.fullName.toLowerCase().includes('dewi') ? 'Perempuan' : 'Laki-laki',
          position: o.position,
          rankGrade: o.rankGrade || '-',
          workUnit: o.section || 'Sekretariat Kecamatan',
          orgUnitKey: o.orgUnitKey || 'seksi',
          parentRoleKey: o.parentRoleKey || 'camat',
          education: o.roleKey === 'camat' || o.roleKey === 'sekmat' ? 'S2' : 'S1',
          tmtDate: '2021-01-04',
          phone: o.phone || '-',
          photoUrl: o.photoUrl || '',
          isActive: o.isActive,
          isSyncedOfficial: true,
        })),
        {
          officialId: null,
          employeeStatus: 'PPPK',
          nip: '19910615 202421 1 012',
          fullName: 'Fajar Nugraha, S.Kom.',
          gender: 'Laki-laki',
          position: 'Pranata Komputer Terampil',
          rankGrade: 'Golongan IX',
          workUnit: 'Subbag Perencanaan & Keuangan',
          orgUnitKey: 'fungsional',
          parentRoleKey: 'sekmat',
          education: 'S1',
          tmtDate: '2024-03-01',
          phone: '081224445566',
          photoUrl: '',
          isActive: true,
          isSyncedOfficial: false,
        },
        {
          officialId: null,
          employeeStatus: 'Non-ASN / THL',
          nip: '-',
          fullName: 'Deni Ramdani',
          gender: 'Laki-laki',
          position: 'Petugas Resepsionis & Front Office PATEN',
          rankGrade: 'Tenaga Harian Lepas',
          workUnit: 'Seksi Pelayanan Publik',
          orgUnitKey: 'fungsional',
          parentRoleKey: 'sekmat',
          education: 'SMA/SMK',
          tmtDate: '2022-01-03',
          phone: '085223334455',
          photoUrl: '',
          isActive: true,
          isSyncedOfficial: false,
        },
      ])
      .returning();

    if (insertedEmps.length > 0) {
      await db.insert(employeeAttendancePerf).values(
        insertedEmps.map((emp, idx) => ({
          employeeId: emp.id,
          periodMonth: '2026-12',
          workDays: 22,
          presentDays: idx % 4 === 0 ? 22 : 21,
          permitDays: idx % 4 === 0 ? 0 : 1,
          sickDays: 0,
          leaveDays: 0,
          alphaDays: 0,
          performanceScore: idx % 3 === 0 ? 94 : 89,
          performancePredicate: idx % 3 === 0 ? 'Sangat Baik' : 'Baik',
          notes: 'Disiplin apel dan capaian SKP sesuai target.',
        })),
      );
    }
  }

  // 17e. Sample Guestbook Entries
  const [{ value: gbCount }] = await db.select({ value: count() }).from(guestbookEntries);
  if (Number(gbCount) === 0) {
    const offs = await db.select().from(districtOfficials).limit(2);
    await db.insert(guestbookEntries).values([
      {
        visitorName: 'H. Deden Mulyana',
        visitorType: 'Kunjungan Dinas',
        institution: 'DPMD Kabupaten Sumedang',
        phone: '081220118899',
        targetOfficialId: offs[0]?.id ?? null,
        targetUnit: 'Pimpinan / Camat',
        purpose: 'Koordinasi penyaluran Dana Desa Tahap Akhir dan validasi KDMP.',
        source: 'receptionist',
        notes: 'Diterima di ruang rapat pendopo.',
      },
      {
        visitorName: 'Tati Suryati',
        visitorType: 'Tamu Umum',
        institution: 'Warga Kel. Talun',
        phone: '085311223344',
        targetOfficialId: null,
        targetUnit: 'Pelayanan Umum / PATEN',
        purpose: 'Legalisasi surat pengantar ahli waris dan konsultasi PBB-P2.',
        source: 'qr_public',
        notes: 'Selesai dilayani di loket 2.',
      },
    ]);
  }

  // =========================================================
  // 18. MANAJEMEN KONTEN PORTAL PUBLIK (CMS)
  // =========================================================

  // 18a. Agenda Camat & Jadwal Kegiatan
  const [{ value: agendaCount }] = await db.select({ value: count() }).from(districtAgendas);
  if (Number(agendaCount) === 0) {
    await db.insert(districtAgendas).values([
      {
        title: 'Rapat Koordinasi Pimpinan Desa & Lurah Triwulan I 2027',
        category: 'Rapat Koordinasi',
        eventDate: '2027-01-08',
        startTime: '08:30',
        endTime: '11:30',
        location: 'Pendopo Kantor Kecamatan Sumedang Utara',
        picUnit: 'Seksi Pemerintahan',
        description: 'Evaluasi capaian PBB-P2, kesiapan penyusunan RKPDes/APBDes 2027, serta pemantapan layanan administrasi desa terintegrasi.',
        status: 'Terjadwal',
        isPublished: true,
      },
      {
        title: 'Monitoring Lapangan Posyandu Integrasi Layanan Primer',
        category: 'Kunjungan Kerja',
        eventDate: '2027-01-12',
        startTime: '09:00',
        endTime: '12:00',
        location: 'Desa Margamukti & Desa Jatihurip',
        picUnit: 'Seksi Kesejahteraan Sosial',
        description: 'Pendampingan bersama Puskesmas dan kader kesehatan untuk pemantauan tumbuh kembang balita serta pencegahan stunting.',
        status: 'Terjadwal',
        isPublished: true,
      },
      {
        title: 'Sosialisasi Kanal Pengaduan SP4N-LAPOR! & Keterbukaan Informasi',
        category: 'Sosialisasi',
        eventDate: '2027-01-15',
        startTime: '13:00',
        endTime: '15:30',
        location: 'Aula Serbaguna Kecamatan Sumedang Utara',
        picUnit: 'Subbagian Umum & Kepegawaian',
        description: 'Peningkatan kapasitas admin desa dan pengelola layanan PATEN terkait standar tindak lanjut aspirasi warga.',
        status: 'Terjadwal',
        isPublished: true,
      },
      {
        title: 'Apel Gabungan Awal Tahun ASN & Perangkat Kecamatan',
        category: 'Upacara',
        eventDate: '2027-01-04',
        startTime: '07:30',
        endTime: '08:30',
        location: 'Halaman Kantor Kecamatan Sumedang Utara',
        picUnit: 'Sekretariat Kecamatan',
        description: 'Pengarahan Camat terkait target kinerja SKP, disiplin pelayanan publik, dan rencana kerja tahun anggaran baru.',
        status: 'Terjadwal',
        isPublished: true,
      },
      {
        title: 'Rapat Evaluasi Penyaluran Dana Desa & Laporan LKJIP',
        category: 'Rapat Koordinasi',
        eventDate: '2026-12-22',
        startTime: '09:00',
        endTime: '12:00',
        location: 'Ruang Rapat Utama Kecamatan',
        picUnit: 'Subbagian Perencanaan & Keuangan',
        description: 'Finalisasi laporan realisasi akhir tahun Dana Desa/ADD serta verifikasi capaian indikator kinerja utama kecamatan.',
        status: 'Selesai',
        isPublished: true,
      },
    ]);
  }

  // 18b. Produk Hukum & Dokumen Publik (file PDF ringkas valid di uploads/docs agar dapat diunduh langsung)
  const __seedDir = path.dirname(fileURLToPath(import.meta.url));
  const seedDocsDir = path.resolve(__seedDir, '..', '..', 'uploads', 'docs');
  const writeSeedPdf = (filename: string, title: string, docNo: string, desc: string): number => {
    try {
      fs.mkdirSync(seedDocsDir, { recursive: true });
      const filePath = path.join(seedDocsDir, filename);
      const safe = (s: string) => s.replace(/[()\\]/g, '').replace(/[^\x20-\x7E]/g, ' ').slice(0, 88);
      const lines = [
        'PEMERINTAH KABUPATEN SUMEDANG',
        'KECAMATAN SUMEDANG UTARA',
        'Jl. Pendopo Tegal Kalong No. 1, Talun, Sumedang Utara 45621',
        '----------------------------------------------------------------',
        `Dokumen  : ${safe(title)}`,
        `Nomor    : ${safe(docNo)}`,
        `Ringkasan: ${safe(desc)}`,
        '----------------------------------------------------------------',
        'Dokumen resmi publikasi PPID Kecamatan Sumedang Utara.',
      ];
      let stream = 'BT\n/F1 11 Tf\n50 760 Td\n18 TL\n';
      for (const line of lines) {
        stream += `(${line}) Tj T*\n`;
      }
      stream += 'ET';
      const objects = [
        '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
        '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
        '3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 595 842] /Contents 5 0 R >>\nendobj\n',
        '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
        `5 0 obj\n<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream\nendobj\n`,
      ];
      let pdf = '%PDF-1.4\n';
      const offsets: number[] = [0];
      for (const obj of objects) {
        offsets.push(Buffer.byteLength(pdf, 'utf8'));
        pdf += obj;
      }
      const xrefPos = Buffer.byteLength(pdf, 'utf8');
      pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
      for (let i = 1; i <= objects.length; i++) {
        pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
      }
      pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
      const buf = Buffer.from(pdf, 'utf8');
      if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, buf);
      return buf.length;
    } catch {
      return 2048;
    }
  };

  const [{ value: docCount }] = await db.select({ value: count() }).from(publicDocuments);
  if (Number(docCount) === 0) {
    const seedDocs = [
      {
        filename: 'renstra-kecamatan-sumedang-utara-2025-2029.pdf',
        category: 'Renstra',
        docNumber: '000.7/01/Renstra/Kec.SU/2025',
        title: 'Rencana Strategis (Renstra) Kecamatan Sumedang Utara 2025–2029',
        fiscalYear: 2025,
        description: 'Dokumen arah kebijakan, sasaran strategis, indikator kinerja utama, serta rencana program lima tahunan Kecamatan Sumedang Utara.',
        publishedAt: '2025-03-10',
        downloadCount: 48,
      },
      {
        filename: 'renja-kecamatan-sumedang-utara-2026.pdf',
        category: 'Renja',
        docNumber: '000.7/14/Renja/Kec.SU/2026',
        title: 'Rencana Kerja (Renja) Kecamatan Sumedang Utara Tahun 2026',
        fiscalYear: 2026,
        description: 'Penjabaran program, kegiatan, sub-kegiatan, lokasi, dan pagu indikatif kerja tahunan kecamatan.',
        publishedAt: '2026-01-12',
        downloadCount: 62,
      },
      {
        filename: 'lkjip-kecamatan-sumedang-utara-2025.pdf',
        category: 'LKJIP',
        docNumber: '000.8/08/LKJIP/Kec.SU/2026',
        title: 'Laporan Kinerja Instansi Pemerintah (LKJIP) Tahun 2025',
        fiscalYear: 2025,
        description: 'Pertanggungjawaban pencapaian kinerja dan realisasi anggaran Kecamatan Sumedang Utara tahun anggaran 2025.',
        publishedAt: '2026-02-20',
        downloadCount: 39,
      },
      {
        filename: 'sop-pelayanan-paten-2026.pdf',
        category: 'SOP Pelayanan',
        docNumber: '065/05/SOP-PATEN/Kec.SU/2026',
        title: 'Standar Operasional Prosedur (SOP) Pelayanan Administrasi Terpadu (PATEN)',
        fiscalYear: 2026,
        description: 'Alur layanan, persyaratan berkas, waktu penyelesaian, dan biaya resmi (gratis) seluruh jenis layanan loket PATEN.',
        publishedAt: '2026-01-05',
        downloadCount: 117,
      },
      {
        filename: 'maklumat-pelayanan-kecamatan-2026.pdf',
        category: 'Maklumat Pelayanan',
        docNumber: '065/02/Maklumat/Kec.SU/2026',
        title: 'Maklumat Pelayanan Publik Kecamatan Sumedang Utara',
        fiscalYear: 2026,
        description: 'Pernyataan kesanggupan penyelenggara layanan publik untuk memberikan pelayanan sesuai standar pelayanan yang ditetapkan.',
        publishedAt: '2026-01-02',
        downloadCount: 84,
      },
      {
        filename: 'sk-ppid-pelaksana-kecamatan-2026.pdf',
        category: 'Produk Hukum',
        docNumber: '188.45/Kep.19-Kec.SU/2026',
        title: 'Keputusan Camat tentang Pembentukan Tim PPID Pelaksana Kecamatan',
        fiscalYear: 2026,
        description: 'Dasar hukum struktur dan tugas Pejabat Pengelola Informasi dan Dokumentasi (PPID) Pelaksana tingkat kecamatan.',
        publishedAt: '2026-01-18',
        downloadCount: 27,
      },
    ];
    const rows = seedDocs.map((d) => {
      const size = writeSeedPdf(d.filename, d.title, d.docNumber, d.description);
      return {
        category: d.category,
        docNumber: d.docNumber,
        title: d.title,
        fiscalYear: d.fiscalYear,
        description: d.description,
        fileUrl: `/uploads/docs/${d.filename}`,
        fileName: d.filename,
        fileSize: size,
        mimeType: 'application/pdf',
        sourceType: 'upload',
        downloadCount: d.downloadCount,
        isPublished: true,
        publishedAt: d.publishedAt,
      };
    });
    await db.insert(publicDocuments).values(rows);
  }

  // 18c. Kanal Pengaduan & Aspirasi Warga
  const [{ value: complaintCount }] = await db.select({ value: count() }).from(citizenComplaints);
  if (Number(complaintCount) === 0) {
    await db.insert(citizenComplaints).values([
      {
        ticketCode: 'ADU-2026-0001',
        reporterName: 'Asep Kurniawan',
        reporterContact: '0813-2211-8890',
        isAnonymous: false,
        category: 'Infrastruktur',
        subject: 'Lampu penerangan jalan umum padam di simpang Talun',
        message: 'Mohon koordinasi perbaikan dua titik lampu PJU di sekitar jalan menuju kantor kelurahan karena sangat gelap pada malam hari.',
        location: 'Jl. Pendopo Tegal Kalong, Kel. Talun',
        attachmentUrl: '',
        status: 'Dialihkan ke SP4N-LAPOR!',
        assignedUnit: 'Seksi Ketenteraman & Ketertiban Umum',
        responseNote: 'Laporan telah diverifikasi dan diteruskan ke Dinas Perhubungan Kabupaten Sumedang melalui kanal SP4N-LAPOR! untuk penanganan teknis.',
        sp4nTicketNo: 'SP4N-2026-SMDG-08421',
        respondedAt: new Date('2026-12-18T09:15:00Z'),
      },
      {
        ticketCode: 'ADU-2026-0002',
        reporterName: 'Siti Nurhaliza',
        reporterContact: '0852-9012-4411',
        isAnonymous: false,
        category: 'Pelayanan Publik',
        subject: 'Usulan penambahan jam loket legalisasi surat hari Jumat',
        message: 'Mengusulkan agar loket pelayanan tetap menerima berkas hingga pukul 15.00 pada hari Jumat bagi warga pekerja.',
        location: 'Loket PATEN Kantor Kecamatan',
        attachmentUrl: '',
        status: 'Selesai',
        assignedUnit: 'Seksi Pelayanan Publik',
        responseNote: 'Terima kasih atas masukannya. Penyesuaian jadwal piket loket Jumat sore mulai diterapkan per awal triwulan pertama 2027.',
        sp4nTicketNo: '',
        respondedAt: new Date('2026-12-20T14:20:00Z'),
      },
      {
        ticketCode: 'ADU-2026-0003',
        reporterName: 'Anonim',
        reporterContact: '-',
        isAnonymous: true,
        category: 'Bantuan Sosial',
        subject: 'Permohonan verifikasi ulang data penerima bantuan sosial',
        message: 'Terdapat warga lansia kurang mampu di RW 04 yang belum terdaftar sebagai penerima bantuan sosial tahun ini.',
        location: 'Desa Jatihurip RW 04',
        attachmentUrl: '',
        status: 'Diproses',
        assignedUnit: 'Seksi Kesejahteraan Sosial',
        responseNote: 'Petugas TKSK bersama pemerintah desa sedang melakukan kunjungan verifikasi faktual ke lokasi.',
        sp4nTicketNo: '',
        respondedAt: new Date('2026-12-28T10:00:00Z'),
      },
      {
        ticketCode: 'ADU-2026-0004',
        reporterName: 'Rendi Pratama',
        reporterContact: '0878-3344-5521',
        isAnonymous: false,
        category: 'Trantibum',
        subject: 'Saluran drainase tersumbat menjelang musim hujan',
        message: 'Drainase di depan deretan pertokoan mulai dipenuhi sedimentasi dan sampah plastik sehingga berpotensi meluap saat hujan deras.',
        location: 'Pertigaan Pasar Margamukti',
        attachmentUrl: '',
        status: 'Baru',
        assignedUnit: 'Pengelola Pengaduan Kecamatan',
        responseNote: '',
        sp4nTicketNo: '',
        respondedAt: null,
      },
    ]);
  }

  // 18d. Galeri Foto Kegiatan & Infografis
  const [{ value: galleryCount }] = await db.select({ value: count() }).from(galleryItems);
  if (Number(galleryCount) === 0) {
    await db.insert(galleryItems).values([
      {
        mediaType: 'foto',
        title: 'Rapat Koordinasi Pimpinan Desa & Perangkat Kecamatan',
        album: 'Koordinasi Pemerintahan',
        description: 'Pembahasan percepatan digitalisasi layanan desa, realisasi PBB-P2, serta penyelarasan program prioritas tahun 2027 di aula kecamatan.',
        imageUrl: '/src/assets/images/gallery_rakor_kecamatan_1798800541832.jpg',
        eventDate: '2026-12-19',
        sortOrder: 1,
        isPublished: true,
      },
      {
        mediaType: 'foto',
        title: 'Pelayanan Administrasi Terpadu Kecamatan (PATEN)',
        album: 'Pelayanan Publik',
        description: 'Suasana pelayanan tatap muka yang ramah, cepat, dan transparan bagi warga di loket utama Kantor Kecamatan Sumedang Utara.',
        imageUrl: '/src/assets/images/gallery_pelayanan_paten_1798800540571.jpg',
        eventDate: '2026-12-21',
        sortOrder: 2,
        isPublished: true,
      },
      {
        mediaType: 'foto',
        title: 'Pendampingan Posyandu & Konsultasi Kesehatan Masyarakat',
        album: 'Kesejahteraan & Kesehatan',
        description: 'Kolaborasi kader kesehatan dan pemerintah desa dalam pemantauan gizi balita serta penyuluhan ibu hamil.',
        imageUrl: '/src/assets/images/gallery_posyandu_kesehatan_1798800542822.jpg',
        eventDate: '2026-12-14',
        sortOrder: 3,
        isPublished: true,
      },
      {
        mediaType: 'foto',
        title: 'Forum Musrenbang & Aspirasi Pembangunan Wilayah',
        album: 'Perencanaan Pembangunan',
        description: 'Penjaringan usulan prioritas infrastruktur, ekonomi lokal, dan pemberdayaan masyarakat bersama perwakilan desa/kelurahan.',
        imageUrl: '/src/assets/images/berita_musrenbang_1798724192898.jpg',
        eventDate: '2026-12-08',
        sortOrder: 4,
        isPublished: true,
      },
      {
        mediaType: 'infografis',
        title: 'Alur Pengaduan & Aspirasi Warga Terintegrasi SP4N-LAPOR!',
        album: 'Infografis Layanan',
        description: 'Panduan empat langkah pelaporan warga: kirim aduan dan dapatkan tiket, verifikasi petugas, tindak lanjut/eskalasi SP4N-LAPOR!, hingga laporan selesai.',
        imageUrl: '/src/assets/images/infografis_alur_pengaduan_1798800542472.jpg',
        eventDate: '2026-12-26',
        sortOrder: 5,
        isPublished: true,
      },
    ]);
  }

  // 18e. Tautan Layanan Eksternal Pemkab Sumedang & Nasional
  const [{ value: linkCount }] = await db.select({ value: count() }).from(externalLinks);
  if (Number(linkCount) === 0) {
    await db.insert(externalLinks).values([
      {
        title: 'SP4N-LAPOR! (Layanan Aspirasi & Pengaduan Online Rakyat)',
        category: 'Kanal Pengaduan',
        url: 'https://www.lapor.go.id',
        description: 'Kanal pengaduan pelayanan publik nasional terintegrasi dengan Pemerintah Kabupaten Sumedang.',
        sortOrder: 1,
        isActive: true,
      },
      {
        title: 'Portal Resmi Pemerintah Kabupaten Sumedang',
        category: 'Pemerintah Kabupaten',
        url: 'https://sumedangkab.go.id',
        description: 'Informasi resmi kebijakan daerah, berita kabupaten, dan direktori perangkat daerah Sumedang.',
        sortOrder: 2,
        isActive: true,
      },
      {
        title: 'PPID Kabupaten Sumedang',
        category: 'Transparansi',
        url: 'https://ppid.sumedangkab.go.id',
        description: 'Layanan permohonan informasi publik dan dokumentasi keterbukaan informasi daerah.',
        sortOrder: 3,
        isActive: true,
      },
      {
        title: 'JDIH Kabupaten Sumedang',
        category: 'Transparansi',
        url: 'https://jdih.sumedangkab.go.id',
        description: 'Jaringan Dokumentasi dan Informasi Hukum (Perda, Perbup, dan Keputusan Bupati Sumedang).',
        sortOrder: 4,
        isActive: true,
      },
      {
        title: 'Disdukcapil Kabupaten Sumedang',
        category: 'Layanan Digital',
        url: 'https://disdukcapil.sumedangkab.go.id',
        description: 'Informasi layanan administrasi kependudukan (KTP-el, KK, Akta Kelahiran, dan pindah datang).',
        sortOrder: 5,
        isActive: true,
      },
      {
        title: 'Bapenda Kabupaten Sumedang (PBB-P2)',
        category: 'Layanan Digital',
        url: 'https://bapenda.sumedangkab.go.id',
        description: 'Layanan cek tagihan serta informasi pembayaran pajak daerah dan PBB-P2.',
        sortOrder: 6,
        isActive: true,
      },
    ]);
  }
}



