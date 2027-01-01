import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight, User } from 'lucide-react';
import type { DistrictOfficial } from '../shared/types';
import { safeImageUrl } from '../shared/format';

interface OfficialsCarouselProps {
  officials: DistrictOfficial[];
}

export const OfficialsCarousel: React.FC<OfficialsCarouselProps> = ({ officials }) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const scrollByAmount = (delta: number) => {
    scrollerRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  if (officials.length === 0) return null;

  return (
    <div className="relative">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="text-base font-bold text-[#0F294A]">Pimpinan &amp; Jajaran Pejabat</h3>
          <p className="text-xs text-slate-600">Pejabat struktural Kecamatan Sumedang Utara.</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => scrollByAmount(-200)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-[#0F294A] hover:bg-slate-50 transition-colors cursor-pointer"
            aria-label="Geser kiri"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount(200)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-[#0F294A] hover:bg-slate-50 transition-colors cursor-pointer"
            aria-label="Geser kanan"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth"
      >
        {officials.map((off) => {
          const photo = safeImageUrl(off.photoUrl);
          return (
            <article
              key={off.id}
              className="civic-card snap-start shrink-0 w-[142px] sm:w-[154px] bg-white border border-slate-200 rounded-xl overflow-hidden hover:shadow-sm transition-shadow"
            >
              <div className="h-[126px] w-full bg-slate-100 overflow-hidden relative">
                {photo ? (
                  <img
                    src={photo}
                    alt={off.fullName}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover object-top"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400">
                    <User className="w-9 h-9" />
                  </div>
                )}
              </div>
              <div className="p-2.5">
                <div className="text-[10px] font-semibold text-[#059669] line-clamp-1">
                  {off.position}
                </div>
                <h4 className="text-xs font-bold text-[#0F294A] mt-0.5 line-clamp-2 leading-tight">
                  {off.fullName}
                </h4>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
