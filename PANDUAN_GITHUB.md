# Panduan Upload, Sinkronisasi GitHub & Hosting Online (`Portal-kecamatan`)

Panduan ini disusun agar kode **Portal Pemerintahan Kecamatan Sumedang Utara** langsung siap di-push ke repository GitHub **`Portal-kecamatan`** dan bisa segera online dengan rapi.

---

## Hal Penting tentang GitHub Pages vs Aplikasi Full-Stack

Aplikasi ini memiliki **3 bagian yang saling terhubung**:
1. **Frontend** (tampilan Portal Publik & Dashboard Admin) — React + Vite.
2. **Backend API** (`server.ts`) — Express.js (login admin, upload PDF/gambar, WebGIS, CMS, pengaduan, buku tamu, dll.).
3. **Database** — PostgreSQL (`src/db/schema.ts`).

**GitHub Pages hanya mendukung file statis (HTML/CSS/JS/gambar)** sehingga **tidak bisa menjalankan `server.ts` atau PostgreSQL sendiri**. Jika hanya membuka GitHub Pages tanpa backend, tampilan akan muncul tetapi pesan *"Gagal Memuat Portal"* akan tampil karena tidak ada API/database yang merespons.

---

## Bagian 1 — Sinkronisasi Kode ke Repository `Portal-kecamatan`

### Cara A (Paling Mudah): Sinkronisasi Langsung dari AI Studio
1. Klik tombol **GitHub** yang tersedia di chat ini (atau ikon GitHub di toolbar).
2. Hubungkan akun GitHub Anda lalu pilih repository **`Portal-kecamatan`**.
3. Pastikan file **`.env`** tidak ikut ter-commit (sudah otomatis diabaikan oleh `.gitignore`).
4. Klik **Sync / Push**.

### Cara B (Manual via Terminal / Git CLI)
Setelah kode berada di komputer Anda:
```bash
git init
git branch -M main
git add .
git commit -m "Siap sinkronisasi Portal-kecamatan"
git remote add origin https://github.com/USERNAME_ANDA/Portal-kecamatan.git
git push -u origin main
```
*(Ganti `USERNAME_ANDA` dengan username GitHub Anda. Jika repository `Portal-kecamatan` sudah berisi file README awal dari GitHub, jalankan `git pull --rebase origin main` terlebih dahulu sebelum `git push`.)*

---

## Bagian 2 — Pilihan Hosting Online (Pilih Salah Satu)

### Opsi 1: AI Studio Publish (Paling Cepat & Langsung Full-Stack)
Cocok untuk uji coba cepat maupun operasional sementara tanpa konfigurasi server:
- Cukup klik **Publish** di AI Studio. Frontend, backend Express, dan database PostgreSQL langsung aktif dalam satu URL.

---

### Opsi 2: GitHub `Portal-kecamatan` + Render / Railway (Direkomendasikan untuk Full-Stack Permanen)
Seluruh fitur (Login Admin, CMS, Upload PDF/Gambar, Pengaduan, Buku Tamu, WebGIS, SPPD, Aset) **berfungsi 100% penuh**.

1. Buat akun di [Render](https://render.com) atau [Railway](https://railway.app) dan login dengan GitHub.
2. Buat database **PostgreSQL** baru, lalu salin nilai **`DATABASE_URL`**-nya.
3. Buat layanan **Web Service** baru yang terhubung ke repo **`Portal-kecamatan`**.
4. Gunakan pengaturan berikut:
   - **Build Command:** `npm install --legacy-peer-deps && npm run build`
   - **Start Command:** `NODE_ENV=production npm start`
   - **Health Check Path:** `/api/health`
5. Tambahkan **Environment Variables**:
   - `NODE_ENV` = `production`
   - `DATABASE_URL` = *(tempel URL PostgreSQL dari langkah 2)*
   - `PGSSLMODE` = `require` *(bila layanan PostgreSQL mewajibkan SSL, misalnya Neon/Supabase/Render eksternal)*
   - `APP_URL` = *(URL publik layanan Anda, contoh: `https://portal-kecamatan.onrender.com`)*
   - `SUPER_ADMIN_USERNAME` = *(username admin pilihan Anda)*
   - `SUPER_ADMIN_PASSWORD` = *(kata sandi kuat pilihan Anda)*
6. Setelah layanan pertama kali dibuat, jalankan migrasi skema tabel **sekali** lewat Shell/Console layanan:
   ```bash
   npx drizzle-kit push --config=src/db/drizzle.config.ts
   ```
   Setelah itu restart layanan; data awal (termasuk PDF contoh di `uploads/docs/`) otomatis terisi saat boot pertama.

> **Catatan penyimpanan file upload di hosting gratis:** File gambar/dokumen yang diunggah pengguna disimpan di folder `uploads/`. Pada paket gratis Render/Railway, file lokal dapat hilang saat server restart/redeploy. Untuk pemakaian jangka panjang di produksi, gunakan *Persistent Disk* (volume) atau penyimpanan objek (S3/R2).

---

### Opsi 3: Frontend di GitHub Pages + Backend API Terpisah (Hanya Jika Wajib Pakai URL `github.io`)
Repository ini sudah dilengkapi workflow otomatis **`.github/workflows/deploy-pages.yml`** dan dukungan subpath **`/Portal-kecamatan/`**.

1. Jalankan backend API + PostgreSQL terlebih dahulu menggunakan **Opsi 2** (misal URL backend: `https://portal-kecamatan-api.onrender.com`).
2. Di backend API (Render/Railway), tambahkan Environment Variable:
   - `ALLOWED_ORIGINS` = `https://USERNAME_ANDA.github.io` *(ganti dengan username GitHub Anda, tanpa slash di akhir)*.
3. Di repository GitHub **`Portal-kecamatan`**:
   - Buka **Settings → Pages → Source**, pilih **GitHub Actions**.
   - Buka **Settings → Secrets and variables → Actions → Variables** → klik **New repository variable**:
     - **Name:** `VITE_API_BASE_URL`
     - **Value:** `https://portal-kecamatan-api.onrender.com` *(URL backend Anda, tanpa slash di akhir)*.
4. Buka tab **Actions** → pilih workflow **Deploy Frontend ke GitHub Pages** → klik **Run workflow** (atau cukup push perubahan baru ke branch `main`).
5. Situs Anda akan aktif di:
   ```
   https://USERNAME_ANDA.github.io/Portal-kecamatan/
   ```

> Semua halaman seperti `/Portal-kecamatan/profil`, `/Portal-kecamatan/dokumen-publik`, `/Portal-kecamatan/pengaduan`, dan `/Portal-kecamatan/galeri` sudah didukung otomatis dengan `dist/404.html` SPA fallback dan penyesuaian path aset.

---

## Bagian 3 — Checklist Keamanan Sebelum Publikasi

- Jangan pernah meng-upload file `.env` atau kata sandi asli ke GitHub (`.gitignore` sudah memblokir `.env*`).
- Segera atur `SUPER_ADMIN_USERNAME` dan `SUPER_ADMIN_PASSWORD` yang kuat di Environment Variables server hosting Anda.
- Jangan menggunakan wildcard `*` pada `ALLOWED_ORIGINS`; isi hanya domain frontend resmi Anda.
- Pastikan branch utama repository bernama `main` agar workflow GitHub Actions berjalan otomatis.

---

## Pemecahan Masalah Cepat

| Gejala | Penyebab & Solusi |
|---|---|
| `Gagal Memuat Portal` di GitHub Pages | `VITE_API_BASE_URL` belum diisi di GitHub Actions Variables, atau backend belum berjalan / `ALLOWED_ORIGINS` belum cocok. |
| Halaman 404 saat refresh di GitHub Pages | Pastikan workflow `deploy-pages.yml` berhasil dijalankan (membuat `dist/404.html` dan `dist/.nojekyll`). |
| Gagal koneksi database di Render/Railway | Periksa `DATABASE_URL` dan tambahkan `PGSSLMODE=require` jika penyedia database mewajibkan koneksi SSL. |
| Error `CORS` di browser | Pastikan `ALLOWED_ORIGINS` di backend persis sama dengan origin GitHub Pages (`https://username.github.io`, tanpa `/Portal-kecamatan/` dan tanpa `/` di akhir). |
| Error saat `npm install` di server | Gunakan `npm install --legacy-peer-deps` agar kompatibel dengan versi React 19 & Vite 8. |

---

## Lampiran: Contoh Variabel untuk Hosting di Luar AI Studio

> Variabel di bawah ini **TIDAK perlu diisi di dalam AI Studio** (di AI Studio database & server sudah terhubung otomatis). Isi hanya saat Anda men-deploy ke Render/Railway/VPS atau GitHub Pages:

```env
PORT=3000
NODE_ENV=production
APP_URL="https://portal-kecamatan.onrender.com"

# PostgreSQL eksternal (Render / Railway / Neon / Supabase / VPS)
DATABASE_URL="postgresql://user:password@host:5432/nama_database"
PGSSLMODE="require"

# Kredensial awal Super Admin (di-hash otomatis saat boot pertama)
SUPER_ADMIN_USERNAME=""
SUPER_ADMIN_PASSWORD=""

# Opsional: hanya jika frontend di-host terpisah di GitHub Pages
ALLOWED_ORIGINS="https://USERNAME_ANDA.github.io"
VITE_BASE_PATH="/Portal-kecamatan/"
VITE_API_BASE_URL="https://portal-kecamatan-api.onrender.com"
```

