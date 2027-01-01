import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  Phone,
  Search,
  Share2,
  Check,
  CheckCircle2,
  AlertTriangle,
  X,
  Building2,
  Video,
} from 'lucide-react';
import type { NewsItem, PublicPortalData, Village } from '../shared/types.ts';
import {
  extractInstagramPostCode,
  extractTiktokVideoId,
  extractYoutubeId,
  formatCompactRupiah,
  formatDateLong,
  formatDateTime,
  formatFileSize,
  formatNumber,
  formatPercent,
  getSocialShareUrls,
  safeImageUrl,
  sanitizeExternalUrl,
} from '../shared/format.ts';
import { sanitizeClientHtml } from '../shared/sanitizeClientHtml.ts';
import { DistrictEmblem } from './DistrictEmblem.tsx';
import { OfficialsCarousel } from './OfficialsCarousel.tsx';
import { AwardsGallery } from './AwardsGallery.tsx';
import { SumedangBackdrop, SundaOrnamentDivider, ThemeToggleButton } from './SumedangBackdrop.tsx';

// Lazy-load Leaflet WebGIS so initial smartphone render doesn't wait for the map bundle
const VillageWebGis = lazy(() =>
  import('./VillageWebGis.tsx').then((m) => ({ default: m.VillageWebGis })),
);

interface PublicPortalProps {
  data: PublicPortalData;
  onEnterAdmin: () => void;
  onOpenBudgetTransparency?: () => void;
  onNavigate?: (path: string) => void;
  initialNewsSlug?: string | null;
}

const DEFAULT_HERO = '/src/assets/images/hero_sumedang_highlands_1798724405246.jpg';

export function PublicPortal({
  data,
  onEnterAdmin,
  onOpenBudgetTransparency,
  onNavigate,
  initialNewsSlug,
}: PublicPortalProps) {
  const {
    profile,
    officials,
    stats,
    villages,
    news,
    sops,
    awardCategories = [],
    awards = [],
    poiCategories = [],
    mapPois = [],
    agendas = [],
    externalLinks = [],
  } = data;
  const [heroError, setHeroError] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [profilOpen, setProfilOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const mapSectionRef = useRef<HTMLElement | null>(null);
  const [mapVisible, setMapVisible] = useState(false);

  useEffect(() => {
    const el = mapSectionRef.current;
    if (!el || mapVisible) return;
    if (typeof IntersectionObserver === 'undefined') {
      setMapVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setMapVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '240px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [mapVisible]);

  const navigateLink = (e: React.MouseEvent, path: string) => {
    setMobileMenuOpen(false);
    setInfoOpen(false);
    setProfilOpen(false);
    if (path === '/transparansi-anggaran' && onOpenBudgetTransparency) {
      e.preventDefault();
      onOpenBudgetTransparency();
      return;
    }
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  const [villageQuery, setVillageQuery] = useState('');
  const [syncFilter, setSyncFilter] = useState<'all' | 'online' | 'warning'>('all');
  const [expandedSopId, setExpandedSopId] = useState<number | null>(sops[0]?.id ?? null);
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');

  useEffect(() => {
    if (initialNewsSlug && news.length > 0) {
      const found = news.find((n) => n.slug === initialNewsSlug);
      if (found) setSelectedNews(found);
    }
  }, [initialNewsSlug, news]);

  const openNews = (item: NewsItem) => {
    setSelectedNews(item);
    setCopiedShare(false);
  };

  const filteredVillages = useMemo(() => {
    const q = (villageQuery || globalSearch).trim().toLowerCase();
    return villages.filter((v: Village) => {
      const matchFilter =
        syncFilter === 'all' ||
        (syncFilter === 'online' ? v.syncStatus === 'online' : v.syncStatus !== 'online');
      if (!matchFilter) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.kemendagriCode.toLowerCase().includes(q) ||
        v.headName.toLowerCase().includes(q) ||
        v.domainUrl.toLowerCase().includes(q)
      );
    });
  }, [villages, villageQuery, globalSearch, syncFilter]);

  const featuredNews = useMemo(() => news.find((n) => n.isFeatured) ?? news[0] ?? null, [news]);
  const secondaryNews = useMemo(
    () => news.filter((n) => n.id !== featuredNews?.id),
    [news, featuredNews],
  );

  const filteredSops = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return sops;
    return sops.filter(
      (s) =>
        s.serviceName.toLowerCase().includes(q) ||
        s.section.toLowerCase().includes(q) ||
        s.requirements.toLowerCase().includes(q),
    );
  }, [sops, globalSearch]);

  const heroImg = profile.heroImageUrl && profile.heroImageUrl.trim()
    ? profile.heroImageUrl
    : DEFAULT_HERO;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 relative">
      <SumedangBackdrop />
      <div className="civic-shell">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-2 sm:gap-8 px-3 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line brand mark + wordmark */}
          <a
            href="#beranda"
            className="flex items-center gap-2 text-sm sm:text-base font-bold tracking-tight text-[#0F294A] whitespace-nowrap min-w-0"
          >
            <DistrictEmblem logoUrl={profile.logoUrl} alt={`Logo ${profile.districtName}`} sizeClass="h-7 w-7 sm:h-8 sm:w-8 shrink-0" />
            <span className="truncate">Kec. {profile.districtName}</span>
          </a>

          {/* Zone 2: Concise single-line text links + Profil dropdown */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#beranda" className="hover:text-[#0F294A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Beranda
            </a>
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfilOpen((o) => !o)}
                onBlur={() => setTimeout(() => setProfilOpen(false), 180)}
                className="inline-flex items-center gap-1 hover:text-[#0F294A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Profil
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {profilOpen && (
                <div className="absolute left-0 top-full mt-2 w-48 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg z-40">
                  <a
                    href="/profil?tab=visi"
                    className="block px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0F294A]"
                  >
                    Visi &amp; Misi
                  </a>
                  <a
                    href="/profil?tab=sejarah"
                    className="block px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0F294A]"
                  >
                    Sejarah Kecamatan
                  </a>
                  <a
                    href="/profil?tab=batas"
                    className="block px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0F294A]"
                  >
                    Batas Wilayah
                  </a>
                </div>
              )}
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setInfoOpen((o) => !o);
                  setProfilOpen(false);
                }}
                onBlur={() => setTimeout(() => setInfoOpen(false), 180)}
                className="inline-flex items-center gap-1 hover:text-[#0F294A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Informasi
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {infoOpen && (
                <div className="absolute left-0 top-full mt-2 w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg z-40">
                  <a
                    href="/dokumen-publik"
                    onClick={(e) => navigateLink(e, '/dokumen-publik')}
                    className="block px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0F294A]"
                  >
                    Dokumen Publik &amp; SOP
                  </a>
                  <a
                    href="/pengaduan"
                    onClick={(e) => navigateLink(e, '/pengaduan')}
                    className="block px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0F294A]"
                  >
                    Pengaduan &amp; SP4N-LAPOR!
                  </a>
                  <a
                    href="/galeri"
                    onClick={(e) => navigateLink(e, '/galeri')}
                    className="block px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0F294A]"
                  >
                    Galeri &amp; Infografis
                  </a>
                  <a
                    href="/transparansi-anggaran"
                    onClick={(e) => navigateLink(e, '/transparansi-anggaran')}
                    className="block px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0F294A]"
                  >
                    Transparansi Anggaran
                  </a>
                </div>
              )}
            </div>
            <a href="#desa" className="hover:text-[#0F294A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Desa
            </a>
            <a href="#peta" className="hover:text-[#0F294A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Peta GIS
            </a>
            <a href="#berita" className="hover:text-[#0F294A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Berita
            </a>
          </nav>

          {/* Zone 3: 1 primary action + mobile drawer trigger */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onEnterAdmin}
              className="whitespace-nowrap shrink-0 min-h-[38px] rounded-lg bg-[#0F294A] px-3 sm:px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#193F6F] cursor-pointer"
            >
              <span className="sm:hidden">Admin</span>
              <span className="hidden sm:inline">Masuk Admin</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-slate-300 bg-white text-[#0F294A] hover:bg-slate-50 cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <nav
            aria-label="Navigasi seluler"
            className="md:hidden max-h-[calc(100vh-3.5rem)] overflow-y-auto border-t border-slate-200 bg-white px-4 py-4 shadow-lg space-y-4"
          >
            <div className="grid grid-cols-2 gap-2 text-sm font-medium">
              <a
                href="#beranda"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[42px] items-center rounded-lg border border-slate-200 px-3 text-slate-800 hover:bg-slate-50"
              >
                Beranda
              </a>
              <a
                href="#desa"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[42px] items-center rounded-lg border border-slate-200 px-3 text-slate-800 hover:bg-slate-50"
              >
                Direktori Desa
              </a>
              <a
                href="#peta"
                onClick={() => {
                  setMapVisible(true);
                  setMobileMenuOpen(false);
                }}
                className="flex min-h-[42px] items-center rounded-lg border border-slate-200 px-3 text-slate-800 hover:bg-slate-50"
              >
                Peta WebGIS
              </a>
              <a
                href="#berita"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[42px] items-center rounded-lg border border-slate-200 px-3 text-slate-800 hover:bg-slate-50"
              >
                Berita &amp; Agenda
              </a>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Profil Kecamatan
              </div>
              <div className="space-y-1 text-sm">
                <a
                  href="/profil?tab=visi"
                  onClick={(e) => navigateLink(e, '/profil?tab=visi')}
                  className="flex min-h-[40px] items-center rounded-lg px-3 text-slate-700 hover:bg-slate-50"
                >
                  Visi &amp; Misi
                </a>
                <a
                  href="/profil?tab=sejarah"
                  onClick={(e) => navigateLink(e, '/profil?tab=sejarah')}
                  className="flex min-h-[40px] items-center rounded-lg px-3 text-slate-700 hover:bg-slate-50"
                >
                  Sejarah Kecamatan
                </a>
                <a
                  href="/profil?tab=batas"
                  onClick={(e) => navigateLink(e, '/profil?tab=batas')}
                  className="flex min-h-[40px] items-center rounded-lg px-3 text-slate-700 hover:bg-slate-50"
                >
                  Batas Wilayah
                </a>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Informasi &amp; Layanan Publik
              </div>
              <div className="space-y-1 text-sm">
                <a
                  href="/dokumen-publik"
                  onClick={(e) => navigateLink(e, '/dokumen-publik')}
                  className="flex min-h-[40px] items-center rounded-lg px-3 text-slate-700 hover:bg-slate-50"
                >
                  Dokumen Publik &amp; SOP
                </a>
                <a
                  href="/pengaduan"
                  onClick={(e) => navigateLink(e, '/pengaduan')}
                  className="flex min-h-[40px] items-center rounded-lg px-3 text-slate-700 hover:bg-slate-50"
                >
                  Pengaduan &amp; SP4N-LAPOR!
                </a>
                <a
                  href="/galeri"
                  onClick={(e) => navigateLink(e, '/galeri')}
                  className="flex min-h-[40px] items-center rounded-lg px-3 text-slate-700 hover:bg-slate-50"
                >
                  Galeri &amp; Infografis
                </a>
                <a
                  href="/transparansi-anggaran"
                  onClick={(e) => navigateLink(e, '/transparansi-anggaran')}
                  className="flex min-h-[40px] items-center rounded-lg px-3 text-slate-700 hover:bg-slate-50"
                >
                  Transparansi Anggaran DPA
                </a>
                <a
                  href="/buku-tamu"
                  onClick={(e) => navigateLink(e, '/buku-tamu')}
                  className="flex min-h-[40px] items-center rounded-lg px-3 text-slate-700 hover:bg-slate-50"
                >
                  Buku Tamu Digital QR
                </a>
                <a
                  href="/skm"
                  onClick={(e) => navigateLink(e, '/skm')}
                  className="flex min-h-[40px] items-center rounded-lg px-3 text-slate-700 hover:bg-slate-50"
                >
                  Survei Kepuasan Masyarakat (SKM)
                </a>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3 flex items-center justify-between gap-2">
              <ThemeToggleButton />
            </div>
          </nav>
        )}
      </header>

      <main>
        {/* Hero Section */}
        <section id="beranda" className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-semibold text-slate-500">
                  {profile.heroKicker || `Pemerintah Kabupaten ${profile.regencyName} · Provinsi ${profile.provinceName} · Kode ${profile.districtCode}`}
                </p>
                <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#0F294A] sm:text-4xl lg:text-[42px] lg:leading-[1.15] [text-wrap:balance]">
                  {profile.heroTitle || `Portal Pemerintahan Kecamatan ${profile.districtName}`}
                </h1>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
                  {profile.heroSubtitle || `${profile.tagline}. Pusat integrasi data desa mandiri secara real-time, verifikasi berjenjang lintas seksi, pemetaan wilayah WebGIS, serta layanan administrasi terpadu.`}
                </p>

                {/* Quick search bar below headline (not in top bar) */}
                <div className="mt-7 max-w-lg">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={globalSearch}
                      onChange={(e) => setGlobalSearch(e.target.value)}
                      placeholder="Cari desa, kode Kemendagri, atau persyaratan layanan..."
                      className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white"
                    />
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2.5 sm:gap-3">
                    <a
                      href={profile.heroPrimaryCtaUrl || '#desa'}
                      className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 sm:px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#193F6F]"
                    >
                      {profile.heroPrimaryCtaLabel || 'Lihat Direktori Desa'}
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </a>
                    <a
                      href={profile.heroSecondaryCtaUrl || '#layanan'}
                      className="civic-3d-btn inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 sm:px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      {profile.heroSecondaryCtaLabel || 'Standar Pelayanan'}
                    </a>
                    <ThemeToggleButton />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                {heroError ? (
                  <div className="flex h-full min-h-[220px] sm:min-h-[300px] flex-col items-center justify-center bg-gradient-to-br from-[#0F294A] to-[#193F6F] p-8 text-center text-white">
                    <Building2 className="mb-3 h-12 w-12 text-emerald-300" />
                    <p className="text-lg font-semibold">Kecamatan {profile.districtName}</p>
                    <p className="mt-1 text-sm text-slate-200">
                      Kabupaten {profile.regencyName}, {profile.provinceName}
                    </p>
                  </div>
                ) : (
                  <>
                    <img
                      src={heroImg}
                      alt={`Kawasan Pemerintahan Kecamatan ${profile.districtName}`}
                      referrerPolicy="no-referrer"
                      fetchPriority="high"
                      decoding="async"
                      onError={() => setHeroError(true)}
                      className="h-[220px] sm:h-[300px] w-full object-cover lg:h-full"
                    />
                    <div
                      className="pointer-events-none absolute inset-0 bg-[#0B1E36]"
                      style={{ opacity: Math.max(0, Math.min(0.45, ((profile.heroOverlayOpacity ?? 25) - 20) / 160)) }}
                    />
                  </>
                )}
              </div>
            </div>

            {/* Full-width 4-column Aggregate KPI Strip */}
            <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-2 lg:grid-cols-4">
              <div className="bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Total Penduduk Terverifikasi</p>
                <p className="mt-2 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                  {formatNumber(stats.totalPopulation)}
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {formatNumber(stats.totalHouseholds)} Kepala Keluarga · Des 2026
                </p>
              </div>
              <div className="bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Portal Desa Terintegrasi</p>
                <p className="mt-2 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                  {stats.onlineVillages} / {stats.totalVillages}
                </p>
                <p className="mt-1 text-xs text-emerald-700">
                  Desa aktif mengirim sinkronisasi
                </p>
              </div>
              <div className="bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Capaian PBB-P2 Kecamatan</p>
                <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {stats.pbbPercentage.toFixed(1).replace('.', ',')}%
                </p>
                <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                  {formatCompactRupiah(stats.pbbRealized)} dari {formatCompactRupiah(stats.pbbTarget)}
                </p>
              </div>
              <div className="bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Layanan Surat Selesai (TTE)</p>
                <p className="mt-2 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                  {formatNumber(stats.totalLettersCompleted)}
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {formatNumber(stats.totalLettersPending)} sedang diproses · {formatNumber(stats.totalPosyandu)} Posyandu
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Direktori Portal Desa Terintegrasi */}
        <section id="desa" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#0F294A] sm:text-3xl">
                Direktori Portal Desa Terintegrasi
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Seluruh portal desa mandiri di wilayah Kecamatan {profile.districtName} yang terhubung dengan pusat data kecamatan.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={villageQuery}
                  onChange={(e) => setVillageQuery(e.target.value)}
                  placeholder="Saring nama desa..."
                  className="rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-800"
                />
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
                {[
                  { id: 'all' as const, label: 'Semua' },
                  { id: 'online' as const, label: 'Terhubung' },
                  { id: 'warning' as const, label: 'Tertunda' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSyncFilter(f.id)}
                    className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                      syncFilter === f.id
                        ? 'bg-white text-[#0F294A] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredVillages.length === 0 ? (
            <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                Tidak ada desa yang sesuai dengan kata kunci pencarian.
              </p>
              <button
                type="button"
                onClick={() => {
                  setVillageQuery('');
                  setGlobalSearch('');
                  setSyncFilter('all');
                }}
                className="mt-3 text-xs font-semibold text-[#0F294A] underline"
              >
                Reset pencarian
              </button>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {filteredVillages.map((v) => {
                const isOnline = v.syncStatus === 'online';
                return (
                  <article
                    key={v.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-[#0F294A]/40"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-slate-500 tabular-nums">
                          {v.kemendagriCode}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            isOnline ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {isOnline ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <AlertTriangle className="h-3.5 w-3.5" />
                          )}
                          {isOnline ? 'Terhubung' : 'Tertunda'}
                        </span>
                      </div>

                      <h3 className="mt-3 text-lg font-bold text-[#0F294A]">
                        {v.statusType} {v.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {v.headTitle}: {v.headName}
                      </p>
                      <p className="mt-1 font-mono text-xs text-slate-600 truncate">
                        {v.domainUrl}
                      </p>

                      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
                        <div>
                          <dt className="text-slate-400">Penduduk</dt>
                          <dd className="mt-0.5 font-mono font-semibold text-slate-800 tabular-nums">
                            {formatNumber(v.population?.totalPopulation ?? 0)} jiwa
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-400">PBB Lunas</dt>
                          <dd className="mt-0.5 font-mono font-semibold text-emerald-700 tabular-nums">
                            {formatPercent(v.pbb?.realizedAmount ?? 0, v.pbb?.targetAmount ?? 0)}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <p className="mb-2.5 text-[11px] text-slate-400 tabular-nums">
                        Sinkronisasi: {formatDateTime(v.lastSyncAt)}
                      </p>
                      <a
                        href={sanitizeExternalUrl(v.domainUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F294A] transition-colors hover:bg-[#0F294A] hover:border-[#0F294A] hover:text-white"
                      >
                        Kunjungi Portal Desa
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Peta Interaktif WebGIS (lazy-mounted on scroll for fast mobile loading) */}
        <section id="peta" ref={mapSectionRef} className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:py-14 sm:px-6 lg:px-8">
            <div className="mb-6 max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight text-[#0F294A] sm:text-3xl">
                Peta Interaktif Kecamatan (WebGIS)
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Eksplorasi sebaran kependudukan, realisasi Pajak Bumi dan Bangunan (PBB-P2), serta fasilitas kesehatan Posyandu di tiap desa.
              </p>
            </div>
            {mapVisible ? (
              <Suspense
                fallback={
                  <div className="flex h-[320px] sm:h-[420px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500">
                    Memuat peta interaktif WebGIS...
                  </div>
                }
              >
                <VillageWebGis
                  villages={villages}
                  poiCategories={poiCategories}
                  mapPois={mapPois}
                  centerLat={profile.mapCenterLat}
                  centerLng={profile.mapCenterLng}
                />
              </Suspense>
            ) : (
              <div className="flex h-[260px] flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-6 text-center">
                <MapPin className="h-8 w-8 text-[#0F294A]" />
                <p className="text-sm text-slate-600">
                  Peta dimuat saat Anda menggulir ke bagian ini agar hemat kuota &amp; lebih ringan di smartphone.
                </p>
                <button
                  type="button"
                  onClick={() => setMapVisible(true)}
                  className="min-h-[42px] rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193F6F] cursor-pointer"
                >
                  Muat Peta Interaktif
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Berita & Pengumuman (3-Tier Editorial Layout) */}
        <section id="berita" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="mb-7 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#0F294A] sm:text-3xl">
                Berita & Pengumuman Kecamatan
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Informasi resmi, jadwal koordinasi desa, dan publikasi data terbuka.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
            {featuredNews && (
              <article
                onClick={() => openNews(featuredNews)}
                className="lg:col-span-7 cursor-pointer overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-[#0F294A]/40"
              >
                {featuredNews.imageUrl && (
                  <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100">
                    <img
                      src={featuredNews.imageUrl}
                      alt={featuredNews.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-[#0F294A]">{featuredNews.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDateLong(featuredNews.publishedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{featuredNews.authorName}</span>
                  </div>
                  <h3 className="mt-2.5 text-xl sm:text-2xl font-bold leading-snug text-slate-900">
                    {featuredNews.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {featuredNews.excerpt}
                  </p>
                  <button
                    type="button"
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F294A] hover:underline"
                  >
                    Baca selengkapnya
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </article>
            )}

            <div className="lg:col-span-5 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
              {secondaryNews.map((item) => (
                <article
                  key={item.id}
                  onClick={() => openNews(item)}
                  className="flex cursor-pointer gap-3 sm:gap-4 p-4 sm:p-5 transition-colors hover:bg-slate-50"
                >
                  {item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-20 w-24 shrink-0 rounded-lg object-cover bg-slate-100"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span className="font-semibold text-emerald-700">{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateLong(item.publishedAt)}</span>
                    </div>
                    <h3 className="mt-1 text-sm font-bold leading-snug text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">{item.excerpt}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Agenda Camat Terdekat & Akses Layanan CMS */}
          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-[#0F294A]" />
                  <h3 className="text-sm font-bold text-[#0F294A]">Agenda Camat Terdekat</h3>
                </div>
                <span className="text-xs text-slate-500">Jadwal Resmi Kecamatan</span>
              </div>
              {agendas.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs text-slate-500">
                  Belum ada jadwal agenda kegiatan yang dipublikasikan.
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {agendas.slice(0, 4).map((ag) => (
                    <div key={ag.id} className="flex flex-col gap-1.5 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 hover:bg-slate-50/70 transition-colors">
                      <div className="min-w-0">
                        <div className="text-xs text-slate-500">
                          <span className="font-semibold text-emerald-700">{ag.category}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{formatDateLong(ag.eventDate)}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{ag.startTime}–{ag.endTime}</span>
                        </div>
                        <div className="mt-0.5 text-sm font-semibold text-slate-900 truncate">
                          {ag.title}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 truncate">
                          {ag.location} · {ag.picUnit}
                        </div>
                      </div>
                      <span className={`text-xs font-semibold shrink-0 ${
                        ag.status === 'Selesai'
                          ? 'text-emerald-700'
                          : ag.status === 'Berlangsung'
                            ? 'text-blue-700'
                            : ag.status === 'Dibatalkan'
                              ? 'text-rose-700'
                              : 'text-amber-700'
                      }`}>
                        {ag.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-4 space-y-4">
              <a
                href="/pengaduan"
                onClick={(e) => navigateLink(e, '/pengaduan')}
                className="block rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-[#0F294A]/40"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F294A]">
                  <Megaphone className="h-4 w-4 text-emerald-600" />
                  Pengaduan &amp; Aspirasi
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Sampaikan laporan layanan publik, lacak kode tiket, atau eskalasi ke portal nasional SP4N-LAPOR!.
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#0F294A]">
                  Buka kanal laporan <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </a>
              <a
                href="/dokumen-publik"
                onClick={(e) => navigateLink(e, '/dokumen-publik')}
                className="block rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-[#0F294A]/40"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F294A]">
                  <FileText className="h-4 w-4 text-[#0F294A]" />
                  Produk Hukum &amp; Dokumen
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Unduh Renstra, Renja, LKJIP, SOP Pelayanan, Maklumat Pelayanan, dan keputusan resmi kecamatan.
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#0F294A]">
                  Lihat katalog dokumen <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </a>
            </div>
          </div>
        </section>

        {/* Standar Pelayanan (SOP) & Profil Pimpinan */}
        <section id="layanan" className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <h2 className="text-2xl font-bold tracking-tight text-[#0F294A] sm:text-3xl">
                  Standar Pelayanan Kecamatan (SOP)
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Seluruh layanan administrasi terpadu bebas biaya sesuai standar waktu pelayanan PATEN.
                </p>

                <div className="mt-6 divide-y divide-slate-200 rounded-xl border border-slate-200">
                  {filteredSops.map((sop) => {
                    const isOpen = expandedSopId === sop.id;
                    return (
                      <div key={sop.id} className="bg-white first:rounded-t-xl last:rounded-b-xl">
                        <button
                          type="button"
                          onClick={() => setExpandedSopId(isOpen ? null : sop.id)}
                          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50"
                        >
                          <div className="min-w-0">
                            <div className="text-xs text-slate-500">
                              <span className="font-mono">{sop.code}</span> · {sop.section} ·{' '}
                              <span className="text-emerald-700 font-medium">{sop.feeLabel}</span>
                            </div>
                            <div className="mt-1 text-sm font-bold text-slate-900">
                              {sop.serviceName}
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="hidden sm:inline text-xs font-medium text-slate-500">
                              {sop.durationLabel}
                            </span>
                            {isOpen ? (
                              <ChevronUp className="h-4 w-4 text-slate-500" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-slate-500" />
                            )}
                          </div>
                        </button>
                        {isOpen && (
                          <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-4 text-sm text-slate-700">
                            <p className="text-xs font-semibold text-slate-500">Persyaratan Dokumen:</p>
                            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                              {sop.requirements
                                .split('\n')
                                .filter(Boolean)
                                .map((req, i) => (
                                  <li key={i}>{req}</li>
                                ))}
                            </ul>
                            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5" /> Estimasi: {sop.durationLabel}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <FileText className="h-3.5 w-3.5" /> Dasar Hukum: {sop.legalBasis}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="civic-card rounded-xl border border-slate-200 bg-slate-50/70 p-6 space-y-3">
                  <h3 className="text-base font-bold text-[#0F294A]">
                    Informasi Jam Pelayanan
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {profile.serviceHours}
                  </p>
                  <p className="text-xs text-slate-500">
                    Seluruh layanan rekomendasi dan legalisasi administrasi di Kecamatan {profile.districtName} tidak dipungut biaya (Rp 0). Bawa surat pengantar desa serta KTP-el/KK asli saat verifikasi loket.
                  </p>
                  <div className="pt-2 border-t border-slate-200/80 text-xs text-slate-600 space-y-1">
                    <div className="font-semibold text-[#0F294A]">Alamat Kantor</div>
                    <div>{profile.address}, {profile.postalCode}</div>
                    <div className="font-mono">{profile.phone}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <SundaOrnamentDivider />

        {/* Pencapaian & Penghargaan Kecamatan Gallery (with editable category filters) */}
        <section id="penghargaan" className="border-t border-slate-200 bg-slate-50">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <AwardsGallery categories={awardCategories} awards={awards} />
          </div>
        </section>

        {/* Compact Officials Mini Carousel (Org Chart is strictly in Admin Dashboard) */}
        <section id="pejabat" className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <OfficialsCarousel officials={officials} />
          </div>
        </section>

        {/* Tautan Layanan Eksternal Pemkab / Nasional */}
        {externalLinks.length > 0 && (
          <section className="border-t border-slate-200 bg-slate-50">
            <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between mb-5">
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-[#0F294A]">
                    Tautan Layanan Eksternal Pemerintah
                  </h2>
                  <p className="text-xs text-slate-600">
                    Portal resmi Pemerintah Kabupaten {profile.regencyName} dan layanan publik nasional.
                  </p>
                </div>
                <a
                  href="/galeri"
                  onClick={(e) => navigateLink(e, '/galeri')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F294A] hover:underline whitespace-nowrap"
                >
                  Lihat galeri &amp; tautan lengkap <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {externalLinks.slice(0, 6).map((link) => (
                  <a
                    key={link.id}
                    href={sanitizeExternalUrl(link.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs transition-colors hover:border-[#0F294A]/40 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#0F294A] truncate">{link.title}</div>
                      <div className="text-[11px] text-slate-500 truncate">{link.category}</div>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Institutional Footer */}
      <footer className="border-t border-slate-200 bg-[#0F294A] text-slate-200">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="md:col-span-5">
              <div className="flex items-center gap-3">
                <DistrictEmblem
                  logoUrl={profile.logoUrl}
                  alt={`Logo ${profile.districtName}`}
                  sizeClass="h-10 w-10"
                />
                <div>
                  <div className="text-base font-bold text-white">
                    Kecamatan {profile.districtName}
                  </div>
                  <div className="text-xs text-slate-300">
                    Kabupaten {profile.regencyName} · Provinsi {profile.provinceName}
                  </div>
                </div>
              </div>
              <p className="mt-4 max-w-md text-xs leading-relaxed text-slate-300">
                {profile.vision}
              </p>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-xs text-slate-300">
              <div className="font-semibold text-white">Kantor & Kontak Resmi</div>
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>
                  {profile.address}, Kode Pos {profile.postalCode}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="font-mono">{profile.phone}</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{profile.email}</span>
              </p>
              <p className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{profile.serviceHours}</span>
              </p>
            </div>

            <div className="md:col-span-3 space-y-2 text-xs text-slate-300">
              <div className="font-semibold text-white">Tautan Cepat</div>
              <ul className="space-y-1.5">
                <li><a href="#desa" className="hover:text-white">Direktori Portal Desa</a></li>
                <li><a href="#peta" className="hover:text-white">Peta WebGIS Kecamatan</a></li>
                <li><a href="#berita" className="hover:text-white">Berita &amp; Agenda</a></li>
                <li>
                  <a href="/dokumen-publik" onClick={(e) => navigateLink(e, '/dokumen-publik')} className="hover:text-white">
                    Dokumen Publik &amp; Produk Hukum
                  </a>
                </li>
                <li>
                  <a href="/pengaduan" onClick={(e) => navigateLink(e, '/pengaduan')} className="hover:text-white">
                    Pengaduan &amp; SP4N-LAPOR!
                  </a>
                </li>
                <li>
                  <a href="/galeri" onClick={(e) => navigateLink(e, '/galeri')} className="hover:text-white">
                    Galeri &amp; Infografis
                  </a>
                </li>
                <li><a href="#layanan" className="hover:text-white">Standar Pelayanan (SOP)</a></li>
                <li><a href="#penghargaan" className="hover:text-white">Pencapaian &amp; Penghargaan</a></li>
                <li>
                  <button type="button" onClick={onEnterAdmin} className="hover:text-white underline">
                    Login Admin & Operator
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-8 border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              © {new Date().getFullYear()} Pemerintah Kecamatan {profile.districtName}, Kabupaten {profile.regencyName}.
            </span>
            <span>Kode Wilayah Kemendagri {profile.districtCode}</span>
          </div>
        </div>
      </footer>

      {/* News Article Reader Modal */}
      {selectedNews && (() => {
        const shareUrl = `${window.location.origin}/berita/${selectedNews.slug}`;
        const share = getSocialShareUrls(shareUrl, selectedNews.title);
        const safeHtml = sanitizeClientHtml(selectedNews.content);
        const attachments = Array.isArray(selectedNews.attachments) ? selectedNews.attachments : [];
        const videos = Array.isArray(selectedNews.videoUrls) ? selectedNews.videoUrls : [];

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
            onClick={() => setSelectedNews(null)}
          >
            <div
              className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
                <div className="text-xs text-slate-500">
                  <span className="font-semibold text-[#0F294A]">{selectedNews.category}</span> ·{' '}
                  {formatDateLong(selectedNews.publishedAt)}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNews(null)}
                  aria-label="Tutup berita"
                  className="rounded p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {selectedNews.imageUrl && (
                <img
                  src={safeImageUrl(selectedNews.imageUrl)}
                  alt={selectedNews.title}
                  referrerPolicy="no-referrer"
                  className="max-h-80 w-full object-cover"
                />
              )}
              <div className="p-6 space-y-5">
                <div>
                  <h3 className="text-2xl font-bold text-[#0F294A] leading-snug">{selectedNews.title}</h3>
                  <p className="mt-1 text-xs text-slate-500">Oleh {selectedNews.authorName}</p>
                </div>

                {/* Social Share Buttons (with OpenGraph thumbnail URL) */}
                <div className="flex flex-wrap items-center gap-2 border-y border-slate-100 py-3">
                  <span className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1 mr-1">
                    <Share2 className="w-3.5 h-3.5" /> Bagikan:
                  </span>
                  <a
                    href={share.whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                  >
                    WhatsApp
                  </a>
                  <a
                    href={share.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                  >
                    Facebook
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(share.instagramText).then(() => {
                        setCopiedShare(true);
                        setTimeout(() => setCopiedShare(false), 2500);
                      });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedShare ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : null}
                    {copiedShare ? 'Tautan & Caption Disalin' : 'Instagram / Salin Link'}
                  </button>
                </div>

                {/* Rich Text Content (sanitized) */}
                <div
                  className="text-sm leading-relaxed text-slate-700 space-y-3 [&_a]:text-[#0F294A] [&_a]:underline [&_img]:max-w-full [&_img]:rounded-lg [&_p]:mb-3"
                  dangerouslySetInnerHTML={{ __html: safeHtml }}
                />

                {/* Video Embeds / Links */}
                {videos.length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F294A] flex items-center gap-1.5">
                      <Video className="w-4 h-4 text-[#059669]" /> Video Terkait
                    </h4>
                    <div className="grid grid-cols-1 gap-3">
                      {videos.map((v, i) => {
                        const ytId = v.platform === 'youtube' ? extractYoutubeId(v.url) : null;
                        const ttId = v.platform === 'tiktok' ? extractTiktokVideoId(v.url) : null;
                        const igCode = v.platform === 'instagram' ? extractInstagramPostCode(v.url) : null;

                        if (ytId) {
                          return (
                            <div key={i} className="aspect-video w-full rounded-xl overflow-hidden border border-slate-200 bg-black">
                              <iframe
                                src={`https://www.youtube.com/embed/${ytId}`}
                                title={v.title || 'Video YouTube'}
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                                className="w-full h-full border-0"
                              />
                            </div>
                          );
                        }
                        return (
                          <a
                            key={i}
                            href={sanitizeExternalUrl(v.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm hover:bg-slate-100"
                          >
                            <span className="font-medium text-[#0F294A]">
                              <span className="uppercase text-[10px] font-bold text-[#059669] mr-2">{v.platform}</span>
                              {v.title || (ttId ? `Video TikTok #${ttId}` : igCode ? `Postingan Instagram` : v.url)}
                            </span>
                            <ExternalLink className="w-4 h-4 text-slate-500 shrink-0" />
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Uploaded Document Attachments */}
                {attachments.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F294A] flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-[#059669]" /> Lampiran Dokumen Resmi
                    </h4>
                    <div className="space-y-2">
                      {attachments.map((att, i) => (
                        <a
                          key={i}
                          href={att.url}
                          download={att.name}
                          className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm hover:bg-slate-100"
                        >
                          <span className="truncate font-medium text-slate-800">
                            {att.name}
                            {att.sizeBytes ? <span className="ml-2 text-xs text-slate-500 font-normal">({formatFileSize(att.sizeBytes)})</span> : null}
                          </span>
                          <Download className="w-4 h-4 text-[#0F294A] shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
      </div>
    </div>
  );
}
