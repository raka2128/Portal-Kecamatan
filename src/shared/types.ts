export interface DistrictProfile {
  id: number;
  districtCode: string;
  districtName: string;
  regencyName: string;
  provinceName: string;
  letterheadLine1: string;
  letterheadLine2: string;
  address: string;
  postalCode: string;
  phone: string;
  email: string;
  website: string;
  serviceHours: string;
  tagline: string;
  vision: string;
  mission: string;
  logoUrl: string;
  heroImageUrl: string;
  heroKicker?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  heroPrimaryCtaLabel?: string;
  heroPrimaryCtaUrl?: string;
  heroSecondaryCtaLabel?: string;
  heroSecondaryCtaUrl?: string;
  heroOverlayOpacity?: number;
  historyText?: string;
  boundaryNorth?: string;
  boundarySouth?: string;
  boundaryEast?: string;
  boundaryWest?: string;
  totalAreaKm2?: number;
  mapCenterLat: number;
  mapCenterLng: number;
  updatedAt?: string;
}

export interface DistrictOfficial {
  id: number;
  fullName: string;
  position: string;
  nip: string;
  rankGrade: string;
  section: string;
  roleKey: string;
  orgUnitKey: string;
  parentRoleKey: string;
  photoUrl: string;
  phone: string;
  sortOrder: number;
  isPrimarySigner: boolean;
  isActive: boolean;
}

export interface GeoPolygon {
  type: 'Polygon' | 'MultiPolygon';
  coordinates: number[][][] | number[][][][];
}

export interface Village {
  id: number;
  kemendagriCode: string;
  name: string;
  statusType: string;
  domainUrl: string;
  headName: string;
  headTitle: string;
  postalCode: string;
  areaKm2: number;
  elevationM: number;
  mapColor: string;
  hamletCount: number;
  rwCount: number;
  rtCount: number;
  syncStatus: string;
  lastSyncAt: string;
  centerLat: number;
  centerLng: number;
  polygonGeojson: GeoPolygon;
  population?: PopulationRecap | null;
  pbb?: PbbRecap | null;
  health?: HealthRecap | null;
}

export interface ApiKeyInfo {
  id: number;
  villageId: number;
  villageName?: string;
  keyLabel: string;
  keyPrefix: string;
  webhookSecretPrefix: string;
  isActive: boolean;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface SyncLog {
  id: number;
  villageId: number;
  villageName?: string;
  direction: string;
  endpoint: string;
  category: string;
  recordsReceived: number;
  httpStatus: number;
  durationMs: number;
  message: string;
  syncedAt: string;
}

export interface VerificationItem {
  id: number;
  referenceNo: string;
  villageId: number;
  villageName?: string;
  villageCode?: string;
  category: string;
  title: string;
  periodLabel: string;
  submittedBy: string;
  payloadBefore: Record<string, unknown>;
  payloadAfter: Record<string, unknown>;
  status: 'pending' | 'approved' | 'rejected' | string;
  revisionNote: string | null;
  reviewerName: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface PopulationRecap {
  id: number;
  villageId: number;
  villageName?: string;
  periodMonth: string;
  totalPopulation: number;
  totalHouseholds: number;
  maleCount: number;
  femaleCount: number;
  age0To14: number;
  age15To24: number;
  age25To44: number;
  age45To64: number;
  age65Plus: number;
  birthsMonth: number;
  deathsMonth: number;
  movedInMonth: number;
  movedOutMonth: number;
}

export interface PbbRecap {
  id: number;
  villageId: number;
  villageName?: string;
  fiscalYear: number;
  spptCount: number;
  spptPaidCount: number;
  targetAmount: number;
  realizedAmount: number;
}

export interface HealthRecap {
  id: number;
  villageId: number;
  villageName?: string;
  periodMonth: string;
  posyanduCount: number;
  activeCadres: number;
  pregnantMothers: number;
  toddlersCount: number;
  stuntingCases: number;
  stuntingRatePrev: number;
  immunizationCoverage: number;
}

export interface AssetRecap {
  id: number;
  villageId: number;
  villageName?: string;
  assetCode: string;
  assetName: string;
  category: string;
  quantity: number;
  unit: string;
  valuationAmount: number;
  conditionStatus: string;
  acquiredYear: number;
}

export interface DistrictLetter {
  id: number;
  villageId: number;
  villageName?: string;
  villageLetterNo: string;
  districtRegNo: string | null;
  letterType: string;
  applicantName: string;
  subject: string;
  status: 'menunggu' | 'proses' | 'ditandatangani' | 'revisi' | string;
  tteSignedBy: string | null;
  tteHash: string | null;
  requestedAt: string;
  signedAt: string | null;
}

export interface NewsAttachment {
  name: string;
  url: string;
  sizeBytes?: number;
  mimeType?: string;
}

export interface NewsVideoItem {
  platform: 'youtube' | 'tiktok' | 'instagram' | string;
  url: string;
  title?: string;
}

export interface NewsItem {
  id: number;
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  content: string;
  imageUrl: string | null;
  attachments: NewsAttachment[];
  videoUrls: NewsVideoItem[];
  authorName: string;
  isFeatured: boolean;
  isPublished: boolean;
  publishedAt: string;
}

export interface ServiceSop {
  id: number;
  code: string;
  serviceName: string;
  section: string;
  requirements: string;
  durationLabel: string;
  feeLabel: string;
  legalBasis: string;
  sortOrder: number;
}

export interface LabelValueItem {
  label: string;
  value: number;
}

export interface PyramidBucket {
  ageGroup: string;
  male: number;
  female: number;
}

export interface PopulationDemographic {
  id: number;
  villageId: number;
  villageName?: string;
  periodMonth: string;
  jobsJson: LabelValueItem[];
  religionsJson: LabelValueItem[];
  maritalJson: LabelValueItem[];
  pyramidJson: PyramidBucket[];
  updatedAt?: string;
}

export interface SkmSurvey {
  id: number;
  serviceType: string;
  gender: string;
  ageGroup: string;
  education: string;
  occupation: string;
  u1: number;
  u2: number;
  u3: number;
  u4: number;
  u5: number;
  u6: number;
  u7: number;
  u8: number;
  u9: number;
  feedback: string;
  createdAt: string;
}

export interface SkmElementScore {
  key: 'u1' | 'u2' | 'u3' | 'u4' | 'u5' | 'u6' | 'u7' | 'u8' | 'u9';
  code: string;
  label: string;
  nrr: number;
  weighted: number;
  score100: number;
  grade: 'A' | 'B' | 'C' | 'D';
}

export interface SkmSummary {
  totalRespondents: number;
  ikmValue: number;
  ikmConverted: number;
  serviceQuality: 'A' | 'B' | 'C' | 'D';
  performanceLabel: string;
  elements: SkmElementScore[];
}

export interface SignageVideoItem {
  title: string;
  url: string;
}

export interface SignageAnnouncementItem {
  title: string;
  body: string;
  tag?: string;
}

export interface DigitalSignageConfig {
  id: number;
  playlistJson: SignageVideoItem[];
  maklumatText: string;
  announcementsJson: SignageAnnouncementItem[];
  agendaTickerText: string;
  serviceInfoText: string;
  rotateIntervalSec: number;
  layoutTemplate?: 'classic_left' | 'cinema_wide' | 'info_focus' | 'announcement_board' | string;
  colorTheme?: 'navy_official' | 'emerald_sunda' | 'bright_sapphire' | 'royal_maroon' | 'high_contrast_dark' | string;
  updatedAt?: string;
}

export interface VillageStaff {
  id: number;
  villageId: number;
  villageName?: string;
  fullName: string;
  position: string;
  appointedDate: string;
  birthDate: string;
  education: string;
  phone: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PkkMember {
  id: number;
  villageId: number;
  villageName?: string;
  fullName: string;
  position: string;
  pokja: string;
  appointedDate: string;
  birthDate: string;
  education: string;
  phone: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface HealthCadre {
  id: number;
  villageId: number;
  villageName?: string;
  fullName: string;
  cadreType: string;
  posyanduName: string;
  skNumber: string;
  appointedDate: string;
  birthDate: string;
  education: string;
  phone: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface BumdesaManagement {
  direktur?: string;
  sekretaris?: string;
  bendahara?: string;
  pengawas?: string;
  penasihat?: string;
}

export interface BumdesaEntity {
  id: number;
  villageId: number;
  villageName?: string;
  name: string;
  officeAddress: string;
  latitude: number | null;
  longitude: number | null;
  legalEntityStatus: string;
  legalEntityNo: string;
  legalEntityDate: string;
  skNumber: string;
  skDate: string;
  managementJson: BumdesaManagement;
  businessUnitsJson: string[];
  vision: string;
  mission: string;
  featuredProducts: string;
  initialCapital: number;
  annualRevenue: number;
  employeeCount: number;
  phone: string;
  operationalStatus: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UmkmEntity {
  id: number;
  villageId: number;
  villageName?: string;
  businessName: string;
  ownerName: string;
  category: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  phone: string;
  productName: string;
  productPhotoUrl: string;
  hasNib: boolean;
  nibNumber: string;
  hasHalal: boolean;
  halalNumber: string;
  marketingChannel: 'Online' | 'Offline' | 'Keduanya' | string;
  marketingLink: string;
  monthlyTurnover: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface KdmpManagement {
  ketua?: string;
  sekretaris?: string;
  bendahara?: string;
  pengawasExOfficio?: string;
  pengawasInternal?: string;
}

export interface KdmpEntity {
  id: number;
  villageId: number;
  villageName?: string;
  entityType: 'KDMP' | 'KKMP' | string;
  name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  musdesusNo: string;
  musdesusDate: string;
  notaryActNo: string;
  ahuLegalNo: string;
  nib: string;
  npwp: string;
  managementJson: KdmpManagement;
  membersMale: number;
  membersFemale: number;
  principalSavings: number;
  mandatorySavings: number;
  workingCapital: number;
  geraiUnitsJson: string[];
  simkopdesStatus: string;
  operationalStatus: string;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AwardCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  accentColor: string;
  sortOrder: number;
  createdAt?: string;
}

export interface DistrictAward {
  id: number;
  categoryId: number;
  categoryName?: string;
  categoryColor?: string;
  title: string;
  year: number;
  level: string;
  issuer: string;
  description: string;
  photoUrl: string;
  receivedDate: string;
  isPublished: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AggregateStats {
  totalPopulation: number;
  totalHouseholds: number;
  totalVillages: number;
  onlineVillages: number;
  pbbTarget: number;
  pbbRealized: number;
  pbbPercentage: number;
  totalLettersCompleted: number;
  totalLettersPending: number;
  pendingVerifications: number;
  totalStuntingCases: number;
  totalPosyandu: number;
  totalAssetValue: number;
  totalAssetCount: number;
}

export interface PublicPortalData {
  profile: DistrictProfile;
  officials: DistrictOfficial[];
  stats: AggregateStats;
  villages: Village[];
  news: NewsItem[];
  sops: ServiceSop[];
  awardCategories?: AwardCategory[];
  awards?: DistrictAward[];
  poiCategories?: PoiCategory[];
  mapPois?: MapPoi[];
  agendas?: DistrictAgenda[];
  galleryPreview?: GalleryItem[];
  externalLinks?: ExternalLink[];
  skmSummary?: SkmSummary;
}

export interface AdminUserProfile {
  id: number;
  uid: string;
  username: string;
  email: string;
  displayName: string;
  role: 'super_admin' | 'verifikator' | 'operator' | string;
  section: string;
  isVerified: boolean;
  isActive: boolean;
}

export interface AdminAccount {
  id: number;
  username: string;
  email: string;
  displayName: string;
  role: 'super_admin' | 'verifikator' | 'operator' | string;
  section: string;
  isActive: boolean;
  isVerified: boolean;
  verifiedBy: string | null;
  verifiedAt: string | null;
  createdBy: string | null;
  lastLoginAt: string | null;
  createdAt: string | null;
}

export interface AdminDashboardData {
  user: AdminUserProfile;
  profile: DistrictProfile;
  officials: DistrictOfficial[];
  adminUsers?: AdminAccount[];
  stats: AggregateStats;
  villages: Village[];
  apiKeys: ApiKeyInfo[];
  syncLogs: SyncLog[];
  verificationQueue: VerificationItem[];
  population: PopulationRecap[];
  demographics: PopulationDemographic[];
  pbb: PbbRecap[];
  health: HealthRecap[];
  assets: AssetRecap[];
  letters: DistrictLetter[];
  news: NewsItem[];
  sops: ServiceSop[];
  skmSummary?: SkmSummary;
  skmSurveys?: SkmSurvey[];
  signage?: DigitalSignageConfig | null;
  staff: VillageStaff[];
  pkkMembers?: PkkMember[];
  healthCadres?: HealthCadre[];
  bumdesa?: BumdesaEntity[];
  umkm?: UmkmEntity[];
  kdmp?: KdmpEntity[];
  awardCategories?: AwardCategory[];
  awards?: DistrictAward[];
  budgetCodes?: BudgetCode[];
  sppdSettings?: SppdSettings | null;
  sppdList?: SppdRecord[];
  newComplaintsCount?: number;
}

export interface BudgetCode {
  id: number;
  code: string;
  name: string;
  category: string;
  fiscalYear: number;
  annualBudget: number;
  description: string;
  isActive: boolean;
  usedAmount?: number;
  dpaRincianId?: number | null;
  dpaSubKegiatanLabel?: string;
  dpaSourceNomor?: string;
}

export interface SppdSettings {
  id: number;
  regulationTitle: string;
  legalBasisText: string;
  roadFactor: number;
  fuelRatePerKm: number;
  dailyAllowanceInRegion: number;
  dailyAllowanceOutRegion: number;
  lodgingCap: number;
  representationCap: number;
  defaultOriginName: string;
  treasurerName: string;
  treasurerNip: string;
  updatedAt?: string;
}

export interface SppdFollower {
  id?: number;
  sppdId?: number;
  pejabatId: number;
  pejabatName?: string;
  pejabatNip?: string;
  pejabatPosition?: string;
  pejabatRank?: string;
  keterangan: string;
}

export interface SppdCostItem {
  id?: number;
  sppdId?: number;
  jenisBiaya: 'Uang Harian' | 'Transport' | 'Penginapan' | 'Uang Representasi' | string;
  uraian: string;
  satuan: string;
  volume: number;
  hargaSatuan: number;
  subtotal: number;
  buktiFile: string;
}

export interface SppdReport {
  id?: number;
  sppdId: number;
  ringkasanHasil: string;
  saranTindakLanjut: string;
  fotoDokumentasi: string;
  tglLapor: string;
  updatedAt?: string;
}

export interface SppdRecord {
  id: number;
  noSuratTugas: string;
  noSppd: string;
  pejabatUtamaId: number;
  pejabatUtamaName?: string;
  pejabatUtamaNip?: string;
  pejabatUtamaPosition?: string;
  pejabatUtamaRank?: string;
  tingkatBiaya: string;
  maksudPerjalanan: string;
  alatAngkut: string;
  lokasiBerangkat: string;
  originLat: number;
  originLng: number;
  lokasiTujuanNama: string;
  tujuanLat: number;
  tujuanLng: number;
  jarakLurusKm: number;
  estimasiJarakKm: number;
  tglBerangkat: string;
  tglKembali: string;
  lamaHari: number;
  budgetCodeId: number | null;
  kodeRekeningApbdes: string;
  budgetCodeName?: string;
  keteranganLain: string;
  issuedDate: string;
  statusSppd: 'Draft' | 'Disetujui' | 'Selesai' | 'Dibatalkan' | string;
  followers: SppdFollower[];
  costs: SppdCostItem[];
  totalCost: number;
  report: SppdReport | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface DpaDocument {
  id: number;
  tahunAnggaran: number;
  nomorDpa: string;
  jenisDpa: 'DPA Murni' | 'DPPA Perubahan' | string;
  kodeUrusan: string;
  namaUrusan: string;
  kodeBidang: string;
  namaBidang: string;
  kodeOrganisasi: string;
  namaOrganisasi: string;
  namaCamatPa: string;
  nipCamat: string;
  namaPpkSkpd: string;
  nipPpkSkpd: string;
  namaBendahara: string;
  nipBendahara: string;
  namaPpkdBud: string;
  nipPpkdBud: string;
  tanggalPengesahan: string;
  statusPublikasi: 'Draft' | 'Terpublikasi' | string;
  hideUnitPrice: boolean;
  publicDisplayMode: 'detail_no_price' | 'detail_full' | 'summary_only' | string;
  catatanPpid: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DpaSubKegiatan {
  id: number;
  dpaId: number;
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
  pptkName?: string;
  pptkNip?: string;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface DpaRincianBelanja {
  id: number;
  subKegiatanId: number;
  kodeRekening: string;
  uraianBelanja: string;
  koefisienVolume: number | null;
  satuan: string;
  hargaSatuan: number | null;
  ppn: number;
  paguMurni: number;
  paguPerubahan: number;
  rencanaTw1: number;
  rencanaTw2: number;
  rencanaTw3: number;
  rencanaTw4: number;
  realisasiTw1: number;
  realisasiTw2: number;
  realisasiTw3: number;
  realisasiTw4: number;
  isExcludedPpid: boolean;
  metrics?: DpaComputedMetrics;
}

export interface DpaComputedMetrics {
  activePagu: number;
  selisihPagu: number;
  totalRealisasi: number;
  totalRencana: number;
  sisaAnggaran: number;
  persenSerapan: number;
  belanjaMajorGroup: string;
  belanjaSubGroup: string;
}

export interface DpaTotals {
  paguMurni: number;
  paguPerubahan: number;
  activePagu: number;
  selisihPagu: number;
  rencanaTw1: number;
  rencanaTw2: number;
  rencanaTw3: number;
  rencanaTw4: number;
  realisasiTw1: number;
  realisasiTw2: number;
  realisasiTw3: number;
  realisasiTw4: number;
  totalRealisasi: number;
  sisaAnggaran: number;
  persenSerapan: number;
}

export interface DpaSubKegiatanNode extends DpaSubKegiatan {
  totals: DpaTotals;
  rincian: (DpaRincianBelanja & { metrics: DpaComputedMetrics })[];
}

export interface DpaKegiatanNode {
  kodeKegiatan: string;
  namaKegiatan: string;
  totals: DpaTotals;
  subKegiatans: DpaSubKegiatanNode[];
}

export interface DpaProgramNode {
  kodeProgram: string;
  namaProgram: string;
  totals: DpaTotals;
  kegiatans: DpaKegiatanNode[];
}

export interface DpaAdminPayload {
  documents: DpaDocument[];
  subKegiatans: DpaSubKegiatan[];
  rincian: DpaRincianBelanja[];
}

export interface PublicDpaOption {
  id: number;
  tahunAnggaran: number;
  nomorDpa: string;
  jenisDpa: string;
  tanggalPengesahan: string;
}

export interface PublicDpaResponse {
  availableDocuments: PublicDpaOption[];
  document: DpaDocument | null;
  districtName: string;
  regencyName: string;
  provinceName: string;
  logoUrl: string;
  address: string;
  phone: string;
  email: string;
  programs: DpaProgramNode[];
  grandTotals: DpaTotals;
  byExpenseGroup: { name: string; major: string; pagu: number; realisasi: number }[];
  byProgramSummary: { kode: string; nama: string; pagu: number; realisasi: number; sisa: number; persen: number }[];
}

// ---------- PEMETAAN POI MULTI-KATEGORI ----------

export interface PoiCategory {
  id: number;
  name: string;
  slug: string;
  iconKey: string;
  color: string;
  sortOrder: number;
  createdAt?: string;
}

export interface MapPoi {
  id: number;
  categoryId: number;
  categoryName?: string;
  categoryIconKey?: string;
  categoryColor?: string;
  villageId: number | null;
  villageName?: string;
  name: string;
  address: string;
  description: string;
  phone: string;
  photoUrl: string;
  latitude: number;
  longitude: number;
  isPublished: boolean;
  createdAt?: string;
  updatedAt?: string;
}

// ---------- MANAJEMEN ASET & INVENTARIS KANTOR KECAMATAN (KIB A-F / SIPADES) ----------

export type KibType = 'KIB A' | 'KIB B' | 'KIB C' | 'KIB D' | 'KIB E' | 'KIB F';

export interface DistrictAsset {
  id: number;
  kibType: KibType | string;
  locationCode: string;
  assetCode: string;
  registerNo: string;
  barcodeValue: string;
  sipadesRefCode: string;
  assetName: string;
  brandType: string;
  material: string;
  yearAcquired: number;
  acquiredDate: string;
  originSource: string;
  areaOrLength: string;
  unit: string;
  quantity: number;
  acquisitionValue: number;
  bookValue: number;
  condition: 'Baik' | 'Kurang Baik' | 'Rusak Berat' | string;
  certificateNo: string;
  licensePlate: string;
  roomLocation: string;
  responsiblePerson: string;
  latitude: number | null;
  longitude: number | null;
  photoUrl: string;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

// ---------- KOORDINASI & PEMBINAAN DESA/KELURAHAN ----------

export interface VillageMonev {
  id: number;
  villageId: number;
  villageName?: string;
  villageStatusType?: string;
  fiscalYear: number;
  apbdesStatus: 'Belum' | 'Proses' | 'Disampaikan' | 'Terverifikasi' | string;
  apbdesDate: string;
  lppdStatus: 'Belum' | 'Proses' | 'Disampaikan' | 'Terverifikasi' | string;
  lppdDate: string;
  lkpjStatus: 'Belum' | 'Proses' | 'Disampaikan' | 'Terverifikasi' | string;
  ddTarget: number;
  ddRealized: number;
  addTarget: number;
  addRealized: number;
  notes: string;
  updatedAt?: string;
}

export interface VillageAggregateRecap {
  id: number;
  villageId: number;
  villageName?: string;
  villageStatusType?: string;
  periodLabel: string;
  pbbTarget: number;
  pbbRealized: number;
  povertyCount: number;
  kpmBansosCount: number;
  trantibumIncidents: number;
  disasterIncidents: number;
  trantibumNotes: string;
  updatedAt?: string;
}

// ---------- BUKU TAMU DIGITAL ----------

export interface GuestbookEntry {
  id: number;
  visitorName: string;
  visitorType: 'Kunjungan Dinas' | 'Tamu Umum' | string;
  institution: string;
  phone: string;
  targetOfficialId: number | null;
  targetOfficialName?: string;
  targetUnit: string;
  purpose: string;
  photoUrl: string;
  source: 'qr_public' | 'receptionist' | string;
  checkInAt: string;
  checkOutAt: string | null;
  notes: string;
}

// ---------- KEPEGAWAIAN (ASN & NON-ASN) + KEHADIRAN/KINERJA ----------

export interface EmployeeRecord {
  id: number;
  officialId: number | null;
  employeeStatus: 'PNS' | 'PPPK' | 'Non-ASN / THL' | string;
  nip: string;
  nik: string;
  fullName: string;
  gender: string;
  birthPlaceDate: string;
  position: string;
  rankGrade: string;
  workUnit: string;
  orgUnitKey: 'camat' | 'sekmat' | 'subbag' | 'seksi' | 'fungsional' | string;
  parentRoleKey: string;
  education: string;
  tmtDate: string;
  phone: string;
  email: string;
  photoUrl: string;
  isActive: boolean;
  isSyncedOfficial: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface EmployeeAttendancePerf {
  id: number;
  employeeId: number;
  employeeName?: string;
  employeeNip?: string;
  employeeStatus?: string;
  employeePosition?: string;
  workUnit?: string;
  periodMonth: string;
  workDays: number;
  presentDays: number;
  permitDays: number;
  sickDays: number;
  leaveDays: number;
  alphaDays: number;
  performanceScore: number;
  performancePredicate: 'Sangat Baik' | 'Baik' | 'Butuh Perbaikan' | 'Kurang' | string;
  notes: string;
  updatedAt?: string;
}

// ---------- MANAJEMEN KONTEN PORTAL PUBLIK (CMS) ----------

export interface DistrictAgenda {
  id: number;
  title: string;
  category: 'Rapat Koordinasi' | 'Kunjungan Kerja' | 'Sosialisasi' | 'Upacara' | 'Lainnya' | string;
  eventDate: string;
  startTime: string;
  endTime: string;
  location: string;
  picUnit: string;
  description: string;
  status: 'Terjadwal' | 'Berlangsung' | 'Selesai' | 'Dibatalkan' | string;
  isPublished: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PublicDocument {
  id: number;
  category: 'Renstra' | 'Renja' | 'LKJIP' | 'SOP Pelayanan' | 'Maklumat Pelayanan' | 'Produk Hukum' | string;
  docNumber: string;
  title: string;
  fiscalYear: number;
  description: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  sourceType: 'upload' | 'external' | string;
  downloadCount: number;
  isPublished: boolean;
  publishedAt: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CitizenComplaint {
  id: number;
  ticketCode: string;
  reporterName: string;
  reporterContact: string;
  isAnonymous: boolean;
  category: 'Pelayanan Publik' | 'Infrastruktur' | 'Trantibum' | 'Bantuan Sosial' | 'Perizinan' | 'Lainnya' | string;
  subject: string;
  message: string;
  location: string;
  attachmentUrl: string;
  status: 'Baru' | 'Diverifikasi' | 'Diproses' | 'Dialihkan ke SP4N-LAPOR!' | 'Selesai' | 'Ditolak' | string;
  assignedUnit: string;
  responseNote: string;
  sp4nTicketNo: string;
  respondedAt: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface GalleryItem {
  id: number;
  mediaType: 'foto' | 'infografis' | string;
  title: string;
  album: string;
  description: string;
  imageUrl: string;
  eventDate: string;
  sortOrder: number;
  isPublished: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ExternalLink {
  id: number;
  title: string;
  category: 'Pemerintah Kabupaten' | 'Layanan Digital' | 'Kanal Pengaduan' | 'Transparansi' | 'Provinsi & Nasional' | string;
  url: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}
