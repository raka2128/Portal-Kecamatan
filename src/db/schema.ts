import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  doublePrecision,
  jsonb,
  bigint,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('Pengguna'),
  role: text('role').notNull().default('operator'),
  section: text('section').notNull().default('Sekretariat Kecamatan'),
  avatarUrl: text('avatar_url'),
  isActive: boolean('is_active').notNull().default(true),
  lastLoginAt: timestamp('last_login_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const adminAccounts = pgTable('admin_accounts', {
  id: serial('id').primaryKey(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  email: text('email').notNull().default(''),
  displayName: text('display_name').notNull(),
  role: text('role').notNull().default('operator'), // super_admin | verifikator | operator
  section: text('section').notNull().default('Sekretariat Kecamatan'),
  isActive: boolean('is_active').notNull().default(true),
  isVerified: boolean('is_verified').notNull().default(false),
  verifiedBy: text('verified_by'),
  verifiedAt: timestamp('verified_at'),
  createdBy: text('created_by'),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const adminSessions = pgTable('admin_sessions', {
  id: serial('id').primaryKey(),
  accountId: integer('account_id')
    .references(() => adminAccounts.id, { onDelete: 'cascade' })
    .notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const districtProfile = pgTable('district_profile', {
  id: serial('id').primaryKey(),
  districtCode: text('district_code').notNull().default('32.11.18'),
  districtName: text('district_name').notNull().default('Sumedang Utara'),
  regencyName: text('regency_name').notNull().default('Sumedang'),
  provinceName: text('province_name').notNull().default('Jawa Barat'),
  letterheadLine1: text('letterhead_line1').notNull().default('PEMERINTAH KABUPATEN SUMEDANG'),
  letterheadLine2: text('letterhead_line2').notNull().default('KECAMATAN SUMEDANG UTARA'),
  address: text('address').notNull().default('Jl. Pendopo Tegal Kalong No. 1, Talun, Kec. Sumedang Utara, Kabupaten Sumedang, Jawa Barat 45621'),
  postalCode: text('postal_code').notNull().default('45621'),
  phone: text('phone').notNull().default('(0261) 201445'),
  email: text('email').notNull().default('kecamatan.sumedangutara@sumedangkab.go.id'),
  website: text('website').notNull().default('https://sumedangutara.sumedangkab.go.id'),
  serviceHours: text('service_hours').notNull().default('Senin - Kamis 08.00-15.30 WIB · Jumat 08.00-15.00 WIB'),
  tagline: text('tagline').notNull().default('Pelayanan Publik Terintegrasi, Akurat, dan Transparan'),
  vision: text('vision').notNull().default('Terwujudnya Kecamatan Sumedang Utara yang maju, tertib administrasi, dan terhubung berbasis data desa terpadu.'),
  mission: text('mission').notNull().default('1. Mempercepat integrasi data desa secara real-time dan terverifikasi.\n2. Meningkatkan kualitas pelayanan administrasi kependudukan dan perizinan.\n3. Mengoptimalkan realisasi PBB serta konvergensi penurunan stunting di seluruh desa.'),
  logoUrl: text('logo_url').notNull().default('/src/assets/images/emblem_sumedang_utara_1798724194006.jpg'),
  heroImageUrl: text('hero_image_url').notNull().default(''),
  heroKicker: text('hero_kicker').notNull().default('Pemerintah Kabupaten Sumedang · Provinsi Jawa Barat · Kode 32.11.18'),
  heroTitle: text('hero_title').notNull().default('Portal Pemerintahan Kecamatan Sumedang Utara'),
  heroSubtitle: text('hero_subtitle').notNull().default('Pelayanan Publik Terintegrasi, Akurat, dan Transparan. Pusat integrasi data desa mandiri secara real-time, verifikasi berjenjang lintas seksi, pemetaan wilayah WebGIS, serta layanan administrasi terpadu.'),
  heroPrimaryCtaLabel: text('hero_primary_cta_label').notNull().default('Lihat Direktori Desa'),
  heroPrimaryCtaUrl: text('hero_primary_cta_url').notNull().default('#desa'),
  heroSecondaryCtaLabel: text('hero_secondary_cta_label').notNull().default('Standar Pelayanan'),
  heroSecondaryCtaUrl: text('hero_secondary_cta_url').notNull().default('#layanan'),
  heroOverlayOpacity: integer('hero_overlay_opacity').notNull().default(0),
  historyText: text('history_text').notNull().default('Kecamatan Sumedang Utara merupakan salah satu kecamatan strategis di pusat Kabupaten Sumedang yang memiliki peran penting sebagai kawasan pemerintahan, pendidikan, perdagangan, dan cagar budaya Kerajaan Sumedang Larang.\n\nDengan berpusat di kawasan bersejarah Tegal Kalong—Talun, Kecamatan Sumedang Utara membawahi sejumlah desa dan kelurahan yang aktif mendorong digitalisasi pelayanan publik, transparansi anggaran, serta penguatan ekonomi kerakyatan berbasis BUMDesa, UMKM, dan Koperasi Desa/Kelurahan Merah Putih.'),
  boundaryNorth: text('boundary_north').notNull().default('Kecamatan Cimalaka dan Kecamatan Ganeas'),
  boundarySouth: text('boundary_south').notNull().default('Kecamatan Sumedang Selatan'),
  boundaryEast: text('boundary_east').notNull().default('Kecamatan Ganeas dan Kecamatan Situraja'),
  boundaryWest: text('boundary_west').notNull().default('Kecamatan Rancakalong dan Kecamatan Cimalaka'),
  totalAreaKm2: doublePrecision('total_area_km2').notNull().default(28.34),
  mapCenterLat: doublePrecision('map_center_lat').notNull().default(-6.848898192839715),
  mapCenterLng: doublePrecision('map_center_lng').notNull().default(107.92749372520612),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const districtOfficials = pgTable('district_officials', {
  id: serial('id').primaryKey(),
  fullName: text('full_name').notNull(),
  position: text('position').notNull(),
  nip: text('nip').notNull().default('-'),
  rankGrade: text('rank_grade').notNull().default('-'),
  section: text('section').notNull().default('Pimpinan'),
  roleKey: text('role_key').notNull().default('verifikator'), // camat | sekmat | kasubbag_prog | kasubbag_umum | kasi_pem | kasi_trantib | kasi_pmd | kasi_kesra | kasi_ekbang | operator | fungsional
  orgUnitKey: text('org_unit_key').notNull().default('seksi'), // camat | sekmat | subbag | seksi | fungsional
  parentRoleKey: text('parent_role_key').notNull().default('camat'),
  photoUrl: text('photo_url').notNull().default(''),
  phone: text('phone').notNull().default('-'),
  sortOrder: integer('sort_order').notNull().default(1),
  isPrimarySigner: boolean('is_primary_signer').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const villages = pgTable('villages', {
  id: serial('id').primaryKey(),
  kemendagriCode: text('kemendagri_code').notNull().unique(),
  name: text('name').notNull(),
  statusType: text('status_type').notNull().default('Desa'), // Desa | Kelurahan
  domainUrl: text('domain_url').notNull(),
  headName: text('head_name').notNull(),
  headTitle: text('head_title').notNull().default('Kepala Desa'),
  postalCode: text('postal_code').notNull().default('45321'),
  areaKm2: doublePrecision('area_km2').notNull().default(2.4),
  elevationM: integer('elevation_m').notNull().default(480),
  mapColor: text('map_color').notNull().default('#0F294A'),
  hamletCount: integer('hamlet_count').notNull().default(4),
  rwCount: integer('rw_count').notNull().default(8),
  rtCount: integer('rt_count').notNull().default(28),
  syncStatus: text('sync_status').notNull().default('online'), // online | warning | offline
  lastSyncAt: timestamp('last_sync_at').defaultNow(),
  centerLat: doublePrecision('center_lat').notNull(),
  centerLng: doublePrecision('center_lng').notNull(),
  polygonGeojson: jsonb('polygon_geojson').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const apiKeys = pgTable('api_keys', {
  id: serial('id').primaryKey(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull(),
  keyLabel: text('key_label').notNull().default('Portal Utama Desa'),
  keyPrefix: text('key_prefix').notNull(),
  apiKeyHash: text('api_key_hash').notNull(),
  webhookSecretPrefix: text('webhook_secret_prefix').notNull(),
  webhookSecretHash: text('webhook_secret_hash').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  lastUsedAt: timestamp('last_used_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const syncLogs = pgTable('sync_logs', {
  id: serial('id').primaryKey(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull(),
  direction: text('direction').notNull().default('inbound_webhook'), // inbound_webhook | manual_pull
  endpoint: text('endpoint').notNull().default('/api/webhooks/village-data'),
  category: text('category').notNull().default('kependudukan'),
  recordsReceived: integer('records_received').notNull().default(0),
  httpStatus: integer('http_status').notNull().default(200),
  durationMs: integer('duration_ms').notNull().default(120),
  message: text('message').notNull().default('Sinkronisasi berhasil.'),
  syncedAt: timestamp('synced_at').defaultNow(),
});

export const verificationQueue = pgTable('verification_queue', {
  id: serial('id').primaryKey(),
  referenceNo: text('reference_no').notNull().unique(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').notNull(), // Mutasi Penduduk | Setoran PBB | Laporan Kesehatan/Stunting | Aset Desa | Pengantar Surat
  title: text('title').notNull(),
  periodLabel: text('period_label').notNull().default('Desember 2026'),
  submittedBy: text('submitted_by').notNull(),
  payloadBefore: jsonb('payload_before').notNull(),
  payloadAfter: jsonb('payload_after').notNull(),
  status: text('status').notNull().default('pending'), // pending | approved | rejected
  revisionNote: text('revision_note'),
  reviewerName: text('reviewer_name'),
  reviewerUid: text('reviewer_uid'),
  submittedAt: timestamp('submitted_at').defaultNow(),
  reviewedAt: timestamp('reviewed_at'),
});

export const recapPopulation = pgTable('recap_population', {
  id: serial('id').primaryKey(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull(),
  periodMonth: text('period_month').notNull().default('2026-12'),
  totalPopulation: integer('total_population').notNull(),
  totalHouseholds: integer('total_households').notNull(),
  maleCount: integer('male_count').notNull(),
  femaleCount: integer('female_count').notNull(),
  age0To14: integer('age_0_14').notNull(),
  age15To24: integer('age_15_24').notNull(),
  age25To44: integer('age_25_44').notNull(),
  age45To64: integer('age_45_64').notNull(),
  age65Plus: integer('age_65_plus').notNull(),
  birthsMonth: integer('births_month').notNull().default(0),
  deathsMonth: integer('deaths_month').notNull().default(0),
  movedInMonth: integer('moved_in_month').notNull().default(0),
  movedOutMonth: integer('moved_out_month').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const recapPbb = pgTable('recap_pbb', {
  id: serial('id').primaryKey(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull(),
  fiscalYear: integer('fiscal_year').notNull().default(2026),
  spptCount: integer('sppt_count').notNull(),
  spptPaidCount: integer('sppt_paid_count').notNull(),
  targetAmount: bigint('target_amount', { mode: 'number' }).notNull(),
  realizedAmount: bigint('realized_amount', { mode: 'number' }).notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const recapHealth = pgTable('recap_health', {
  id: serial('id').primaryKey(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull(),
  periodMonth: text('period_month').notNull().default('2026-12'),
  posyanduCount: integer('posyandu_count').notNull(),
  activeCadres: integer('active_cadres').notNull(),
  pregnantMothers: integer('pregnant_mothers').notNull(),
  toddlersCount: integer('toddlers_count').notNull(),
  stuntingCases: integer('stunting_cases').notNull(),
  stuntingRatePrev: doublePrecision('stunting_rate_prev').notNull().default(12.5),
  immunizationCoverage: doublePrecision('immunization_coverage').notNull().default(92.0),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const recapAssets = pgTable('recap_assets', {
  id: serial('id').primaryKey(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull(),
  assetCode: text('asset_code').notNull().unique(),
  assetName: text('asset_name').notNull(),
  category: text('category').notNull(), // Tanah | Jalan & Jembatan | Bangunan | Peralatan & Mesin
  quantity: integer('quantity').notNull().default(1),
  unit: text('unit').notNull().default('Unit'),
  valuationAmount: bigint('valuation_amount', { mode: 'number' }).notNull(),
  conditionStatus: text('condition_status').notNull().default('Baik'), // Baik | Rusak Ringan | Perlu Perbaikan
  acquiredYear: integer('acquired_year').notNull().default(2022),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const districtLetters = pgTable('district_letters', {
  id: serial('id').primaryKey(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull(),
  villageLetterNo: text('village_letter_no').notNull(),
  districtRegNo: text('district_reg_no'),
  letterType: text('letter_type').notNull(),
  applicantName: text('applicant_name').notNull(),
  subject: text('subject').notNull(),
  status: text('status').notNull().default('menunggu'), // menunggu | proses | ditandatangani | revisi
  tteSignedBy: text('tte_signed_by'),
  tteHash: text('tte_hash'),
  requestedAt: timestamp('requested_at').defaultNow(),
  signedAt: timestamp('signed_at'),
});

export const newsItems = pgTable('news_items', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').notNull(), // Berita | Pengumuman | Agenda | Publikasi Data
  excerpt: text('excerpt').notNull(),
  content: text('content').notNull(),
  imageUrl: text('image_url'),
  attachments: jsonb('attachments').notNull().default([]),
  videoUrls: jsonb('video_urls').notNull().default([]),
  authorName: text('author_name').notNull().default('Humas Kecamatan Sumedang Utara'),
  isFeatured: boolean('is_featured').notNull().default(false),
  isPublished: boolean('is_published').notNull().default(true),
  publishedAt: timestamp('published_at').defaultNow(),
});

export const serviceSops = pgTable('service_sops', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  serviceName: text('service_name').notNull(),
  section: text('section').notNull(),
  requirements: text('requirements').notNull(), // newline-separated items
  durationLabel: text('duration_label').notNull(),
  feeLabel: text('fee_label').notNull().default('Gratis (Rp 0)'),
  legalBasis: text('legal_basis').notNull().default('Perbup Sumedang No. 48 Tahun 2023'),
  sortOrder: integer('sort_order').notNull().default(1),
});

export const populationDemographics = pgTable('population_demographics', {
  id: serial('id').primaryKey(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  periodMonth: text('period_month').notNull().default('2026-12'),
  jobsJson: jsonb('jobs_json').notNull().default([]),
  religionsJson: jsonb('religions_json').notNull().default([]),
  maritalJson: jsonb('marital_json').notNull().default([]),
  pyramidJson: jsonb('pyramid_json').notNull().default([]),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const skmSurveys = pgTable('skm_surveys', {
  id: serial('id').primaryKey(),
  serviceType: text('service_type').notNull(),
  gender: text('gender').notNull(), // Laki-laki | Perempuan
  ageGroup: text('age_group').notNull(), // 17-25 | 26-35 | 36-45 | 46-55 | >55
  education: text('education').notNull(), // SD | SMP | SMA/SMK | D3/S1 | S2/S3
  occupation: text('occupation').notNull(),
  u1: integer('u1').notNull(), // Persyaratan
  u2: integer('u2').notNull(), // Sistem, Mekanisme, Prosedur
  u3: integer('u3').notNull(), // Waktu Penyelesaian
  u4: integer('u4').notNull(), // Biaya/Tarif
  u5: integer('u5').notNull(), // Produk Spesifikasi Jenis Pelayanan
  u6: integer('u6').notNull(), // Kompetensi Pelaksana
  u7: integer('u7').notNull(), // Perilaku Pelaksana
  u8: integer('u8').notNull(), // Penanganan Pengaduan, Saran & Masukan
  u9: integer('u9').notNull(), // Sarana dan Prasarana
  feedback: text('feedback').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const digitalSignageConfig = pgTable('digital_signage_config', {
  id: serial('id').primaryKey(),
  playlistJson: jsonb('playlist_json').notNull().default([]),
  maklumatText: text('maklumat_text').notNull().default(''),
  announcementsJson: jsonb('announcements_json').notNull().default([]),
  agendaTickerText: text('agenda_ticker_text').notNull().default(''),
  serviceInfoText: text('service_info_text').notNull().default(''),
  rotateIntervalSec: integer('rotate_interval_sec').notNull().default(180),
  layoutTemplate: text('layout_template').notNull().default('classic_left'), // classic_left | cinema_wide | info_focus | announcement_board
  colorTheme: text('color_theme').notNull().default('navy_official'), // navy_official | emerald_sunda | bright_sapphire | royal_maroon | high_contrast_dark
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const villageStaff = pgTable('village_staff', {
  id: serial('id').primaryKey(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull(),
  fullName: text('full_name').notNull(),
  position: text('position').notNull(),
  appointedDate: text('appointed_date').notNull(), // YYYY-MM-DD
  birthDate: text('birth_date').notNull(), // YYYY-MM-DD
  education: text('education').notNull().default('SMA/SMK'),
  phone: text('phone').notNull().default('-'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// SDM Desa: PKK & Kader Kesehatan
export const pkkMembers = pgTable('pkk_members', {
  id: serial('id').primaryKey(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull(),
  fullName: text('full_name').notNull(),
  position: text('position').notNull(), // Ketua TP-PKK, Wakil Ketua, Sekretaris, Bendahara, Pokja I-IV
  pokja: text('pokja').notNull().default('Pengurus Inti'), // Pengurus Inti | Pokja I | Pokja II | Pokja III | Pokja IV
  appointedDate: text('appointed_date').notNull(), // YYYY-MM-DD
  birthDate: text('birth_date').notNull(), // YYYY-MM-DD
  education: text('education').notNull().default('SMA/SMK'),
  phone: text('phone').notNull().default('-'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const healthCadres = pgTable('health_cadres', {
  id: serial('id').primaryKey(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull(),
  fullName: text('full_name').notNull(),
  cadreType: text('cadre_type').notNull().default('Kader Posyandu'), // Kader Posyandu | KPM Stunting | Kader KB | Kader Lansia | Jumantik
  posyanduName: text('posyandu_name').notNull().default('-'),
  skNumber: text('sk_number').notNull().default('-'),
  appointedDate: text('appointed_date').notNull(), // YYYY-MM-DD
  birthDate: text('birth_date').notNull(), // YYYY-MM-DD
  education: text('education').notNull().default('SMA/SMK'),
  phone: text('phone').notNull().default('-'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Bidang Ekonomi: BUMDesa, UMKM, KDMP/KKMP (Inpres No. 9/2025)
export const bumdesaEntities = pgTable('bumdesa_entities', {
  id: serial('id').primaryKey(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  officeAddress: text('office_address').notNull().default('-'),
  latitude: doublePrecision('latitude'),
  longitude: doublePrecision('longitude'),
  legalEntityStatus: text('legal_entity_status').notNull().default('Berbadan Hukum'), // Berbadan Hukum | Dalam Proses | Belum
  legalEntityNo: text('legal_entity_no').notNull().default('-'),
  legalEntityDate: text('legal_entity_date').notNull().default(''),
  skNumber: text('sk_number').notNull().default('-'),
  skDate: text('sk_date').notNull().default(''),
  managementJson: jsonb('management_json').notNull().default({}), // { direktur, sekretaris, bendahara, pengawas, penasihat }
  businessUnitsJson: jsonb('business_units_json').notNull().default([]), // string[]
  vision: text('vision').notNull().default(''),
  mission: text('mission').notNull().default(''),
  featuredProducts: text('featured_products').notNull().default(''),
  initialCapital: bigint('initial_capital', { mode: 'number' }).notNull().default(0),
  annualRevenue: bigint('annual_revenue', { mode: 'number' }).notNull().default(0),
  employeeCount: integer('employee_count').notNull().default(0),
  phone: text('phone').notNull().default('-'),
  operationalStatus: text('operational_status').notNull().default('Aktif'), // Aktif | Berkembang | Perlu Pembinaan | Tidak Aktif
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const umkmEntities = pgTable('umkm_entities', {
  id: serial('id').primaryKey(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull(),
  businessName: text('business_name').notNull(),
  ownerName: text('owner_name').notNull(),
  category: text('category').notNull().default('Kuliner'), // Kuliner | Kerajinan | Fashion | Pertanian/Olahan | Jasa | Perdagangan
  address: text('address').notNull().default('-'),
  latitude: doublePrecision('latitude'),
  longitude: doublePrecision('longitude'),
  phone: text('phone').notNull().default('-'),
  productName: text('product_name').notNull(),
  productPhotoUrl: text('product_photo_url').notNull().default(''),
  hasNib: boolean('has_nib').notNull().default(false),
  nibNumber: text('nib_number').notNull().default(''),
  hasHalal: boolean('has_halal').notNull().default(false),
  halalNumber: text('halal_number').notNull().default(''),
  marketingChannel: text('marketing_channel').notNull().default('Offline'), // Online | Offline | Keduanya
  marketingLink: text('marketing_link').notNull().default(''),
  monthlyTurnover: bigint('monthly_turnover', { mode: 'number' }).notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const kdmpEntities = pgTable('kdmp_entities', {
  id: serial('id').primaryKey(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull(),
  entityType: text('entity_type').notNull().default('KDMP'), // KDMP | KKMP
  name: text('name').notNull(),
  address: text('address').notNull().default('-'),
  latitude: doublePrecision('latitude'),
  longitude: doublePrecision('longitude'),
  musdesusNo: text('musdesus_no').notNull().default('-'),
  musdesusDate: text('musdesus_date').notNull().default(''),
  notaryActNo: text('notary_act_no').notNull().default('-'),
  ahuLegalNo: text('ahu_legal_no').notNull().default('-'),
  nib: text('nib').notNull().default('-'),
  npwp: text('npwp').notNull().default('-'),
  managementJson: jsonb('management_json').notNull().default({}), // { ketua, sekretaris, bendahara, pengawasExOfficio, pengawasInternal }
  membersMale: integer('members_male').notNull().default(0),
  membersFemale: integer('members_female').notNull().default(0),
  principalSavings: bigint('principal_savings', { mode: 'number' }).notNull().default(0), // Simpanan Pokok
  mandatorySavings: bigint('mandatory_savings', { mode: 'number' }).notNull().default(0), // Simpanan Wajib
  workingCapital: bigint('working_capital', { mode: 'number' }).notNull().default(0), // Modal Kerja / Mitra
  geraiUnitsJson: jsonb('gerai_units_json').notNull().default([]), // Gerai Sembako, Apotek/Klinik Desa, Simpan Pinjam, Logistik/Cold Storage, dll
  simkopdesStatus: text('simkopdes_status').notNull().default('Terdaftar'), // Terdaftar | Proses Verifikasi | Belum
  operationalStatus: text('operational_status').notNull().default('Aktif'), // Aktif | Pembentukan | Perlu Pembinaan
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Pencapaian & Penghargaan Kecamatan
export const awardCategories = pgTable('award_categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull().default(''),
  accentColor: text('accent_color').notNull().default('#D97706'),
  sortOrder: integer('sort_order').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow(),
});

export const districtAwards = pgTable('district_awards', {
  id: serial('id').primaryKey(),
  categoryId: integer('category_id')
    .references(() => awardCategories.id, { onDelete: 'restrict' })
    .notNull(),
  title: text('title').notNull(),
  year: integer('year').notNull().default(2026),
  level: text('level').notNull().default('Kabupaten'), // Kecamatan | Kabupaten | Provinsi | Nasional
  issuer: text('issuer').notNull(),
  description: text('description').notNull().default(''),
  photoUrl: text('photo_url').notNull().default(''),
  receivedDate: text('received_date').notNull().default(''),
  isPublished: boolean('is_published').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// ---------- MODUL MANAJEMEN SPPD (PERPRES 72/2025 & PERMENDAGRI 1/2023) ----------

export const budgetCodes = pgTable('budget_codes', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull().default('Perjalanan Dinas'), // Perjalanan Dinas Dalam Negeri | Luar Daerah | Dalam Kota | Paket Meeting
  fiscalYear: integer('fiscal_year').notNull().default(2027),
  annualBudget: bigint('annual_budget', { mode: 'number' }).notNull().default(0),
  description: text('description').notNull().default(''),
  isActive: boolean('is_active').notNull().default(true),
  dpaRincianId: integer('dpa_rincian_id'),
  dpaSubKegiatanLabel: text('dpa_sub_kegiatan_label').notNull().default(''),
  dpaSourceNomor: text('dpa_source_nomor').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const sppdSettings = pgTable('sppd_settings', {
  id: serial('id').primaryKey(),
  regulationTitle: text('regulation_title').notNull().default('Perpres No. 72 Tahun 2025 (SHSR) jo. Permendagri No. 1 Tahun 2023'),
  legalBasisText: text('legal_basis_text').notNull().default('1. Peraturan Presiden Nomor 72 Tahun 2025 tentang Standar Harga Satuan Regional;\n2. Peraturan Menteri Dalam Negeri Nomor 1 Tahun 2023 tentang Tata Naskah Dinas di Lingkungan Pemerintah Daerah;\n3. Peraturan Menteri Dalam Negeri Nomor 77 Tahun 2020 tentang Pedoman Teknis Pengelolaan Keuangan Daerah;\n4. Peraturan Bupati Sumedang tentang Standar Biaya Umum dan Perjalanan Dinas.'),
  roadFactor: doublePrecision('road_factor').notNull().default(1.3),
  fuelRatePerKm: bigint('fuel_rate_per_km', { mode: 'number' }).notNull().default(2500),
  dailyAllowanceInRegion: bigint('daily_allowance_in_region', { mode: 'number' }).notNull().default(170000),
  dailyAllowanceOutRegion: bigint('daily_allowance_out_region', { mode: 'number' }).notNull().default(430000),
  lodgingCap: bigint('lodging_cap', { mode: 'number' }).notNull().default(650000),
  representationCap: bigint('representation_cap', { mode: 'number' }).notNull().default(150000),
  defaultOriginName: text('default_origin_name').notNull().default('Kantor Kecamatan Sumedang Utara'),
  treasurerName: text('treasurer_name').notNull().default('Rina Rahmawati, S.E.'),
  treasurerNip: text('treasurer_nip').notNull().default('19860412 201101 2 008'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const sppdMaster = pgTable('sppd_master', {
  id: serial('id').primaryKey(),
  noSuratTugas: text('no_surat_tugas').notNull().unique(),
  noSppd: text('no_sppd').notNull().unique(),
  pejabatUtamaId: integer('pejabat_utama_id')
    .references(() => districtOfficials.id, { onDelete: 'restrict' })
    .notNull(),
  tingkatBiaya: text('tingkat_biaya').notNull().default('Tingkat C'),
  maksudPerjalanan: text('maksud_perjalanan').notNull(),
  alatAngkut: text('alat_angkut').notNull().default('Kendaraan Dinas Roda 4'),
  lokasiBerangkat: text('lokasi_berangkat').notNull().default('Kantor Kecamatan Sumedang Utara (Jl. Pendopo Tegal Kalong No. 1)'),
  originLat: doublePrecision('origin_lat').notNull().default(-6.848898192839715),
  originLng: doublePrecision('origin_lng').notNull().default(107.92749372520612),
  lokasiTujuanNama: text('lokasi_tujuan_nama').notNull(),
  tujuanLat: doublePrecision('tujuan_lat').notNull(),
  tujuanLng: doublePrecision('tujuan_lng').notNull(),
  jarakLurusKm: doublePrecision('jarak_lurus_km').notNull().default(0),
  estimasiJarakKm: doublePrecision('estimasi_jarak_km').notNull().default(0),
  tglBerangkat: text('tgl_berangkat').notNull(), // YYYY-MM-DD
  tglKembali: text('tgl_kembali').notNull(), // YYYY-MM-DD
  lamaHari: integer('lama_hari').notNull().default(1),
  budgetCodeId: integer('budget_code_id')
    .references(() => budgetCodes.id, { onDelete: 'set null' }),
  kodeRekeningApbdes: text('kode_rekening_apbdes').notNull().default('5.1.02.04.01.0001'),
  keteranganLain: text('keterangan_lain').notNull().default(''),
  issuedDate: text('issued_date').notNull().default(''),
  statusSppd: text('status_sppd').notNull().default('Draft'), // Draft | Disetujui | Selesai | Dibatalkan
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const sppdPengikut = pgTable('sppd_pengikut', {
  id: serial('id').primaryKey(),
  sppdId: integer('sppd_id')
    .references(() => sppdMaster.id, { onDelete: 'cascade' })
    .notNull(),
  pejabatId: integer('pejabat_id')
    .references(() => districtOfficials.id, { onDelete: 'restrict' })
    .notNull(),
  keterangan: text('keterangan').notNull().default('Pendamping'),
});

export const sppdBiaya = pgTable('sppd_biaya', {
  id: serial('id').primaryKey(),
  sppdId: integer('sppd_id')
    .references(() => sppdMaster.id, { onDelete: 'cascade' })
    .notNull(),
  jenisBiaya: text('jenis_biaya').notNull(), // Uang Harian | Transport | Penginapan | Uang Representasi
  uraian: text('uraian').notNull().default(''),
  satuan: text('satuan').notNull().default('OH'),
  volume: doublePrecision('volume').notNull().default(1),
  hargaSatuan: bigint('harga_satuan', { mode: 'number' }).notNull().default(0),
  subtotal: bigint('subtotal', { mode: 'number' }).notNull().default(0),
  buktiFile: text('bukti_file').notNull().default(''),
});

export const sppdLaporan = pgTable('sppd_laporan', {
  id: serial('id').primaryKey(),
  sppdId: integer('sppd_id')
    .references(() => sppdMaster.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  ringkasanHasil: text('ringkasan_hasil').notNull(),
  saranTindakLanjut: text('saran_tindak_lanjut').notNull().default(''),
  fotoDokumentasi: text('foto_dokumentasi').notNull().default(''),
  tglLapor: text('tgl_lapor').notNull(), // YYYY-MM-DD
  updatedAt: timestamp('updated_at').defaultNow(),
});

// ---------- MODUL KEUANGAN DPA-SKPD KECAMATAN (PP 12/2019, PERMENDAGRI 77/2020 & 90/2019) ----------

export const dpaDokumen = pgTable('dpa_dokumen', {
  id: serial('id').primaryKey(),
  tahunAnggaran: integer('tahun_anggaran').notNull().default(2026),
  nomorDpa: text('nomor_dpa').notNull().unique(),
  jenisDpa: text('jenis_dpa').notNull().default('DPA Murni'), // DPA Murni | DPPA Perubahan
  kodeUrusan: text('kode_urusan').notNull().default('7'),
  namaUrusan: text('nama_urusan').notNull().default('UNSUR KEWILAYAHAN'),
  kodeBidang: text('kode_bidang').notNull().default('7.01'),
  namaBidang: text('nama_bidang').notNull().default('KECAMATAN'),
  kodeOrganisasi: text('kode_organisasi').notNull().default('7.01.0.00.0.00.01.0000'),
  namaOrganisasi: text('nama_organisasi').notNull().default('Kecamatan Sumedang Utara'),
  namaCamatPa: text('nama_camat_pa').notNull().default(''),
  nipCamat: text('nip_camat').notNull().default(''),
  namaPpkSkpd: text('nama_ppk_skpd').notNull().default(''),
  nipPpkSkpd: text('nip_ppk_skpd').notNull().default(''),
  namaBendahara: text('nama_bendahara').notNull().default(''),
  nipBendahara: text('nip_bendahara').notNull().default(''),
  namaPpkdBud: text('nama_ppkd_bud').notNull().default('Kepala BKAD Kab. Sumedang'),
  nipPpkdBud: text('nip_ppkd_bud').notNull().default('19740518 199803 1 004'),
  tanggalPengesahan: text('tanggal_pengesahan').notNull().default(''), // YYYY-MM-DD
  statusPublikasi: text('status_publikasi').notNull().default('Draft'), // Draft | Terpublikasi
  hideUnitPrice: boolean('hide_unit_price').notNull().default(true), // Default PPID: sembunyikan harga satuan
  publicDisplayMode: text('public_display_mode').notNull().default('detail_no_price'), // detail_no_price | detail_full | summary_only
  catatanPpid: text('catatan_ppid').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const dpaSubKegiatan = pgTable('dpa_sub_kegiatan', {
  id: serial('id').primaryKey(),
  dpaId: integer('dpa_id')
    .references(() => dpaDokumen.id, { onDelete: 'cascade' })
    .notNull(),
  kodeProgram: text('kode_program').notNull(),
  namaProgram: text('nama_program').notNull(),
  kodeKegiatan: text('kode_kegiatan').notNull(),
  namaKegiatan: text('nama_kegiatan').notNull(),
  kodeSubKegiatan: text('kode_sub_kegiatan').notNull(),
  namaSubKegiatan: text('nama_sub_kegiatan').notNull(),
  indikatorKinerja: text('indikator_kinerja').notNull().default(''),
  targetKinerja: text('target_kinerja').notNull().default('100'),
  satuan: text('satuan').notNull().default('Persen'),
  lokasiKegiatan: text('lokasi_kegiatan').notNull().default('Kecamatan Sumedang Utara'),
  sumberDana: text('sumber_dana').notNull().default('Dana Transfer Umum - DAU'),
  pptkId: integer('pptk_id')
    .references(() => districtOfficials.id, { onDelete: 'set null' }),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const dpaRincianBelanja = pgTable('dpa_rincian_belanja', {
  id: serial('id').primaryKey(),
  subKegiatanId: integer('sub_kegiatan_id')
    .references(() => dpaSubKegiatan.id, { onDelete: 'cascade' })
    .notNull(),
  kodeRekening: text('kode_rekening').notNull(),
  uraianBelanja: text('uraian_belanja').notNull(),
  koefisienVolume: doublePrecision('koefisien_volume').notNull().default(1),
  satuan: text('satuan').notNull().default('Paket'),
  hargaSatuan: bigint('harga_satuan', { mode: 'number' }).notNull().default(0),
  ppn: doublePrecision('ppn').notNull().default(0), // Persentase PPN (0 atau 11/12)
  paguMurni: bigint('pagu_murni', { mode: 'number' }).notNull().default(0),
  paguPerubahan: bigint('pagu_perubahan', { mode: 'number' }).notNull().default(0),
  rencanaTw1: bigint('rencana_tw1', { mode: 'number' }).notNull().default(0),
  rencanaTw2: bigint('rencana_tw2', { mode: 'number' }).notNull().default(0),
  rencanaTw3: bigint('rencana_tw3', { mode: 'number' }).notNull().default(0),
  rencanaTw4: bigint('rencana_tw4', { mode: 'number' }).notNull().default(0),
  realisasiTw1: bigint('realisasi_tw1', { mode: 'number' }).notNull().default(0),
  realisasiTw2: bigint('realisasi_tw2', { mode: 'number' }).notNull().default(0),
  realisasiTw3: bigint('realisasi_tw3', { mode: 'number' }).notNull().default(0),
  realisasiTw4: bigint('realisasi_tw4', { mode: 'number' }).notNull().default(0),
  isExcludedPpid: boolean('is_excluded_ppid').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// ---------- PEMETAAN POI MULTI-KATEGORI ----------

export const poiCategories = pgTable('poi_categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  iconKey: text('icon_key').notNull().default('MapPin'),
  color: text('color').notNull().default('#0F294A'),
  sortOrder: integer('sort_order').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow(),
});

export const mapPois = pgTable('map_pois', {
  id: serial('id').primaryKey(),
  categoryId: integer('category_id')
    .references(() => poiCategories.id, { onDelete: 'restrict' })
    .notNull(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  address: text('address').notNull().default('-'),
  description: text('description').notNull().default(''),
  phone: text('phone').notNull().default(''),
  photoUrl: text('photo_url').notNull().default(''),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  isPublished: boolean('is_published').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// ---------- MANAJEMEN ASET & INVENTARIS KANTOR KECAMATAN (KIB A-F KOMPATIBEL SIPADES 3.0) ----------

export const districtAssets = pgTable('district_assets', {
  id: serial('id').primaryKey(),
  kibType: text('kib_type').notNull().default('KIB B'), // KIB A | KIB B | KIB C | KIB D | KIB E | KIB F
  locationCode: text('location_code').notNull().default('12.10.32.11.18.0001'),
  assetCode: text('asset_code').notNull(), // 10 digit kode barang / kodefikasi SIPADES
  registerNo: text('register_no').notNull().default('0001'),
  barcodeValue: text('barcode_value').notNull().unique(),
  sipadesRefCode: text('sipades_ref_code').notNull().default(''),
  assetName: text('asset_name').notNull(),
  brandType: text('brand_type').notNull().default('-'),
  material: text('material').notNull().default('-'),
  yearAcquired: integer('year_acquired').notNull().default(2025),
  acquiredDate: text('acquired_date').notNull().default(''), // YYYY-MM-DD
  originSource: text('origin_source').notNull().default('APBD Kabupaten'), // APBD Kabupaten | APBN | Hibah | Bantuan Provinsi | Lainnya
  areaOrLength: text('area_or_length').notNull().default(''),
  unit: text('unit').notNull().default('Unit'),
  quantity: integer('quantity').notNull().default(1),
  acquisitionValue: bigint('acquisition_value', { mode: 'number' }).notNull().default(0),
  bookValue: bigint('book_value', { mode: 'number' }).notNull().default(0),
  condition: text('condition').notNull().default('Baik'), // Baik | Kurang Baik | Rusak Berat
  certificateNo: text('certificate_no').notNull().default(''),
  licensePlate: text('license_plate').notNull().default(''),
  roomLocation: text('room_location').notNull().default('Kantor Kecamatan'),
  responsiblePerson: text('responsible_person').notNull().default(''),
  latitude: doublePrecision('latitude'),
  longitude: doublePrecision('longitude'),
  photoUrl: text('photo_url').notNull().default(''),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// ---------- KOORDINASI & PEMBINAAN DESA/KELURAHAN (MONEV & AGREGAT) ----------

export const villageMonev = pgTable('village_monev', {
  id: serial('id').primaryKey(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull(),
  fiscalYear: integer('fiscal_year').notNull().default(2026),
  apbdesStatus: text('apbdes_status').notNull().default('Belum'), // Belum | Proses | Disampaikan | Terverifikasi
  apbdesDate: text('apbdes_date').notNull().default(''),
  lppdStatus: text('lppd_status').notNull().default('Belum'), // Belum | Proses | Disampaikan | Terverifikasi
  lppdDate: text('lppd_date').notNull().default(''),
  lkpjStatus: text('lkpj_status').notNull().default('Belum'), // Belum | Proses | Disampaikan | Terverifikasi
  ddTarget: bigint('dd_target', { mode: 'number' }).notNull().default(0),
  ddRealized: bigint('dd_realized', { mode: 'number' }).notNull().default(0),
  addTarget: bigint('add_target', { mode: 'number' }).notNull().default(0),
  addRealized: bigint('add_realized', { mode: 'number' }).notNull().default(0),
  notes: text('notes').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const villageAggregateRecaps = pgTable('village_aggregate_recaps', {
  id: serial('id').primaryKey(),
  villageId: integer('village_id')
    .references(() => villages.id, { onDelete: 'cascade' })
    .notNull(),
  periodLabel: text('period_label').notNull().default('2026-Q4'),
  pbbTarget: bigint('pbb_target', { mode: 'number' }).notNull().default(0),
  pbbRealized: bigint('pbb_realized', { mode: 'number' }).notNull().default(0),
  povertyCount: integer('poverty_count').notNull().default(0),
  kpmBansosCount: integer('kpm_bansos_count').notNull().default(0),
  trantibumIncidents: integer('trantibum_incidents').notNull().default(0),
  disasterIncidents: integer('disaster_incidents').notNull().default(0),
  trantibumNotes: text('trantibum_notes').notNull().default('Kondusif'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// ---------- BUKU TAMU DIGITAL (QR CODE & RESEPSIONIS) ----------

export const guestbookEntries = pgTable('guestbook_entries', {
  id: serial('id').primaryKey(),
  visitorName: text('visitor_name').notNull(),
  visitorType: text('visitor_type').notNull().default('Tamu Umum'), // Kunjungan Dinas | Tamu Umum
  institution: text('institution').notNull().default('-'),
  phone: text('phone').notNull().default('-'),
  targetOfficialId: integer('target_official_id')
    .references(() => districtOfficials.id, { onDelete: 'set null' }),
  targetUnit: text('target_unit').notNull().default('Pelayanan Umum / PATEN'),
  purpose: text('purpose').notNull(),
  photoUrl: text('photo_url').notNull().default(''),
  source: text('source').notNull().default('qr_public'), // qr_public | receptionist
  checkInAt: timestamp('check_in_at').defaultNow().notNull(),
  checkOutAt: timestamp('check_out_at'),
  notes: text('notes').notNull().default(''),
});

// ---------- DATA KEPEGAWAIAN (ASN & NON-ASN) + KEHADIRAN/KINERJA ----------

export const employees = pgTable('employees', {
  id: serial('id').primaryKey(),
  officialId: integer('official_id')
    .references(() => districtOfficials.id, { onDelete: 'set null' }),
  employeeStatus: text('employee_status').notNull().default('PNS'), // PNS | PPPK | Non-ASN / THL
  nip: text('nip').notNull().default('-'),
  nik: text('nik').notNull().default(''),
  fullName: text('full_name').notNull(),
  gender: text('gender').notNull().default('Laki-laki'),
  birthPlaceDate: text('birth_place_date').notNull().default(''),
  position: text('position').notNull(),
  rankGrade: text('rank_grade').notNull().default('-'),
  workUnit: text('work_unit').notNull().default('Sekretariat Kecamatan'),
  orgUnitKey: text('org_unit_key').notNull().default('seksi'), // camat | sekmat | subbag | seksi | fungsional
  parentRoleKey: text('parent_role_key').notNull().default('sekmat'),
  education: text('education').notNull().default('S1'),
  tmtDate: text('tmt_date').notNull().default(''), // YYYY-MM-DD
  phone: text('phone').notNull().default('-'),
  email: text('email').notNull().default(''),
  photoUrl: text('photo_url').notNull().default(''),
  isActive: boolean('is_active').notNull().default(true),
  isSyncedOfficial: boolean('is_synced_official').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const employeeAttendancePerf = pgTable('employee_attendance_perf', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id')
    .references(() => employees.id, { onDelete: 'cascade' })
    .notNull(),
  periodMonth: text('period_month').notNull(), // YYYY-MM
  workDays: integer('work_days').notNull().default(22),
  presentDays: integer('present_days').notNull().default(22),
  permitDays: integer('permit_days').notNull().default(0),
  sickDays: integer('sick_days').notNull().default(0),
  leaveDays: integer('leave_days').notNull().default(0),
  alphaDays: integer('alpha_days').notNull().default(0),
  performanceScore: doublePrecision('performance_score').notNull().default(90),
  performancePredicate: text('performance_predicate').notNull().default('Baik'), // Sangat Baik | Baik | Butuh Perbaikan | Kurang
  notes: text('notes').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// ---------- MANAJEMEN KONTEN PORTAL PUBLIK (CMS) ----------

export const districtAgendas = pgTable('district_agendas', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull().default('Rapat Koordinasi'), // Rapat Koordinasi | Kunjungan Kerja | Sosialisasi | Upacara | Lainnya
  eventDate: text('event_date').notNull(), // YYYY-MM-DD
  startTime: text('start_time').notNull().default('09:00'),
  endTime: text('end_time').notNull().default('11:30'),
  location: text('location').notNull().default('Pendopo Kantor Kecamatan Sumedang Utara'),
  picUnit: text('pic_unit').notNull().default('Sekretariat Kecamatan'),
  description: text('description').notNull().default(''),
  status: text('status').notNull().default('Terjadwal'), // Terjadwal | Berlangsung | Selesai | Dibatalkan
  isPublished: boolean('is_published').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const publicDocuments = pgTable('public_documents', {
  id: serial('id').primaryKey(),
  category: text('category').notNull().default('Renstra'), // Renstra | Renja | LKJIP | SOP Pelayanan | Maklumat Pelayanan | Produk Hukum
  docNumber: text('doc_number').notNull().default('-'),
  title: text('title').notNull(),
  fiscalYear: integer('fiscal_year').notNull().default(2026),
  description: text('description').notNull().default(''),
  fileUrl: text('file_url').notNull(),
  fileName: text('file_name').notNull().default('dokumen.pdf'),
  fileSize: integer('file_size').notNull().default(0),
  mimeType: text('mime_type').notNull().default('application/pdf'),
  sourceType: text('source_type').notNull().default('upload'), // upload | external
  downloadCount: integer('download_count').notNull().default(0),
  isPublished: boolean('is_published').notNull().default(true),
  publishedAt: text('published_at').notNull().default(''), // YYYY-MM-DD
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const citizenComplaints = pgTable('citizen_complaints', {
  id: serial('id').primaryKey(),
  ticketCode: text('ticket_code').notNull().unique(),
  reporterName: text('reporter_name').notNull(),
  reporterContact: text('reporter_contact').notNull().default('-'),
  isAnonymous: boolean('is_anonymous').notNull().default(false),
  category: text('category').notNull().default('Pelayanan Publik'), // Pelayanan Publik | Infrastruktur | Trantibum | Bantuan Sosial | Perizinan | Lainnya
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  location: text('location').notNull().default(''),
  attachmentUrl: text('attachment_url').notNull().default(''),
  status: text('status').notNull().default('Baru'), // Baru | Diverifikasi | Diproses | Dialihkan ke SP4N-LAPOR! | Selesai | Ditolak
  assignedUnit: text('assigned_unit').notNull().default('Pengelola Pengaduan Kecamatan'),
  responseNote: text('response_note').notNull().default(''),
  sp4nTicketNo: text('sp4n_ticket_no').notNull().default(''),
  respondedAt: timestamp('responded_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const galleryItems = pgTable('gallery_items', {
  id: serial('id').primaryKey(),
  mediaType: text('media_type').notNull().default('foto'), // foto | infografis
  title: text('title').notNull(),
  album: text('album').notNull().default('Kegiatan Kecamatan'),
  description: text('description').notNull().default(''),
  imageUrl: text('image_url').notNull(),
  eventDate: text('event_date').notNull().default(''), // YYYY-MM-DD
  sortOrder: integer('sort_order').notNull().default(0),
  isPublished: boolean('is_published').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const externalLinks = pgTable('external_links', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull().default('Pemerintah Kabupaten'), // Pemerintah Kabupaten | Layanan Digital | Kanal Pengaduan | Transparansi | Provinsi & Nasional
  url: text('url').notNull(),
  description: text('description').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});
