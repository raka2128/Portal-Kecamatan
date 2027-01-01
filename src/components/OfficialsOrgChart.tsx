import React from 'react';
import { User } from 'lucide-react';
import type { DistrictOfficial } from '../shared/types';
import { safeImageUrl } from '../shared/format';

interface OfficialsOrgChartProps {
  officials: DistrictOfficial[];
  districtName: string;
}

const OrgNodeCard: React.FC<{
  official?: DistrictOfficial;
  fallbackTitle: string;
  accent?: 'navy' | 'emerald' | 'slate';
}> = ({ official, fallbackTitle, accent = 'slate' }) => {
  const photo = safeImageUrl(official?.photoUrl);
  const borderClass =
    accent === 'navy'
      ? 'border-[#0F294A] bg-[#0F294A] text-white'
      : accent === 'emerald'
        ? 'border-[#059669] bg-white text-[#0F294A]'
        : 'border-slate-300 bg-white text-[#0F294A]';

  return (
    <div className={`rounded-xl border ${borderClass} p-3 shadow-xs flex items-center gap-3 w-full max-w-[260px] mx-auto`}>
      <div className="w-12 h-14 rounded-lg overflow-hidden bg-slate-100 border border-black/10 shrink-0 flex items-center justify-center">
        {photo ? (
          <img src={photo} alt={official?.fullName || fallbackTitle} className="w-full h-full object-cover object-top" />
        ) : (
          <User className="w-6 h-6 text-slate-400" />
        )}
      </div>
      <div className="min-w-0 text-left">
        <div className={`text-[10px] font-bold uppercase tracking-wide leading-tight line-clamp-2 ${accent === 'navy' ? 'text-emerald-300' : 'text-[#059669]'}`}>
          {official?.position || fallbackTitle}
        </div>
        <div className={`text-xs font-bold mt-0.5 leading-snug line-clamp-2 ${accent === 'navy' ? 'text-white' : 'text-[#0F294A]'}`}>
          {official?.fullName || 'Belum Ditunjuk'}
        </div>
        {official?.nip && official.nip !== '-' && (
          <div className={`text-[10px] font-mono mt-0.5 truncate tabular-nums ${accent === 'navy' ? 'text-slate-200' : 'text-slate-500'}`}>
            NIP {official.nip}
          </div>
        )}
      </div>
    </div>
  );
};

export const OfficialsOrgChart: React.FC<OfficialsOrgChartProps> = ({ officials, districtName }) => {
  const camat = officials.find((o) => o.orgUnitKey === 'camat' || o.roleKey === 'camat');
  const sekmat = officials.find((o) => o.orgUnitKey === 'sekmat' || o.roleKey === 'sekmat');
  const subbags = officials.filter((o) => o.orgUnitKey === 'subbag' || o.roleKey.startsWith('kasubbag'));
  const seksis = officials.filter((o) => o.orgUnitKey === 'seksi' || o.roleKey.startsWith('kasi_'));
  const fungsional = officials.filter((o) => o.orgUnitKey === 'fungsional' || o.roleKey === 'operator');

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 lg:p-8 overflow-x-auto">
      <div className="text-center mb-6">
        <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[#059669]">
          Sesuai PP No. 17 Tahun 2018 · Kecamatan Tipe A
        </div>
        <h3 className="text-xl font-bold text-[#0F294A] mt-1">
          Bagan Struktur Organisasi Kecamatan {districtName}
        </h3>
      </div>

      <div className="min-w-[780px] flex flex-col items-center">
        {/* Level 1: Camat */}
        <OrgNodeCard official={camat} fallbackTitle="Camat" accent="navy" />

        {/* Vertical stem */}
        <div className="w-px h-8 bg-slate-400" />

        {/* Level 2: Sekmat (Offset Right + Fungsional Left) */}
        <div className="grid grid-cols-12 w-full items-start relative">
          {/* Horizontal bridge */}
          <div className="hidden md:block absolute top-8 left-[22%] right-[22%] h-px bg-slate-300" />

          <div className="col-span-4 flex flex-col items-center px-2">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
              Kelompok Jabatan Fungsional
            </div>
            <div className="space-y-2 w-full">
              {fungsional.length > 0 ? (
                fungsional.map((f) => (
                  <OrgNodeCard key={f.id} official={f} fallbackTitle="Jabatan Fungsional" />
                ))
              ) : (
                <OrgNodeCard fallbackTitle="Pelaksana / Jabatan Fungsional" />
              )}
            </div>
          </div>

          <div className="col-span-4 flex flex-col items-center">
            <div className="w-px h-full min-h-[120px] bg-slate-400" />
          </div>

          <div className="col-span-4 flex flex-col items-center px-2">
            <OrgNodeCard official={sekmat} fallbackTitle="Sekretaris Kecamatan" accent="emerald" />
            <div className="w-px h-5 bg-slate-400" />
            <div className="w-3/4 h-px bg-slate-400" />
            <div className="grid grid-cols-2 gap-2 mt-3 w-full">
              {subbags.length > 0 ? (
                subbags.map((sb) => (
                  <div key={sb.id} className="bg-white border border-slate-300 rounded-lg p-2.5 text-center shadow-xs">
                    <div className="text-[9px] font-bold uppercase text-[#059669] leading-tight">
                      {sb.position}
                    </div>
                    <div className="text-[11px] font-bold text-[#0F294A] mt-1 leading-snug">
                      {sb.fullName}
                    </div>
                  </div>
                ))
              ) : (
                <>
                  <div className="bg-white border border-slate-300 rounded-lg p-2.5 text-center text-[10px] font-semibold text-slate-600">
                    Subbag Program &amp; Keuangan
                  </div>
                  <div className="bg-white border border-slate-300 rounded-lg p-2.5 text-center text-[10px] font-semibold text-slate-600">
                    Subbag Umum &amp; Kepegawaian
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Horizontal connector for 5 Seksi */}
        <div className="w-[84%] h-px bg-slate-400 mt-4" />

        {/* Level 3: 5 Seksi Teknis */}
        <div className="grid grid-cols-5 gap-3 w-full mt-0">
          {seksis.slice(0, 5).map((s) => (
            <div key={s.id} className="flex flex-col items-center">
              <div className="w-px h-5 bg-slate-400" />
              <div className="w-full bg-white border border-slate-300 rounded-xl p-3 text-center shadow-xs flex flex-col items-center h-full">
                <div className="w-12 h-14 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 mb-2 flex items-center justify-center">
                  {safeImageUrl(s.photoUrl) ? (
                    <img src={safeImageUrl(s.photoUrl)} alt={s.fullName} className="w-full h-full object-cover object-top" />
                  ) : (
                    <User className="w-5 h-5 text-slate-400" />
                  )}
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wide text-[#059669] leading-tight">
                  {s.position}
                </div>
                <div className="text-[11px] font-bold text-[#0F294A] mt-1 leading-snug">
                  {s.fullName}
                </div>
                <div className="text-[10px] font-mono text-slate-500 mt-1 tabular-nums">
                  {s.nip !== '-' ? s.nip : ''}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 w-full max-w-2xl border-t border-dashed border-slate-400 pt-3 text-center text-xs text-slate-600">
          Garis Koordinasi &amp; Pembinaan ke <strong className="text-[#0F294A]">Pemerintah Desa / Kelurahan</strong> se-Kecamatan {districtName}
        </div>
      </div>
    </div>
  );
};
