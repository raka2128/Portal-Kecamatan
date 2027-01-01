import React, { useEffect, useMemo, useState } from 'react';
import { Maximize2, Minimize2, ChevronLeft, ChevronRight, ArrowLeft, ShieldCheck, Megaphone, Info } from 'lucide-react';
import type { DigitalSignageConfig, DistrictProfile, SkmSummary } from '../shared/types';
import { extractYoutubeId, safeImageUrl } from '../shared/format';
import { QrCodeSvg } from './QrCodeSvg';
import { getSignageTheme } from './signageThemes';

interface SignagePayload {
  profile: DistrictProfile | null;
  signage: DigitalSignageConfig | null;
  skmSummary?: SkmSummary;
}

export const DigitalSignagePage: React.FC = () => {
  const [data, setData] = useState<SignagePayload | null>(null);
  const [now, setNow] = useState<Date>(new Date());
  const [videoIdx, setVideoIdx] = useState(0);
  const [annIdx, setAnnIdx] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const loadSignage = async () => {
    try {
      const res = await fetch('/api/public/signage');
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch {
      // Keep last known signage state
    }
  };

  useEffect(() => {
    loadSignage();
    const refreshTimer = setInterval(loadSignage, 60_000);
    return () => clearInterval(refreshTimer);
  }, []);

  useEffect(() => {
    const clock = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(clock);
  }, []);

  const playlist = useMemo(
    () => (data?.signage?.playlistJson ?? []).slice(0, 5),
    [data],
  );
  const announcements = useMemo(
    () => data?.signage?.announcementsJson ?? [],
    [data],
  );
  const intervalMs = Math.max(15, data?.signage?.rotateIntervalSec ?? 180) * 1000;

  useEffect(() => {
    if (playlist.length <= 1) return;
    const t = setInterval(() => {
      setVideoIdx((prev) => (prev + 1) % playlist.length);
    }, intervalMs);
    return () => clearInterval(t);
  }, [playlist.length, intervalMs]);

  useEffect(() => {
    if (announcements.length <= 1) return;
    const t = setInterval(() => {
      setAnnIdx((prev) => (prev + 1) % announcements.length);
    }, 9000);
    return () => clearInterval(t);
  }, [announcements.length]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const currentVideo = playlist[videoIdx % Math.max(1, playlist.length)];
  const currentYtId = currentVideo ? extractYoutubeId(currentVideo.url) : null;
  const currentAnn = announcements[annIdx % Math.max(1, announcements.length)];
  const theme = getSignageTheme(data?.signage?.colorTheme);
  const layoutTemplate = data?.signage?.layoutTemplate || 'classic_left';
  const isDarkTheme = theme.id === 'high_contrast_dark';

  const dateText = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);
  const timeText = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);

  const skmUrl = `${window.location.origin}/skm`;
  const tickerContent = `${dateText} · ${timeText} WIB   •   ${data?.signage?.agendaTickerText || 'Selamat datang di Pelayanan Terpadu Kecamatan Sumedang Utara'}`;

  const videoSection = (className: string) => (
    <section className={`flex flex-col gap-3 min-h-0 ${className}`}>
      <div className="flex-1 min-h-0 bg-[#0B1E36] rounded-2xl overflow-hidden border border-black/20 shadow-md relative flex items-center justify-center">
        {currentYtId ? (
          <iframe
            key={currentYtId}
            src={`https://www.youtube.com/embed/${currentYtId}?autoplay=1&mute=1&rel=0&modestbranding=1&loop=1&playlist=${currentYtId}`}
            title={currentVideo?.title || 'Video Informasi Pelayanan'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0"
          />
        ) : (
          <div className="text-center text-white/80 p-8">
            <div className="text-lg font-semibold">Menunggu Video Playlist YouTube</div>
            <p className="text-sm text-white/60 mt-1">Tambahkan link YouTube melalui Dashboard Admin → Layar Informasi.</p>
          </div>
        )}
      </div>

      <div className={`${theme.cardBg} border ${theme.cardBorder} rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 shrink-0 shadow-sm`}>
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-emerald-600">
            Tayangan {playlist.length > 0 ? `${(videoIdx % playlist.length) + 1} / ${playlist.length}` : '0 / 0'}
          </div>
          <div className={`text-sm font-semibold truncate ${theme.headingText}`}>
            {currentVideo?.title || 'Layar Informasi Pelayanan Publik'}
          </div>
        </div>
        {playlist.length > 1 && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setVideoIdx((p) => (p - 1 + playlist.length) % playlist.length)}
              className={`p-1.5 rounded-lg border ${theme.cardBorder} ${theme.headingText} hover:opacity-80 cursor-pointer`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setVideoIdx((p) => (p + 1) % playlist.length)}
              className={`p-1.5 rounded-lg border ${theme.cardBorder} ${theme.headingText} hover:opacity-80 cursor-pointer`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </section>
  );

  const maklumatCard = (extraClass = '') => (
    <div className={`${theme.cardBg} border ${theme.cardBorder} rounded-xl p-4 shadow-sm ${extraClass}`}>
      <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider mb-1.5 ${theme.headingText}`}>
        <ShieldCheck className="w-4 h-4 text-emerald-500" />
        Maklumat Pelayanan
      </div>
      <p className={`text-xs lg:text-[13px] leading-relaxed ${theme.bodyText}`}>
        {data?.signage?.maklumatText || 'Kami siap memberikan pelayanan terbaik sesuai standar pelayanan yang telah ditetapkan.'}
      </p>
    </div>
  );

  const announcementCard = (extraClass = '') => (
    <div className={`${theme.headerBg} text-white rounded-xl p-4 shadow-sm flex flex-col justify-between min-h-0 ${extraClass}`}>
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${theme.headerAccentText}`}>
            <Megaphone className="w-4 h-4" />
            {currentAnn?.tag || 'Pengumuman'}
          </span>
          {announcements.length > 1 && (
            <span className="text-[11px] font-mono text-white/70">
              {(annIdx % announcements.length) + 1}/{announcements.length}
            </span>
          )}
        </div>
        <h2 className="text-base lg:text-lg font-bold leading-snug">
          {currentAnn?.title || 'Informasi Resmi Kecamatan'}
        </h2>
        <p className="text-xs lg:text-sm text-white/90 mt-1.5 leading-relaxed">
          {currentAnn?.body || 'Pastikan kelengkapan dokumen sebelum mengajukan legalisasi surat.'}
        </p>
      </div>
      {announcements.length > 1 && (
        <div className="flex gap-1.5 mt-3">
          {announcements.map((_, idx) => (
            <span
              key={idx}
              className={`h-1 rounded-full transition-all ${idx === annIdx % announcements.length ? 'w-6 bg-emerald-400' : 'w-2 bg-white/30'}`}
            />
          ))}
        </div>
      )}
    </div>
  );

  const skmServiceCard = (extraClass = '') => (
    <div className={`${theme.cardBg} border ${theme.cardBorder} rounded-xl p-3.5 shadow-sm flex items-center gap-3 ${extraClass}`}>
      <div className="shrink-0 text-center bg-white p-1.5 rounded-lg border border-slate-200">
        <QrCodeSvg value={skmUrl} size={74} className="rounded border-0" />
        <div className="text-[9px] font-bold uppercase tracking-wide text-[#0F294A] mt-0.5">Scan SKM</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider mb-1 ${theme.headingText}`}>
          <Info className="w-3.5 h-3.5 text-emerald-500" />
          Informasi Pelayanan
        </div>
        <p className={`text-[11px] lg:text-xs leading-snug line-clamp-3 ${isDarkTheme ? 'text-slate-300' : 'text-slate-600'}`}>
          {data?.signage?.serviceInfoText}
        </p>
        {data?.skmSummary && (
          <div className={`mt-1.5 text-[11px] font-semibold tabular-nums ${isDarkTheme ? 'text-emerald-400' : 'text-emerald-700'}`}>
            IKM: {data.skmSummary.ikmConverted.toFixed(2).replace('.', ',')} (Mutu {data.skmSummary.serviceQuality} · {data.skmSummary.performanceLabel})
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen h-screen w-screen overflow-hidden flex flex-col transition-colors ${theme.pageBg} ${theme.headingText}`}>
      {/* Dynamic Official Header Bar */}
      <header className={`h-[11%] min-h-[68px] text-white px-6 flex items-center justify-between gap-4 shrink-0 border-b-4 ${theme.headerBg} ${theme.headerBorder}`}>
        <div className="flex items-center gap-4 min-w-0">
          <img
            src={safeImageUrl(data?.profile?.logoUrl) || '/src/assets/images/emblem_sumedang_utara_1798724194006.jpg'}
            alt="Lambang Kecamatan"
            className="w-12 h-12 rounded-lg object-cover border border-white/25 bg-white shrink-0"
          />
          <div className="min-w-0">
            <div className={`text-[11px] uppercase tracking-[0.2em] font-semibold truncate ${theme.headerAccentText}`}>
              {data?.profile?.letterheadLine1 || 'PEMERINTAH KABUPATEN SUMEDANG'}
            </div>
            <h1 className="text-xl lg:text-2xl font-bold tracking-tight truncate">
              {data?.profile?.letterheadLine2 || 'KECAMATAN SUMEDANG UTARA'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="hidden md:block text-right">
            <div className="text-xs text-white/80">{dateText}</div>
            <div className="text-xl font-mono font-bold tabular-nums tracking-wider text-white">{timeText} WIB</div>
          </div>
          <div className="flex items-center gap-1.5">
            <a
              href="/"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
              title="Kembali ke Portal"
            >
              <ArrowLeft className="w-4 h-4" />
            </a>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              title="Layar Penuh"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Dynamic 16:9 Canvas */}
      {layoutTemplate === 'announcement_board' ? (
        <main className="flex-1 min-h-0 p-4 lg:p-5 grid grid-cols-12 grid-rows-12 gap-4">
          {videoSection('col-span-12 lg:col-span-5 row-span-7')}
          {maklumatCard('col-span-12 lg:col-span-7 row-span-7 flex flex-col justify-center overflow-auto')}
          {announcementCard('col-span-12 lg:col-span-8 row-span-5')}
          {skmServiceCard('col-span-12 lg:col-span-4 row-span-5')}
        </main>
      ) : layoutTemplate === 'info_focus' ? (
        <main className="flex-1 min-h-0 p-4 lg:p-5 grid grid-cols-12 gap-4 lg:gap-5">
          <aside className="col-span-12 lg:col-span-5 flex flex-col gap-3.5 min-h-0 overflow-hidden">
            {maklumatCard('shrink-0')}
            {announcementCard('flex-1')}
            {skmServiceCard('shrink-0')}
          </aside>
          {videoSection('col-span-12 lg:col-span-7')}
        </main>
      ) : layoutTemplate === 'classic_left' ? (
        <main className="flex-1 min-h-0 p-4 lg:p-5 grid grid-cols-12 gap-4 lg:gap-5">
          {videoSection('col-span-12 lg:col-span-7')}
          <aside className="col-span-12 lg:col-span-5 flex flex-col gap-3.5 min-h-0 overflow-hidden">
            {maklumatCard('shrink-0')}
            {announcementCard('flex-1')}
            {skmServiceCard('shrink-0')}
          </aside>
        </main>
      ) : (
        <main className="flex-1 min-h-0 p-4 lg:p-5 grid grid-cols-12 gap-4 lg:gap-5">
          {videoSection('col-span-12 lg:col-span-8')}
          <aside className="col-span-12 lg:col-span-4 flex flex-col gap-3.5 min-h-0 overflow-hidden">
            {maklumatCard('shrink-0')}
            {announcementCard('flex-1')}
            {skmServiceCard('shrink-0')}
          </aside>
        </main>
      )}

      {/* Running Text Ticker */}
      <footer className={`h-[7%] min-h-[44px] flex items-center overflow-hidden shrink-0 border-t border-white/15 ${theme.tickerBg} ${theme.tickerText}`}>
        <div className={`${theme.accentBg} ${theme.accentText} h-full px-4 flex items-center text-xs font-bold uppercase tracking-wider whitespace-nowrap shrink-0 z-10`}>
          Agenda &amp; Waktu
        </div>
        <div className="flex-1 overflow-hidden relative">
          <div className="marquee-track whitespace-nowrap text-sm font-medium tracking-wide">
            <span className="inline-block pr-16">{tickerContent}</span>
            <span className="inline-block pr-16">{tickerContent}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
