import { lazy, Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { authFetch, getAdminSessionToken, setAdminSessionToken } from './lib/api.ts';
import { stripBasePath, withBasePath } from './lib/runtimeEnv.ts';
import type { AdminDashboardData, PublicPortalData } from './shared/types.ts';
import { PublicPortal } from './components/PublicPortal.tsx';
import { DistrictEmblem } from './components/DistrictEmblem.tsx';
import { Toast, type ToastMessage } from './components/Toast.tsx';

// Lazy-load secondary routes and the entire Admin Dashboard so smartphone visitors
// downloading "/" only load the lightweight public portal bundle.
const AdminDashboard = lazy(() =>
  import('./components/admin/AdminDashboard.tsx').then((m) => ({ default: m.AdminDashboard })),
);
const SkmPublicPage = lazy(() =>
  import('./components/SkmPublicPage.tsx').then((m) => ({ default: m.SkmPublicPage })),
);
const DigitalSignagePage = lazy(() =>
  import('./components/DigitalSignagePage.tsx').then((m) => ({ default: m.DigitalSignagePage })),
);
const BudgetTransparencyPage = lazy(() =>
  import('./components/BudgetTransparencyPage.tsx').then((m) => ({
    default: m.BudgetTransparencyPage,
  })),
);
const DistrictProfilePage = lazy(() =>
  import('./components/DistrictProfilePage.tsx').then((m) => ({ default: m.DistrictProfilePage })),
);
const GuestbookPublicPage = lazy(() =>
  import('./components/GuestbookPublicPage.tsx').then((m) => ({ default: m.GuestbookPublicPage })),
);
const PublicDocumentsPage = lazy(() =>
  import('./components/PublicDocumentsPage.tsx').then((m) => ({ default: m.PublicDocumentsPage })),
);
const CitizenComplaintsPage = lazy(() =>
  import('./components/CitizenComplaintsPage.tsx').then((m) => ({
    default: m.CitizenComplaintsPage,
  })),
);
const PublicGalleryPage = lazy(() =>
  import('./components/PublicGalleryPage.tsx').then((m) => ({ default: m.PublicGalleryPage })),
);

function RouteLoader({ label = 'Memuat halaman...' }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-[#0F294A]" />
      <p className="mt-3 text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
}

export default function App() {
  const [currentPath, setCurrentPath] = useState(() =>
    typeof window !== 'undefined' ? stripBasePath(window.location.pathname) : '/',
  );

  useEffect(() => {
    const onPopState = () => setCurrentPath(stripBasePath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = useCallback((path: string) => {
    const normalized = stripBasePath(path);
    const fullUrl = withBasePath(normalized);
    if (typeof window !== 'undefined' && window.location.pathname !== fullUrl) {
      window.history.pushState({}, '', fullUrl);
    }
    setCurrentPath(normalized);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const isSkmRoute = currentPath === '/skm' || currentPath === '/skm/';
  const isSignageRoute = currentPath === '/layar' || currentPath === '/layar/';
  const isBudgetRoute =
    currentPath === '/transparansi-anggaran' || currentPath === '/transparansi-anggaran/';
  const isProfileRoute = currentPath === '/profil' || currentPath === '/profil/';
  const isGuestbookRoute = currentPath === '/buku-tamu' || currentPath === '/buku-tamu/';
  const isDocumentsRoute =
    currentPath === '/dokumen-publik' || currentPath === '/dokumen-publik/';
  const isComplaintsRoute = currentPath === '/pengaduan' || currentPath === '/pengaduan/';
  const isGalleryRoute = currentPath === '/galeri' || currentPath === '/galeri/';
  const newsSlugMatch = currentPath.match(/^\/berita\/([^/?#]+)/);
  const initialNewsSlug = newsSlugMatch ? decodeURIComponent(newsSlugMatch[1]) : null;

  const [mode, setMode] = useState<'public' | 'admin'>('public');

  const [publicData, setPublicData] = useState<PublicPortalData | null>(null);
  const [publicLoading, setPublicLoading] = useState(true);
  const [publicError, setPublicError] = useState<string | null>(null);

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const [adminData, setAdminData] = useState<AdminDashboardData | null>(null);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now();
    setToast({ id, type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  const loadPublicData = useCallback(async () => {
    setPublicError(null);
    try {
      const res = await fetch('/api/public/portal');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memuat data portal kecamatan.');
      setPublicData(json);
    } catch (err) {
      setPublicError(err instanceof Error ? err.message : 'Gagal memuat data portal.');
    } finally {
      setPublicLoading(false);
    }
  }, []);

  const loadAdminData = useCallback(async () => {
    if (!getAdminSessionToken()) return;
    setAdminLoading(true);
    setAdminError(null);
    try {
      const res = await authFetch('/api/admin/dashboard');
      const json = await res.json();
      if (res.status === 401 || res.status === 403) {
        setAdminSessionToken(null);
        setIsAuthenticated(false);
        setAdminData(null);
        setAdminError(json.error || 'Sesi berakhir. Silakan masuk kembali.');
        return;
      }
      if (!res.ok) throw new Error(json.error || 'Gagal memuat dashboard admin.');
      setAdminData(json);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Gagal memuat dashboard.');
    } finally {
      setAdminLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([
      loadPublicData(),
      isAuthenticated ? loadAdminData() : Promise.resolve(),
    ]);
  }, [loadPublicData, loadAdminData, isAuthenticated]);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!loginUsername.trim() || !loginPassword) {
      setAdminError('Username dan kata sandi wajib diisi.');
      return;
    }
    setSigningIn(true);
    setAdminError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername.trim(),
          password: loginPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAdminError(json.error || 'Gagal masuk. Periksa username dan kata sandi.');
        return;
      }

      setAdminSessionToken(json.token);
      setIsAuthenticated(true);
      setLoginPassword('');
      await loadAdminData();
      showToast('success', `Selamat datang, ${json.user.displayName}.`);
    } catch {
      setAdminError('Tidak dapat terhubung ke server autentikasi.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      if (getAdminSessionToken()) {
        await authFetch('/api/auth/logout', { method: 'POST' });
      }
    } catch {
      // ignore network error on logout
    }
    setAdminSessionToken(null);
    setIsAuthenticated(false);
    setAdminData(null);
    setLoginUsername('');
    setLoginPassword('');
    setAdminError(null);
    setMode('public');
    showToast('success', 'Anda telah keluar dari panel admin.');
  };

  const handleEnterAdmin = () => {
    setAdminError(null);
    setMode('admin');
    if (isAuthenticated && getAdminSessionToken()) {
      void loadAdminData();
    }
  };

  if (isSignageRoute) {
    return (
      <Suspense fallback={<RouteLoader label="Memuat Layar Informasi..." />}>
        <DigitalSignagePage />
      </Suspense>
    );
  }

  if (isSkmRoute) {
    return (
      <Suspense fallback={<RouteLoader label="Memuat Survei SKM..." />}>
        <SkmPublicPage
          districtName={publicData?.profile.districtName ?? 'Sumedang Utara'}
          onBack={() => navigateTo('/')}
        />
      </Suspense>
    );
  }

  if (isBudgetRoute) {
    return (
      <Suspense fallback={<RouteLoader label="Memuat Transparansi Anggaran..." />}>
        <BudgetTransparencyPage
          profile={publicData?.profile ?? null}
          onNavigateHome={() => navigateTo('/')}
        />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </Suspense>
    );
  }

  if (isProfileRoute) {
    return (
      <Suspense fallback={<RouteLoader label="Memuat Profil Kecamatan..." />}>
        <DistrictProfilePage />
      </Suspense>
    );
  }

  if (isGuestbookRoute) {
    return (
      <Suspense fallback={<RouteLoader label="Memuat Buku Tamu Digital..." />}>
        <GuestbookPublicPage />
      </Suspense>
    );
  }

  if (isDocumentsRoute) {
    return (
      <Suspense fallback={<RouteLoader label="Memuat Dokumen Publik..." />}>
        <PublicDocumentsPage
          profile={publicData?.profile ?? null}
          onNavigateHome={() => navigateTo('/')}
          onNavigate={navigateTo}
        />
      </Suspense>
    );
  }

  if (isComplaintsRoute) {
    return (
      <Suspense fallback={<RouteLoader label="Memuat Kanal Pengaduan..." />}>
        <CitizenComplaintsPage
          profile={publicData?.profile ?? null}
          onNavigateHome={() => navigateTo('/')}
          onNavigate={navigateTo}
        />
      </Suspense>
    );
  }

  if (isGalleryRoute) {
    return (
      <Suspense fallback={<RouteLoader label="Memuat Galeri & Infografis..." />}>
        <PublicGalleryPage
          profile={publicData?.profile ?? null}
          onNavigateHome={() => navigateTo('/')}
          onNavigate={navigateTo}
        />
      </Suspense>
    );
  }

  if (publicLoading) {
    return <RouteLoader label="Memuat Portal Pemerintahan Kecamatan..." />;
  }

  if (publicError || !publicData) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-red-600" />
          <h1 className="mt-3 text-lg font-bold text-[#0F294A]">Gagal Memuat Portal</h1>
          <p className="mt-1 text-sm text-slate-600">
            {publicError ?? 'Layanan data kecamatan belum dapat dihubungi.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setPublicLoading(true);
              void loadPublicData();
            }}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#193F6F] cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            Muat Ulang
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'admin') {
    if (isAuthenticated && adminLoading && !adminData) {
      return <RouteLoader label="Memuat Dashboard Kecamatan..." />;
    }

    if (!isAuthenticated) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 sm:p-8 shadow-sm">
            <div className="flex flex-col items-center text-center">
              <DistrictEmblem
                logoUrl={publicData.profile.logoUrl}
                alt={`Logo ${publicData.profile.districtName}`}
                sizeClass="h-14 w-14 sm:h-16 sm:w-16"
              />
              <h1 className="mt-4 text-lg sm:text-xl font-bold text-[#0F294A]">
                Login Super Admin &amp; Sub Admin
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">
                Kecamatan {publicData.profile.districtName}, Kabupaten {publicData.profile.regencyName}
              </p>
            </div>

            <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
              <div className="flex items-center gap-2 font-semibold text-[#0F294A]">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                Khusus Akun Internal Terverifikasi
              </div>
              <p className="mt-1 leading-relaxed">
                Masuk menggunakan kredensial resmi Super Admin atau akun Sub Admin yang telah dibuat dan diverifikasi oleh Super Admin.
              </p>
            </div>

            <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="admin-username"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Username
                </label>
                <input
                  id="admin-username"
                  type="text"
                  autoComplete="username"
                  required
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="Masukkan username"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-11 text-sm text-slate-900 placeholder:text-slate-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {adminError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
                >
                  {adminError}
                </div>
              )}

              <button
                type="submit"
                disabled={signingIn}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#193F6F] disabled:opacity-60 cursor-pointer"
              >
                <LogIn className="h-4 w-4" />
                {signingIn ? 'Memverifikasi akun...' : 'Masuk Dashboard'}
              </button>
            </form>

            <button
              type="button"
              onClick={() => setMode('public')}
              className="mt-3 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Portal Publik
            </button>
          </div>
          <Toast toast={toast} onDismiss={() => setToast(null)} />
        </div>
      );
    }

    if (adminError && !adminData) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center">
            <AlertCircle className="mx-auto h-10 w-10 text-red-600" />
            <h1 className="mt-3 text-lg font-bold text-[#0F294A]">Gagal Memuat Dashboard</h1>
            <p className="mt-1 text-sm text-slate-600">{adminError}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => void loadAdminData()}
                className="min-h-[42px] rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Coba Lagi
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="min-h-[42px] rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Keluar
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (adminData) {
      return (
        <Suspense fallback={<RouteLoader label="Membuka Panel Administrasi..." />}>
          <AdminDashboard
            data={adminData}
            refreshing={adminLoading}
            onRefresh={refreshAll}
            onBackToPublic={() => {
              setMode('public');
              void loadPublicData();
            }}
            onSignOut={handleSignOut}
            onToast={showToast}
          />
          <Toast toast={toast} onDismiss={() => setToast(null)} />
        </Suspense>
      );
    }
  }

  return (
    <>
      <PublicPortal
        data={publicData}
        onEnterAdmin={handleEnterAdmin}
        onOpenBudgetTransparency={() => navigateTo('/transparansi-anggaran')}
        onNavigate={navigateTo}
        initialNewsSlug={initialNewsSlug}
      />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
