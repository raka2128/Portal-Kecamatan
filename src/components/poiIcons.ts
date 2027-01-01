export const POI_ICON_OPTIONS: Array<{ key: string; label: string; svgPath: string }> = [
  { key: 'map-pin', label: 'Pin Lokasi', svgPath: 'M12 21s-7-4.5-7-10a7 7 0 1 1 14 0c0 5.5-7 10-7 10zm0-7a3 3 0 1 0 0-6 3 3 0 0 0 0 6z' },
  { key: 'mountain', label: 'Wisata / Alam', svgPath: 'm8 3 4 8 5-5 5 15H2L8 3z' },
  { key: 'mosque', label: 'Tempat Ibadah', svgPath: 'M12 2 9 6v2H6v13h12V8h-3V6l-3-4zm-2 19v-5a2 2 0 1 1 4 0v5h-4z' },
  { key: 'store', label: 'Pasar / Toko', svgPath: 'M3 9l1-5h16l1 5M5 9v11h14V9M9 20v-6h6v6' },
  { key: 'graduation-cap', label: 'Sekolah / Pendidikan', svgPath: 'M22 10L12 5 2 10l10 5 10-5zM6 12v5c3 2 9 2 12 0v-5' },
  { key: 'book-open', label: 'Pesantren / Pustaka', svgPath: 'M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2V4zm20 0h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7V4z' },
  { key: 'wrench', label: 'Bengkel / Servis', svgPath: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z' },
  { key: 'shopping-bag', label: 'UMKM / Grosir', svgPath: 'M6 7h12l1 13H5L6 7zm3 0V5a3 3 0 1 1 6 0v2' },
  { key: 'factory', label: 'Pabrik / Industri', svgPath: 'M2 20h20V8l-6 4V8l-6 4V4H2v16z' },
  { key: 'trophy', label: 'Olahraga', svgPath: 'M6 9H4a2 2 0 0 1-2-2V5h4m12 4h2a2 2 0 0 0 2-2V5h-4M6 4h12v5a6 6 0 0 1-12 0V4zm6 11v4m-4 2h8' },
  { key: 'trees', label: 'Ruang Publik / Taman', svgPath: 'M12 2 7 10h3l-3 6h10l-3-6h3L12 2zm0 14v6' },
  { key: 'building', label: 'Kantor Pemerintahan', svgPath: 'M3 21h18M5 21V7l7-4 7 4v14M9 9h1m4 0h1m-6 4h1m4 0h1' },
  { key: 'landmark', label: 'Gedung / Lembaga', svgPath: 'M3 22h18M4 18h16M6 18V9m4 9V9m4 9V9m4 9V9M12 2 2 7h20L12 2z' },
  { key: 'users', label: 'Organisasi', svgPath: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm14 10v-2a4 4 0 0 0-3-3.87' },
];

export function getPoiIconSvgPath(iconKey?: string): string {
  return (
    POI_ICON_OPTIONS.find((opt) => opt.key === iconKey)?.svgPath ??
    POI_ICON_OPTIONS[0].svgPath
  );
}

export function buildPoiMarkerHtml(color: string, iconKey?: string): string {
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(color || '') ? color : '#0F294A';
  const path = getPoiIconSvgPath(iconKey);
  return `<div style="width:30px;height:30px;border-radius:9999px;background:${safeColor};border:2.5px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;">
    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>
  </div>`;
}
