import { lazy, Suspense, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpenCheck,
  Briefcase,
  Building2,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Code2,
  ExternalLink,
  FileBarChart2,
  FileSpreadsheet,
  FileStack,
  FileText,
  HeartPulse,
  IdCard,
  Image as ImageIcon,
  Landmark,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Megaphone,
  Menu,
  Network,
  Newspaper,
  Package,
  PieChart,
  QrCode,
  RefreshCw,
  Route,
  Settings,
  Store,
  Tv,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { AdminDashboardData } from '../../shared/types.ts';
import { ROLE_LABELS } from '../../shared/format.ts';
import { DistrictEmblem } from '../DistrictEmblem.tsx';
import { SumedangBackdrop, ThemeToggleButton } from '../SumedangBackdrop.tsx';
import type { SdmSubTab } from './SdmDesaModule.tsx';
import type { EconomySubTab } from './BidangEkonomiModule.tsx';
import type { CoordSubTab } from './VillageCoordinationModule.tsx';

// Lazy-load every admin module so opening the Admin Dashboard on mobile stays fast & lightweight
const ExecutiveSummaryTab = lazy(() =>
  import('./ExecutiveSummaryTab.tsx').then((m) => ({ default: m.ExecutiveSummaryTab })),
);
const IntegrationModule = lazy(() =>
  import('./IntegrationModule.tsx').then((m) => ({ default: m.IntegrationModule })),
);
const VerificationQueueModule = lazy(() =>
  import('./VerificationQueueModule.tsx').then((m) => ({ default: m.VerificationQueueModule })),
);
const RecapitulationModule = lazy(() =>
  import('./RecapitulationModule.tsx').then((m) => ({ default: m.RecapitulationModule })),
);
const ReportGeneratorModule = lazy(() =>
  import('./ReportGeneratorModule.tsx').then((m) => ({ default: m.ReportGeneratorModule })),
);
const ProfileSettingsModule = lazy(() =>
  import('./ProfileSettingsModule.tsx').then((m) => ({ default: m.ProfileSettingsModule })),
);
const TechnicalSpecModule = lazy(() =>
  import('./TechnicalSpecModule.tsx').then((m) => ({ default: m.TechnicalSpecModule })),
);
const AdminUsersModule = lazy(() =>
  import('./AdminUsersModule.tsx').then((m) => ({ default: m.AdminUsersModule })),
);
const GisEditorModule = lazy(() =>
  import('./GisEditorModule.tsx').then((m) => ({ default: m.GisEditorModule })),
);
const NewsEditorModule = lazy(() =>
  import('./NewsEditorModule.tsx').then((m) => ({ default: m.NewsEditorModule })),
);
const Demographics3DModule = lazy(() =>
  import('./Demographics3DModule.tsx').then((m) => ({ default: m.Demographics3DModule })),
);
const SkmModule = lazy(() =>
  import('./SkmModule.tsx').then((m) => ({ default: m.SkmModule })),
);
const DigitalSignageModule = lazy(() =>
  import('./DigitalSignageModule.tsx').then((m) => ({ default: m.DigitalSignageModule })),
);
const SdmDesaModule = lazy(() =>
  import('./SdmDesaModule.tsx').then((m) => ({ default: m.SdmDesaModule })),
);
const BidangEkonomiModule = lazy(() =>
  import('./BidangEkonomiModule.tsx').then((m) => ({ default: m.BidangEkonomiModule })),
);
const AwardsModule = lazy(() =>
  import('./AwardsModule.tsx').then((m) => ({ default: m.AwardsModule })),
);
const SppdModule = lazy(() =>
  import('./SppdModule.tsx').then((m) => ({ default: m.SppdModule })),
);
const DpaSkpdModule = lazy(() =>
  import('./DpaSkpdModule.tsx').then((m) => ({ default: m.DpaSkpdModule })),
);
const DistrictAssetsModule = lazy(() =>
  import('./DistrictAssetsModule.tsx').then((m) => ({ default: m.DistrictAssetsModule })),
);
const VillageCoordinationModule = lazy(() =>
  import('./VillageCoordinationModule.tsx').then((m) => ({
    default: m.VillageCoordinationModule,
  })),
);
const GuestbookModule = lazy(() =>
  import('./GuestbookModule.tsx').then((m) => ({ default: m.GuestbookModule })),
);
const EmployeesModule = lazy(() =>
  import('./EmployeesModule.tsx').then((m) => ({ default: m.EmployeesModule })),
);
const CmsAgendasPanel = lazy(() =>
  import('./CmsAgendasPanel.tsx').then((m) => ({ default: m.CmsAgendasPanel })),
);
const CmsDocumentsPanel = lazy(() =>
  import('./CmsDocumentsPanel.tsx').then((m) => ({ default: m.CmsDocumentsPanel })),
);
const CmsComplaintsPanel = lazy(() =>
  import('./CmsComplaintsPanel.tsx').then((m) => ({ default: m.CmsComplaintsPanel })),
);
const CmsGalleryPanel = lazy(() =>
  import('./CmsGalleryPanel.tsx').then((m) => ({ default: m.CmsGalleryPanel })),
);

function ModuleLoader() {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#0F294A]" />
      <p className="mt-3 text-xs font-medium text-slate-500">Memuat modul...</p>
    </div>
  );
}

interface AdminDashboardProps {
  data: AdminDashboardData;
  refreshing: boolean;
  onRefresh: () => Promise<void>;
  onBackToPublic: () => void;
  onSignOut: () => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

const BREADCRUMB_LABELS: Record<string, string> = {
  overview: 'Ringkasan Eksekutif',
  integrations: 'Integrasi & API Desa',
  verification: 'Pusat Verifikasi',
  recap: 'Rekapitulasi Terpadu',
  demographics: 'Demografi 3D',
  gis: 'Pemetaan GIS',
  sdm_perangkat: 'SDM Desa / Perangkat Desa',
  sdm_pkk: 'SDM Desa / PKK',
  sdm_kader: 'SDM Desa / Kader Kesehatan',
  eko_bumdesa: 'Bidang Ekonomi / BUMDesa',
  eko_umkm: 'Bidang Ekonomi / UMKM',
  eko_kdmp: 'Bidang Ekonomi / KDMP & KKMP',
  assets: 'Aset & Inventaris Kecamatan',
  coord_monev: 'Koordinasi Desa / Monev Desa',
  coord_agg: 'Koordinasi Desa / Rekapitulasi Wilayah',
  coord_dir: 'Koordinasi Desa / Direktori Desa/Kelurahan',
  employees: 'Data Kepegawaian (ASN & Non-ASN)',
  guestbook: 'Buku Tamu Digital',
  awards: 'Pencapaian & Penghargaan',
  sppd: 'Manajemen SPPD',
  dpa: 'Keuangan DPA-SKPD',
  cms_news: 'CMS / Berita & Agenda Camat',
  cms_docs: 'CMS / Produk Hukum & Dokumen',
  cms_complaints: 'CMS / Pengaduan & Aspirasi',
  cms_gallery: 'CMS / Galeri & Infografis',
  news: 'CMS / Berita & Agenda Camat',
  skm: 'Survei SKM & QR',
  signage: 'Layar Informasi TV',
  reports: 'Cetak Laporan A4/F4',
  profile: 'Profil, Pejabat & Struktur Organisasi',
  users: 'Akun Sub Admin',
  specs: 'Spek API & SQL',
};

export function AdminDashboard({
  data,
  refreshing,
  onRefresh,
  onBackToPublic,
  onSignOut,
  onToast,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sdmOpen, setSdmOpen] = useState(true);
  const [ekoOpen, setEkoOpen] = useState(true);
  const [coordOpen, setCoordOpen] = useState(true);
  const [cmsOpen, setCmsOpen] = useState(true);
  const [cmsNewsTab, setCmsNewsTab] = useState<'news' | 'agenda'>('news');

  const isSuperAdmin = data.user.role === 'super_admin';
  const canDelete = isSuperAdmin || data.user.role === 'verifikator';
  const pendingSubAdmins = (data.adminUsers ?? []).filter((u) => !u.isVerified).length;
  const unreportedSppdCount = (data.sppdList ?? []).filter(
    (s) => s.statusSppd !== 'Dibatalkan' && !s.report,
  ).length;
  const newComplaintsCount = data.newComplaintsCount ?? 0;

  const handleSelectTab = (id: string) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const sdmSubTab: SdmSubTab =
    activeTab === 'sdm_pkk' ? 'pkk' : activeTab === 'sdm_kader' ? 'kader' : 'perangkat';
  const ekoSubTab: EconomySubTab =
    activeTab === 'eko_umkm' ? 'umkm' : activeTab === 'eko_kdmp' ? 'kdmp' : 'bumdesa';
  const coordSubTab: CoordSubTab =
    activeTab === 'coord_agg' ? 'aggregates' : activeTab === 'coord_dir' ? 'directory' : 'monev';

  const navBtnClass = (isActive: boolean) =>
    `flex min-h-[38px] lg:min-h-[34px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-all cursor-pointer ${
      isActive
        ? 'bg-white text-[#0F294A] shadow-sm'
        : 'text-slate-200 hover:bg-white/10 hover:text-white'
    }`;

  return (
    <div className="min-h-screen bg-slate-50 flex relative overflow-x-clip">
      <SumedangBackdrop />

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-900/55 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar (Mobile Drawer + Desktop Rail) */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex w-64 max-w-[85vw] flex-col border-r border-slate-200 bg-[#0F294A] text-white transition-transform duration-200 lg:static lg:translate-x-0 lg:shrink-0 ${
          mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 sm:h-16 items-center justify-between gap-2 border-b border-white/10 px-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <DistrictEmblem
              logoUrl={data.profile.logoUrl}
              alt={`Logo ${data.profile.districtName}`}
              sizeClass="h-8 w-8 shrink-0"
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold leading-tight">
                {data.profile.districtName}
              </div>
              <div className="truncate text-[11px] text-slate-300">
                Panel Administrasi
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 lg:hidden cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <button type="button" onClick={() => handleSelectTab('overview')} className={navBtnClass(activeTab === 'overview')}>
            <span className="flex items-center gap-2.5 min-w-0 truncate"><LayoutDashboard className="h-4 w-4 shrink-0" /><span className="truncate">Ringkasan Eksekutif</span></span>
          </button>
          <button type="button" onClick={() => handleSelectTab('integrations')} className={navBtnClass(activeTab === 'integrations')}>
            <span className="flex items-center gap-2.5 min-w-0 truncate"><Network className="h-4 w-4 shrink-0" /><span className="truncate">Integrasi &amp; API Desa</span></span>
          </button>
          <button type="button" onClick={() => handleSelectTab('verification')} className={navBtnClass(activeTab === 'verification')}>
            <span className="flex items-center gap-2.5 min-w-0 truncate"><CheckSquare className="h-4 w-4 shrink-0" /><span className="truncate">Pusat Verifikasi</span></span>
            {data.stats.pendingVerifications > 0 && (
              <span className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums shrink-0 ${activeTab === 'verification' ? 'bg-amber-100 text-amber-800' : 'bg-amber-500 text-white'}`}>
                {data.stats.pendingVerifications}
              </span>
            )}
          </button>
          <button type="button" onClick={() => handleSelectTab('recap')} className={navBtnClass(activeTab === 'recap')}>
            <span className="flex items-center gap-2.5 min-w-0 truncate"><BarChart3 className="h-4 w-4 shrink-0" /><span className="truncate">Rekapitulasi Terpadu</span></span>
          </button>
          <button type="button" onClick={() => handleSelectTab('demographics')} className={navBtnClass(activeTab === 'demographics')}>
            <span className="flex items-center gap-2.5 min-w-0 truncate"><PieChart className="h-4 w-4 shrink-0" /><span className="truncate">Demografi 3D</span></span>
          </button>
          <button type="button" onClick={() => handleSelectTab('gis')} className={navBtnClass(activeTab === 'gis')}>
            <span className="flex items-center gap-2.5 min-w-0 truncate"><MapIcon className="h-4 w-4 shrink-0" /><span className="truncate">Pemetaan GIS</span></span>
          </button>

          {/* Menu Utama: SDM Desa (3 Sub-menu) */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setSdmOpen((o) => !o)}
              className="flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold text-slate-100 hover:bg-white/10 cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0 truncate">
                <Users className="h-4 w-4 shrink-0 text-amber-300" />
                <span className="truncate">SDM Desa</span>
              </span>
              {sdmOpen ? <ChevronDown className="h-3.5 w-3.5 shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0" />}
            </button>
            {sdmOpen && (
              <div className="mt-0.5 ml-4 pl-2 border-l border-white/20 space-y-0.5">
                <button type="button" onClick={() => handleSelectTab('sdm_perangkat')} className={navBtnClass(activeTab === 'sdm_perangkat')}>
                  <span className="flex items-center gap-2 truncate"><UserCheck className="h-3.5 w-3.5 shrink-0" /><span className="truncate">1. Perangkat Desa</span></span>
                </button>
                <button type="button" onClick={() => handleSelectTab('sdm_pkk')} className={navBtnClass(activeTab === 'sdm_pkk')}>
                  <span className="flex items-center gap-2 truncate"><Users className="h-3.5 w-3.5 shrink-0" /><span className="truncate">2. PKK</span></span>
                </button>
                <button type="button" onClick={() => handleSelectTab('sdm_kader')} className={navBtnClass(activeTab === 'sdm_kader')}>
                  <span className="flex items-center gap-2 truncate"><HeartPulse className="h-3.5 w-3.5 shrink-0" /><span className="truncate">3. Kader Kesehatan</span></span>
                </button>
              </div>
            )}
          </div>

          {/* Menu Utama: Bidang Ekonomi (3 Sub-menu) */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setEkoOpen((o) => !o)}
              className="flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold text-slate-100 hover:bg-white/10 cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0 truncate">
                <Briefcase className="h-4 w-4 shrink-0 text-emerald-300" />
                <span className="truncate">Bidang Ekonomi</span>
              </span>
              {ekoOpen ? <ChevronDown className="h-3.5 w-3.5 shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0" />}
            </button>
            {ekoOpen && (
              <div className="mt-0.5 ml-4 pl-2 border-l border-white/20 space-y-0.5">
                <button type="button" onClick={() => handleSelectTab('eko_bumdesa')} className={navBtnClass(activeTab === 'eko_bumdesa')}>
                  <span className="flex items-center gap-2 truncate"><Building2 className="h-3.5 w-3.5 shrink-0" /><span className="truncate">1. BUMDesa</span></span>
                </button>
                <button type="button" onClick={() => handleSelectTab('eko_umkm')} className={navBtnClass(activeTab === 'eko_umkm')}>
                  <span className="flex items-center gap-2 truncate"><Store className="h-3.5 w-3.5 shrink-0" /><span className="truncate">2. UMKM</span></span>
                </button>
                <button type="button" onClick={() => handleSelectTab('eko_kdmp')} className={navBtnClass(activeTab === 'eko_kdmp')}>
                  <span className="flex items-center gap-2 truncate"><Landmark className="h-3.5 w-3.5 shrink-0" /><span className="truncate">3. KDMP / KKMP</span></span>
                </button>
              </div>
            )}
          </div>

          {/* Menu Utama: Koordinasi & Pembinaan Desa (3 Sub-menu) */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setCoordOpen((o) => !o)}
              className="flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold text-slate-100 hover:bg-white/10 cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0 truncate">
                <ClipboardCheck className="h-4 w-4 shrink-0 text-sky-300" />
                <span className="truncate">Koordinasi Desa</span>
              </span>
              {coordOpen ? <ChevronDown className="h-3.5 w-3.5 shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0" />}
            </button>
            {coordOpen && (
              <div className="mt-0.5 ml-4 pl-2 border-l border-white/20 space-y-0.5">
                <button type="button" onClick={() => handleSelectTab('coord_monev')} className={navBtnClass(activeTab === 'coord_monev')}>
                  <span className="flex items-center gap-2 truncate"><ClipboardCheck className="h-3.5 w-3.5 shrink-0" /><span className="truncate">1. Monev Desa</span></span>
                </button>
                <button type="button" onClick={() => handleSelectTab('coord_agg')} className={navBtnClass(activeTab === 'coord_agg')}>
                  <span className="flex items-center gap-2 truncate"><FileBarChart2 className="h-3.5 w-3.5 shrink-0" /><span className="truncate">2. Rekap Wilayah</span></span>
                </button>
                <button type="button" onClick={() => handleSelectTab('coord_dir')} className={navBtnClass(activeTab === 'coord_dir')}>
                  <span className="flex items-center gap-2 truncate"><Building2 className="h-3.5 w-3.5 shrink-0" /><span className="truncate">3. Direktori Desa</span></span>
                </button>
              </div>
            )}
          </div>

          <div className="pt-1 space-y-1">
            <button type="button" onClick={() => handleSelectTab('assets')} className={navBtnClass(activeTab === 'assets')}>
              <span className="flex items-center gap-2.5 truncate"><Package className="h-4 w-4 shrink-0" /><span className="truncate">Aset &amp; Inventaris</span></span>
            </button>
            <button type="button" onClick={() => handleSelectTab('employees')} className={navBtnClass(activeTab === 'employees')}>
              <span className="flex items-center gap-2.5 truncate"><IdCard className="h-4 w-4 shrink-0" /><span className="truncate">Kepegawaian (ASN)</span></span>
            </button>
            <button type="button" onClick={() => handleSelectTab('guestbook')} className={navBtnClass(activeTab === 'guestbook')}>
              <span className="flex items-center gap-2.5 truncate"><BookOpenCheck className="h-4 w-4 shrink-0" /><span className="truncate">Buku Tamu Digital</span></span>
            </button>
            <button type="button" onClick={() => handleSelectTab('awards')} className={navBtnClass(activeTab === 'awards')}>
              <span className="flex items-center gap-2.5 truncate"><Award className="h-4 w-4 shrink-0" /><span className="truncate">Penghargaan</span></span>
            </button>
            <button type="button" onClick={() => handleSelectTab('sppd')} className={navBtnClass(activeTab === 'sppd')}>
              <span className="flex items-center gap-2.5 truncate"><Route className="h-4 w-4 shrink-0" /><span className="truncate">Manajemen SPPD</span></span>
              {unreportedSppdCount > 0 && (
                <span className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums shrink-0 ${activeTab === 'sppd' ? 'bg-amber-100 text-amber-800' : 'bg-amber-500 text-white'}`}>
                  {unreportedSppdCount}
                </span>
              )}
            </button>
            <button type="button" onClick={() => handleSelectTab('dpa')} className={navBtnClass(activeTab === 'dpa')}>
              <span className="flex items-center gap-2.5 truncate"><Wallet className="h-4 w-4 shrink-0" /><span className="truncate">Keuangan DPA-SKPD</span></span>
            </button>

            {/* Menu Utama: Manajemen Konten Portal Publik (CMS) (4 Sub-menu) */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setCmsOpen((o) => !o)}
                className="flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold text-slate-100 hover:bg-white/10 cursor-pointer"
              >
                <span className="flex items-center gap-2.5 min-w-0 truncate">
                  <FileStack className="h-4 w-4 shrink-0 text-emerald-300" />
                  <span className="truncate">Manajemen Konten</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {newComplaintsCount > 0 && !cmsOpen && (
                    <span className="rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                      {newComplaintsCount}
                    </span>
                  )}
                  {cmsOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                </span>
              </button>
              {cmsOpen && (
                <div className="mt-0.5 ml-4 pl-2 border-l border-white/20 space-y-0.5">
                  <button type="button" onClick={() => handleSelectTab('cms_news')} className={navBtnClass(activeTab === 'cms_news' || activeTab === 'news')}>
                    <span className="flex items-center gap-2 truncate"><Newspaper className="h-3.5 w-3.5 shrink-0" /><span className="truncate">1. Berita &amp; Agenda</span></span>
                  </button>
                  <button type="button" onClick={() => handleSelectTab('cms_docs')} className={navBtnClass(activeTab === 'cms_docs')}>
                    <span className="flex items-center gap-2 truncate"><FileText className="h-3.5 w-3.5 shrink-0" /><span className="truncate">2. Produk Hukum</span></span>
                  </button>
                  <button type="button" onClick={() => handleSelectTab('cms_complaints')} className={navBtnClass(activeTab === 'cms_complaints')}>
                    <span className="flex items-center gap-2 truncate"><Megaphone className="h-3.5 w-3.5 shrink-0" /><span className="truncate">3. Pengaduan Warga</span></span>
                    {newComplaintsCount > 0 && (
                      <span className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums shrink-0 ${activeTab === 'cms_complaints' ? 'bg-rose-100 text-rose-800' : 'bg-rose-500 text-white'}`}>
                        {newComplaintsCount}
                      </span>
                    )}
                  </button>
                  <button type="button" onClick={() => handleSelectTab('cms_gallery')} className={navBtnClass(activeTab === 'cms_gallery')}>
                    <span className="flex items-center gap-2 truncate"><ImageIcon className="h-3.5 w-3.5 shrink-0" /><span className="truncate">4. Galeri &amp; Infografis</span></span>
                  </button>
                </div>
              )}
            </div>

            <button type="button" onClick={() => handleSelectTab('skm')} className={navBtnClass(activeTab === 'skm')}>
              <span className="flex items-center gap-2.5 truncate"><QrCode className="h-4 w-4 shrink-0" /><span className="truncate">Survei SKM &amp; QR</span></span>
            </button>
            <button type="button" onClick={() => handleSelectTab('signage')} className={navBtnClass(activeTab === 'signage')}>
              <span className="flex items-center gap-2.5 truncate"><Tv className="h-4 w-4 shrink-0" /><span className="truncate">Layar Informasi TV</span></span>
            </button>
            <button type="button" onClick={() => handleSelectTab('reports')} className={navBtnClass(activeTab === 'reports')}>
              <span className="flex items-center gap-2.5 truncate"><FileSpreadsheet className="h-4 w-4 shrink-0" /><span className="truncate">Cetak Laporan A4/F4</span></span>
            </button>
            <button type="button" onClick={() => handleSelectTab('profile')} className={navBtnClass(activeTab === 'profile')}>
              <span className="flex items-center gap-2.5 truncate"><Settings className="h-4 w-4 shrink-0" /><span className="truncate">Profil &amp; Struktur Org.</span></span>
            </button>
            {isSuperAdmin && (
              <button type="button" onClick={() => handleSelectTab('users')} className={navBtnClass(activeTab === 'users')}>
                <span className="flex items-center gap-2.5 truncate"><Users className="h-4 w-4 shrink-0" /><span className="truncate">Akun Sub Admin</span></span>
                {pendingSubAdmins > 0 && (
                  <span className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums shrink-0 ${activeTab === 'users' ? 'bg-amber-100 text-amber-800' : 'bg-amber-500 text-white'}`}>
                    {pendingSubAdmins}
                  </span>
                )}
              </button>
            )}
            <button type="button" onClick={() => handleSelectTab('specs')} className={navBtnClass(activeTab === 'specs')}>
              <span className="flex items-center gap-2.5 truncate"><Code2 className="h-4 w-4 shrink-0" /><span className="truncate">Spek API &amp; SQL</span></span>
            </button>
          </div>
        </nav>

        <div className="border-t border-white/10 p-4 space-y-3 shrink-0">
          <div className="text-xs">
            <div className="font-semibold text-white truncate">{data.user.displayName}</div>
            <div className="text-[11px] text-slate-300 truncate">
              {ROLE_LABELS[data.user.role] ?? data.user.role}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBackToPublic}
              className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              Portal Publik
            </button>
            <button
              type="button"
              onClick={onSignOut}
              title="Keluar"
              aria-label="Keluar dari dashboard"
              className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-lg bg-white/10 text-slate-200 hover:bg-red-600 hover:text-white cursor-pointer shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="civic-shell flex flex-1 flex-col min-w-0 w-full overflow-x-hidden">
        <header className="no-print sticky top-0 z-20 flex h-14 sm:h-16 items-center justify-between gap-2 sm:gap-4 border-b border-slate-200 bg-white px-3 sm:px-6">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 lg:hidden cursor-pointer shrink-0"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate text-xs sm:text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400">Kec. {data.profile.districtName}</span>
              <span className="hidden sm:inline mx-2 text-slate-300">/</span>
              <span className="font-bold text-[#0F294A] truncate">
                {BREADCRUMB_LABELS[activeTab] ?? 'Ringkasan Eksekutif'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggleButton compact />
            <button
              type="button"
              disabled={refreshing}
              onClick={onRefresh}
              aria-label="Segarkan data"
              title="Segarkan Data"
              className="civic-3d-btn inline-flex min-h-[38px] min-w-[38px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Segarkan Data</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto min-w-0 overflow-x-hidden">
          <Suspense fallback={<ModuleLoader />}>
            {activeTab === 'overview' && (
              <ExecutiveSummaryTab data={data} onNavigate={handleSelectTab} />
            )}
            {activeTab === 'integrations' && (
              <IntegrationModule
                data={data}
                onRefresh={onRefresh}
                onToast={onToast}
                onGoToQueue={() => setActiveTab('verification')}
              />
            )}
            {activeTab === 'verification' && (
              <VerificationQueueModule
                data={data}
                onRefresh={onRefresh}
                onToast={onToast}
              />
            )}
            {activeTab === 'recap' && (
              <RecapitulationModule
                data={data}
                onRefresh={onRefresh}
                onToast={onToast}
              />
            )}
            {activeTab === 'demographics' && (
              <Demographics3DModule
                villages={data.villages}
                population={data.population}
                demographics={data.demographics ?? []}
              />
            )}
            {activeTab === 'gis' && (
              <GisEditorModule
                villages={data.villages}
                mapCenter={[data.profile.mapCenterLat, data.profile.mapCenterLng]}
                onRefresh={() => void onRefresh()}
                onNotify={(type, msg) => onToast(type === 'error' ? 'error' : 'success', msg)}
              />
            )}
            {(activeTab === 'sdm_perangkat' || activeTab === 'sdm_pkk' || activeTab === 'sdm_kader') && (
              <SdmDesaModule
                subTab={sdmSubTab}
                onSubTabChange={(t) => setActiveTab(t === 'pkk' ? 'sdm_pkk' : t === 'kader' ? 'sdm_kader' : 'sdm_perangkat')}
                villages={data.villages}
                staff={data.staff ?? []}
                pkkMembers={data.pkkMembers ?? []}
                healthCadres={data.healthCadres ?? []}
                canDelete={canDelete}
                onRefresh={() => void onRefresh()}
                onNotify={(type, msg) => onToast(type === 'error' ? 'error' : 'success', msg)}
              />
            )}
            {(activeTab === 'eko_bumdesa' || activeTab === 'eko_umkm' || activeTab === 'eko_kdmp') && (
              <BidangEkonomiModule
                subTab={ekoSubTab}
                onSubTabChange={(t) => setActiveTab(t === 'umkm' ? 'eko_umkm' : t === 'kdmp' ? 'eko_kdmp' : 'eko_bumdesa')}
                villages={data.villages}
                bumdesa={data.bumdesa ?? []}
                umkm={data.umkm ?? []}
                kdmp={data.kdmp ?? []}
                mapCenter={[data.profile.mapCenterLat, data.profile.mapCenterLng]}
                canDelete={canDelete}
                onRefresh={() => void onRefresh()}
                onNotify={(type, msg) => onToast(type === 'error' ? 'error' : 'success', msg)}
              />
            )}
            {activeTab === 'assets' && (
              <DistrictAssetsModule
                mapCenter={[data.profile.mapCenterLat, data.profile.mapCenterLng]}
                districtName={data.profile.districtName}
                onNotify={(type, msg) => onToast(type === 'error' ? 'error' : 'success', msg)}
              />
            )}
            {(activeTab === 'coord_monev' || activeTab === 'coord_agg' || activeTab === 'coord_dir') && (
              <VillageCoordinationModule
                subTab={coordSubTab}
                onSubTabChange={(t) =>
                  setActiveTab(
                    t === 'aggregates' ? 'coord_agg' : t === 'directory' ? 'coord_dir' : 'coord_monev',
                  )
                }
                villages={data.villages}
                staff={data.staff ?? []}
                onRefreshParent={() => void onRefresh()}
                onNotify={(type, msg) => onToast(type === 'error' ? 'error' : 'success', msg)}
              />
            )}
            {activeTab === 'employees' && (
              <EmployeesModule
                officials={data.officials}
                districtName={data.profile.districtName}
                onRefreshParent={() => void onRefresh()}
                onNotify={(type, msg) => onToast(type === 'error' ? 'error' : 'success', msg)}
              />
            )}
            {activeTab === 'guestbook' && (
              <GuestbookModule
                officials={data.officials}
                districtName={data.profile.districtName}
                address={data.profile.address}
                onNotify={(type, msg) => onToast(type === 'error' ? 'error' : 'success', msg)}
              />
            )}
            {activeTab === 'awards' && (
              <AwardsModule
                categories={data.awardCategories ?? []}
                awards={data.awards ?? []}
                canDelete={canDelete}
                onRefresh={() => void onRefresh()}
                onNotify={(type, msg) => onToast(type === 'error' ? 'error' : 'success', msg)}
              />
            )}
            {activeTab === 'sppd' && (
              <SppdModule
                data={data}
                onRefresh={onRefresh}
                onToast={onToast}
              />
            )}
            {activeTab === 'dpa' && (
              <DpaSkpdModule
                data={data}
                onRefreshDashboard={onRefresh}
                onToast={onToast}
              />
            )}
            {(activeTab === 'cms_news' || activeTab === 'news') && (
              <div className="space-y-4 sm:space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-1 overflow-x-auto max-w-full rounded-xl border border-slate-200 bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setCmsNewsTab('news')}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        cmsNewsTab === 'news'
                          ? 'bg-white text-[#0F294A] shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Newspaper className="h-3.5 w-3.5 shrink-0" />
                      Berita &amp; Pengumuman
                    </button>
                    <button
                      type="button"
                      onClick={() => setCmsNewsTab('agenda')}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        cmsNewsTab === 'agenda'
                          ? 'bg-white text-[#0F294A] shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                      Agenda Camat
                    </button>
                  </div>
                </div>
                {cmsNewsTab === 'news' ? (
                  <NewsEditorModule
                    news={data.news}
                    onRefresh={() => void onRefresh()}
                    onNotify={(type, msg) => onToast(type === 'error' ? 'error' : 'success', msg)}
                  />
                ) : (
                  <CmsAgendasPanel
                    onNotify={(type, msg) => onToast(type === 'error' ? 'error' : 'success', msg)}
                    onChanged={() => void onRefresh()}
                  />
                )}
              </div>
            )}
            {activeTab === 'cms_docs' && (
              <CmsDocumentsPanel
                onNotify={(type, msg) => onToast(type === 'error' ? 'error' : 'success', msg)}
              />
            )}
            {activeTab === 'cms_complaints' && (
              <CmsComplaintsPanel
                onNotify={(type, msg) => onToast(type === 'error' ? 'error' : 'success', msg)}
                onChanged={() => void onRefresh()}
              />
            )}
            {activeTab === 'cms_gallery' && (
              <CmsGalleryPanel
                data={data}
                onRefreshParent={onRefresh}
                onNotify={(type, msg) => onToast(type === 'error' ? 'error' : 'success', msg)}
              />
            )}
            {activeTab === 'skm' && (
              <SkmModule
                skmSummary={data.skmSummary}
                skmSurveys={data.skmSurveys}
                districtName={data.profile.districtName}
                isSuperAdmin={isSuperAdmin}
                onRefresh={() => void onRefresh()}
                onNotify={(type, msg) => onToast(type === 'error' ? 'error' : 'success', msg)}
              />
            )}
            {activeTab === 'signage' && (
              <DigitalSignageModule
                signage={data.signage}
                onRefresh={() => void onRefresh()}
                onNotify={(type, msg) => onToast(type === 'error' ? 'error' : 'success', msg)}
              />
            )}
            {activeTab === 'reports' && (
              <ReportGeneratorModule data={data} onToast={onToast} />
            )}
            {activeTab === 'profile' && (
              <ProfileSettingsModule
                data={data}
                onRefresh={onRefresh}
                onToast={onToast}
              />
            )}
            {activeTab === 'users' && isSuperAdmin && (
              <AdminUsersModule
                data={data}
                onRefresh={onRefresh}
                onToast={onToast}
              />
            )}
            {activeTab === 'specs' && <TechnicalSpecModule onToast={onToast} />}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
