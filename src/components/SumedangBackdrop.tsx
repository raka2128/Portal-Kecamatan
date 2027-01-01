import React from 'react';
import { Palette } from 'lucide-react';
import { useTheme } from '../lib/theme';

const LINGGA_IMG = '/src/assets/images/sumedang_lingga_monument_1798732057272.jpg';
const BINOKASIH_IMG = '/src/assets/images/sumedang_mahkota_binokasih_1798732059499.jpg';

export const SumedangBackdrop: React.FC = () => {
  const { isSumedang3D } = useTheme();
  if (!isSumedang3D) return null;

  return (
    <div
      className="no-print fixed inset-0 pointer-events-none overflow-hidden z-0"
      aria-hidden="true"
    >
      {/* Bright joyful Priangan gradient base */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 12% 15%, rgba(29, 78, 216, 0.14), transparent 46%), radial-gradient(circle at 88% 12%, rgba(245, 158, 11, 0.22), transparent 42%), radial-gradient(circle at 82% 85%, rgba(16, 185, 129, 0.16), transparent 45%), linear-gradient(180deg, #F0F7FF 0%, #FFFBEB 50%, #ECFDF5 100%)',
        }}
      />

      {/* Subtle Sundanese ethnic geometric lattice pattern */}
      <svg className="absolute inset-0 w-full h-full opacity-[0.12]" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="sunda-kawung-pattern" width="64" height="64" patternUnits="userSpaceOnUse">
            <path d="M32 0 L64 32 L32 64 L0 32 Z" fill="none" stroke="#1D4ED8" strokeWidth="1" />
            <circle cx="32" cy="32" r="10" fill="none" stroke="#D97706" strokeWidth="1" />
            <path d="M22 32 Q32 18 42 32 Q32 46 22 32 Z" fill="none" stroke="#059669" strokeWidth="0.9" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#sunda-kawung-pattern)" />
      </svg>

      {/* Monumen Lingga Sumedang - 50% transparent */}
      <img
        src={LINGGA_IMG}
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute left-[-20px] sm:left-4 bottom-0 h-[42vh] sm:h-[68vh] w-auto object-contain opacity-30 sm:opacity-50 mix-blend-multiply select-none"
      />

      {/* Mahkota Binokasih - 50% transparent */}
      <img
        src={BINOKASIH_IMG}
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute right-[-30px] sm:right-6 top-16 h-[24vh] sm:h-[40vh] w-auto object-contain opacity-30 sm:opacity-50 mix-blend-multiply select-none"
      />
    </div>
  );
};

export const SundaOrnamentDivider: React.FC = () => {
  const { isSumedang3D } = useTheme();
  if (!isSumedang3D) return null;

  return (
    <div className="no-print w-full overflow-hidden py-1" aria-hidden="true">
      <svg viewBox="0 0 1200 22" className="w-full h-5" preserveAspectRatio="none">
        <defs>
          <pattern id="sunda-mega-border" width="80" height="22" patternUnits="userSpaceOnUse">
            <path d="M0 11 L20 2 L40 11 L20 20 Z" fill="#F59E0B" fillOpacity="0.85" stroke="#1D4ED8" strokeWidth="1.2" />
            <path d="M40 11 L60 2 L80 11 L60 20 Z" fill="#10B981" fillOpacity="0.75" stroke="#1D4ED8" strokeWidth="1.2" />
            <circle cx="20" cy="11" r="3" fill="#FFFFFF" />
            <circle cx="60" cy="11" r="3" fill="#FEF3C7" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="1200" height="22" fill="url(#sunda-mega-border)" />
      </svg>
    </div>
  );
};

export const ThemeToggleButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isSumedang3D, toggleMode } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleMode}
      aria-label={isSumedang3D ? 'Tema saat ini 3D Sumedang, klik untuk ganti ke Klasik Resmi' : 'Tema saat ini Klasik Resmi, klik untuk ganti ke 3D Sumedang'}
      title="Ganti tema tampilan Klasik Resmi atau 3D Sumedang"
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg font-semibold transition-all cursor-pointer ${
        compact ? 'min-h-[38px] min-w-[38px] px-2.5 sm:px-3 py-1.5 text-xs' : 'min-h-[42px] px-4 py-2.5 text-sm'
      } ${
        isSumedang3D
          ? 'bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 text-slate-950 border-2 border-blue-800 shadow-[0_3px_0_#1e3a8a]'
          : 'border border-slate-300 bg-white text-[#0F294A] hover:bg-slate-50'
      }`}
    >
      <Palette className={compact ? 'w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
      <span className={compact ? 'hidden sm:inline' : ''}>
        {isSumedang3D ? 'Tema: 3D Sumedang' : 'Tema: Klasik Resmi'}
      </span>
    </button>
  );
};
