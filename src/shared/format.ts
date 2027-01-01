import { API_BASE_URL, APP_BASE_PATH } from '../lib/runtimeEnv.ts';

export function formatNumber(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '0';
  return new Intl.NumberFormat('id-ID').format(num);
}

export function formatRupiah(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatCompactRupiah(value: number): string {
  if (value >= 1_000_000_000) {
    return `Rp ${(value / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  }
  if (value >= 1_000_000) {
    return `Rp ${(value / 1_000_000).toFixed(1).replace('.', ',')} Jt`;
  }
  return formatRupiah(value);
}

export function formatPercent(part: number, total: number, digits = 1): string {
  if (!total || total <= 0) return '0,0%';
  return `${((part / total) * 100).toFixed(digits).replace('.', ',')}%`;
}

export function formatDateTime(iso: string | Date | null | undefined): string {
  if (!iso) return '-';
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateLong(iso: string | Date | null | undefined): string {
  if (!iso) return '-';
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function sanitizeExternalUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '#';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ];
  const bom = '\uFEFF';
  const blob = new Blob([bom + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin',
  verifikator: 'Sub Admin · Verifikator',
  operator: 'Sub Admin · Operator',
};

export const STATUS_LABELS: Record<string, string> = {
  online: 'Terhubung',
  warning: 'Sinkronisasi Tertunda',
  offline: 'Terputus',
  pending: 'Menunggu Verifikasi',
  approved: 'Disetujui (ACC)',
  rejected: 'Perlu Revisi',
  menunggu: 'Menunggu Registrasi',
  proses: 'Sedang Diproses',
  ditandatangani: 'Selesai (TTE)',
  revisi: 'Perlu Revisi',
};

export const CATEGORY_LABELS: Record<string, string> = {
  'Mutasi Penduduk': 'Mutasi Penduduk',
  'Setoran PBB': 'Setoran PBB',
  'Laporan Kesehatan/Stunting': 'Kesehatan & Stunting',
  'Aset Desa': 'Aset Desa',
  'Pengantar Surat': 'Pengantar Surat',
};

export const SKM_ELEMENTS = [
  { key: 'u1' as const, code: 'U1', label: 'Persyaratan Pelayanan' },
  { key: 'u2' as const, code: 'U2', label: 'Sistem, Mekanisme, dan Prosedur' },
  { key: 'u3' as const, code: 'U3', label: 'Waktu Penyelesaian' },
  { key: 'u4' as const, code: 'U4', label: 'Biaya / Tarif' },
  { key: 'u5' as const, code: 'U5', label: 'Produk Spesifikasi Jenis Pelayanan' },
  { key: 'u6' as const, code: 'U6', label: 'Kompetensi Pelaksana' },
  { key: 'u7' as const, code: 'U7', label: 'Perilaku Pelaksana' },
  { key: 'u8' as const, code: 'U8', label: 'Penanganan Pengaduan, Saran & Masukan' },
  { key: 'u9' as const, code: 'U9', label: 'Sarana dan Prasarana' },
];

export const SKM_RATING_LABELS: Record<number, string> = {
  1: 'Tidak Sesuai',
  2: 'Kurang Sesuai',
  3: 'Sesuai',
  4: 'Sangat Sesuai',
};

export function classifySkmGrade(score100: number): { grade: 'A' | 'B' | 'C' | 'D'; label: string } {
  if (score100 >= 88.31) return { grade: 'A', label: 'Sangat Baik' };
  if (score100 >= 76.61) return { grade: 'B', label: 'Baik' };
  if (score100 >= 65.0) return { grade: 'C', label: 'Kurang Baik' };
  return { grade: 'D', label: 'Tidak Baik' };
}

export function calculateTenure(appointedDate: string): { years: number; months: number; label: string } {
  if (!appointedDate) return { years: 0, months: 0, label: '-' };
  const start = new Date(`${appointedDate}T00:00:00`);
  if (Number.isNaN(start.getTime())) return { years: 0, months: 0, label: '-' };
  const now = new Date();
  let totalMonths = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  if (now.getDate() < start.getDate()) totalMonths -= 1;
  totalMonths = Math.max(0, totalMonths);
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  if (years === 0) return { years, months, label: `${months} bln` };
  if (months === 0) return { years, months, label: `${years} thn` };
  return { years, months, label: `${years} thn ${months} bln` };
}

export function calculateAge(birthDate: string): number {
  if (!birthDate) return 0;
  const birth = new Date(`${birthDate}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) {
    age -= 1;
  }
  return Math.max(0, age);
}

export function extractYoutubeId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/,
  );
  return match ? match[1] : null;
}

export function extractTiktokVideoId(url: string): string | null {
  if (!url) return null;
  const match = url.trim().match(/tiktok\.com\/.*\/video\/(\d+)/);
  return match ? match[1] : null;
}

export function extractInstagramPostCode(url: string): string | null {
  if (!url) return null;
  const match = url.trim().match(/instagram\.com\/(?:p|reel|tv)\/([A-Za-z0-9_-]+)/);
  return match ? match[1] : null;
}

export function getSocialShareUrls(shareUrl: string, title: string): {
  facebook: string;
  whatsapp: string;
  instagramText: string;
} {
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(`${title}\n\nBaca selengkapnya:\n${shareUrl}`);
  return {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    whatsapp: `https://wa.me/?text=${encodedText}`,
    instagramText: `${title}\n${shareUrl}`,
  };
}

export function stripHtmlTags(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function slugifyText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function safeImageUrl(url: string | null | undefined): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/uploads/')) {
    return API_BASE_URL ? `${API_BASE_URL}${trimmed}` : trimmed;
  }
  if (trimmed.startsWith('/src/assets/')) {
    return APP_BASE_PATH ? `${APP_BASE_PATH}${trimmed}` : trimmed;
  }
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return '';
}

