import React, { useState } from 'react';
import { CheckCircle2, ArrowLeft, ShieldCheck } from 'lucide-react';
import { SKM_ELEMENTS, SKM_RATING_LABELS } from '../shared/format';

interface SkmPublicPageProps {
  districtName?: string;
  onBack?: () => void;
}

const SERVICE_TYPES = [
  'Legalisasi SKTM',
  'Rekomendasi IUMK',
  'Verifikasi Ahli Waris',
  'Pengantar Dispensasi Nikah',
  'Rekomendasi Izin Keramaian',
  'Administrasi PBB-P2',
  'Layanan Lainnya',
];

export const SkmPublicPage: React.FC<SkmPublicPageProps> = ({
  districtName = 'Sumedang Utara',
  onBack,
}) => {
  const [serviceType, setServiceType] = useState(SERVICE_TYPES[0]);
  const [gender, setGender] = useState<'Laki-laki' | 'Perempuan'>('Laki-laki');
  const [ageGroup, setAgeGroup] = useState<'17-25' | '26-35' | '36-45' | '46-55' | '>55'>('26-35');
  const [education, setEducation] = useState<'SD' | 'SMP' | 'SMA/SMK' | 'D3/S1' | 'S2/S3'>('SMA/SMK');
  const [occupation, setOccupation] = useState('');
  const [scores, setScores] = useState<Record<string, number>>({
    u1: 4, u2: 4, u3: 4, u4: 4, u5: 4, u6: 4, u7: 4, u8: 4, u9: 4,
  });
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!occupation.trim()) {
      setError('Mohon isi pekerjaan Anda terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/public/skm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceType,
          gender,
          ageGroup,
          education,
          occupation: occupation.trim(),
          ...scores,
          feedback: feedback.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim survei.');
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim survei.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mb-4">
            <CheckCircle2 className="w-8 h-8 text-emerald-600" />
          </div>
          <h1 className="text-xl font-bold text-[#0F294A]">Terima Kasih atas Penilaian Anda</h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Partisipasi Anda dalam Survei Kepuasan Masyarakat (SKM) sangat berharga untuk meningkatkan mutu pelayanan Kecamatan {districtName}.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setFeedback('');
              }}
              className="w-full py-2.5 rounded-lg bg-[#0F294A] text-white text-sm font-medium cursor-pointer"
            >
              Isi Survei Lainnya
            </button>
            <a href="/" className="w-full py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Kembali ke Portal Kecamatan
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="mb-4">
          {onBack ? (
            <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F294A] hover:underline cursor-pointer">
              <ArrowLeft className="w-4 h-4" /> Kembali ke Portal
            </button>
          ) : (
            <a href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F294A] hover:underline">
              <ArrowLeft className="w-4 h-4" /> Kembali ke Portal
            </a>
          )}
        </div>

        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="bg-[#0F294A] text-white p-6">
            <div className="flex items-center gap-2 text-xs text-emerald-300 font-medium mb-1">
              <ShieldCheck className="w-4 h-4" />
              PermenPANRB No. 14 Tahun 2017 · Anonim &amp; Terlindungi
            </div>
            <h1 className="text-xl font-bold">Survei Kepuasan Masyarakat (SKM)</h1>
            <p className="text-sm text-slate-200 mt-1">Pemerintah Kecamatan {districtName}</p>
          </div>

          <div className="p-6 space-y-6">
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">{error}</div>
            )}

            {/* Respondent Profile */}
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-[#0F294A] border-b border-slate-100 pb-2">1. Identitas Umum Responden (Tanpa Nama)</h2>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">Jenis Layanan yang Diterima</label>
                <select value={serviceType} onChange={(e) => setServiceType(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm">
                  {SERVICE_TYPES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Jenis Kelamin</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Laki-laki', 'Perempuan'] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGender(g)}
                        className={`py-2 rounded-lg border text-sm font-medium cursor-pointer ${
                          gender === g ? 'bg-[#0F294A] text-white border-[#0F294A]' : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Kelompok Usia</label>
                  <select value={ageGroup} onChange={(e) => setAgeGroup(e.target.value as typeof ageGroup)} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm">
                    {(['17-25', '26-35', '36-45', '46-55', '>55'] as const).map((a) => (
                      <option key={a} value={a}>{a} tahun</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Pendidikan Terakhir</label>
                  <select value={education} onChange={(e) => setEducation(e.target.value as typeof education)} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm">
                    {(['SD', 'SMP', 'SMA/SMK', 'D3/S1', 'S2/S3'] as const).map((ed) => (
                      <option key={ed} value={ed}>{ed}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Pekerjaan</label>
                  <input
                    type="text"
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    placeholder="Contoh: Wiraswasta / Petani / ASN"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    required
                  />
                </div>
              </div>
            </div>

            {/* 9 Elements */}
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-[#0F294A] border-b border-slate-100 pb-2">2. Penilaian 9 Unsur Pelayanan</h2>
              {SKM_ELEMENTS.map((el) => (
                <div key={el.key} className="border border-slate-200 rounded-xl p-4 bg-slate-50/40">
                  <div className="text-sm font-medium text-slate-900 mb-2.5">
                    <span className="font-mono text-xs font-bold text-[#0F294A] mr-2">{el.code}</span>
                    {el.label}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[1, 2, 3, 4].map((val) => {
                      const active = scores[el.key] === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setScores((prev) => ({ ...prev, [el.key]: val }))}
                          className={`px-2 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? val >= 3
                                ? 'bg-[#059669] text-white border-[#059669]'
                                : 'bg-amber-600 text-white border-amber-600'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <div className="font-mono font-bold">{val}</div>
                          <div className="text-[11px] leading-tight mt-0.5">{SKM_RATING_LABELS[val]}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Feedback */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">Kritik, Saran, atau Masukan (Opsional)</label>
              <textarea
                rows={3}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Sampaikan saran Anda demi pelayanan yang lebih baik..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#0F294A] text-white font-semibold text-sm hover:bg-[#173a66] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Mengirim Penilaian...' : 'Kirim Survei Kepuasan Masyarakat'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
