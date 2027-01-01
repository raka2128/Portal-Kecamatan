export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export function estimateRoadDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
  roadFactor = 1.3,
): { straightKm: number; roadKm: number } {
  const straightKm = haversineDistanceKm(lat1, lng1, lat2, lng2);
  const factor = Number.isFinite(roadFactor) && roadFactor >= 1 ? roadFactor : 1.3;
  return {
    straightKm,
    roadKm: Number((straightKm * factor).toFixed(1)),
  };
}

export function calculateTripDays(startDate: string, endDate: string): number {
  if (!startDate || !endDate) return 1;
  const s = new Date(`${startDate}T00:00:00`);
  const e = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 1;
  return Math.max(1, Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1);
}

export function datesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  if (!aStart || !aEnd || !bStart || !bEnd) return false;
  return aStart <= bEnd && bStart <= aEnd;
}

const SATUAN = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];

function terbilangRaw(n: number): string {
  const num = Math.floor(Math.abs(n));
  if (num < 12) return SATUAN[num];
  if (num < 20) return `${terbilangRaw(num - 10)} Belas`;
  if (num < 100) return `${terbilangRaw(Math.floor(num / 10))} Puluh ${terbilangRaw(num % 10)}`.trim();
  if (num < 200) return `Seratus ${terbilangRaw(num - 100)}`.trim();
  if (num < 1000) return `${terbilangRaw(Math.floor(num / 100))} Ratus ${terbilangRaw(num % 100)}`.trim();
  if (num < 2000) return `Seribu ${terbilangRaw(num - 1000)}`.trim();
  if (num < 1_000_000) return `${terbilangRaw(Math.floor(num / 1000))} Ribu ${terbilangRaw(num % 1000)}`.trim();
  if (num < 1_000_000_000) return `${terbilangRaw(Math.floor(num / 1_000_000))} Juta ${terbilangRaw(num % 1_000_000)}`.trim();
  if (num < 1_000_000_000_000) return `${terbilangRaw(Math.floor(num / 1_000_000_000))} Miliar ${terbilangRaw(num % 1_000_000_000)}`.trim();
  return `${terbilangRaw(Math.floor(num / 1_000_000_000_000))} Triliun ${terbilangRaw(num % 1_000_000_000_000)}`.trim();
}

export function formatTerbilangRupiah(amount: number): string {
  const rounded = Math.round(Number(amount) || 0);
  if (rounded <= 0) return 'Nol Rupiah';
  return `${terbilangRaw(rounded).replace(/\s+/g, ' ').trim()} Rupiah`;
}
