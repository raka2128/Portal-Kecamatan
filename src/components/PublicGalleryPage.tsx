import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  Image as ImageIcon,
  RefreshCw,
  X,
} from 'lucide-react';
import type {
  DistrictProfile,
  ExternalLink as ExternalLinkItem,
  GalleryItem,
} from '../shared/types.ts';
import {
  formatDateLong,
  safeImageUrl,
  sanitizeExternalUrl,
} from '../shared/format.ts';
import { DistrictEmblem } from './DistrictEmblem.tsx';
import { SumedangBackdrop, ThemeToggleButton } from './SumedangBackdrop.tsx';

interface PublicGalleryPageProps {
  profile: DistrictProfile | null;
  onNavigateHome: () => void;
  onNavigate?: (path: string) => void;
}

export function PublicGalleryPage({
  profile,
  onNavigateHome,
  onNavigate,
}: PublicGalleryPageProps) {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [links, setLinks] = useState<ExternalLinkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<'all' | 'foto' | 'infografis'>('all');
  const [selected, setSelected] = useState<GalleryItem | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});

  const loadGallery = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/public/gallery');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memuat galeri.');
      setItems(json.items ?? []);
      setLinks(json.externalLinks ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat galeri.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGallery();
  }, [loadGallery]);

  const filteredItems = useMemo(() => {
    if (typeFilter === 'all') return items;
    return items.filter((i) => i.mediaType === typeFilter);
  }, [items, typeFilter]);

  const handleLink = (e: React.MouseEvent, path: string) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  const districtName = profile?.districtName || 'Sumedang Utara';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 relative">
      <SumedangBackdrop />
      <div className="civic-shell">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-2 sm:gap-8 px-3 sm:px-6 lg:px-8">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateHome();
              }}
              className="flex items-center gap-2 text-sm sm:text-base font-bold tracking-tight text-[#0F294A] whitespace-nowrap min-w-0"
            >
              <DistrictEmblem
                logoUrl={profile?.logoUrl ?? ''}
                alt={`Logo ${districtName}`}
                sizeClass="h-7 w-7 sm:h-8 sm:w-8 shrink-0"
              />
              <span className="truncate">Kec. {districtName}</span>
            </a>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <a
                href="/dokumen-publik"
                onClick={(e) => handleLink(e, '/dokumen-publik')}
                className="hover:text-[#0F294A] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Dokumen Publik
              </a>
              <a
                href="/pengaduan"
                onClick={(e) => handleLink(e, '/pengaduan')}
                className="hover:text-[#0F294A] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Pengaduan
              </a>
              <a
                href="/galeri"
                className="font-semibold text-[#0F294A] underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Galeri
              </a>
              <a
                href="/transparansi-anggaran"
                onClick={(e) => handleLink(e, '/transparansi-anggaran')}
                className="hover:text-[#0F294A] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Anggaran
              </a>
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <ThemeToggleButton compact />
              <button
                type="button"
                onClick={onNavigateHome}
                className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 sm:px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Beranda</span>
              </button>
            </div>
          </div>
          <nav
            aria-label="Navigasi informasi publik"
            className="flex md:hidden items-center gap-1 overflow-x-auto border-t border-slate-100 bg-slate-50/90 px-3 py-1.5 text-xs font-semibold"
          >
            <a href="/dokumen-publik" onClick={(e) => handleLink(e, '/dokumen-publik')} className="whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-slate-600 hover:bg-white">Dokumen</a>
            <a href="/pengaduan" onClick={(e) => handleLink(e, '/pengaduan')} className="whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-slate-600 hover:bg-white">Pengaduan</a>
            <a href="/galeri" className="whitespace-nowrap shrink-0 rounded-md bg-[#0F294A] px-2.5 py-1.5 text-white">Galeri</a>
            <a href="/transparansi-anggaran" onClick={(e) => handleLink(e, '/transparansi-anggaran')} className="whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-slate-600 hover:bg-white">Anggaran</a>
          </nav>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12 space-y-12">
          {/* Header */}
          <div className="border-b border-slate-200 pb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Dokumentasi &amp; Media Informasi · Kecamatan {districtName}
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#0F294A] sm:text-4xl [text-wrap:balance]">
                Galeri Kegiatan &amp; Infografis
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
                Arsip foto kegiatan pemerintahan, pelayanan PATEN, pemberdayaan masyarakat, serta infografis alur layanan publik Kecamatan {districtName}.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
                {[
                  { id: 'all' as const, label: 'Semua' },
                  { id: 'foto' as const, label: 'Foto Kegiatan' },
                  { id: 'infografis' as const, label: 'Infografis' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTypeFilter(tab.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      typeFilter === tab.id
                        ? 'bg-white text-[#0F294A] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-label="Muat ulang galeri"
                onClick={() => void loadGallery()}
                className="rounded-lg border border-slate-300 bg-white p-2 text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Gallery Grid */}
          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#0F294A]" />
              <p className="mt-3 text-sm text-slate-600">Memuat galeri dokumentasi...</p>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
              <p className="text-sm font-semibold text-rose-700">{error}</p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <ImageIcon className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-700">
                Belum ada dokumentasi untuk kategori ini.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredItems.map((item) => {
                const isBroken = brokenImages[item.id];
                const src = safeImageUrl(item.imageUrl);
                return (
                  <article
                    key={item.id}
                    onClick={() => setSelected(item)}
                    className="group cursor-pointer overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-[#0F294A]/40"
                  >
                    <div
                      className={`w-full overflow-hidden bg-slate-100 ${
                        item.mediaType === 'infografis' ? 'aspect-[4/3]' : 'aspect-[4/3]'
                      }`}
                    >
                      {isBroken || !src ? (
                        <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-400">
                          <ImageIcon className="h-10 w-10" />
                        </div>
                      ) : (
                        <img
                          src={src}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className={`h-full w-full transition-transform duration-300 group-hover:scale-[1.03] ${
                            item.mediaType === 'infografis'
                              ? 'object-contain bg-slate-50 p-2'
                              : 'object-cover'
                          }`}
                        />
                      )}
                    </div>
                    <div className="p-4">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <span
                          className={
                            item.mediaType === 'infografis'
                              ? 'font-semibold text-emerald-700'
                              : 'font-semibold text-[#0F294A]'
                          }
                        >
                          {item.mediaType === 'infografis' ? 'Infografis' : 'Foto Kegiatan'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.album}</span>
                      </div>
                      <h2 className="mt-1.5 text-sm font-bold leading-snug text-slate-900">
                        {item.title}
                      </h2>
                      {item.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                          {item.description}
                        </p>
                      )}
                      <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatDateLong(item.eventDate)}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* External Links Directory */}
          {links.length > 0 && (
            <section className="border-t border-slate-200 pt-10">
              <div className="mb-6">
                <h2 className="text-2xl font-bold tracking-tight text-[#0F294A]">
                  Tautan Layanan Eksternal Pemerintah
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Akses cepat ke portal resmi Pemerintah Kabupaten Sumedang, provinsi, dan kanal layanan publik nasional.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {links.map((link) => (
                  <a
                    key={link.id}
                    href={sanitizeExternalUrl(link.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-[#0F294A]/40 hover:bg-slate-50/70"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-emerald-700">{link.category}</span>
                        <ExternalLink className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      </div>
                      <h3 className="mt-2 text-sm font-bold text-[#0F294A]">{link.title}</h3>
                      {link.description && (
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {link.description}
                        </p>
                      )}
                    </div>
                    <div className="mt-3 font-mono text-[11px] text-slate-400 truncate">
                      {link.url}
                    </div>
                  </a>
                ))}
              </div>
            </section>
          )}
        </main>

        {/* Lightbox Modal */}
        {selected && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4"
            onClick={() => setSelected(null)}
          >
            <div
              className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-xl bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5">
                <div className="text-xs text-slate-500">
                  <span className="font-semibold text-[#0F294A]">
                    {selected.mediaType === 'infografis' ? 'Infografis' : 'Foto Kegiatan'}
                  </span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{selected.album}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{formatDateLong(selected.eventDate)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Tutup pratinjau"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="bg-slate-950 flex items-center justify-center max-h-[70vh] overflow-hidden">
                <img
                  src={safeImageUrl(selected.imageUrl)}
                  alt={selected.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[70vh] w-auto object-contain"
                />
              </div>
              <div className="p-5">
                <h3 className="text-lg font-bold text-[#0F294A]">{selected.title}</h3>
                {selected.description && (
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {selected.description}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
