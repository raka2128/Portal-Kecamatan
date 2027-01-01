import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  RefreshCw,
  Send,
  Upload,
  UserCheck,
  ArrowLeft,
} from 'lucide-react';
import type { DistrictOfficial, DistrictProfile } from '../shared/types.ts';
import { DistrictEmblem } from './DistrictEmblem.tsx';

interface GuestbookMeta {
  profile: DistrictProfile | null;
  officials: DistrictOfficial[];
}

export function GuestbookPublicPage() {
  const [meta, setMeta] = useState<GuestbookMeta>({ profile: null, officials: [] });
  const [visitorType, setVisitorType] = useState<'Kunjungan Dinas' | 'Tamu Umum'>('Tamu Umum');
  const [visitorName, setVisitorName] = useState('');
  const [institution, setInstitution] = useState('');
  const [phone, setPhone] = useState('');
  const [targetOfficialId, setTargetOfficialId] = useState('');
  const [targetUnit, setTargetUnit] = useState('Pelayanan Terpadu (PATEN)');
  const [purpose, setPurpose] = useState('');
  const [notes, setNotes] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string>('');

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    fetch('/api/public/guestbook/meta')
      .then((r) => (r.ok ? r.json() : null))
      .then((json: GuestbookMeta | null) => {
        if (json) setMeta(json);
      })
      .catch(() => {});

    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError('Kamera tidak tersedia atau izin ditolak. Gunakan tombol Unggah Foto.');
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(640, video.videoWidth || 640);
    canvas.height = Math.round((canvas.width * (video.videoHeight || 480)) / (video.videoWidth || 640));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    setPhotoDataUrl(dataUrl);
    setPhotoUrl('');
    stopCamera();
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Pilih file gambar JPG/PNG/WEBP.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
        setPhotoUrl('');
        setCameraError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      let finalPhotoUrl = photoUrl;
      if (photoDataUrl && !finalPhotoUrl) {
        const upRes = await fetch('/api/public/guestbook/upload-photo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl: photoDataUrl }),
        });
        const upJson = await upRes.json();
        if (!upRes.ok) throw new Error(upJson.error || 'Gagal mengunggah foto kehadiran.');
        finalPhotoUrl = upJson.url;
        setPhotoUrl(finalPhotoUrl);
      }

      const selectedOff = meta.officials.find((o) => String(o.id) === targetOfficialId);
      const res = await fetch('/api/public/guestbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorType,
          visitorName: visitorName.trim(),
          institution: institution.trim() || '-',
          phone: phone.trim() || '-',
          targetOfficialId: selectedOff?.id ?? null,
          targetOfficialName: selectedOff?.fullName || '',
          targetUnit: selectedOff?.section || targetUnit,
          purpose: purpose.trim(),
          photoUrl: finalPhotoUrl,
          notes: notes.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan buku tamu.');
      setSubmitted(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setVisitorName('');
    setInstitution('');
    setPhone('');
    setPurpose('');
    setNotes('');
    setPhotoDataUrl('');
    setPhotoUrl('');
    setSubmitted(false);
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] py-6 px-4">
      <div className="mx-auto max-w-xl space-y-5">
        <div className="flex items-center justify-between">
          <a href="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F294A] hover:underline">
            <ArrowLeft className="w-4 h-4" /> Portal Utama
          </a>
          <span className="text-[11px] font-mono text-slate-500">Buku Tamu Digital QR</span>
        </div>

        <div className="rounded-2xl bg-gradient-to-r from-[#0F294A] to-[#193F6F] text-white p-5 flex items-center gap-3.5 shadow-md border-b-4 border-emerald-500">
          <DistrictEmblem logoUrl={meta.profile?.logoUrl} sizeClass="h-12 w-12 bg-white border border-white/30" />
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300">
              {meta.profile?.letterheadLine1 || 'PEMERINTAH KABUPATEN SUMEDANG'}
            </div>
            <h1 className="text-lg font-extrabold truncate">
              Buku Tamu — Kecamatan {meta.profile?.districtName || 'Sumedang Utara'}
            </h1>
            <p className="text-xs text-slate-200 truncate">
              {meta.profile?.address || 'Jl. Pendopo Tegal Kalong No. 1, Talun, Sumedang Utara'}
            </p>
          </div>
        </div>

        {submitted ? (
          <div className="rounded-2xl bg-white border border-emerald-200 p-8 text-center shadow-sm space-y-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h2 className="text-xl font-extrabold text-[#0F294A]">Terima Kasih, {visitorName}!</h2>
            <p className="text-sm text-slate-600">
              Kehadiran Anda ({visitorType}) telah tercatat di meja resepsionis Kecamatan {meta.profile?.districtName || 'Sumedang Utara'}. Silakan menuju ruang tunggu pelayanan.
            </p>
            <button
              type="button"
              onClick={resetForm}
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" /> Isi Tamu Baru
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
            {/* Visitor Type */}
            <div className="grid grid-cols-2 gap-2">
              {(['Tamu Umum', 'Kunjungan Dinas'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setVisitorType(t)}
                  className={`rounded-xl border py-2.5 text-xs font-bold transition-all cursor-pointer ${
                    visitorType === t
                      ? 'border-[#0F294A] bg-[#0F294A] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Selfie Camera / File Upload */}
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#0F294A]">
                <span className="inline-flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-emerald-600 shrink-0" /> Foto Kehadiran Tamu
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {!cameraActive && (
                    <button
                      type="button"
                      onClick={startCamera}
                      className="min-h-[36px] rounded-lg bg-[#0F294A] px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Buka Kamera
                    </button>
                  )}
                  <label className="inline-flex min-h-[36px] items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 mr-1 shrink-0" /> Unggah
                    <input type="file" accept="image/*" capture="user" onChange={handleFileChange} className="hidden" />
                  </label>
                </div>
              </div>

              {cameraError && <p className="text-[11px] text-amber-700">{cameraError}</p>}

              {cameraActive && (
                <div className="space-y-2">
                  <video ref={videoRef} playsInline muted className="w-full rounded-xl bg-black aspect-[4/3] object-cover" />
                  <div className="flex gap-2">
                    <button type="button" onClick={capturePhoto} className="flex-1 rounded-lg bg-emerald-600 py-2 text-xs font-bold text-white cursor-pointer">
                      Ambil Foto Selfie
                    </button>
                    <button type="button" onClick={stopCamera} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold cursor-pointer">
                      Batal
                    </button>
                  </div>
                </div>
              )}

              {photoDataUrl && !cameraActive && (
                <div className="flex items-center gap-3">
                  <img src={photoDataUrl} alt="Foto Tamu" className="w-24 h-20 rounded-lg object-cover border border-slate-300" />
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoDataUrl('');
                      setPhotoUrl('');
                    }}
                    className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                  >
                    Hapus / Ulangi Foto
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
                <input required value={visitorName} onChange={(e) => setVisitorName(e.target.value)} placeholder="Nama sesuai KTP" className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Asal Instansi / Desa / Alamat</label>
                  <input value={institution} onChange={(e) => setInstitution(e.target.value)} placeholder="Contoh: Desa Margamukti" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">No. Telepon / WhatsApp</label>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pejabat yang Dituju</label>
                  <select value={targetOfficialId} onChange={(e) => setTargetOfficialId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white text-sm">
                    <option value="">-- Umum / Loket --</option>
                    {meta.officials.map((o) => (
                      <option key={o.id} value={String(o.id)}>
                        {o.position} ({o.fullName})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Unit / Seksi Tujuan</label>
                  <select value={targetUnit} onChange={(e) => setTargetUnit(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white text-sm">
                    <option>Pelayanan Terpadu (PATEN)</option>
                    <option>Sekretariat / Camat</option>
                    <option>Seksi Pemerintahan</option>
                    <option>Seksi Pemberdayaan Masyarakat</option>
                    <option>Seksi Kesejahteraan Rakyat</option>
                    <option>Seksi Trantibum</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Keperluan / Maksud Kunjungan *</label>
                <textarea required rows={3} value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Jelaskan keperluan kunjungan Anda..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Catatan Tambahan (Opsional)</label>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{errorMsg}</div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#059669] py-3 text-sm font-bold text-white hover:bg-[#047857] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? <UserCheck className="w-4 h-4 animate-pulse" /> : <Send className="w-4 h-4" />}
              {submitting ? 'Mencatat Kehadiran...' : 'Kirim Buku Tamu Digital'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
