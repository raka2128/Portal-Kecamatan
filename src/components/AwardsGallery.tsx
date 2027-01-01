import React, { useMemo, useState } from 'react';
import { Award, X } from 'lucide-react';
import type { AwardCategory, DistrictAward } from '../shared/types';
import { safeImageUrl } from '../shared/format';

interface AwardsGalleryProps {
  categories: AwardCategory[];
  awards: DistrictAward[];
}

export const AwardsGallery: React.FC<AwardsGalleryProps> = ({ categories, awards }) => {
  const [activeCat, setActiveCat] = useState<string>('all');
  const [selected, setSelected] = useState<DistrictAward | null>(null);

  const filtered = useMemo(
    () => awards.filter((a) => activeCat === 'all' || String(a.categoryId) === activeCat),
    [awards, activeCat],
  );

  if (awards.length === 0) return null;

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0F294A] tracking-tight" style={{ textWrap: 'balance' }}>
            Pencapaian &amp; Penghargaan Kecamatan
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Rekam jejak apresiasi dan prestasi Kecamatan Sumedang Utara di tingkat kabupaten hingga provinsi.
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1 sm:flex-wrap sm:pb-0">
          <button
            type="button"
            onClick={() => setActiveCat('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeCat === 'all'
                ? 'bg-[#0F294A] text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            Semua ({awards.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCat(String(cat.id))}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeCat === String(cat.id)
                  ? 'bg-[#0F294A] text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {filtered.map((item) => {
          const photo = safeImageUrl(item.photoUrl);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item)}
              className="civic-card text-left bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                {photo ? (
                  <img
                    src={photo}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400">
                    <Award className="w-10 h-10" />
                  </div>
                )}
              </div>
              <div className="p-3.5 flex flex-col flex-1">
                <div className="text-[11px] font-medium text-slate-500">
                  <span className="font-semibold" style={{ color: item.categoryColor || '#D97706' }}>{item.categoryName}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">{item.year}</span>
                </div>
                <h3 className="text-sm font-bold text-[#0F294A] mt-1 line-clamp-2 leading-snug">
                  {item.title}
                </h3>
                <div className="text-xs text-slate-500 mt-auto pt-2">
                  {item.level} · {item.issuer}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[4/3] bg-slate-100">
              {safeImageUrl(selected.photoUrl) ? (
                <img
                  src={safeImageUrl(selected.photoUrl)!}
                  alt={selected.title}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-400">
                  <Award className="w-14 h-14" />
                </div>
              )}
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="absolute top-3 right-3 p-1.5 rounded-lg bg-slate-900/70 text-white hover:bg-slate-900 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2">
              <div className="text-xs font-medium text-slate-500">
                <span className="font-semibold" style={{ color: selected.categoryColor || '#D97706' }}>{selected.categoryName}</span>
                <span aria-hidden="true"> · </span>
                <span>Tingkat {selected.level}</span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">{selected.year}</span>
              </div>
              <h3 className="text-lg font-bold text-[#0F294A] leading-snug">{selected.title}</h3>
              <p className="text-xs text-slate-600">Diberikan oleh: <strong className="text-slate-900">{selected.issuer}</strong></p>
              {selected.description && (
                <p className="text-sm text-slate-600 leading-relaxed pt-1">{selected.description}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
