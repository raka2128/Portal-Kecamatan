export interface SignageLayoutOption {
  id: 'classic_left' | 'cinema_wide' | 'info_focus' | 'announcement_board';
  label: string;
  description: string;
}

export interface SignageColorTheme {
  id: 'navy_official' | 'emerald_sunda' | 'bright_sapphire' | 'royal_maroon' | 'high_contrast_dark';
  label: string;
  pageBg: string;
  headerBg: string;
  headerBorder: string;
  headerAccentText: string;
  cardBg: string;
  cardBorder: string;
  headingText: string;
  bodyText: string;
  accentBg: string;
  accentText: string;
  tickerBg: string;
  tickerText: string;
  previewSwatches: [string, string, string];
}

export const SIGNAGE_LAYOUTS: SignageLayoutOption[] = [
  {
    id: 'classic_left',
    label: 'Klasik (Video Kiri)',
    description: 'Video 7 kolom di kiri, Maklumat + Pengumuman + QR di kanan.',
  },
  {
    id: 'cinema_wide',
    label: 'Fokus Video Lebar',
    description: 'Video dominan 8 kolom lebar dengan panel informasi ringkas di kanan.',
  },
  {
    id: 'info_focus',
    label: 'Informasi Kiri (Video Kanan)',
    description: 'Maklumat, Pengumuman & QR di kiri; Video pelayanan di sisi kanan.',
  },
  {
    id: 'announcement_board',
    label: 'Papan Pengumuman Utama',
    description: 'Kartu Maklumat & Pengumuman tampil besar berdampingan, video ringkas di atas.',
  },
];

export const SIGNAGE_COLOR_THEMES: SignageColorTheme[] = [
  {
    id: 'navy_official',
    label: 'Navy Resmi',
    pageBg: 'bg-[#EEF3F9]',
    headerBg: 'bg-gradient-to-r from-[#0F294A] via-[#153966] to-[#0F294A]',
    headerBorder: 'border-[#059669]',
    headerAccentText: 'text-emerald-300',
    cardBg: 'bg-white',
    cardBorder: 'border-slate-200',
    headingText: 'text-[#0F294A]',
    bodyText: 'text-slate-700',
    accentBg: 'bg-[#0F294A]',
    accentText: 'text-white',
    tickerBg: 'bg-[#0F294A]',
    tickerText: 'text-white',
    previewSwatches: ['#0F294A', '#059669', '#EEF3F9'],
  },
  {
    id: 'emerald_sunda',
    label: 'Emerald Sunda',
    pageBg: 'bg-emerald-50/70',
    headerBg: 'bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#065F46]',
    headerBorder: 'border-amber-400',
    headerAccentText: 'text-amber-300',
    cardBg: 'bg-white',
    cardBorder: 'border-emerald-200',
    headingText: 'text-[#064E3B]',
    bodyText: 'text-slate-700',
    accentBg: 'bg-[#047857]',
    accentText: 'text-white',
    tickerBg: 'bg-[#064E3B]',
    tickerText: 'text-amber-50',
    previewSwatches: ['#064E3B', '#F59E0B', '#ECFDF5'],
  },
  {
    id: 'bright_sapphire',
    label: 'Safir Cerah',
    pageBg: 'bg-sky-50',
    headerBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#2563EB] to-[#0284C7]',
    headerBorder: 'border-yellow-400',
    headerAccentText: 'text-yellow-200',
    cardBg: 'bg-white',
    cardBorder: 'border-sky-200',
    headingText: 'text-[#1E3A8A]',
    bodyText: 'text-slate-700',
    accentBg: 'bg-[#2563EB]',
    accentText: 'text-white',
    tickerBg: 'bg-[#1E3A8A]',
    tickerText: 'text-sky-50',
    previewSwatches: ['#1D4ED8', '#FACC15', '#F0F9FF'],
  },
  {
    id: 'royal_maroon',
    label: 'Marun Emas',
    pageBg: 'bg-amber-50/50',
    headerBg: 'bg-gradient-to-r from-[#7F1D1D] via-[#991B1B] to-[#7F1D1D]',
    headerBorder: 'border-amber-500',
    headerAccentText: 'text-amber-200',
    cardBg: 'bg-white',
    cardBorder: 'border-amber-200',
    headingText: 'text-[#7F1D1D]',
    bodyText: 'text-slate-700',
    accentBg: 'bg-[#991B1B]',
    accentText: 'text-white',
    tickerBg: 'bg-[#7F1D1D]',
    tickerText: 'text-amber-50',
    previewSwatches: ['#7F1D1D', '#D97706', '#FFFBEB'],
  },
  {
    id: 'high_contrast_dark',
    label: 'Gelap Kontras Tinggi',
    pageBg: 'bg-slate-950',
    headerBg: 'bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900',
    headerBorder: 'border-emerald-400',
    headerAccentText: 'text-emerald-300',
    cardBg: 'bg-slate-900',
    cardBorder: 'border-slate-700',
    headingText: 'text-white',
    bodyText: 'text-slate-200',
    accentBg: 'bg-emerald-500',
    accentText: 'text-slate-950',
    tickerBg: 'bg-emerald-600',
    tickerText: 'text-white',
    previewSwatches: ['#0F172A', '#10B981', '#1E293B'],
  },
];

export function getSignageTheme(id?: string): SignageColorTheme {
  return SIGNAGE_COLOR_THEMES.find((t) => t.id === id) ?? SIGNAGE_COLOR_THEMES[0];
}
