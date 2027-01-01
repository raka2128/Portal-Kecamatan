import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Megaphone,
  Search,
  Send,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type { DistrictProfile } from '../shared/types.ts';
import { formatDateTime } from '../shared/format.ts';
import { DistrictEmblem } from './DistrictEmblem.tsx';
import { SumedangBackdrop, ThemeToggleButton } from './SumedangBackdrop.tsx';

interface CitizenComplaintsPageProps {
  profile: DistrictProfile | null;
  onNavigateHome: () => void;
  onNavigate?: (path: string) => void;
}

interface TrackedComplaint {
  ticketCode: string;
  reporterLabel: string;
  category: string;
  subject: string;
  location: string;
  status: string;
  assignedUnit: string;
  responseNote: string;
  sp4nTicketNo: string;
  respondedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const COMPLAINT_CATEGORIES = [
  'Pelayanan Publik',
  'Infrastruktur',
  'Trantibum',
  'Bantuan Sosial',
  'Perizinan',
  'Lainnya',
] as const;

function statusClass(status: string): string {
  if (status === 'Selesai') return 'text-emerald-700 font-semibold';
  if (status === 'Dialihkan ke SP4N-LAPOR!') return 'text-indigo-700 font-semibold';
  if (status === 'Diproses' || status === 'Diverifikasi') return 'text-amber-700 font-semibold';
  if (status === 'Ditolak') return 'text-slate-600 font-semibold';
  return 'text-rose-700 font-semibold';
}

export function CitizenComplaintsPage({
  profile,
  onNavigateHome,
  onNavigate,
}: CitizenComplaintsPageProps) {
  const [activeTab, setActiveTab] = useState<'submit' | 'track'>('submit');

  // Form state
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');
  const [category, setCategory] = useState<(typeof COMPLAINT_CATEGORIES)[number]>('Pelayanan Publik');
  const [subject, setSubject] = useState('');
  const [location, setLocation] = useState('');
  const [message, setMessage] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<{
    ticketCode: string;
    createdAt: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Track state
  const [trackInput, setTrackInput] = useState('');
  const [tracking, setTracking] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [tracked, setTracked] = useState<TrackedComplaint | null>(null);

  const handleLink = (e: React.MouseEvent, path: string) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setFormError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/public/upload/complaint-photo', {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal mengunggah foto bukti.');
      setAttachmentUrl(json.url);
      setAttachmentName(file.name);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengunggah foto bukti.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!isAnonymous && reporterName.trim().length < 2) {
      setFormError('Mohon isi nama lengkap pelapor atau aktifkan opsi Anonim.');
      return;
    }
    if (subject.trim().length < 5) {
      setFormError('Judul/subjek laporan minimal 5 karakter.');
      return;
    }
    if (message.trim().length < 10) {
      setFormError('Uraian laporan minimal 10 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isAnonymous,
          reporterName: isAnonymous ? undefined : reporterName.trim(),
          reporterContact: isAnonymous ? undefined : reporterContact.trim(),
          category,
          subject: subject.trim(),
          location: location.trim(),
          message: message.trim(),
          attachmentUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal mengirim pengaduan.');

      setSubmittedTicket({
        ticketCode: json.ticketCode,
        createdAt: json.createdAt,
      });
      setReporterName('');
      setReporterContact('');
      setSubject('');
      setLocation('');
      setMessage('');
      setAttachmentUrl('');
      setAttachmentName('');
      setIsAnonymous(false);
      setCopiedCode(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengirim laporan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const code = trackInput.trim().toUpperCase();
    if (!code) {
      setTrackError('Masukkan kode tiket laporan terlebih dahulu.');
      return;
    }
    setTracking(true);
    setTrackError(null);
    setTracked(null);
    try {
      const res = await fetch(`/api/public/complaints/track/${encodeURIComponent(code)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Kode tiket tidak ditemukan.');
      setTracked(json.complaint);
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : 'Gagal melacak tiket.');
    } finally {
      setTracking(false);
    }
  };

  const copyTicketCode = (code: string) => {
    navigator.clipboard?.writeText(code).then(() => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    });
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
                className="font-semibold text-[#0F294A] underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Pengaduan
              </a>
              <a
                href="/galeri"
                onClick={(e) => handleLink(e, '/galeri')}
                className="hover:text-[#0F294A] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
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
            <a href="/pengaduan" className="whitespace-nowrap shrink-0 rounded-md bg-[#0F294A] px-2.5 py-1.5 text-white">Pengaduan</a>
            <a href="/galeri" onClick={(e) => handleLink(e, '/galeri')} className="whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-slate-600 hover:bg-white">Galeri</a>
            <a href="/transparansi-anggaran" onClick={(e) => handleLink(e, '/transparansi-anggaran')} className="whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-slate-600 hover:bg-white">Anggaran</a>
          </nav>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
          <div className="border-b border-slate-200 pb-8">
            <p className="text-xs font-semibold text-slate-500">
              Layanan Pengelolaan Pengaduan · Terintegrasi SP4N-LAPOR!
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#0F294A] sm:text-4xl [text-wrap:balance]">
              Kanal Pengaduan &amp; Aspirasi Warga
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Sampaikan laporan pelayanan publik, infrastruktur, ketenteraman umum, maupun aspirasi pembangunan kepada Pengelola Pengaduan Kecamatan {districtName}.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
            {/* Left: Main Form / Tracker */}
            <div className="lg:col-span-8">
              <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 w-fit mb-6">
                <button
                  type="button"
                  onClick={() => setActiveTab('submit')}
                  className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    activeTab === 'submit'
                      ? 'bg-white text-[#0F294A] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Kirim Laporan Baru
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('track')}
                  className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    activeTab === 'track'
                      ? 'bg-white text-[#0F294A] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Lacak Status Tiket
                </button>
              </div>

              {activeTab === 'submit' ? (
                <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
                  {submittedTicket ? (
                    <div className="text-center py-6 space-y-4">
                      <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                      <div>
                        <h2 className="text-xl font-bold text-[#0F294A]">
                          Laporan Berhasil Diterima
                        </h2>
                        <p className="mt-1 text-sm text-slate-600">
                          Simpan kode tiket di bawah ini untuk memantau status tindak lanjut petugas.
                        </p>
                      </div>

                      <div className="mx-auto max-w-sm rounded-xl border border-slate-200 bg-slate-50 p-5">
                        <div className="text-xs font-medium text-slate-500">Kode Tiket Laporan</div>
                        <div className="mt-1 font-mono text-2xl font-bold tracking-wider text-[#0F294A] tabular-nums">
                          {submittedTicket.ticketCode}
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          Diterima: {formatDateTime(submittedTicket.createdAt)}
                        </div>
                        <button
                          type="button"
                          onClick={() => copyTicketCode(submittedTicket.ticketCode)}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          {copiedCode ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              Disalin
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Salin Kode Tiket
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex flex-wrap justify-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setTrackInput(submittedTicket.ticketCode);
                            setActiveTab('track');
                            setSubmittedTicket(null);
                          }}
                          className="rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193F6F] cursor-pointer"
                        >
                          Lacak Tiket Ini
                        </button>
                        <button
                          type="button"
                          onClick={() => setSubmittedTicket(null)}
                          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Kirim Laporan Lain
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} className="space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-slate-100 pb-4">
                        <div>
                          <h2 className="text-lg font-bold text-[#0F294A]">
                            Formulir Pengaduan &amp; Aspirasi
                          </h2>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Identitas pelapor dilindungi dan tidak ditampilkan secara publik.
                          </p>
                        </div>
                        <label className="inline-flex min-h-[36px] items-center gap-2 text-xs font-semibold text-slate-700 whitespace-nowrap cursor-pointer self-start">
                          <input
                            type="checkbox"
                            checked={isAnonymous}
                            onChange={(e) => setIsAnonymous(e.target.checked)}
                            className="h-4 w-4 rounded border-slate-300 accent-[#0F294A]"
                          />
                          Kirim sebagai Anonim
                        </label>
                      </div>

                      {!isAnonymous && (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label htmlFor="comp-name" className="mb-1 block text-xs font-semibold text-slate-700">
                              Nama Lengkap <span className="text-rose-600">*</span>
                            </label>
                            <input
                              id="comp-name"
                              type="text"
                              required={!isAnonymous}
                              value={reporterName}
                              onChange={(e) => setReporterName(e.target.value)}
                              placeholder="Contoh: Ahmad Suryana"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
                            />
                          </div>
                          <div>
                            <label htmlFor="comp-contact" className="mb-1 block text-xs font-semibold text-slate-700">
                              No. WhatsApp / Email (Opsional)
                            </label>
                            <input
                              id="comp-contact"
                              type="text"
                              value={reporterContact}
                              onChange={(e) => setReporterContact(e.target.value)}
                              placeholder="0812xxxxxxxx / email@contoh.id"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
                            />
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="comp-category" className="mb-1 block text-xs font-semibold text-slate-700">
                            Kategori Laporan <span className="text-rose-600">*</span>
                          </label>
                          <select
                            id="comp-category"
                            value={category}
                            onChange={(e) =>
                              setCategory(e.target.value as (typeof COMPLAINT_CATEGORIES)[number])
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                          >
                            {COMPLAINT_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="comp-location" className="mb-1 block text-xs font-semibold text-slate-700">
                            Lokasi / Desa / Kelurahan
                          </label>
                          <input
                            id="comp-location"
                            type="text"
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            placeholder="Contoh: RT 02 RW 04 Kel. Talun"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="comp-subject" className="mb-1 block text-xs font-semibold text-slate-700">
                          Judul / Subjek Laporan <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="comp-subject"
                          type="text"
                          required
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          placeholder="Ringkasan singkat permasalahan atau aspirasi Anda"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
                        />
                      </div>

                      <div>
                        <label htmlFor="comp-message" className="mb-1 block text-xs font-semibold text-slate-700">
                          Uraian Laporan <span className="text-rose-600">*</span>
                        </label>
                        <textarea
                          id="comp-message"
                          rows={5}
                          required
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          placeholder="Jelaskan kronologi, waktu kejadian, atau detail usulan Anda secara jelas..."
                          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Lampiran Foto Bukti (Opsional, JPG/PNG/WebP)
                        </label>
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                            <Upload className="h-3.5 w-3.5" />
                            {uploadingPhoto ? 'Mengunggah...' : 'Pilih Foto Bukti'}
                            <input
                              type="file"
                              accept="image/*"
                              disabled={uploadingPhoto}
                              onChange={handlePhotoUpload}
                              className="sr-only"
                            />
                          </label>
                          {attachmentUrl && (
                            <span className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
                              <span className="truncate max-w-[200px]">
                                {attachmentName || 'Foto terunggah'}
                              </span>
                              <button
                                type="button"
                                aria-label="Hapus lampiran"
                                onClick={() => {
                                  setAttachmentUrl('');
                                  setAttachmentName('');
                                }}
                                className="text-emerald-700 hover:text-rose-700 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </span>
                          )}
                        </div>
                      </div>

                      {formError && (
                        <div
                          role="alert"
                          className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                        >
                          {formError}
                        </div>
                      )}

                      <div className="pt-2">
                        <button
                          type="submit"
                          disabled={submitting || uploadingPhoto}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#193F6F] disabled:opacity-60 cursor-pointer"
                        >
                          <Send className="h-4 w-4" />
                          {submitting ? 'Mengirim Laporan...' : 'Kirim Pengaduan'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
                  <div>
                    <h2 className="text-lg font-bold text-[#0F294A]">
                      Lacak Status Tindak Lanjut
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Masukkan kode tiket yang diperoleh saat pengiriman laporan (contoh: ADU-2026-0001).
                    </p>
                  </div>

                  <form onSubmit={handleTrackSubmit} className="flex flex-col gap-3 sm:flex-row">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={trackInput}
                        onChange={(e) => setTrackInput(e.target.value)}
                        placeholder="ADU-2026-0001"
                        className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-4 font-mono text-sm uppercase text-slate-900 placeholder:text-slate-400"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={tracking}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#193F6F] disabled:opacity-60 cursor-pointer"
                    >
                      {tracking ? 'Mencari...' : 'Lacak Tiket'}
                    </button>
                  </form>

                  {trackError && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {trackError}
                    </div>
                  )}

                  {tracked && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3">
                        <div>
                          <div className="font-mono text-xs text-slate-500">
                            {tracked.ticketCode} · {tracked.category}
                          </div>
                          <h3 className="mt-1 text-base font-bold text-[#0F294A]">
                            {tracked.subject}
                          </h3>
                        </div>
                        <span className={`text-xs ${statusClass(tracked.status)}`}>
                          {tracked.status}
                        </span>
                      </div>

                      <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                        <div>
                          <dt className="text-slate-500">Pelapor</dt>
                          <dd className="mt-0.5 font-semibold text-slate-800">{tracked.reporterLabel}</dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Unit Penanganan</dt>
                          <dd className="mt-0.5 font-semibold text-slate-800">{tracked.assignedUnit}</dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Lokasi Kejadian</dt>
                          <dd className="mt-0.5 text-slate-800">{tracked.location || '—'}</dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Tanggal Masuk</dt>
                          <dd className="mt-0.5 text-slate-800 tabular-nums">
                            {formatDateTime(tracked.createdAt)}
                          </dd>
                        </div>
                        {tracked.sp4nTicketNo && (
                          <div className="sm:col-span-2">
                            <dt className="text-slate-500">Nomor Registrasi SP4N-LAPOR!</dt>
                            <dd className="mt-0.5 font-mono font-bold text-indigo-700">
                              {tracked.sp4nTicketNo}
                            </dd>
                          </div>
                        )}
                      </dl>

                      <div className="rounded-lg border border-slate-200 bg-white p-4">
                        <div className="text-xs font-semibold text-[#0F294A]">
                          Tanggapan / Tindak Lanjut Resmi
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                          {tracked.responseNote || 'Laporan Anda telah tercatat dan sedang menunggu verifikasi petugas pengelola pengaduan.'}
                        </p>
                        {tracked.respondedAt && (
                          <p className="mt-2 text-[11px] text-slate-400 tabular-nums">
                            Diperbarui: {formatDateTime(tracked.respondedAt)}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right: SP4N-LAPOR! & Guide */}
            <aside className="lg:col-span-4 space-y-5">
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex items-center gap-2.5">
                  <Megaphone className="h-5 w-5 text-[#0F294A]" />
                  <h2 className="text-base font-bold text-[#0F294A]">
                    Eskalasi ke SP4N-LAPOR!
                  </h2>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  Untuk pengaduan yang memerlukan penanganan lintas perangkat daerah Kabupaten Sumedang, provinsi, atau kementerian/lembaga pusat, masyarakat juga dapat melapor melalui Sistem Pengelolaan Pengaduan Pelayanan Publik Nasional.
                </p>
                <ol className="list-decimal pl-4 space-y-1.5 text-xs text-slate-600">
                  <li>Laporan masuk akan diverifikasi maksimal 1×24 jam hari kerja.</li>
                  <li>Isu kewenangan OPD Kabupaten akan dialihkan dan diberi nomor registrasi SP4N-LAPOR!.</li>
                  <li>Pantau perkembangan langsung melalui tab Lacak Tiket atau portal resmi SP4N-LAPOR!.</li>
                </ol>
                <a
                  href="https://www.lapor.go.id"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#059669] px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                >
                  Buka Portal SP4N-LAPOR!
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F294A]">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Jaminan Kerahasiaan
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  Sesuai pedoman pengelolaan pengaduan pelayanan publik, identitas pelapor yang memilih opsi Anonim atau kontak pribadi tidak akan dipublikasikan ke halaman pelacakan umum.
                </p>
                <div className="border-t border-slate-100 pt-3 text-xs text-slate-500 space-y-1">
                  <div className="font-semibold text-slate-700">Kontak Pengelola Kecamatan</div>
                  <div>{profile?.address || 'Jl. Pendopo Tegal Kalong No. 1, Talun, Sumedang Utara'}</div>
                  <div className="font-mono">{profile?.phone || '—'}</div>
                </div>
              </div>
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}
