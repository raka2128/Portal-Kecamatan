export const POSTGRES_DDL_SPEC = `-- Skema Database Relasional (PostgreSQL)
-- Portal Utama Pemerintahan Kecamatan & Pusat Integrasi Data Desa
-- Kecamatan Sumedang Utara (Kode Wilayah Kemendagri: 32.11.18)

CREATE TABLE villages (
  id                SERIAL PRIMARY KEY,
  kemendagri_code   TEXT NOT NULL UNIQUE,       -- contoh: '32.11.18.2008' (Margamukti)
  name              TEXT NOT NULL,
  status_type       TEXT NOT NULL DEFAULT 'Desa',
  domain_url        TEXT NOT NULL,              -- contoh: 'margamukti.web.id'
  head_name         TEXT NOT NULL,
  head_title        TEXT NOT NULL DEFAULT 'Kepala Desa',
  postal_code       TEXT NOT NULL DEFAULT '45321',
  area_km2          DOUBLE PRECISION NOT NULL,
  hamlet_count      INTEGER NOT NULL DEFAULT 4,
  rw_count          INTEGER NOT NULL DEFAULT 8,
  rt_count          INTEGER NOT NULL DEFAULT 28,
  sync_status       TEXT NOT NULL DEFAULT 'online',
  last_sync_at      TIMESTAMP DEFAULT NOW(),
  center_lat        DOUBLE PRECISION NOT NULL,
  center_lng        DOUBLE PRECISION NOT NULL,
  polygon_geojson   JSONB NOT NULL,
  created_at        TIMESTAMP DEFAULT NOW()
);

CREATE TABLE api_keys (
  id                    SERIAL PRIMARY KEY,
  village_id            INTEGER NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
  key_label             TEXT NOT NULL,
  key_prefix            TEXT NOT NULL,
  api_key_hash          TEXT NOT NULL,          -- SHA-256 hash (plain key hanya tampil 1x)
  webhook_secret_prefix TEXT NOT NULL,
  webhook_secret_hash   TEXT NOT NULL,          -- Digunakan verifikasi HMAC-SHA256
  is_active             BOOLEAN NOT NULL DEFAULT TRUE,
  last_used_at          TIMESTAMP,
  created_at            TIMESTAMP DEFAULT NOW()
);

CREATE TABLE sync_logs (
  id               SERIAL PRIMARY KEY,
  village_id       INTEGER NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
  direction        TEXT NOT NULL DEFAULT 'inbound_webhook',
  endpoint         TEXT NOT NULL,
  category         TEXT NOT NULL,
  records_received INTEGER NOT NULL DEFAULT 0,
  http_status      INTEGER NOT NULL DEFAULT 200,
  duration_ms      INTEGER NOT NULL DEFAULT 120,
  message          TEXT NOT NULL,
  synced_at        TIMESTAMP DEFAULT NOW()
);

CREATE TABLE verification_queue (
  id              SERIAL PRIMARY KEY,
  reference_no    TEXT NOT NULL UNIQUE,
  village_id      INTEGER NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
  category        TEXT NOT NULL,                -- Mutasi Penduduk | Setoran PBB | Laporan Kesehatan/Stunting | Aset Desa | Pengantar Surat
  title           TEXT NOT NULL,
  period_label    TEXT NOT NULL,
  submitted_by    TEXT NOT NULL,
  payload_before  JSONB NOT NULL,
  payload_after   JSONB NOT NULL,
  status          TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected
  revision_note   TEXT,
  reviewer_name   TEXT,
  reviewer_uid    TEXT,
  submitted_at    TIMESTAMP DEFAULT NOW(),
  reviewed_at     TIMESTAMP
);

CREATE TABLE recap_population (
  id               SERIAL PRIMARY KEY,
  village_id       INTEGER NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
  period_month     TEXT NOT NULL,               -- YYYY-MM
  total_population INTEGER NOT NULL,
  total_households INTEGER NOT NULL,
  male_count       INTEGER NOT NULL,
  female_count     INTEGER NOT NULL,
  age_0_14         INTEGER NOT NULL,
  age_15_24        INTEGER NOT NULL,
  age_25_44        INTEGER NOT NULL,
  age_45_64        INTEGER NOT NULL,
  age_65_plus      INTEGER NOT NULL,
  births_month     INTEGER NOT NULL DEFAULT 0,
  deaths_month     INTEGER NOT NULL DEFAULT 0,
  moved_in_month   INTEGER NOT NULL DEFAULT 0,
  moved_out_month  INTEGER NOT NULL DEFAULT 0,
  updated_at       TIMESTAMP DEFAULT NOW()
);

CREATE TABLE recap_pbb (
  id              SERIAL PRIMARY KEY,
  village_id      INTEGER NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
  fiscal_year     INTEGER NOT NULL DEFAULT 2026,
  sppt_count      INTEGER NOT NULL,
  sppt_paid_count INTEGER NOT NULL,
  target_amount   BIGINT NOT NULL,
  realized_amount BIGINT NOT NULL,
  updated_at      TIMESTAMP DEFAULT NOW()
);

CREATE TABLE recap_health (
  id                    SERIAL PRIMARY KEY,
  village_id            INTEGER NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
  period_month          TEXT NOT NULL,
  posyandu_count        INTEGER NOT NULL,
  active_cadres         INTEGER NOT NULL,
  pregnant_mothers      INTEGER NOT NULL,
  toddlers_count        INTEGER NOT NULL,
  stunting_cases        INTEGER NOT NULL,
  stunting_rate_prev    DOUBLE PRECISION NOT NULL,
  immunization_coverage DOUBLE PRECISION NOT NULL,
  updated_at            TIMESTAMP DEFAULT NOW()
);

CREATE TABLE recap_assets (
  id               SERIAL PRIMARY KEY,
  village_id       INTEGER NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
  asset_code       TEXT NOT NULL UNIQUE,
  asset_name       TEXT NOT NULL,
  category         TEXT NOT NULL,               -- Tanah | Jalan & Jembatan | Bangunan | Peralatan & Mesin
  quantity         INTEGER NOT NULL DEFAULT 1,
  unit             TEXT NOT NULL DEFAULT 'Unit',
  valuation_amount BIGINT NOT NULL,
  condition_status TEXT NOT NULL DEFAULT 'Baik',
  acquired_year    INTEGER NOT NULL,
  updated_at       TIMESTAMP DEFAULT NOW()
);

CREATE TABLE district_letters (
  id                SERIAL PRIMARY KEY,
  village_id        INTEGER NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
  village_letter_no TEXT NOT NULL,
  district_reg_no   TEXT,
  letter_type       TEXT NOT NULL,
  applicant_name    TEXT NOT NULL,
  subject           TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'menunggu', -- menunggu | proses | ditandatangani | revisi
  tte_signed_by     TEXT,
  tte_hash          TEXT,
  requested_at      TIMESTAMP DEFAULT NOW(),
  signed_at         TIMESTAMP
);`;

export const WEBHOOK_PAYLOAD_EXAMPLE = `{
  "event": "village.data.submitted",
  "source_domain": "margamukti.web.id",
  "kemendagri_code": "32.11.18.2008",
  "timestamp": "2026-12-31T09:42:15+07:00",
  "reference_no": "SYN-MRG-202612-0942",
  "category": "Mutasi Penduduk",
  "period_label": "Desember 2026",
  "submitted_by": "Operator Kependudukan Desa Margamukti",
  "title": "Laporan Mutasi Penduduk & Kelahiran Desember 2026",
  "records_count": 14,
  "payload_before": {
    "total_population": 4812,
    "total_households": 1528,
    "male_count": 2436,
    "female_count": 2376,
    "births_month": 5,
    "deaths_month": 2,
    "moved_in_month": 4,
    "moved_out_month": 3
  },
  "payload_after": {
    "total_population": 4820,
    "total_households": 1531,
    "male_count": 2440,
    "female_count": 2380,
    "births_month": 9,
    "deaths_month": 2,
    "moved_in_month": 7,
    "moved_out_month": 6
  }
}`;

export const REST_ENDPOINTS_SPEC = [
  {
    method: 'GET',
    path: '/api/public/portal',
    auth: 'Publik',
    description: 'Mengambil profil kecamatan, jajaran pejabat, statistik agregat real-time, direktori desa, berita, dan SOP.',
  },
  {
    method: 'POST',
    path: '/api/webhooks/village-data',
    auth: 'X-API-Key + X-Webhook-Signature',
    description: 'Endpoint penerima payload JSON dari portal desa mandiri (contoh: margamukti.web.id) menuju antrean verifikasi.',
  },
  {
    method: 'GET',
    path: '/api/admin/dashboard',
    auth: 'Bearer Session Token',
    description: 'Memuat seluruh dataset operasional dashboard, log sinkronisasi, antrean diff, rekap 5 sektor, dan surat.',
  },
  {
    method: 'POST',
    path: '/api/admin/villages',
    auth: 'Bearer (Super Admin)',
    description: 'Mendaftarkan portal desa baru beserta pembuatan API Key & Webhook Secret otomatis (tersimpan sebagai hash).',
  },
  {
    method: 'POST',
    path: '/api/admin/villages/:id/rotate-key',
    auth: 'Bearer (Super Admin)',
    description: 'Merotasi pasangan API Key dan Webhook Secret untuk node desa tertentu.',
  },
  {
    method: 'POST',
    path: '/api/admin/villages/:id/simulate-sync',
    auth: 'Bearer (Admin/Operator)',
    description: 'Menjalankan simulasi penarikan/pengiriman payload terbaru dari portal desa langsung ke antrean verifikasi.',
  },
  {
    method: 'POST',
    path: '/api/admin/queue/:id/approve',
    auth: 'Bearer (Admin/Verifikator)',
    description: 'Menyetujui (ACC) perubahan data dari staging ke tabel rekap resmi secara atomik dalam transaksi PostgreSQL.',
  },
  {
    method: 'POST',
    path: '/api/admin/queue/:id/reject',
    auth: 'Bearer (Admin/Verifikator)',
    description: 'Mengembalikan data ke admin desa disertai catatan revisi wajib.',
  },
  {
    method: 'PUT',
    path: '/api/admin/profile',
    auth: 'Bearer (Super Admin)',
    description: 'Memperbarui profil kecamatan (nama, kabupaten, provinsi, kop surat, alamat, kontak, visi/misi, logo).',
  },
  {
    method: 'POST / PUT / DELETE',
    path: '/api/admin/officials',
    auth: 'Bearer (Super Admin)',
    description: 'Kelola jajaran pejabat kecamatan (Camat, Sekmat, Kasi, Operator) beserta NIP dan status penandatangan TTE.',
  },
];
