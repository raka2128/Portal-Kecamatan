import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowLeft,
  Compass,
  Landmark,
  MapPin,
  ScrollText,
  Target,
  Phone,
  Mail,
  Clock,
} from 'lucide-react';
import type { PublicPortalData } from '../shared/types.ts';
import { DistrictEmblem } from './DistrictEmblem.tsx';
import { createKeylessTileLayers } from './mapTiles.ts';

type ProfileTab = 'visi' | 'sejarah' | 'batas';

const DEFAULT_LAT = -6.848898192839715;
const DEFAULT_LNG = 107.92749372520612;

export function DistrictProfilePage() {
  const [data, setData] = useState<PublicPortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ProfileTab>(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('tab');
    if (t === 'sejarah' || t === 'batas') return t;
    return 'visi';
  });

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  useEffect(() => {
    fetch('/api/public/portal')
      .then((r) => (r.ok ? r.json() : null))
      .then((json: PublicPortalData | null) => {
        if (json) setData(json);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const switchTab = (tab: ProfileTab) => {
    setActiveTab(tab);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', tab);
    window.history.replaceState({}, '', url.toString());
  };

  useEffect(() => {
    if (activeTab !== 'batas' || !mapContainerRef.current) return;
    const lat = data?.profile?.mapCenterLat ?? DEFAULT_LAT;
    const lng = data?.profile?.mapCenterLng ?? DEFAULT_LNG;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(mapContainerRef.current, {
      center: [lat, lng],
      zoom: 13,
      scrollWheelZoom: false,
    });
    const { defaultLayer, baseMaps } = createKeylessTileLayers();
    defaultLayer.addTo(map);
    L.control.layers(baseMaps, undefined, { position: 'topright' }).addTo(map);

    const officeIcon = L.divIcon({
      className: 'district-office-pin',
      html: `<div style="width:32px;height:32px;border-radius:9999px;background:#0F294A;border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:13px;">K</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });

    L.marker([lat, lng], { icon: officeIcon })
      .addTo(map)
      .bindPopup(
        `<div style="font-family:'Plus Jakarta Sans',sans-serif;font-size:12px;"><strong>Kantor Kecamatan ${data?.profile?.districtName || 'Sumedang Utara'}</strong><br/>${data?.profile?.address || ''}</div>`,
      )
      .openPopup();

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [activeTab, data?.profile?.mapCenterLat, data?.profile?.mapCenterLng, data?.profile?.address, data?.profile?.districtName]);

  const profile = data?.profile;
  const missionLines = (profile?.mission || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 sm:h-16 max-w-6xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6">
          <a href="/" className="flex items-center gap-2.5 min-w-0">
            <DistrictEmblem logoUrl={profile?.logoUrl} sizeClass="h-8 w-8 sm:h-10 sm:w-10 border border-slate-200 shrink-0" />
            <div className="min-w-0 leading-tight">
              <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-emerald-700 truncate">
                {profile?.regencyName || 'Kabupaten Sumedang'}
              </div>
              <div className="text-xs sm:text-sm font-extrabold text-[#0F294A] truncate">
                Kec. {profile?.districtName || 'Sumedang Utara'}
              </div>
            </div>
          </a>

          <a
            href="/"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 sm:px-3.5 py-2 text-xs font-semibold text-[#0F294A] hover:bg-slate-50 shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Kembali ke Beranda</span>
            <span className="sm:hidden">Beranda</span>
          </a>
        </div>
      </header>

      <section className="bg-gradient-to-r from-[#0F294A] via-[#153966] to-[#0F294A] text-white border-b-4 border-emerald-500">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10 sm:px-6">
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-300">
            Profil Resmi Pemerintahan Kecamatan
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight">
            {activeTab === 'visi' && 'Visi & Misi Kecamatan'}
            {activeTab === 'sejarah' && 'Sejarah Kecamatan Sumedang Utara'}
            {activeTab === 'batas' && 'Batas Wilayah & Geografis'}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-200">
            {profile?.address || 'Jl. Pendopo Tegal Kalong No. 1, Talun, Kec. Sumedang Utara, Kabupaten Sumedang, Jawa Barat 45621'}
          </p>

          <div className="mt-6 flex items-center gap-2 overflow-x-auto max-w-full pb-1 sm:flex-wrap sm:pb-0">
            <button
              type="button"
              onClick={() => switchTab('visi')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'visi' ? 'bg-emerald-500 text-white shadow' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Target className="h-4 w-4" />
              Visi &amp; Misi
            </button>
            <button
              type="button"
              onClick={() => switchTab('sejarah')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'sejarah' ? 'bg-emerald-500 text-white shadow' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <ScrollText className="h-4 w-4" />
              Sejarah Kecamatan
            </button>
            <button
              type="button"
              onClick={() => switchTab('batas')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'batas' ? 'bg-emerald-500 text-white shadow' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Compass className="h-4 w-4" />
              Batas Wilayah
            </button>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Memuat profil kecamatan...
          </div>
        ) : activeTab === 'visi' ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
                <Landmark className="h-4 w-4" />
                Visi
              </div>
              <blockquote className="mt-4 border-l-4 border-[#0F294A] pl-4 text-lg font-bold leading-relaxed text-[#0F294A]">
                “{profile?.vision || 'Terwujudnya Kecamatan Sumedang Utara yang Maju, Agamis, Sejahtera, dan Berdaya Saing.'}”
              </blockquote>
              <p className="mt-4 text-xs text-slate-500 leading-relaxed">
                {profile?.tagline}
              </p>
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F294A]">
                <Target className="h-4 w-4 text-emerald-600" />
                Misi Strategis
              </div>
              <ol className="mt-4 space-y-3">
                {missionLines.length > 0 ? (
                  missionLines.map((line, i) => (
                    <li key={i} className="flex gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-sm text-slate-700 leading-relaxed">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#0F294A] font-mono text-xs font-bold text-white">
                        {i + 1}
                      </span>
                      <span>{line.replace(/^\d+\.\s*/, '')}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-sm text-slate-500">Belum ada uraian misi yang disimpan.</li>
                )}
              </ol>
            </div>
          </div>
        ) : activeTab === 'sejarah' ? (
          <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <ScrollText className="h-4 w-4" />
              Jejak Sejarah Pemerintahan Wilayah
            </div>
            <h2 className="text-xl font-extrabold text-[#0F294A]">
              Sejarah Kecamatan {profile?.districtName || 'Sumedang Utara'}
            </h2>
            <div className="space-y-4 text-sm sm:text-[15px] leading-relaxed text-slate-700 whitespace-pre-line">
              {profile?.historyText ||
                'Kecamatan Sumedang Utara merupakan pusat pemerintahan dan aktivitas ekonomi di wilayah utara Kabupaten Sumedang, Jawa Barat. Wilayah ini terus berkembang menjadi kawasan pelayanan publik, pendidikan, dan permukiman strategis yang melayani 10 desa dan 3 kelurahan.'}
            </div>
          </article>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sebelah Utara</div>
                <div className="mt-1 text-sm font-bold text-[#0F294A]">{profile?.boundaryNorth || 'Belum diatur'}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sebelah Timur</div>
                <div className="mt-1 text-sm font-bold text-[#0F294A]">{profile?.boundaryEast || 'Belum diatur'}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sebelah Selatan</div>
                <div className="mt-1 text-sm font-bold text-[#0F294A]">{profile?.boundarySouth || 'Belum diatur'}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sebelah Barat</div>
                <div className="mt-1 text-sm font-bold text-[#0F294A]">{profile?.boundaryWest || 'Belum diatur'}</div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">Luas Wilayah</div>
                <div className="mt-1 font-mono text-base font-extrabold text-emerald-900 tabular-nums">
                  {profile?.totalAreaKm2 != null ? `${profile.totalAreaKm2.toFixed(2)} km²` : '± 27,82 km²'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F294A]">
                    <MapPin className="h-4 w-4 text-emerald-600" />
                    Lokasi Kantor Kecamatan
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {(profile?.mapCenterLat ?? DEFAULT_LAT).toFixed(6)}, {(profile?.mapCenterLng ?? DEFAULT_LNG).toFixed(6)}
                  </span>
                </div>
                <div ref={mapContainerRef} className="h-[360px] w-full" />
              </div>

              <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <h3 className="text-sm font-bold text-[#0F294A]">Alamat &amp; Kontak Kantor</h3>
                <div className="space-y-3 text-xs text-slate-600">
                  <div className="flex gap-2.5">
                    <MapPin className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                    <div>{profile?.address}</div>
                  </div>
                  <div className="flex gap-2.5">
                    <Phone className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                    <div className="font-mono">{profile?.phone}</div>
                  </div>
                  <div className="flex gap-2.5">
                    <Mail className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                    <div>{profile?.email}</div>
                  </div>
                  <div className="flex gap-2.5">
                    <Clock className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                    <div>{profile?.serviceHours}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
