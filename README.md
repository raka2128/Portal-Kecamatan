# Portal Pemerintahan Kecamatan Sumedang Utara

Aplikasi **full-stack** (React 19 + Vite + Tailwind CSS + Express + PostgreSQL / Drizzle ORM) untuk Portal Publik Pemerintahan Kecamatan, Dashboard Admin Berjenjang, WebGIS Wilayah, Transparansi Anggaran DPA, SPPD, Aset Kecamatan (KIB A–F / SIPADES), Buku Tamu Digital QR, Kepegawaian, SKM, Layar Informasi, dan CMS Konten Publik.

> **Penting sebelum deploy ke GitHub Pages:** GitHub Pages hanya melayani file statis (HTML/CSS/JS/gambar) dan **tidak dapat menjalankan server Express (`server.ts`) maupun database PostgreSQL**. Baca panduan lengkap di [PANDUAN_GITHUB.md](./PANDUAN_GITHUB.md).

## Struktur Utama

- `src/` — Frontend React + Vite + skema Drizzle ORM (`src/db/schema.ts`, `src/db/seed.ts`)
- `server.ts` — Server Express API, autentikasi admin, upload berkas, dan penyaji frontend produksi
- `.github/workflows/deploy-pages.yml` — Workflow otomatis build & deploy frontend statis ke GitHub Pages
- `.env.example` — Template variabel environment (tanpa rahasia)

## Menjalankan di Komputer Lokal

1. Salin template environment:
   ```bash
   cp .env.example .env
   ```
2. Isi `DATABASE_URL` (PostgreSQL), `SUPER_ADMIN_USERNAME`, dan `SUPER_ADMIN_PASSWORD` di `.env`.
3. Install dependency & jalankan migrasi skema:
   ```bash
   npm install
   npx drizzle-kit push --config=src/db/drizzle.config.ts
   ```
4. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
   Akses di `http://localhost:3000`.

## Build Produksi (Full-Stack)

```bash
npm run build
NODE_ENV=production npm start
```

Untuk panduan lengkap sinkronisasi ke repository **`Portal-kecamatan`** dan opsi hosting online, lihat **[PANDUAN_GITHUB.md](./PANDUAN_GITHUB.md)**.
