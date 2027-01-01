import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import sanitizeHtml from 'sanitize-html';
import { createServer as createViteServer, type ViteDevServer } from 'vite';
import { z } from 'zod';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  districtProfile,
  districtOfficials,
  villages,
  apiKeys,
  syncLogs,
  verificationQueue,
  recapPopulation,
  recapPbb,
  recapHealth,
  recapAssets,
  districtLetters,
  newsItems,
  serviceSops,
  adminAccounts,
  adminSessions,
  populationDemographics,
  skmSurveys,
  digitalSignageConfig,
  villageStaff,
  pkkMembers,
  healthCadres,
  bumdesaEntities,
  umkmEntities,
  kdmpEntities,
  awardCategories,
  districtAwards,
  budgetCodes,
  sppdSettings,
  sppdMaster,
  sppdPengikut,
  sppdBiaya,
  sppdLaporan,
  dpaDokumen,
  dpaSubKegiatan,
  dpaRincianBelanja,
  poiCategories,
  mapPois,
  districtAssets,
  villageMonev,
  villageAggregateRecaps,
  guestbookEntries,
  employees,
  employeeAttendancePerf,
  districtAgendas,
  publicDocuments,
  citizenComplaints,
  galleryItems,
  externalLinks,
} from './src/db/schema.ts';
import { ensureSeeded, ensureSuperAdminSeeded } from './src/db/seed.ts';
import { requireAuth, requireRole, type AuthRequest } from './src/middleware/auth.ts';
import {
  generateSessionToken,
  hashPassword,
  verifyPassword,
} from './src/lib/password.ts';
import {
  SKM_ELEMENTS,
  classifySkmGrade,
  slugifyText,
  stripHtmlTags,
} from './src/shared/format.ts';
import {
  calculateTripDays,
  estimateRoadDistanceKm,
} from './src/shared/sppdHelpers.ts';
import {
  buildDpaHierarchy,
  isSppdTravelAccount,
} from './src/shared/dpaHelpers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '12mb' }));

// Optional allowlisted CORS for split hosting (e.g., GitHub Pages frontend + Render/Railway API)
const ALLOWED_ORIGINS = new Set(
  (process.env['ALLOWED_ORIGINS'] ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean),
);
if (ALLOWED_ORIGINS.size > 0) {
  app.use((req, res, next) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin.replace(/\/+$/, '') : '';
    if (origin && ALLOWED_ORIGINS.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });
}

// Health check endpoint for cloud hosts (Render, Railway, Fly.io, Cloud Run)
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

// ---------- SAFE FILE UPLOAD STORAGE ----------
const UPLOADS_ROOT = path.resolve(__dirname, 'uploads');
const UPLOADS_IMAGES = path.join(UPLOADS_ROOT, 'images');
const UPLOADS_DOCS = path.join(UPLOADS_ROOT, 'docs');
fs.mkdirSync(UPLOADS_IMAGES, { recursive: true });
fs.mkdirSync(UPLOADS_DOCS, { recursive: true });

const ALLOWED_IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALLOWED_DOC_EXT = new Set(['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt']);
const ALLOWED_DOC_MIME = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
]);

const imageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_IMAGES),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${crypto.randomUUID()}${ALLOWED_IMAGE_EXT.has(ext) ? ext : '.jpg'}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_IMAGE_MIME.has(file.mimetype) && ALLOWED_IMAGE_EXT.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Format gambar harus JPG, PNG, WebP, atau GIF (maks. 5 MB).'));
    }
  },
});

const docUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DOCS),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${crypto.randomUUID()}${ALLOWED_DOC_EXT.has(ext) ? ext : '.pdf'}`);
    },
  }),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_DOC_EXT.has(ext) && (ALLOWED_DOC_MIME.has(file.mimetype) || file.mimetype === 'application/octet-stream')) {
      cb(null, true);
    } else {
      cb(new Error('Format dokumen harus PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, atau TXT (maks. 15 MB).'));
    }
  },
});

app.get('/uploads/:folder/:filename', (req, res) => {
  const folder = String(req.params.folder ?? '');
  const filename = String(req.params.filename ?? '');
  if (!['images', 'docs'].includes(folder)) {
    res.status(404).send('Not found');
    return;
  }
  const baseDir = folder === 'images' ? UPLOADS_IMAGES : UPLOADS_DOCS;
  const resolved = path.resolve(baseDir, path.basename(filename));
  if (!resolved.startsWith(baseDir + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).send('Not found');
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (folder === 'docs') {
    res.setHeader('Content-Disposition', `attachment; filename="${path.basename(resolved)}"`);
  }
  res.sendFile(resolved);
});

function sanitizeRichHtml(raw: string): string {
  return sanitizeHtml(raw, {
    allowedTags: [
      'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's',
      'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote',
      'a', 'img', 'div', 'span',
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
      img: ['src', 'alt', 'class'],
      p: ['style'],
      div: ['style'],
      h2: ['style'],
      h3: ['style'],
      h4: ['style'],
      blockquote: ['style'],
      span: ['style'],
    },
    allowedStyles: {
      '*': {
        'text-align': [/^left$/, /^right$/, /^center$/, /^justify$/],
      },
    },
    allowedSchemes: ['http', 'https'],
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: {
          ...attribs,
          target: '_blank',
          rel: 'noopener noreferrer nofollow',
        },
      }),
    },
  });
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function computeSkmSummary(rows: Array<{ u1: number; u2: number; u3: number; u4: number; u5: number; u6: number; u7: number; u8: number; u9: number }>) {
  const total = rows.length;
  const weight = 1 / 9;
  const elements = SKM_ELEMENTS.map((el) => {
    const sum = rows.reduce((s, r) => s + Number(r[el.key] ?? 0), 0);
    const nrr = total > 0 ? Number((sum / total).toFixed(2)) : 0;
    const weighted = Number((nrr * weight).toFixed(3));
    const score100 = Number((nrr * 25).toFixed(2));
    const { grade } = classifySkmGrade(score100);
    return {
      key: el.key,
      code: el.code,
      label: el.label,
      nrr,
      weighted,
      score100,
      grade,
    };
  });
  const ikmValue = Number(elements.reduce((s, e) => s + e.weighted, 0).toFixed(2));
  const ikmConverted = Number((ikmValue * 25).toFixed(2));
  const { grade, label } = classifySkmGrade(ikmConverted);
  return {
    totalRespondents: total,
    ikmValue,
    ikmConverted,
    serviceQuality: grade,
    performanceLabel: total > 0 ? label : 'Belum Ada Responden',
    elements,
  };
}

function extractPolygonCenter(geometry: { type?: string; coordinates?: unknown }): { lat: number; lng: number } | null {
  const pts: Array<[number, number]> = [];
  const collect = (node: unknown) => {
    if (Array.isArray(node) && node.length >= 2 && typeof node[0] === 'number' && typeof node[1] === 'number') {
      pts.push([node[0], node[1]]);
    } else if (Array.isArray(node)) {
      node.forEach(collect);
    }
  };
  collect(geometry?.coordinates);
  if (pts.length === 0) return null;
  const avgLng = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const avgLat = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  if (!Number.isFinite(avgLat) || !Number.isFinite(avgLng)) return null;
  return { lat: Number(avgLat.toFixed(6)), lng: Number(avgLng.toFixed(6)) };
}

function resolveAbsoluteUrl(req: express.Request, rawPath: string | null | undefined): string {
  const baseUrl = (process.env['APP_URL'] || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
  if (!rawPath) return `${baseUrl}/src/assets/images/hero_sumedang_highlands_1798724405246.jpg`;
  if (rawPath.startsWith('http://') || rawPath.startsWith('https://')) return rawPath;
  return `${baseUrl}${rawPath.startsWith('/') ? '' : '/'}${rawPath}`;
}

// Lazy once-per-process seeding (never probes DB on module load or startup)
let seedPromise: Promise<void> | null = null;
function initDataOnce(): Promise<void> {
  if (!seedPromise) {
    seedPromise = ensureSeeded().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

function sha256(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex');
}

function generateCredentials(villageCode: string) {
  const shortCode = villageCode.replace(/\./g, '').slice(-4) || 'node';
  const plainApiKey = `smu_live_${shortCode}_${crypto.randomBytes(16).toString('hex')}`;
  const plainWebhookSecret = `whsec_${shortCode}_${crypto.randomBytes(18).toString('hex')}`;
  return {
    plainApiKey,
    plainWebhookSecret,
    keyPrefix: plainApiKey.slice(0, 14) + '••••',
    apiKeyHash: sha256(plainApiKey),
    webhookSecretPrefix: plainWebhookSecret.slice(0, 12) + '••••',
    webhookSecretHash: sha256(plainWebhookSecret),
  };
}

function makeDefaultPolygon(lat: number, lng: number) {
  const dLat = 0.0068;
  const dLng = 0.0082;
  return {
    type: 'Polygon' as const,
    coordinates: [
      [
        [lng - dLng, lat - dLat],
        [lng + dLng, lat - dLat],
        [lng + dLng, lat + dLat],
        [lng - dLng, lat + dLat],
        [lng - dLng, lat - dLat],
      ],
    ],
  };
}

function computeAggregateStats(
  villageRows: Array<{ id: number; syncStatus: string }>,
  popRows: Array<{ totalPopulation: number; totalHouseholds: number }>,
  pbbRows: Array<{ targetAmount: number; realizedAmount: number }>,
  healthRows: Array<{ stuntingCases: number; posyanduCount: number }>,
  assetRows: Array<{ valuationAmount: number }>,
  letterRows: Array<{ status: string }>,
  queueRows: Array<{ status: string }>,
) {
  const totalPopulation = popRows.reduce((s, r) => s + Number(r.totalPopulation || 0), 0);
  const totalHouseholds = popRows.reduce((s, r) => s + Number(r.totalHouseholds || 0), 0);
  const pbbTarget = pbbRows.reduce((s, r) => s + Number(r.targetAmount || 0), 0);
  const pbbRealized = pbbRows.reduce((s, r) => s + Number(r.realizedAmount || 0), 0);
  const pbbPercentage = pbbTarget > 0 ? Number(((pbbRealized / pbbTarget) * 100).toFixed(1)) : 0;
  const onlineVillages = villageRows.filter((v) => v.syncStatus === 'online').length;
  const totalLettersCompleted = letterRows.filter((l) => l.status === 'ditandatangani').length;
  const totalLettersPending = letterRows.filter((l) => l.status === 'menunggu' || l.status === 'proses').length;
  const pendingVerifications = queueRows.filter((q) => q.status === 'pending').length;
  const totalStuntingCases = healthRows.reduce((s, r) => s + Number(r.stuntingCases || 0), 0);
  const totalPosyandu = healthRows.reduce((s, r) => s + Number(r.posyanduCount || 0), 0);
  const totalAssetValue = assetRows.reduce((s, r) => s + Number(r.valuationAmount || 0), 0);

  return {
    totalPopulation,
    totalHouseholds,
    totalVillages: villageRows.length,
    onlineVillages,
    pbbTarget,
    pbbRealized,
    pbbPercentage,
    totalLettersCompleted,
    totalLettersPending,
    pendingVerifications,
    totalStuntingCases,
    totalPosyandu,
    totalAssetValue,
    totalAssetCount: assetRows.length,
  };
}

function handleDbError(res: express.Response, context: string, error: unknown) {
  console.error(`[API ERROR] ${context}:`, error);
  res.status(500).json({ error: 'Terjadi gangguan pada layanan data. Silakan coba beberapa saat lagi.' });
}

// ---------- PUBLIC ROUTES ----------

app.get('/api/public/portal', async (_req, res) => {
  try {
    await initDataOnce();

    const [
      profileRows,
      officialRows,
      villageRows,
      popRows,
      pbbRows,
      healthRows,
      assetRows,
      letterRows,
      queueRows,
      newsRows,
      sopRows,
      skmRows,
      awardCatRows,
      awardRows,
      poiCatRows,
      poiRows,
      agendaRows,
      galleryRows,
      extLinkRows,
    ] = await Promise.all([
      db.select().from(districtProfile).limit(1),
      db.select().from(districtOfficials).where(eq(districtOfficials.isActive, true)).orderBy(asc(districtOfficials.sortOrder)),
      db.select().from(villages).orderBy(asc(villages.name)),
      db.select().from(recapPopulation),
      db.select().from(recapPbb),
      db.select().from(recapHealth),
      db.select().from(recapAssets),
      db.select({ status: districtLetters.status }).from(districtLetters),
      db.select({ status: verificationQueue.status }).from(verificationQueue),
      db.select().from(newsItems).where(eq(newsItems.isPublished, true)).orderBy(desc(newsItems.publishedAt)),
      db.select().from(serviceSops).orderBy(asc(serviceSops.sortOrder)),
      db.select().from(skmSurveys),
      db.select().from(awardCategories).orderBy(asc(awardCategories.sortOrder), asc(awardCategories.name)),
      db.select().from(districtAwards).where(eq(districtAwards.isPublished, true)).orderBy(desc(districtAwards.year), desc(districtAwards.id)),
      db.select().from(poiCategories).orderBy(asc(poiCategories.sortOrder), asc(poiCategories.name)),
      db.select().from(mapPois).where(eq(mapPois.isPublished, true)).orderBy(asc(mapPois.name)),
      db.select().from(districtAgendas).where(eq(districtAgendas.isPublished, true)).orderBy(asc(districtAgendas.eventDate), asc(districtAgendas.startTime)),
      db.select().from(galleryItems).where(eq(galleryItems.isPublished, true)).orderBy(asc(galleryItems.sortOrder), desc(galleryItems.eventDate)).limit(6),
      db.select().from(externalLinks).where(eq(externalLinks.isActive, true)).orderBy(asc(externalLinks.sortOrder), asc(externalLinks.title)),
    ]);

    const popMap = new Map(popRows.map((p) => [p.villageId, p]));
    const pbbMap = new Map(pbbRows.map((p) => [p.villageId, p]));
    const healthMap = new Map(healthRows.map((h) => [h.villageId, h]));
    const catMap = new Map(awardCatRows.map((c) => [c.id, c]));
    const poiCatMap = new Map(poiCatRows.map((c) => [c.id, c]));
    const villageMap = new Map(villageRows.map((v) => [v.id, v]));

    const enrichedVillages = villageRows.map((v) => ({
      ...v,
      population: popMap.get(v.id) ?? null,
      pbb: pbbMap.get(v.id) ?? null,
      health: healthMap.get(v.id) ?? null,
    }));

    const stats = computeAggregateStats(
      villageRows,
      popRows,
      pbbRows,
      healthRows,
      assetRows,
      letterRows,
      queueRows,
    );

    res.json({
      profile: profileRows[0],
      officials: officialRows,
      stats,
      villages: enrichedVillages,
      news: newsRows,
      sops: sopRows,
      awardCategories: awardCatRows,
      awards: awardRows.map((aw) => ({
        ...aw,
        categoryName: catMap.get(aw.categoryId)?.name ?? 'Umum',
        categoryColor: catMap.get(aw.categoryId)?.accentColor ?? '#D97706',
      })),
      poiCategories: poiCatRows,
      mapPois: poiRows.map((p) => ({
        ...p,
        categoryName: poiCatMap.get(p.categoryId)?.name ?? 'Lain-lain',
        categoryIconKey: poiCatMap.get(p.categoryId)?.iconKey ?? 'MapPin',
        categoryColor: poiCatMap.get(p.categoryId)?.color ?? '#0F294A',
        villageName: p.villageId ? villageMap.get(p.villageId)?.name ?? '' : '',
      })),
      agendas: agendaRows,
      galleryPreview: galleryRows,
      externalLinks: extLinkRows,
      skmSummary: computeSkmSummary(skmRows),
    });
  } catch (error) {
    handleDbError(res, 'GET /api/public/portal', error);
  }
});

app.get('/api/public/news/:slug', async (req, res) => {
  try {
    await initDataOnce();
    const slug = String(req.params.slug ?? '').trim();
    const [article] = await db
      .select()
      .from(newsItems)
      .where(eq(newsItems.slug, slug))
      .limit(1);
    if (!article || !article.isPublished) {
      res.status(404).json({ error: 'Berita tidak ditemukan.' });
      return;
    }
    res.json({ article });
  } catch (error) {
    handleDbError(res, 'GET /api/public/news/:slug', error);
  }
});

const skmSubmitSchema = z.object({
  serviceType: z.string().trim().min(2).max(120),
  gender: z.enum(['Laki-laki', 'Perempuan']),
  ageGroup: z.enum(['17-25', '26-35', '36-45', '46-55', '>55']),
  education: z.enum(['SD', 'SMP', 'SMA/SMK', 'D3/S1', 'S2/S3']),
  occupation: z.string().trim().min(2).max(100),
  u1: z.number().int().min(1).max(4),
  u2: z.number().int().min(1).max(4),
  u3: z.number().int().min(1).max(4),
  u4: z.number().int().min(1).max(4),
  u5: z.number().int().min(1).max(4),
  u6: z.number().int().min(1).max(4),
  u7: z.number().int().min(1).max(4),
  u8: z.number().int().min(1).max(4),
  u9: z.number().int().min(1).max(4),
  feedback: z.string().trim().max(1000).default(''),
});

app.post('/api/public/skm', async (req, res) => {
  try {
    await initDataOnce();
    const parsed = skmSubmitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Mohon lengkapi seluruh unsur penilaian SKM (skala 1–4).', details: parsed.error.flatten() });
      return;
    }
    const [created] = await db.insert(skmSurveys).values(parsed.data).returning();
    res.status(201).json({
      survey: created,
      message: 'Terima kasih atas partisipasi Anda. Penilaian SKM berhasil disimpan.',
    });
  } catch (error) {
    handleDbError(res, 'POST /api/public/skm', error);
  }
});

app.get('/api/public/signage', async (_req, res) => {
  try {
    await initDataOnce();
    const [profileRows, signageRows, skmRows, newsRows] = await Promise.all([
      db.select().from(districtProfile).limit(1),
      db.select().from(digitalSignageConfig).limit(1),
      db.select().from(skmSurveys),
      db.select().from(newsItems).where(eq(newsItems.isPublished, true)).orderBy(desc(newsItems.publishedAt)).limit(5),
    ]);
    res.json({
      profile: profileRows[0] ?? null,
      signage: signageRows[0] ?? null,
      skmSummary: computeSkmSummary(skmRows),
      latestNews: newsRows.map((n) => ({ id: n.id, title: n.title, category: n.category, excerpt: n.excerpt, publishedAt: n.publishedAt })),
    });
  } catch (error) {
    handleDbError(res, 'GET /api/public/signage', error);
  }
});

// Public PPID Transparency endpoint for DPA-SKPD Kecamatan
app.get('/api/public/dpa', async (req, res) => {
  try {
    await initDataOnce();

    const [profileRows, pubDocs] = await Promise.all([
      db.select().from(districtProfile).limit(1),
      db
        .select()
        .from(dpaDokumen)
        .where(eq(dpaDokumen.statusPublikasi, 'Terpublikasi'))
        .orderBy(desc(dpaDokumen.tahunAnggaran), desc(dpaDokumen.id)),
    ]);

    const profile = profileRows[0];
    const availableDocuments = pubDocs.map((d) => ({
      id: d.id,
      tahunAnggaran: d.tahunAnggaran,
      nomorDpa: d.nomorDpa,
      jenisDpa: d.jenisDpa,
      tanggalPengesahan: d.tanggalPengesahan,
    }));

    if (pubDocs.length === 0) {
      res.json({
        availableDocuments: [],
        document: null,
        districtName: profile?.districtName ?? 'Sumedang Utara',
        regencyName: profile?.regencyName ?? 'Sumedang',
        provinceName: profile?.provinceName ?? 'Jawa Barat',
        logoUrl: profile?.logoUrl ?? '',
        address: profile?.address ?? '',
        phone: profile?.phone ?? '',
        email: profile?.email ?? '',
        programs: [],
        grandTotals: {
          paguMurni: 0, paguPerubahan: 0, activePagu: 0, selisihPagu: 0,
          rencanaTw1: 0, rencanaTw2: 0, rencanaTw3: 0, rencanaTw4: 0,
          realisasiTw1: 0, realisasiTw2: 0, realisasiTw3: 0, realisasiTw4: 0,
          totalRealisasi: 0, sisaAnggaran: 0, persenSerapan: 0,
        },
        byExpenseGroup: [],
        byProgramSummary: [],
      });
      return;
    }

    const reqId = req.query['dpaId'] ? Number(req.query['dpaId']) : NaN;
    const reqYear = req.query['year'] ? Number(req.query['year']) : NaN;
    const reqJenis = typeof req.query['jenis'] === 'string' ? req.query['jenis'] : '';

    let selectedDoc = pubDocs.find((d) => Number.isInteger(reqId) && d.id === reqId);
    if (!selectedDoc && Number.isInteger(reqYear) && reqJenis) {
      selectedDoc = pubDocs.find((d) => d.tahunAnggaran === reqYear && d.jenisDpa === reqJenis);
    }
    if (!selectedDoc && Number.isInteger(reqYear)) {
      selectedDoc = pubDocs.find((d) => d.tahunAnggaran === reqYear);
    }
    if (!selectedDoc) {
      // Prefer DPPA Perubahan if available for latest year, otherwise first
      selectedDoc =
        pubDocs.find((d) => d.tahunAnggaran === pubDocs[0].tahunAnggaran && d.jenisDpa === 'DPPA Perubahan') ??
        pubDocs[0];
    }

    const [subRows, allOfficials] = await Promise.all([
      db
        .select()
        .from(dpaSubKegiatan)
        .where(eq(dpaSubKegiatan.dpaId, selectedDoc.id))
        .orderBy(asc(dpaSubKegiatan.sortOrder), asc(dpaSubKegiatan.kodeSubKegiatan)),
      db.select({ id: districtOfficials.id, fullName: districtOfficials.fullName, nip: districtOfficials.nip }).from(districtOfficials),
    ]);

    const officialMap = new Map(allOfficials.map((o) => [o.id, o]));
    const subIds = new Set(subRows.map((s) => s.id));
    const allRincian = subRows.length > 0 ? await db.select().from(dpaRincianBelanja).orderBy(asc(dpaRincianBelanja.kodeRekening)) : [];
    const docRincian = allRincian.filter((r) => subIds.has(r.subKegiatanId));

    // Calculate true totals across all items first
    const built = buildDpaHierarchy(
      selectedDoc.jenisDpa,
      subRows.map((s) => ({
        ...s,
        createdAt: s.createdAt ? s.createdAt.toISOString() : undefined,
        updatedAt: s.updatedAt ? s.updatedAt.toISOString() : undefined,
        pptkName: s.pptkId ? officialMap.get(s.pptkId)?.fullName ?? '' : '',
        pptkNip: s.pptkId ? officialMap.get(s.pptkId)?.nip ?? '' : '',
      })),
      docRincian.map((r) => ({
        ...r,
        updatedAt: r.updatedAt ? r.updatedAt.toISOString() : undefined,
      })),
    );

    // Strictly enforce PPID privacy server-side
    const hidePrice = selectedDoc.hideUnitPrice || selectedDoc.publicDisplayMode === 'detail_no_price';
    const summaryOnly = selectedDoc.publicDisplayMode === 'summary_only';

    const sanitizedPrograms = built.programs.map((p) => ({
      ...p,
      kegiatans: p.kegiatans.map((k) => ({
        ...k,
        subKegiatans: k.subKegiatans.map((s) => ({
          ...s,
          rincian: summaryOnly
            ? []
            : s.rincian
                .filter((r) => !r.isExcludedPpid)
                .map((r) => ({
                  ...r,
                  koefisienVolume: hidePrice ? null : r.koefisienVolume,
                  hargaSatuan: hidePrice ? null : r.hargaSatuan,
                })),
        })),
      })),
    }));

    res.json({
      availableDocuments,
      document: selectedDoc,
      districtName: profile?.districtName ?? 'Sumedang Utara',
      regencyName: profile?.regencyName ?? 'Sumedang',
      provinceName: profile?.provinceName ?? 'Jawa Barat',
      logoUrl: profile?.logoUrl ?? '',
      address: profile?.address ?? '',
      phone: profile?.phone ?? '',
      email: profile?.email ?? '',
      programs: sanitizedPrograms,
      grandTotals: built.grandTotals,
      byExpenseGroup: built.byExpenseGroup,
      byProgramSummary: built.byProgramSummary,
    });
  } catch (error) {
    handleDbError(res, 'GET /api/public/dpa', error);
  }
});

// ---------- WEBHOOK ENDPOINT (For Village Portals like margamukti.web.id) ----------

const webhookPayloadSchema = z.object({
  kemendagri_code: z.string().min(5),
  category: z.enum([
    'Mutasi Penduduk',
    'Setoran PBB',
    'Laporan Kesehatan/Stunting',
    'Aset Desa',
    'Pengantar Surat',
  ]),
  title: z.string().min(4).max(200),
  period_label: z.string().min(2).max(60).default('Desember 2026'),
  submitted_by: z.string().min(2).max(160),
  records_count: z.number().int().min(1).max(10000).default(1),
  payload_before: z.record(z.string(), z.unknown()).default({}),
  payload_after: z.record(z.string(), z.unknown()),
});

app.post('/api/webhooks/village-data', async (req, res) => {
  const start = Date.now();
  try {
    await initDataOnce();

    const apiKeyHeader = req.header('X-API-Key') ?? '';
    if (!apiKeyHeader) {
      res.status(401).json({ error: 'Header X-API-Key wajib disertakan.' });
      return;
    }

    const parsed = webhookPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Struktur payload JSON tidak valid.', details: parsed.error.flatten() });
      return;
    }

    const data = parsed.data;
    const [village] = await db
      .select()
      .from(villages)
      .where(eq(villages.kemendagriCode, data.kemendagri_code))
      .limit(1);

    if (!village) {
      res.status(404).json({ error: 'Kode Kemendagri desa tidak terdaftar di portal kecamatan.' });
      return;
    }

    const keyHash = sha256(apiKeyHeader);
    const matchingKeys = await db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.villageId, village.id));

    const validKey = matchingKeys.find((k) => k.isActive && k.apiKeyHash === keyHash);
    if (!validKey) {
      await db.insert(syncLogs).values({
        villageId: village.id,
        direction: 'inbound_webhook',
        endpoint: '/api/webhooks/village-data',
        category: data.category,
        recordsReceived: 0,
        httpStatus: 401,
        durationMs: Date.now() - start,
        message: 'Akses webhook ditolak: API Key tidak cocok atau nonaktif.',
      });
      res.status(401).json({ error: 'API Key tidak valid atau telah dirotasi.' });
      return;
    }

    const refNo = `WH-${village.name.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-6)}`;

    const [created] = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(verificationQueue)
        .values({
          referenceNo: refNo,
          villageId: village.id,
          category: data.category,
          title: data.title,
          periodLabel: data.period_label,
          submittedBy: data.submitted_by,
          payloadBefore: data.payload_before,
          payloadAfter: data.payload_after,
          status: 'pending',
        })
        .returning();

      await tx
        .update(apiKeys)
        .set({ lastUsedAt: new Date() })
        .where(eq(apiKeys.id, validKey.id));

      await tx
        .update(villages)
        .set({ syncStatus: 'online', lastSyncAt: new Date() })
        .where(eq(villages.id, village.id));

      await tx.insert(syncLogs).values({
        villageId: village.id,
        direction: 'inbound_webhook',
        endpoint: '/api/webhooks/village-data',
        category: data.category,
        recordsReceived: data.records_count,
        httpStatus: 200,
        durationMs: Math.max(45, Date.now() - start),
        message: `Webhook ${data.category} dari ${village.domainUrl} masuk antrean (${refNo}).`,
      });

      return inserted;
    });

    res.status(201).json({
      status: 'queued',
      reference_no: created.referenceNo,
      message: 'Payload diterima dan masuk antrean verifikasi kecamatan.',
    });
  } catch (error) {
    handleDbError(res, 'POST /api/webhooks/village-data', error);
  }
});

// ---------- CUSTOM ADMIN AUTH (SUPER ADMIN & SUB ADMIN ONLY) ----------

const loginSchema = z.object({
  username: z.string().trim().min(1).max(80),
  password: z.string().min(1).max(200),
});

app.post('/api/auth/login', async (req, res) => {
  try {
    await ensureSuperAdminSeeded();

    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Username dan kata sandi wajib diisi.' });
      return;
    }

    const { username, password } = parsed.data;
    const [account] = await db
      .select()
      .from(adminAccounts)
      .where(eq(adminAccounts.username, username))
      .limit(1);

    if (!account || !verifyPassword(password, account.passwordHash)) {
      res.status(401).json({ error: 'Username atau kata sandi tidak sesuai.' });
      return;
    }

    if (!account.isVerified) {
      res.status(403).json({
        error: 'Akun Sub Admin ini belum diverifikasi oleh Super Admin.',
      });
      return;
    }

    if (!account.isActive) {
      res.status(403).json({
        error: 'Akun ini sedang dinonaktifkan. Hubungi Super Admin.',
      });
      return;
    }

    const { plainToken, tokenHash } = generateSessionToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await db.transaction(async (tx) => {
      await tx.insert(adminSessions).values({
        accountId: account.id,
        tokenHash,
        expiresAt,
      });
      await tx
        .update(adminAccounts)
        .set({ lastLoginAt: new Date() })
        .where(eq(adminAccounts.id, account.id));
    });

    res.json({
      token: plainToken,
      user: {
        id: account.id,
        uid: `admin-${account.id}`,
        username: account.username,
        email: account.email,
        displayName: account.displayName,
        role: account.role,
        section: account.section,
        isVerified: account.isVerified,
        isActive: account.isActive,
      },
    });
  } catch (error) {
    handleDbError(res, 'POST /api/auth/login', error);
  }
});

app.post('/api/auth/logout', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (req.sessionTokenHash) {
      await db.delete(adminSessions).where(eq(adminSessions.tokenHash, req.sessionTokenHash));
    }
    res.json({ message: 'Berhasil keluar dari sesi admin.' });
  } catch (error) {
    handleDbError(res, 'POST /api/auth/logout', error);
  }
});

// ---------- PROTECTED ADMIN ROUTES ----------

app.get('/api/admin/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    await initDataOnce();

    const isSuperAdmin = req.appUser?.role === 'super_admin';

    const [
      profileRows,
      officialRows,
      villageRows,
      keyRows,
      logRows,
      queueRows,
      popRows,
      pbbRows,
      healthRows,
      assetRows,
      letterRows,
      newsRows,
      sopRows,
      demoRows,
      skmRows,
      signageRows,
      staffRows,
      pkkRows,
      cadreRows,
      bumdesaRows,
      umkmRows,
      kdmpRows,
      awardCatRows,
      awardRows,
      budgetCodeRows,
      sppdSettingRows,
      sppdRows,
      sppdFollowerRows,
      sppdCostRows,
      sppdReportRows,
      adminUserRows,
      newComplaintsRows,
    ] = await Promise.all([
      db.select().from(districtProfile).limit(1),
      db.select().from(districtOfficials).orderBy(asc(districtOfficials.sortOrder)),
      db.select().from(villages).orderBy(asc(villages.name)),
      db.select({
        id: apiKeys.id,
        villageId: apiKeys.villageId,
        keyLabel: apiKeys.keyLabel,
        keyPrefix: apiKeys.keyPrefix,
        webhookSecretPrefix: apiKeys.webhookSecretPrefix,
        isActive: apiKeys.isActive,
        lastUsedAt: apiKeys.lastUsedAt,
        createdAt: apiKeys.createdAt,
      }).from(apiKeys).orderBy(desc(apiKeys.createdAt)),
      db.select().from(syncLogs).orderBy(desc(syncLogs.syncedAt)).limit(40),
      db.select().from(verificationQueue).orderBy(desc(verificationQueue.submittedAt)),
      db.select().from(recapPopulation),
      db.select().from(recapPbb),
      db.select().from(recapHealth),
      db.select().from(recapAssets).orderBy(asc(recapAssets.assetCode)),
      db.select().from(districtLetters).orderBy(desc(districtLetters.requestedAt)),
      db.select().from(newsItems).orderBy(desc(newsItems.publishedAt)),
      db.select().from(serviceSops).orderBy(asc(serviceSops.sortOrder)),
      db.select().from(populationDemographics),
      db.select().from(skmSurveys).orderBy(desc(skmSurveys.createdAt)),
      db.select().from(digitalSignageConfig).limit(1),
      db.select().from(villageStaff).orderBy(asc(villageStaff.villageId), asc(villageStaff.id)),
      db.select().from(pkkMembers).orderBy(asc(pkkMembers.villageId), asc(pkkMembers.id)),
      db.select().from(healthCadres).orderBy(asc(healthCadres.villageId), asc(healthCadres.id)),
      db.select().from(bumdesaEntities).orderBy(asc(bumdesaEntities.villageId), asc(bumdesaEntities.id)),
      db.select().from(umkmEntities).orderBy(asc(umkmEntities.villageId), asc(umkmEntities.id)),
      db.select().from(kdmpEntities).orderBy(asc(kdmpEntities.villageId), asc(kdmpEntities.id)),
      db.select().from(awardCategories).orderBy(asc(awardCategories.sortOrder), asc(awardCategories.name)),
      db.select().from(districtAwards).orderBy(desc(districtAwards.year), desc(districtAwards.id)),
      db.select().from(budgetCodes).orderBy(asc(budgetCodes.code)),
      db.select().from(sppdSettings).limit(1),
      db.select().from(sppdMaster).orderBy(desc(sppdMaster.tglBerangkat), desc(sppdMaster.id)),
      db.select().from(sppdPengikut).orderBy(asc(sppdPengikut.id)),
      db.select().from(sppdBiaya).orderBy(asc(sppdBiaya.id)),
      db.select().from(sppdLaporan),
      isSuperAdmin
        ? db
            .select({
              id: adminAccounts.id,
              username: adminAccounts.username,
              email: adminAccounts.email,
              displayName: adminAccounts.displayName,
              role: adminAccounts.role,
              section: adminAccounts.section,
              isActive: adminAccounts.isActive,
              isVerified: adminAccounts.isVerified,
              verifiedBy: adminAccounts.verifiedBy,
              verifiedAt: adminAccounts.verifiedAt,
              createdBy: adminAccounts.createdBy,
              lastLoginAt: adminAccounts.lastLoginAt,
              createdAt: adminAccounts.createdAt,
            })
            .from(adminAccounts)
            .orderBy(asc(adminAccounts.id))
        : Promise.resolve([]),
      db
        .select({ id: citizenComplaints.id })
        .from(citizenComplaints)
        .where(eq(citizenComplaints.status, 'Baru')),
    ]);

    const villageMap = new Map(villageRows.map((v) => [v.id, v]));
    const popMap = new Map(popRows.map((p) => [p.villageId, p]));
    const pbbMap = new Map(pbbRows.map((p) => [p.villageId, p]));
    const healthMap = new Map(healthRows.map((h) => [h.villageId, h]));

    const stats = computeAggregateStats(
      villageRows,
      popRows,
      pbbRows,
      healthRows,
      assetRows,
      letterRows,
      queueRows,
    );

    res.json({
      user: req.appUser,
      profile: profileRows[0],
      officials: officialRows,
      adminUsers: adminUserRows,
      stats,
      villages: villageRows.map((v) => ({
        ...v,
        population: popMap.get(v.id) ?? null,
        pbb: pbbMap.get(v.id) ?? null,
        health: healthMap.get(v.id) ?? null,
      })),
      apiKeys: keyRows.map((k) => ({
        ...k,
        villageName: villageMap.get(k.villageId)?.name ?? '-',
      })),
      syncLogs: logRows.map((l) => ({
        ...l,
        villageName: villageMap.get(l.villageId)?.name ?? '-',
      })),
      verificationQueue: queueRows.map((q) => ({
        ...q,
        villageName: villageMap.get(q.villageId)?.name ?? '-',
        villageCode: villageMap.get(q.villageId)?.kemendagriCode ?? '-',
      })),
      population: popRows.map((p) => ({
        ...p,
        villageName: villageMap.get(p.villageId)?.name ?? '-',
      })),
      pbb: pbbRows.map((p) => ({
        ...p,
        villageName: villageMap.get(p.villageId)?.name ?? '-',
      })),
      health: healthRows.map((h) => ({
        ...h,
        villageName: villageMap.get(h.villageId)?.name ?? '-',
      })),
      assets: assetRows.map((a) => ({
        ...a,
        villageName: villageMap.get(a.villageId)?.name ?? '-',
      })),
      letters: letterRows.map((l) => ({
        ...l,
        villageName: villageMap.get(l.villageId)?.name ?? '-',
      })),
      news: newsRows,
      sops: sopRows,
      demographics: demoRows.map((d) => ({
        ...d,
        villageName: villageMap.get(d.villageId)?.name ?? '-',
      })),
      skmSummary: computeSkmSummary(skmRows),
      skmSurveys: skmRows,
      signage: signageRows[0] ?? null,
      staff: staffRows.map((st) => ({
        ...st,
        villageName: villageMap.get(st.villageId)?.name ?? '-',
      })),
      pkkMembers: pkkRows.map((m) => ({
        ...m,
        villageName: villageMap.get(m.villageId)?.name ?? '-',
      })),
      healthCadres: cadreRows.map((c) => ({
        ...c,
        villageName: villageMap.get(c.villageId)?.name ?? '-',
      })),
      bumdesa: bumdesaRows.map((b) => ({
        ...b,
        villageName: villageMap.get(b.villageId)?.name ?? '-',
      })),
      umkm: umkmRows.map((u) => ({
        ...u,
        villageName: villageMap.get(u.villageId)?.name ?? '-',
      })),
      kdmp: kdmpRows.map((k) => ({
        ...k,
        villageName: villageMap.get(k.villageId)?.name ?? '-',
      })),
      awardCategories: awardCatRows,
      awards: (() => {
        const catMap = new Map(awardCatRows.map((c) => [c.id, c]));
        return awardRows.map((aw) => ({
          ...aw,
          categoryName: catMap.get(aw.categoryId)?.name ?? 'Umum',
          categoryColor: catMap.get(aw.categoryId)?.accentColor ?? '#D97706',
        }));
      })(),
      ...(() => {
        const officialMap = new Map(officialRows.map((o) => [o.id, o]));
        const budgetMap = new Map(budgetCodeRows.map((b) => [b.id, b]));
        const reportMap = new Map(sppdReportRows.map((r) => [r.sppdId, r]));
        const followersBySppd = new Map<number, typeof sppdFollowerRows>();
        for (const f of sppdFollowerRows) {
          const list = followersBySppd.get(f.sppdId) ?? [];
          list.push(f);
          followersBySppd.set(f.sppdId, list);
        }
        const costsBySppd = new Map<number, typeof sppdCostRows>();
        for (const c of sppdCostRows) {
          const list = costsBySppd.get(c.sppdId) ?? [];
          list.push(c);
          costsBySppd.set(c.sppdId, list);
        }
        const usedByBudgetCodeId = new Map<number, number>();
        const usedByCodeText = new Map<string, number>();

        const sppdList = sppdRows.map((s) => {
          const primary = officialMap.get(s.pejabatUtamaId);
          const followers = (followersBySppd.get(s.id) ?? []).map((f) => {
            const fo = officialMap.get(f.pejabatId);
            return {
              ...f,
              pejabatName: fo?.fullName ?? '-',
              pejabatNip: fo?.nip ?? '',
              pejabatPosition: fo?.position ?? '',
              pejabatRank: fo?.rankGrade ?? '',
            };
          });
          const costs = costsBySppd.get(s.id) ?? [];
          const totalCost = costs.reduce((acc, item) => acc + Number(item.subtotal || 0), 0);

          if (s.statusSppd !== 'Dibatalkan') {
            if (s.budgetCodeId) {
              usedByBudgetCodeId.set(s.budgetCodeId, (usedByBudgetCodeId.get(s.budgetCodeId) ?? 0) + totalCost);
            }
            if (s.kodeRekeningApbdes) {
              usedByCodeText.set(s.kodeRekeningApbdes, (usedByCodeText.get(s.kodeRekeningApbdes) ?? 0) + totalCost);
            }
          }

          const bc = s.budgetCodeId ? budgetMap.get(s.budgetCodeId) : undefined;
          return {
            ...s,
            pejabatUtamaName: primary?.fullName ?? '-',
            pejabatUtamaNip: primary?.nip ?? '',
            pejabatUtamaPosition: primary?.position ?? '',
            pejabatUtamaRank: primary?.rankGrade ?? '',
            budgetCodeName: bc?.name ?? '',
            followers,
            costs,
            totalCost,
            report: reportMap.get(s.id) ?? null,
          };
        });

        const budgetCodesEnriched = budgetCodeRows.map((b) => ({
          ...b,
          usedAmount: usedByBudgetCodeId.get(b.id) ?? usedByCodeText.get(b.code) ?? 0,
        }));

        return {
          budgetCodes: budgetCodesEnriched,
          sppdSettings: sppdSettingRows[0] ?? null,
          sppdList,
          newComplaintsCount: newComplaintsRows.length,
        };
      })(),
    });
  } catch (error) {
    handleDbError(res, 'GET /api/admin/dashboard', error);
  }
});

// Add new integrated village + auto-generate API Key & Webhook Secret
const createVillageSchema = z.object({
  kemendagriCode: z.string().min(6).max(30),
  name: z.string().min(2).max(100),
  statusType: z.enum(['Desa', 'Kelurahan']).default('Desa'),
  domainUrl: z.string().min(4).max(150),
  headName: z.string().min(2).max(120),
  postalCode: z.string().min(4).max(10).default('45321'),
  areaKm2: z.number().positive().max(200).default(2.4),
  centerLat: z.number().min(-90).max(90).default(-6.832),
  centerLng: z.number().min(-180).max(180).default(107.929),
});

app.post(
  '/api/admin/villages',
  requireAuth,
  requireRole(['super_admin', 'operator']),
  async (req: AuthRequest, res) => {
    try {
      await initDataOnce();
      const parsed = createVillageSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Data desa belum lengkap atau tidak valid.', details: parsed.error.flatten() });
        return;
      }

      const d = parsed.data;
      const creds = generateCredentials(d.kemendagriCode);

      const created = await db.transaction(async (tx) => {
        const [v] = await tx
          .insert(villages)
          .values({
            kemendagriCode: d.kemendagriCode.trim(),
            name: d.name.trim(),
            statusType: d.statusType,
            domainUrl: d.domainUrl.trim().replace(/^https?:\/\//, ''),
            headName: d.headName.trim(),
            headTitle: d.statusType === 'Kelurahan' ? 'Lurah' : 'Kepala Desa',
            postalCode: d.postalCode.trim(),
            areaKm2: d.areaKm2,
            syncStatus: 'online',
            lastSyncAt: new Date(),
            centerLat: d.centerLat,
            centerLng: d.centerLng,
            polygonGeojson: makeDefaultPolygon(d.centerLat, d.centerLng),
          })
          .returning();

        await tx.insert(apiKeys).values({
          villageId: v.id,
          keyLabel: `Portal ${v.name}`,
          keyPrefix: creds.keyPrefix,
          apiKeyHash: creds.apiKeyHash,
          webhookSecretPrefix: creds.webhookSecretPrefix,
          webhookSecretHash: creds.webhookSecretHash,
          isActive: true,
        });

        await tx.insert(recapPopulation).values({
          villageId: v.id,
          periodMonth: '2026-12',
          totalPopulation: 3200,
          totalHouseholds: 1020,
          maleCount: 1615,
          femaleCount: 1585,
          age0To14: 680,
          age15To24: 540,
          age25To44: 1060,
          age45To64: 670,
          age65Plus: 250,
          birthsMonth: 2,
          deathsMonth: 1,
          movedInMonth: 3,
          movedOutMonth: 1,
        });

        await tx.insert(recapPbb).values({
          villageId: v.id,
          fiscalYear: 2026,
          spptCount: 1150,
          spptPaidCount: 840,
          targetAmount: 175_000_000,
          realizedAmount: 128_500_000,
        });

        await tx.insert(recapHealth).values({
          villageId: v.id,
          periodMonth: '2026-12',
          posyanduCount: 4,
          activeCadres: 20,
          pregnantMothers: 32,
          toddlersCount: 215,
          stuntingCases: 12,
          stuntingRatePrev: 7.5,
          immunizationCoverage: 92.5,
        });

        await tx.insert(syncLogs).values({
          villageId: v.id,
          direction: 'manual_pull',
          endpoint: '/api/admin/villages',
          category: 'Registrasi Node',
          recordsReceived: 1,
          httpStatus: 200,
          durationMs: 92,
          message: `Node ${v.domainUrl} berhasil didaftarkan dan kredensial API dibuat.`,
        });

        return v;
      });

      res.status(201).json({
        village: created,
        credentials: {
          apiKey: creds.plainApiKey,
          webhookSecret: creds.plainWebhookSecret,
          keyPrefix: creds.keyPrefix,
          webhookSecretPrefix: creds.webhookSecretPrefix,
        },
      });
    } catch (error: unknown) {
      const pgCode = (error as { code?: string; cause?: { code?: string } })?.code
        ?? (error as { cause?: { code?: string } })?.cause?.code;
      if (pgCode === '23505') {
        res.status(409).json({ error: 'Kode Kemendagri desa sudah terdaftar.' });
        return;
      }
      handleDbError(res, 'POST /api/admin/villages', error);
    }
  },
);

// Rotate API key & Webhook Secret
app.post(
  '/api/admin/villages/:id/rotate-key',
  requireAuth,
  requireRole(['super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const villageId = Number(req.params.id);
      if (!Number.isInteger(villageId) || villageId <= 0) {
        res.status(400).json({ error: 'ID desa tidak valid.' });
        return;
      }

      const [village] = await db.select().from(villages).where(eq(villages.id, villageId)).limit(1);
      if (!village) {
        res.status(404).json({ error: 'Desa tidak ditemukan.' });
        return;
      }

      const creds = generateCredentials(village.kemendagriCode);

      await db.transaction(async (tx) => {
        await tx
          .update(apiKeys)
          .set({ isActive: false })
          .where(eq(apiKeys.villageId, villageId));

        await tx.insert(apiKeys).values({
          villageId,
          keyLabel: `Portal ${village.name} (Rotasi)`,
          keyPrefix: creds.keyPrefix,
          apiKeyHash: creds.apiKeyHash,
          webhookSecretPrefix: creds.webhookSecretPrefix,
          webhookSecretHash: creds.webhookSecretHash,
          isActive: true,
        });

        await tx.insert(syncLogs).values({
          villageId,
          direction: 'manual_pull',
          endpoint: '/api/admin/villages/rotate-key',
          category: 'Keamanan API',
          recordsReceived: 0,
          httpStatus: 200,
          durationMs: 65,
          message: `API Key & Webhook Secret node ${village.domainUrl} dirotasi oleh ${req.appUser?.displayName ?? 'Admin'}.`,
        });
      });

      res.json({
        villageName: village.name,
        credentials: {
          apiKey: creds.plainApiKey,
          webhookSecret: creds.plainWebhookSecret,
          keyPrefix: creds.keyPrefix,
          webhookSecretPrefix: creds.webhookSecretPrefix,
        },
      });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/villages/:id/rotate-key', error);
    }
  },
);

// Simulate incoming webhook / forced sync for demo & testing
app.post(
  '/api/admin/villages/:id/simulate-sync',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      const villageId = Number(req.params.id);
      if (!Number.isInteger(villageId) || villageId <= 0) {
        res.status(400).json({ error: 'ID desa tidak valid.' });
        return;
      }

      const requestedCategory = typeof req.body?.category === 'string'
        ? req.body.category
        : 'Mutasi Penduduk';

      const [village] = await db.select().from(villages).where(eq(villages.id, villageId)).limit(1);
      if (!village) {
        res.status(404).json({ error: 'Desa tidak ditemukan.' });
        return;
      }

      const [pop] = await db.select().from(recapPopulation).where(eq(recapPopulation.villageId, villageId)).limit(1);
      const [pbb] = await db.select().from(recapPbb).where(eq(recapPbb.villageId, villageId)).limit(1);
      const [health] = await db.select().from(recapHealth).where(eq(recapHealth.villageId, villageId)).limit(1);

      let payloadBefore: Record<string, unknown> = {};
      let payloadAfter: Record<string, unknown> = {};
      let title = `Sinkronisasi Data ${village.name}`;
      let recordsCount = 8;

      if (requestedCategory === 'Setoran PBB' && pbb) {
        const deltaPaid = 12;
        const deltaAmount = 2_850_000;
        payloadBefore = {
          spptPaidCount: pbb.spptPaidCount,
          realizedAmount: Number(pbb.realizedAmount),
          targetAmount: Number(pbb.targetAmount),
        };
        payloadAfter = {
          spptPaidCount: Math.min(pbb.spptCount, pbb.spptPaidCount + deltaPaid),
          realizedAmount: Math.min(Number(pbb.targetAmount), Number(pbb.realizedAmount) + deltaAmount),
          targetAmount: Number(pbb.targetAmount),
        };
        title = `Setoran Kolektif PBB-P2 Baru dari ${village.domainUrl}`;
        recordsCount = deltaPaid;
      } else if (requestedCategory === 'Laporan Kesehatan/Stunting' && health) {
        payloadBefore = {
          toddlersCount: health.toddlersCount,
          stuntingCases: health.stuntingCases,
          immunizationCoverage: health.immunizationCoverage,
        };
        payloadAfter = {
          toddlersCount: health.toddlersCount + 3,
          stuntingCases: Math.max(0, health.stuntingCases - 2),
          immunizationCoverage: Math.min(100, Number((health.immunizationCoverage + 0.8).toFixed(1))),
        };
        title = `Pembaruan Posyandu & Penurunan Stunting — ${village.name}`;
        recordsCount = 6;
      } else if (requestedCategory === 'Pengantar Surat') {
        const letterNo = `470/${Math.floor(100 + Math.random() * 899)}/Ds.${village.name.slice(0, 3).toUpperCase()}/XII/2026`;
        payloadBefore = { villageLetterNo: letterNo, status: 'Draft Desa' };
        payloadAfter = {
          villageLetterNo: letterNo,
          letterType: 'Legalisasi SKTM / Pengantar',
          applicantName: 'Asep Darmawan',
          subject: 'Pengantar Registrasi Layanan Kecamatan',
        };
        title = `Permohonan Registrasi Surat dari ${village.domainUrl}`;
        recordsCount = 1;
      } else {
        const curPop = pop?.totalPopulation ?? 4000;
        const curHh = pop?.totalHouseholds ?? 1250;
        payloadBefore = {
          totalPopulation: curPop,
          totalHouseholds: curHh,
          maleCount: pop?.maleCount ?? 2000,
          femaleCount: pop?.femaleCount ?? 2000,
          birthsMonth: pop?.birthsMonth ?? 4,
          movedInMonth: pop?.movedInMonth ?? 3,
        };
        payloadAfter = {
          totalPopulation: curPop + 5,
          totalHouseholds: curHh + 2,
          maleCount: (pop?.maleCount ?? 2000) + 3,
          femaleCount: (pop?.femaleCount ?? 2000) + 2,
          birthsMonth: (pop?.birthsMonth ?? 4) + 3,
          movedInMonth: (pop?.movedInMonth ?? 3) + 2,
        };
        title = `Mutasi Penduduk Terbaru — ${village.name} (${village.domainUrl})`;
        recordsCount = 10;
      }

      const refNo = `SYN-${village.name.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-6)}`;

      const created = await db.transaction(async (tx) => {
        const [item] = await tx
          .insert(verificationQueue)
          .values({
            referenceNo: refNo,
            villageId: village.id,
            category: requestedCategory,
            title,
            periodLabel: 'Desember 2026',
            submittedBy: `Node Webhook ${village.domainUrl}`,
            payloadBefore,
            payloadAfter,
            status: 'pending',
          })
          .returning();

        await tx
          .update(villages)
          .set({ syncStatus: 'online', lastSyncAt: new Date() })
          .where(eq(villages.id, village.id));

        await tx.insert(syncLogs).values({
          villageId: village.id,
          direction: 'manual_pull',
          endpoint: '/api/webhooks/village-data',
          category: requestedCategory,
          recordsReceived: recordsCount,
          httpStatus: 200,
          durationMs: 112 + Math.floor(Math.random() * 90),
          message: `Sync paksa berhasil dari ${village.domainUrl}. Payload masuk antrean (${refNo}).`,
        });

        return item;
      });

      res.status(201).json({
        message: `Data baru dari ${village.name} berhasil masuk antrean verifikasi.`,
        item: created,
      });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/villages/:id/simulate-sync', error);
    }
  },
);

// Approve Verification Queue item (atomic update to official recap tables)
app.post(
  '/api/admin/queue/:id/approve',
  requireAuth,
  requireRole(['super_admin', 'verifikator']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID antrean tidak valid.' });
        return;
      }

      const [item] = await db
        .select()
        .from(verificationQueue)
        .where(eq(verificationQueue.id, id))
        .limit(1);

      if (!item) {
        res.status(404).json({ error: 'Data antrean tidak ditemukan.' });
        return;
      }
      if (item.status !== 'pending') {
        res.status(409).json({ error: 'Data ini sudah diverifikasi sebelumnya.' });
        return;
      }

      const after = item.payloadAfter as Record<string, unknown>;
      const reviewerName = req.appUser?.displayName ?? 'Verifikator Kecamatan';

      await db.transaction(async (tx) => {
        if (item.category === 'Mutasi Penduduk') {
          const [existing] = await tx
            .select()
            .from(recapPopulation)
            .where(eq(recapPopulation.villageId, item.villageId))
            .limit(1);
          if (existing) {
            await tx
              .update(recapPopulation)
              .set({
                totalPopulation: Number(after.totalPopulation ?? existing.totalPopulation),
                totalHouseholds: Number(after.totalHouseholds ?? existing.totalHouseholds),
                maleCount: Number(after.maleCount ?? existing.maleCount),
                femaleCount: Number(after.femaleCount ?? existing.femaleCount),
                birthsMonth: Number(after.birthsMonth ?? existing.birthsMonth),
                deathsMonth: Number(after.deathsMonth ?? existing.deathsMonth),
                movedInMonth: Number(after.movedInMonth ?? existing.movedInMonth),
                movedOutMonth: Number(after.movedOutMonth ?? existing.movedOutMonth),
                updatedAt: new Date(),
              })
              .where(eq(recapPopulation.id, existing.id));
          }
        } else if (item.category === 'Setoran PBB') {
          const [existing] = await tx
            .select()
            .from(recapPbb)
            .where(eq(recapPbb.villageId, item.villageId))
            .limit(1);
          if (existing) {
            await tx
              .update(recapPbb)
              .set({
                spptPaidCount: Number(after.spptPaidCount ?? existing.spptPaidCount),
                realizedAmount: Number(after.realizedAmount ?? existing.realizedAmount),
                targetAmount: Number(after.targetAmount ?? existing.targetAmount),
                updatedAt: new Date(),
              })
              .where(eq(recapPbb.id, existing.id));
          }
        } else if (item.category === 'Laporan Kesehatan/Stunting') {
          const [existing] = await tx
            .select()
            .from(recapHealth)
            .where(eq(recapHealth.villageId, item.villageId))
            .limit(1);
          if (existing) {
            await tx
              .update(recapHealth)
              .set({
                toddlersCount: Number(after.toddlersCount ?? existing.toddlersCount),
                stuntingCases: Number(after.stuntingCases ?? existing.stuntingCases),
                immunizationCoverage: Number(after.immunizationCoverage ?? existing.immunizationCoverage),
                updatedAt: new Date(),
              })
              .where(eq(recapHealth.id, existing.id));
          }
        } else if (item.category === 'Aset Desa' && after.assetCode) {
          await tx
            .insert(recapAssets)
            .values({
              villageId: item.villageId,
              assetCode: String(after.assetCode),
              assetName: String(after.assetName ?? 'Aset Baru Desa'),
              category: String(after.category ?? 'Peralatan & Mesin'),
              quantity: Number(after.quantity ?? 1),
              unit: String(after.unit ?? 'Unit'),
              valuationAmount: Number(after.valuationAmount ?? 0),
              conditionStatus: String(after.conditionStatus ?? 'Baik'),
              acquiredYear: Number(after.acquiredYear ?? 2026),
            })
            .onConflictDoNothing();
        } else if (item.category === 'Pengantar Surat' && after.villageLetterNo) {
          await tx.insert(districtLetters).values({
            villageId: item.villageId,
            villageLetterNo: String(after.villageLetterNo),
            letterType: String(after.letterType ?? 'Surat Pengantar'),
            applicantName: String(after.applicantName ?? 'Pemohon'),
            subject: String(after.subject ?? item.title),
            status: 'menunggu',
          });
        }

        await tx
          .update(verificationQueue)
          .set({
            status: 'approved',
            reviewerName,
            reviewerUid: req.appUser?.uid ?? null,
            reviewedAt: new Date(),
            revisionNote: null,
          })
          .where(eq(verificationQueue.id, id));
      });

      res.json({ message: 'Data disetujui dan langsung diperbarui ke rekap resmi kecamatan.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/queue/:id/approve', error);
    }
  },
);

// Reject / Request revision on queue item
app.post(
  '/api/admin/queue/:id/reject',
  requireAuth,
  requireRole(['super_admin', 'verifikator']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const note = typeof req.body?.revisionNote === 'string' ? req.body.revisionNote.trim() : '';
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID antrean tidak valid.' });
        return;
      }
      if (note.length < 5) {
        res.status(400).json({ error: 'Catatan revisi wajib diisi minimal 5 karakter.' });
        return;
      }

      const [updated] = await db
        .update(verificationQueue)
        .set({
          status: 'rejected',
          revisionNote: note,
          reviewerName: req.appUser?.displayName ?? 'Verifikator Kecamatan',
          reviewerUid: req.appUser?.uid ?? null,
          reviewedAt: new Date(),
        })
        .where(eq(verificationQueue.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Data antrean tidak ditemukan.' });
        return;
      }

      res.json({ message: 'Permintaan revisi dikirim kembali ke admin desa.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/queue/:id/reject', error);
    }
  },
);

// District Letter Registration & Camat TTE Signing
app.post(
  '/api/admin/letters/:id/status',
  requireAuth,
  requireRole(['super_admin', 'verifikator', 'operator']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const status = String(req.body?.status ?? '');
      if (!Number.isInteger(id) || !['proses', 'ditandatangani', 'revisi'].includes(status)) {
        res.status(400).json({ error: 'Parameter status surat tidak valid.' });
        return;
      }

      const [letter] = await db
        .select()
        .from(districtLetters)
        .where(eq(districtLetters.id, id))
        .limit(1);

      if (!letter) {
        res.status(404).json({ error: 'Surat tidak ditemukan.' });
        return;
      }

      let regNo = letter.districtRegNo;
      if (!regNo && (status === 'proses' || status === 'ditandatangani')) {
        const prefix = letter.villageLetterNo.split('/')[0] || '470';
        regNo = `REG-${prefix}/${820 + id}/Kec.SU/2026`;
      }

      let signedBy = letter.tteSignedBy;
      let tteHash = letter.tteHash;
      let signedAt = letter.signedAt;

      if (status === 'ditandatangani') {
        const [signer] = await db
          .select()
          .from(districtOfficials)
          .where(eq(districtOfficials.isPrimarySigner, true))
          .limit(1);
        signedBy = signer?.fullName ?? 'Camat';
        tteHash = `TTE-${crypto.randomBytes(4).toString('hex').toUpperCase()}-2026`;
        signedAt = new Date();
      }

      const [updated] = await db
        .update(districtLetters)
        .set({
          status,
          districtRegNo: regNo,
          tteSignedBy: signedBy,
          tteHash,
          signedAt,
        })
        .where(eq(districtLetters.id, id))
        .returning();

      res.json({ letter: updated, message: 'Status surat kecamatan berhasil diperbarui.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/letters/:id/status', error);
    }
  },
);

// ---------- EDITABLE DISTRICT PROFILE MODULE ----------

const updateProfileSchema = z.object({
  districtCode: z.string().min(4).max(30),
  districtName: z.string().min(2).max(120),
  regencyName: z.string().min(2).max(120),
  provinceName: z.string().min(2).max(120),
  letterheadLine1: z.string().min(2).max(160),
  letterheadLine2: z.string().min(2).max(160),
  address: z.string().min(4).max(300),
  postalCode: z.string().min(4).max(12),
  phone: z.string().min(4).max(60),
  email: z.string().email(),
  website: z.string().min(4).max(200),
  serviceHours: z.string().min(4).max(200),
  tagline: z.string().min(4).max(240),
  vision: z.string().min(4).max(600),
  mission: z.string().min(4).max(1200),
  logoUrl: z.string().max(1_500_000),
  heroImageUrl: z.string().max(1_500_000).optional(),
  heroKicker: z.string().max(240).optional(),
  heroTitle: z.string().max(200).optional(),
  heroSubtitle: z.string().max(800).optional(),
  heroPrimaryCtaLabel: z.string().max(80).optional(),
  heroPrimaryCtaUrl: z.string().max(240).optional(),
  heroSecondaryCtaLabel: z.string().max(80).optional(),
  heroSecondaryCtaUrl: z.string().max(240).optional(),
  heroOverlayOpacity: z.number().int().min(0).max(80).optional(),
  historyText: z.string().max(6000).optional(),
  boundaryNorth: z.string().max(240).optional(),
  boundarySouth: z.string().max(240).optional(),
  boundaryEast: z.string().max(240).optional(),
  boundaryWest: z.string().max(240).optional(),
  totalAreaKm2: z.number().min(0).max(5000).optional(),
  mapCenterLat: z.number().min(-90).max(90).optional(),
  mapCenterLng: z.number().min(-180).max(180).optional(),
});

app.put(
  '/api/admin/profile',
  requireAuth,
  requireRole(['super_admin']),
  async (req: AuthRequest, res) => {
    try {
      await initDataOnce();
      const parsed = updateProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Input profil kecamatan tidak valid.', details: parsed.error.flatten() });
        return;
      }

      const [existing] = await db.select().from(districtProfile).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Profil kecamatan belum tersedia.' });
        return;
      }

      const d = parsed.data;
      const [updated] = await db
        .update(districtProfile)
        .set({
          districtCode: d.districtCode.trim(),
          districtName: d.districtName.trim(),
          regencyName: d.regencyName.trim(),
          provinceName: d.provinceName.trim(),
          letterheadLine1: d.letterheadLine1.trim(),
          letterheadLine2: d.letterheadLine2.trim(),
          address: d.address.trim(),
          postalCode: d.postalCode.trim(),
          phone: d.phone.trim(),
          email: d.email.trim(),
          website: d.website.trim(),
          serviceHours: d.serviceHours.trim(),
          tagline: d.tagline.trim(),
          vision: d.vision.trim(),
          mission: d.mission.trim(),
          logoUrl: d.logoUrl.trim() || existing.logoUrl,
          heroImageUrl: d.heroImageUrl !== undefined ? d.heroImageUrl.trim() : existing.heroImageUrl,
          heroKicker: d.heroKicker !== undefined ? d.heroKicker.trim() : existing.heroKicker,
          heroTitle: d.heroTitle !== undefined ? d.heroTitle.trim() : existing.heroTitle,
          heroSubtitle: d.heroSubtitle !== undefined ? d.heroSubtitle.trim() : existing.heroSubtitle,
          heroPrimaryCtaLabel: d.heroPrimaryCtaLabel !== undefined ? d.heroPrimaryCtaLabel.trim() : existing.heroPrimaryCtaLabel,
          heroPrimaryCtaUrl: d.heroPrimaryCtaUrl !== undefined ? d.heroPrimaryCtaUrl.trim() : existing.heroPrimaryCtaUrl,
          heroSecondaryCtaLabel: d.heroSecondaryCtaLabel !== undefined ? d.heroSecondaryCtaLabel.trim() : existing.heroSecondaryCtaLabel,
          heroSecondaryCtaUrl: d.heroSecondaryCtaUrl !== undefined ? d.heroSecondaryCtaUrl.trim() : existing.heroSecondaryCtaUrl,
          heroOverlayOpacity: d.heroOverlayOpacity !== undefined ? d.heroOverlayOpacity : existing.heroOverlayOpacity,
          historyText: d.historyText !== undefined ? d.historyText.trim() : existing.historyText,
          boundaryNorth: d.boundaryNorth !== undefined ? d.boundaryNorth.trim() : existing.boundaryNorth,
          boundarySouth: d.boundarySouth !== undefined ? d.boundarySouth.trim() : existing.boundarySouth,
          boundaryEast: d.boundaryEast !== undefined ? d.boundaryEast.trim() : existing.boundaryEast,
          boundaryWest: d.boundaryWest !== undefined ? d.boundaryWest.trim() : existing.boundaryWest,
          totalAreaKm2: d.totalAreaKm2 !== undefined ? d.totalAreaKm2 : existing.totalAreaKm2,
          mapCenterLat: d.mapCenterLat ?? existing.mapCenterLat,
          mapCenterLng: d.mapCenterLng ?? existing.mapCenterLng,
          updatedAt: new Date(),
        })
        .where(eq(districtProfile.id, existing.id))
        .returning();

      res.json({ profile: updated, message: 'Profil kecamatan berhasil disimpan.' });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/profile', error);
    }
  },
);

// ---------- DISTRICT OFFICIALS CRUD ----------

const officialSchema = z.object({
  fullName: z.string().min(2).max(160),
  position: z.string().min(2).max(160),
  nip: z.string().max(60).default('-'),
  rankGrade: z.string().max(80).default('-'),
  section: z.string().min(2).max(120),
  roleKey: z.string().min(2).max(40).default('verifikator'),
  orgUnitKey: z.enum(['camat', 'sekmat', 'subbag', 'seksi', 'fungsional']).default('seksi'),
  parentRoleKey: z.string().max(40).default('camat'),
  photoUrl: z.string().max(500).default(''),
  phone: z.string().max(40).default('-'),
  sortOrder: z.number().int().min(1).max(100).default(10),
  isPrimarySigner: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

app.post(
  '/api/admin/officials',
  requireAuth,
  requireRole(['super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const parsed = officialSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Data pejabat tidak valid.', details: parsed.error.flatten() });
        return;
      }

      const d = parsed.data;
      const created = await db.transaction(async (tx) => {
        if (d.isPrimarySigner) {
          await tx.update(districtOfficials).set({ isPrimarySigner: false });
        }
        const [row] = await tx.insert(districtOfficials).values(d).returning();
        return row;
      });

      res.status(201).json({ official: created, message: 'Pejabat kecamatan berhasil ditambahkan.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/officials', error);
    }
  },
);

app.put(
  '/api/admin/officials/:id',
  requireAuth,
  requireRole(['super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID pejabat tidak valid.' });
        return;
      }
      const parsed = officialSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Data pejabat tidak valid.', details: parsed.error.flatten() });
        return;
      }

      const d = parsed.data;
      const updated = await db.transaction(async (tx) => {
        if (d.isPrimarySigner) {
          await tx.update(districtOfficials).set({ isPrimarySigner: false });
        }
        const [row] = await tx
          .update(districtOfficials)
          .set(d)
          .where(eq(districtOfficials.id, id))
          .returning();
        return row;
      });

      if (!updated) {
        res.status(404).json({ error: 'Pejabat tidak ditemukan.' });
        return;
      }

      res.json({ official: updated, message: 'Data pejabat berhasil diperbarui.' });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/officials/:id', error);
    }
  },
);

app.delete(
  '/api/admin/officials/:id',
  requireAuth,
  requireRole(['super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID pejabat tidak valid.' });
        return;
      }
      await db.delete(districtOfficials).where(eq(districtOfficials.id, id));
      res.json({ message: 'Pejabat berhasil dihapus.' });
    } catch (error) {
      handleDbError(res, 'DELETE /api/admin/officials/:id', error);
    }
  },
);

// ---------- SUPER ADMIN: SUB ADMIN ACCOUNT MANAGEMENT & VERIFICATION ----------

const createSubAdminSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username hanya boleh huruf, angka, titik, garis bawah, atau strip.'),
  displayName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().or(z.literal('')).default(''),
  password: z.string().min(4).max(200),
  role: z.enum(['verifikator', 'operator']).default('verifikator'),
  section: z.string().trim().min(2).max(120),
  verifyImmediately: z.boolean().default(false),
});

app.post(
  '/api/admin/users',
  requireAuth,
  requireRole(['super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const parsed = createSubAdminSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Data akun Sub Admin belum valid. Periksa username, nama, dan kata sandi.',
          details: parsed.error.flatten(),
        });
        return;
      }

      const d = parsed.data;
      const [created] = await db
        .insert(adminAccounts)
        .values({
          username: d.username,
          passwordHash: hashPassword(d.password),
          email: d.email,
          displayName: d.displayName,
          role: d.role,
          section: d.section,
          isActive: true,
          isVerified: d.verifyImmediately,
          verifiedBy: d.verifyImmediately ? (req.appUser?.displayName ?? 'Super Admin') : null,
          verifiedAt: d.verifyImmediately ? new Date() : null,
          createdBy: req.appUser?.displayName ?? 'Super Admin',
        })
        .returning({
          id: adminAccounts.id,
          username: adminAccounts.username,
          displayName: adminAccounts.displayName,
          isVerified: adminAccounts.isVerified,
        });

      res.status(201).json({
        account: created,
        message: d.verifyImmediately
          ? `Akun Sub Admin "${created.username}" berhasil dibuat dan langsung diverifikasi.`
          : `Akun Sub Admin "${created.username}" dibuat dan menunggu verifikasi Super Admin.`,
      });
    } catch (error: unknown) {
      const pgCode = (error as { code?: string; cause?: { code?: string } })?.code
        ?? (error as { cause?: { code?: string } })?.cause?.code;
      if (pgCode === '23505') {
        res.status(409).json({ error: 'Username tersebut sudah digunakan. Gunakan username lain.' });
        return;
      }
      handleDbError(res, 'POST /api/admin/users', error);
    }
  },
);

app.post(
  '/api/admin/users/:id/verify',
  requireAuth,
  requireRole(['super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID akun tidak valid.' });
        return;
      }

      const [updated] = await db
        .update(adminAccounts)
        .set({
          isVerified: true,
          isActive: true,
          verifiedBy: req.appUser?.displayName ?? 'Super Admin',
          verifiedAt: new Date(),
        })
        .where(eq(adminAccounts.id, id))
        .returning({ id: adminAccounts.id, username: adminAccounts.username });

      if (!updated) {
        res.status(404).json({ error: 'Akun Sub Admin tidak ditemukan.' });
        return;
      }

      res.json({ message: `Akun "${updated.username}" berhasil diverifikasi dan kini dapat login.` });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/users/:id/verify', error);
    }
  },
);

app.post(
  '/api/admin/users/:id/status',
  requireAuth,
  requireRole(['super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const isActive = Boolean(req.body?.isActive);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID akun tidak valid.' });
        return;
      }

      const [target] = await db.select().from(adminAccounts).where(eq(adminAccounts.id, id)).limit(1);
      if (!target) {
        res.status(404).json({ error: 'Akun tidak ditemukan.' });
        return;
      }
      if (target.role === 'super_admin') {
        res.status(400).json({ error: 'Akun Super Admin tidak dapat dinonaktifkan.' });
        return;
      }

      await db.transaction(async (tx) => {
        await tx
          .update(adminAccounts)
          .set({ isActive })
          .where(eq(adminAccounts.id, id));
        if (!isActive) {
          await tx.delete(adminSessions).where(eq(adminSessions.accountId, id));
        }
      });

      res.json({
        message: isActive
          ? `Akun "${target.username}" diaktifkan kembali.`
          : `Akun "${target.username}" dinonaktifkan dan sesinya dicabut.`,
      });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/users/:id/status', error);
    }
  },
);

app.post(
  '/api/admin/users/:id/reset-password',
  requireAuth,
  requireRole(['super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID akun tidak valid.' });
        return;
      }
      if (newPassword.length < 4) {
        res.status(400).json({ error: 'Kata sandi baru minimal 4 karakter.' });
        return;
      }

      const [updated] = await db.transaction(async (tx) => {
        const resUp = await tx
          .update(adminAccounts)
          .set({ passwordHash: hashPassword(newPassword) })
          .where(eq(adminAccounts.id, id))
          .returning({ id: adminAccounts.id, username: adminAccounts.username });
        // Revoke active sessions when resetting password (except self current session handled gracefully)
        if (id !== req.appUser?.id) {
          await tx.delete(adminSessions).where(eq(adminSessions.accountId, id));
        }
        return resUp;
      });

      if (!updated) {
        res.status(404).json({ error: 'Akun tidak ditemukan.' });
        return;
      }

      res.json({ message: `Kata sandi untuk "${updated.username}" berhasil diperbarui.` });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/users/:id/reset-password', error);
    }
  },
);

app.delete(
  '/api/admin/users/:id',
  requireAuth,
  requireRole(['super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID akun tidak valid.' });
        return;
      }
      const [target] = await db.select().from(adminAccounts).where(eq(adminAccounts.id, id)).limit(1);
      if (!target) {
        res.status(404).json({ error: 'Akun tidak ditemukan.' });
        return;
      }
      if (target.role === 'super_admin' || target.id === req.appUser?.id) {
        res.status(400).json({ error: 'Akun Super Admin tidak dapat dihapus.' });
        return;
      }

      await db.delete(adminAccounts).where(eq(adminAccounts.id, id));
      res.json({ message: `Akun Sub Admin "${target.username}" berhasil dihapus.` });
    } catch (error) {
      handleDbError(res, 'DELETE /api/admin/users/:id', error);
    }
  },
);

// ---------- FILE UPLOADS (IMAGES & DOCUMENTS ON SERVER) ----------

app.post('/api/admin/upload/image', requireAuth, (req: AuthRequest, res) => {
  imageUpload.single('file')(req, res, (err: unknown) => {
    if (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mengunggah gambar.' });
      return;
    }
    const file = (req as express.Request & { file?: Express.Multer.File }).file;
    if (!file) {
      res.status(400).json({ error: 'Tidak ada file gambar yang dikirim.' });
      return;
    }
    res.status(201).json({
      url: `/uploads/images/${file.filename}`,
      name: file.originalname,
      sizeBytes: file.size,
      mimeType: file.mimetype,
    });
  });
});

app.post('/api/admin/upload/document', requireAuth, (req: AuthRequest, res) => {
  docUpload.single('file')(req, res, (err: unknown) => {
    if (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mengunggah dokumen.' });
      return;
    }
    const file = (req as express.Request & { file?: Express.Multer.File }).file;
    if (!file) {
      res.status(400).json({ error: 'Tidak ada file dokumen yang dikirim.' });
      return;
    }
    res.status(201).json({
      url: `/uploads/docs/${file.filename}`,
      name: file.originalname,
      sizeBytes: file.size,
      mimeType: file.mimetype,
    });
  });
});

// ---------- MODULE 1: INTERACTIVE GIS EDITOR (IMPORT/EXPORT & MERGE GEOJSON) ----------

const gisUpdateSchema = z.object({
  areaKm2: z.number().positive().max(500),
  elevationM: z.number().int().min(-50).max(5000),
  mapColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Warna peta harus format hex (#RRGGBB).'),
  polygonGeojson: z.object({
    type: z.enum(['Polygon', 'MultiPolygon']),
    coordinates: z.array(z.unknown()),
  }).optional(),
  centerLat: z.number().min(-90).max(90).optional(),
  centerLng: z.number().min(-180).max(180).optional(),
});

app.put(
  '/api/admin/villages/:id/gis',
  requireAuth,
  requireRole(['super_admin', 'verifikator', 'operator']),
  async (req: AuthRequest, res) => {
    try {
      const villageId = Number(req.params.id);
      if (!Number.isInteger(villageId) || villageId <= 0) {
        res.status(400).json({ error: 'ID desa tidak valid.' });
        return;
      }
      const parsed = gisUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Data GIS wilayah tidak valid.', details: parsed.error.flatten() });
        return;
      }
      const [existing] = await db.select().from(villages).where(eq(villages.id, villageId)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Desa tidak ditemukan.' });
        return;
      }
      const d = parsed.data;
      let nextLat = d.centerLat ?? existing.centerLat;
      let nextLng = d.centerLng ?? existing.centerLng;
      if (d.polygonGeojson) {
        const computed = extractPolygonCenter(d.polygonGeojson);
        if (computed && d.centerLat === undefined && d.centerLng === undefined) {
          nextLat = computed.lat;
          nextLng = computed.lng;
        }
      }
      const [updated] = await db
        .update(villages)
        .set({
          areaKm2: d.areaKm2,
          elevationM: d.elevationM,
          mapColor: d.mapColor,
          centerLat: nextLat,
          centerLng: nextLng,
          ...(d.polygonGeojson ? { polygonGeojson: d.polygonGeojson } : {}),
        })
        .where(eq(villages.id, villageId))
        .returning();

      res.json({ village: updated, message: `Data GIS ${updated.name} berhasil disimpan.` });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/villages/:id/gis', error);
    }
  },
);

app.post(
  '/api/admin/villages/gis/import',
  requireAuth,
  requireRole(['super_admin', 'verifikator', 'operator']),
  async (req: AuthRequest, res) => {
    try {
      const targetVillageId = req.body?.targetVillageId ? Number(req.body.targetVillageId) : null;
      const geojson = req.body?.geojson;
      if (!geojson || typeof geojson !== 'object') {
        res.status(400).json({ error: 'Payload GeoJSON/JSON tidak valid.' });
        return;
      }

      const allVillages = await db.select().from(villages);
      const rawFeatures: Array<{ properties?: Record<string, unknown>; geometry?: { type?: string; coordinates?: unknown } }> = [];

      if (geojson.type === 'FeatureCollection' && Array.isArray(geojson.features)) {
        for (const f of geojson.features) {
          if (f && typeof f === 'object' && f.geometry) rawFeatures.push(f);
        }
      } else if (geojson.type === 'Feature' && geojson.geometry) {
        rawFeatures.push(geojson);
      } else if (geojson.type === 'Polygon' || geojson.type === 'MultiPolygon') {
        rawFeatures.push({ properties: req.body?.properties ?? {}, geometry: geojson });
      } else {
        res.status(400).json({ error: 'Format harus FeatureCollection, Feature, Polygon, atau MultiPolygon.' });
        return;
      }

      const validFeatures = rawFeatures.filter(
        (f) => f.geometry && (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon') && Array.isArray(f.geometry.coordinates),
      );

      if (validFeatures.length === 0) {
        res.status(400).json({ error: 'Tidak ditemukan geometri Polygon/MultiPolygon yang valid pada file JSON.' });
        return;
      }

      const updatedNames: string[] = [];
      const unmatched: string[] = [];

      for (const feat of validFeatures) {
        const props = (feat.properties ?? {}) as Record<string, unknown>;
        let matched = targetVillageId && validFeatures.length === 1
          ? allVillages.find((v) => v.id === targetVillageId)
          : undefined;

        if (!matched) {
          const codeCand = String(props.kemendagriCode ?? props.kemendagri_code ?? props.kode_desa ?? props.code ?? '').trim();
          const nameCand = String(props.name ?? props.nama ?? props.nama_desa ?? props.DESA ?? props.village ?? '').trim().toLowerCase();
          if (codeCand) {
            matched = allVillages.find((v) => v.kemendagriCode === codeCand);
          }
          if (!matched && nameCand) {
            matched = allVillages.find((v) => v.name.toLowerCase() === nameCand || nameCand.includes(v.name.toLowerCase()));
          }
        }

        if (!matched) {
          unmatched.push(String(props.name ?? props.nama_desa ?? props.kode_desa ?? 'Fitur tanpa nama'));
          continue;
        }

        const center = extractPolygonCenter(feat.geometry!);
        const areaVal = Number(props.areaKm2 ?? props.area_km2 ?? props.luas_km2 ?? props.luas);
        const elevVal = Number(props.elevationM ?? props.elevation_m ?? props.elevasi_m ?? props.elevasi);
        const colorVal = String(props.mapColor ?? props.map_color ?? props.color ?? props.warna ?? '').trim();

        await db
          .update(villages)
          .set({
            polygonGeojson: feat.geometry!,
            ...(center ? { centerLat: center.lat, centerLng: center.lng } : {}),
            ...(Number.isFinite(areaVal) && areaVal > 0 && areaVal < 500 ? { areaKm2: Number(areaVal.toFixed(2)) } : {}),
            ...(Number.isFinite(elevVal) && elevVal >= -50 && elevVal <= 5000 ? { elevationM: Math.round(elevVal) } : {}),
            ...(/^#[0-9a-fA-F]{6}$/.test(colorVal) ? { mapColor: colorVal } : {}),
          })
          .where(eq(villages.id, matched.id));

        if (!updatedNames.includes(matched.name)) {
          updatedNames.push(matched.name);
        }
      }

      res.json({
        updatedCount: updatedNames.length,
        updatedVillages: updatedNames,
        unmatched,
        message:
          updatedNames.length > 0
            ? `Berhasil memadukan & memperbarui batas wilayah untuk: ${updatedNames.join(', ')}.`
            : 'Tidak ada desa yang cocok dengan atribut kode/nama di file GeoJSON. Pilih desa target secara manual atau sertakan properti kode_desa / name.',
      });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/villages/gis/import', error);
    }
  },
);

app.get('/api/admin/villages/gis/export', requireAuth, async (req, res) => {
  try {
    const villageIdParam = req.query.villageId ? Number(req.query.villageId) : null;
    const rows = villageIdParam && Number.isInteger(villageIdParam)
      ? await db.select().from(villages).where(eq(villages.id, villageIdParam))
      : await db.select().from(villages).orderBy(asc(villages.name));

    const collection = {
      type: 'FeatureCollection',
      name: villageIdParam && rows[0] ? `wilayah_${rows[0].name.toLowerCase()}` : 'gabungan_wilayah_sumedang_utara',
      features: rows.map((v) => ({
        type: 'Feature',
        properties: {
          id: v.id,
          kemendagri_code: v.kemendagriCode,
          name: v.name,
          status_type: v.statusType,
          head_name: v.headName,
          area_km2: v.areaKm2,
          elevation_m: v.elevationM,
          map_color: v.mapColor,
          domain_url: v.domainUrl,
        },
        geometry: v.polygonGeojson,
      })),
    };
    res.setHeader('Content-Type', 'application/geo+json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${collection.name}.json"`);
    res.json(collection);
  } catch (error) {
    handleDbError(res, 'GET /api/admin/villages/gis/export', error);
  }
});

// ---------- MODULE 2: RICH NEWS & ANNOUNCEMENTS EDITOR ----------

const newsAttachmentSchema = z.object({
  name: z.string().min(1).max(200),
  url: z.string().min(1).max(500),
  sizeBytes: z.number().int().nonnegative().optional(),
  mimeType: z.string().max(120).optional(),
});

const newsVideoSchema = z.object({
  platform: z.enum(['youtube', 'tiktok', 'instagram']),
  url: z.string().url().max(500),
  title: z.string().max(160).optional(),
});

const newsUpsertSchema = z.object({
  title: z.string().trim().min(4).max(220),
  slug: z.string().trim().max(100).optional(),
  category: z.enum(['Berita', 'Pengumuman', 'Agenda', 'Publikasi Data']),
  excerpt: z.string().trim().min(8).max(400),
  content: z.string().min(4).max(50000),
  imageUrl: z.string().max(500).nullable().optional(),
  attachments: z.array(newsAttachmentSchema).max(10).default([]),
  videoUrls: z.array(newsVideoSchema).max(6).default([]),
  authorName: z.string().trim().min(2).max(120).default('Humas Kecamatan Sumedang Utara'),
  isFeatured: z.boolean().default(false),
  isPublished: z.boolean().default(true),
});

app.post(
  '/api/admin/news',
  requireAuth,
  requireRole(['super_admin', 'verifikator', 'operator']),
  async (req: AuthRequest, res) => {
    try {
      const parsed = newsUpsertSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Data berita belum lengkap atau tidak valid.', details: parsed.error.flatten() });
        return;
      }
      const d = parsed.data;
      const baseSlug = slugifyText(d.slug || d.title) || `berita-${Date.now()}`;
      const existing = await db.select({ id: newsItems.id }).from(newsItems).where(eq(newsItems.slug, baseSlug)).limit(1);
      const finalSlug = existing.length > 0 ? `${baseSlug}-${Date.now().toString().slice(-5)}` : baseSlug;

      const [created] = await db.transaction(async (tx) => {
        if (d.isFeatured) {
          await tx.update(newsItems).set({ isFeatured: false });
        }
        return tx
          .insert(newsItems)
          .values({
            slug: finalSlug,
            title: d.title,
            category: d.category,
            excerpt: d.excerpt,
            content: sanitizeRichHtml(d.content),
            imageUrl: d.imageUrl?.trim() || null,
            attachments: d.attachments,
            videoUrls: d.videoUrls,
            authorName: d.authorName,
            isFeatured: d.isFeatured,
            isPublished: d.isPublished,
            publishedAt: new Date(),
          })
          .returning();
      });

      res.status(201).json({ newsItem: created, message: 'Berita/Pengumuman berhasil diterbitkan.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/news', error);
    }
  },
);

app.put(
  '/api/admin/news/:id',
  requireAuth,
  requireRole(['super_admin', 'verifikator', 'operator']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID berita tidak valid.' });
        return;
      }
      const parsed = newsUpsertSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Data berita tidak valid.', details: parsed.error.flatten() });
        return;
      }
      const d = parsed.data;
      const [updated] = await db.transaction(async (tx) => {
        if (d.isFeatured) {
          await tx.update(newsItems).set({ isFeatured: false });
        }
        return tx
          .update(newsItems)
          .set({
            title: d.title,
            category: d.category,
            excerpt: d.excerpt,
            content: sanitizeRichHtml(d.content),
            imageUrl: d.imageUrl?.trim() || null,
            attachments: d.attachments,
            videoUrls: d.videoUrls,
            authorName: d.authorName,
            isFeatured: d.isFeatured,
            isPublished: d.isPublished,
          })
          .where(eq(newsItems.id, id))
          .returning();
      });
      if (!updated) {
        res.status(404).json({ error: 'Berita tidak ditemukan.' });
        return;
      }
      res.json({ newsItem: updated, message: 'Perubahan berita berhasil disimpan.' });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/news/:id', error);
    }
  },
);

app.delete(
  '/api/admin/news/:id',
  requireAuth,
  requireRole(['super_admin', 'verifikator']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID berita tidak valid.' });
        return;
      }
      await db.delete(newsItems).where(eq(newsItems.id, id));
      res.json({ message: 'Berita berhasil dihapus.' });
    } catch (error) {
      handleDbError(res, 'DELETE /api/admin/news/:id', error);
    }
  },
);

// ---------- MODULE 3: POPULATION DEMOGRAPHICS ----------

const demographicSchema = z.object({
  periodMonth: z.string().min(4).max(20).default('2026-12'),
  jobsJson: z.array(z.object({ label: z.string().min(1), value: z.number().int().nonnegative() })),
  religionsJson: z.array(z.object({ label: z.string().min(1), value: z.number().int().nonnegative() })),
  maritalJson: z.array(z.object({ label: z.string().min(1), value: z.number().int().nonnegative() })),
  pyramidJson: z.array(z.object({
    ageGroup: z.string().min(1),
    male: z.number().int().nonnegative(),
    female: z.number().int().nonnegative(),
  })),
});

app.put(
  '/api/admin/demographics/:villageId',
  requireAuth,
  requireRole(['super_admin', 'verifikator', 'operator']),
  async (req: AuthRequest, res) => {
    try {
      const villageId = Number(req.params.villageId);
      if (!Number.isInteger(villageId) || villageId <= 0) {
        res.status(400).json({ error: 'ID desa tidak valid.' });
        return;
      }
      const parsed = demographicSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Data demografi tidak valid.', details: parsed.error.flatten() });
        return;
      }
      const d = parsed.data;
      const existing = await db
        .select({ id: populationDemographics.id })
        .from(populationDemographics)
        .where(eq(populationDemographics.villageId, villageId))
        .limit(1);

      const [saved] = existing.length > 0
        ? await db
            .update(populationDemographics)
            .set({ ...d, updatedAt: new Date() })
            .where(eq(populationDemographics.villageId, villageId))
            .returning()
        : await db
            .insert(populationDemographics)
            .values({ villageId, ...d })
            .returning();

      res.json({ demographic: saved, message: 'Data demografi desa berhasil diperbarui.' });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/demographics/:villageId', error);
    }
  },
);

// ---------- MODULE 4: SKM ADMIN MANAGEMENT ----------

app.delete(
  '/api/admin/skm/:id',
  requireAuth,
  requireRole(['super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID survei tidak valid.' });
        return;
      }
      await db.delete(skmSurveys).where(eq(skmSurveys.id, id));
      res.json({ message: 'Data respons SKM berhasil dihapus.' });
    } catch (error) {
      handleDbError(res, 'DELETE /api/admin/skm/:id', error);
    }
  },
);

// ---------- MODULE 5: DIGITAL SIGNAGE TV CONFIG ----------

const signageSchema = z.object({
  playlistJson: z
    .array(z.object({ title: z.string().trim().min(1).max(160), url: z.string().url().max(400) }))
    .max(5, 'Maksimal 5 urutan video YouTube untuk layar informasi.'),
  maklumatText: z.string().trim().min(5).max(1500),
  announcementsJson: z
    .array(z.object({
      tag: z.string().trim().max(40).optional(),
      title: z.string().trim().min(2).max(160),
      body: z.string().trim().min(2).max(500),
    }))
    .max(8),
  agendaTickerText: z.string().trim().min(2).max(1500),
  serviceInfoText: z.string().trim().min(2).max(1200),
  rotateIntervalSec: z.number().int().min(15).max(900).default(180),
  layoutTemplate: z.enum(['classic_left', 'cinema_wide', 'info_focus', 'announcement_board']).default('classic_left'),
  colorTheme: z.enum(['navy_official', 'emerald_sunda', 'bright_sapphire', 'royal_maroon', 'high_contrast_dark']).default('navy_official'),
});

app.put(
  '/api/admin/signage',
  requireAuth,
  requireRole(['super_admin', 'verifikator', 'operator']),
  async (req: AuthRequest, res) => {
    try {
      const parsed = signageSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Konfigurasi layar informasi tidak valid (maks. 5 video YouTube).', details: parsed.error.flatten() });
        return;
      }
      const d = parsed.data;
      const [existing] = await db.select().from(digitalSignageConfig).limit(1);
      const [saved] = existing
        ? await db
            .update(digitalSignageConfig)
            .set({ ...d, updatedAt: new Date() })
            .where(eq(digitalSignageConfig.id, existing.id))
            .returning()
        : await db.insert(digitalSignageConfig).values(d).returning();

      res.json({ signage: saved, message: 'Pengaturan Layar Informasi Digital berhasil disimpan.' });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/signage', error);
    }
  },
);

// ---------- MODULE 7: VILLAGE STAFF (PERANGKAT DESA) CRUD ----------

const villageStaffSchema = z.object({
  villageId: z.number().int().positive(),
  fullName: z.string().trim().min(2).max(160),
  position: z.string().trim().min(2).max(120),
  appointedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal SK harus YYYY-MM-DD.'),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal lahir harus YYYY-MM-DD.'),
  education: z.string().trim().min(1).max(60).default('SMA/SMK'),
  phone: z.string().trim().max(40).default('-'),
  isActive: z.boolean().default(true),
});

app.post(
  '/api/admin/staff',
  requireAuth,
  requireRole(['super_admin', 'verifikator', 'operator']),
  async (req: AuthRequest, res) => {
    try {
      const parsed = villageStaffSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Data perangkat desa belum lengkap atau tidak valid.', details: parsed.error.flatten() });
        return;
      }
      const [created] = await db.insert(villageStaff).values(parsed.data).returning();
      res.status(201).json({ staff: created, message: 'Perangkat desa berhasil ditambahkan.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/staff', error);
    }
  },
);

app.put(
  '/api/admin/staff/:id',
  requireAuth,
  requireRole(['super_admin', 'verifikator', 'operator']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID perangkat desa tidak valid.' });
        return;
      }
      const parsed = villageStaffSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Data perangkat desa tidak valid.', details: parsed.error.flatten() });
        return;
      }
      const [updated] = await db
        .update(villageStaff)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(villageStaff.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Data perangkat desa tidak ditemukan.' });
        return;
      }
      res.json({ staff: updated, message: 'Data perangkat desa berhasil diperbarui.' });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/staff/:id', error);
    }
  },
);

app.delete(
  '/api/admin/staff/:id',
  requireAuth,
  requireRole(['super_admin', 'verifikator']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID perangkat desa tidak valid.' });
        return;
      }
      await db.delete(villageStaff).where(eq(villageStaff.id, id));
      res.json({ message: 'Data perangkat desa berhasil dihapus.' });
    } catch (error) {
      handleDbError(res, 'DELETE /api/admin/staff/:id', error);
    }
  },
);

// ---------- SDM DESA: PKK ----------

const pkkSchema = z.object({
  villageId: z.coerce.number().int().positive(),
  fullName: z.string().trim().min(2).max(160),
  position: z.string().trim().min(2).max(120),
  pokja: z.string().trim().min(2).max(60).default('Pengurus Inti'),
  appointedDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  birthDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  education: z.string().trim().max(60).default('SMA/SMK'),
  phone: z.string().trim().max(40).default('-'),
  isActive: z.boolean().default(true),
});

app.post('/api/admin/pkk', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const parsed = pkkSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data pengurus PKK belum lengkap.', details: parsed.error.flatten() }); return; }
    const [created] = await db.insert(pkkMembers).values(parsed.data).returning();
    res.status(201).json({ item: created, message: 'Data pengurus PKK berhasil ditambahkan.' });
  } catch (error) { handleDbError(res, 'POST /api/admin/pkk', error); }
});

app.put('/api/admin/pkk/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID tidak valid.' }); return; }
    const parsed = pkkSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data pengurus PKK tidak valid.', details: parsed.error.flatten() }); return; }
    const [updated] = await db.update(pkkMembers).set({ ...parsed.data, updatedAt: new Date() }).where(eq(pkkMembers.id, id)).returning();
    if (!updated) { res.status(404).json({ error: 'Data PKK tidak ditemukan.' }); return; }
    res.json({ item: updated, message: 'Data pengurus PKK berhasil diperbarui.' });
  } catch (error) { handleDbError(res, 'PUT /api/admin/pkk/:id', error); }
});

app.delete('/api/admin/pkk/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID tidak valid.' }); return; }
    await db.delete(pkkMembers).where(eq(pkkMembers.id, id));
    res.json({ message: 'Data pengurus PKK berhasil dihapus.' });
  } catch (error) { handleDbError(res, 'DELETE /api/admin/pkk/:id', error); }
});

// ---------- SDM DESA: KADER KESEHATAN ----------

const healthCadreSchema = z.object({
  villageId: z.coerce.number().int().positive(),
  fullName: z.string().trim().min(2).max(160),
  cadreType: z.string().trim().min(2).max(80).default('Kader Posyandu'),
  posyanduName: z.string().trim().max(120).default('-'),
  skNumber: z.string().trim().max(100).default('-'),
  appointedDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  birthDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  education: z.string().trim().max(60).default('SMA/SMK'),
  phone: z.string().trim().max(40).default('-'),
  isActive: z.boolean().default(true),
});

app.post('/api/admin/health-cadres', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const parsed = healthCadreSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data kader kesehatan belum lengkap.', details: parsed.error.flatten() }); return; }
    const [created] = await db.insert(healthCadres).values(parsed.data).returning();
    res.status(201).json({ item: created, message: 'Data kader kesehatan berhasil ditambahkan.' });
  } catch (error) { handleDbError(res, 'POST /api/admin/health-cadres', error); }
});

app.put('/api/admin/health-cadres/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID tidak valid.' }); return; }
    const parsed = healthCadreSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data kader kesehatan tidak valid.', details: parsed.error.flatten() }); return; }
    const [updated] = await db.update(healthCadres).set({ ...parsed.data, updatedAt: new Date() }).where(eq(healthCadres.id, id)).returning();
    if (!updated) { res.status(404).json({ error: 'Data kader tidak ditemukan.' }); return; }
    res.json({ item: updated, message: 'Data kader kesehatan berhasil diperbarui.' });
  } catch (error) { handleDbError(res, 'PUT /api/admin/health-cadres/:id', error); }
});

app.delete('/api/admin/health-cadres/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID tidak valid.' }); return; }
    await db.delete(healthCadres).where(eq(healthCadres.id, id));
    res.json({ message: 'Data kader kesehatan berhasil dihapus.' });
  } catch (error) { handleDbError(res, 'DELETE /api/admin/health-cadres/:id', error); }
});

// ---------- BIDANG EKONOMI: BUMDESA ----------

const optionalCoord = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
  z.number().finite().min(-90).max(90).nullable(),
);
const optionalLng = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
  z.number().finite().min(-180).max(180).nullable(),
);

const bumdesaSchema = z.object({
  villageId: z.coerce.number().int().positive(),
  name: z.string().trim().min(2).max(180),
  officeAddress: z.string().trim().max(300).default('-'),
  latitude: optionalCoord,
  longitude: optionalLng,
  legalEntityStatus: z.string().trim().max(60).default('Berbadan Hukum'),
  legalEntityNo: z.string().trim().max(120).default('-'),
  legalEntityDate: z.string().trim().max(20).default(''),
  skNumber: z.string().trim().max(120).default('-'),
  skDate: z.string().trim().max(20).default(''),
  managementJson: z.object({
    direktur: z.string().trim().max(120).optional().default(''),
    sekretaris: z.string().trim().max(120).optional().default(''),
    bendahara: z.string().trim().max(120).optional().default(''),
    pengawas: z.string().trim().max(120).optional().default(''),
    penasihat: z.string().trim().max(120).optional().default(''),
  }).default({ direktur: '', sekretaris: '', bendahara: '', pengawas: '', penasihat: '' }),
  businessUnitsJson: z.array(z.string().trim().min(1).max(120)).default([]),
  vision: z.string().trim().max(1000).default(''),
  mission: z.string().trim().max(2000).default(''),
  featuredProducts: z.string().trim().max(400).default(''),
  initialCapital: z.coerce.number().min(0).default(0),
  annualRevenue: z.coerce.number().min(0).default(0),
  employeeCount: z.coerce.number().int().min(0).default(0),
  phone: z.string().trim().max(40).default('-'),
  operationalStatus: z.string().trim().max(60).default('Aktif'),
});

app.post('/api/admin/bumdesa', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const parsed = bumdesaSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data BUMDesa belum lengkap atau tidak valid.', details: parsed.error.flatten() }); return; }
    const [created] = await db.insert(bumdesaEntities).values(parsed.data).returning();
    res.status(201).json({ item: created, message: 'Data BUMDesa berhasil disimpan.' });
  } catch (error) { handleDbError(res, 'POST /api/admin/bumdesa', error); }
});

app.put('/api/admin/bumdesa/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID tidak valid.' }); return; }
    const parsed = bumdesaSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data BUMDesa tidak valid.', details: parsed.error.flatten() }); return; }
    const [updated] = await db.update(bumdesaEntities).set({ ...parsed.data, updatedAt: new Date() }).where(eq(bumdesaEntities.id, id)).returning();
    if (!updated) { res.status(404).json({ error: 'Data BUMDesa tidak ditemukan.' }); return; }
    res.json({ item: updated, message: 'Data BUMDesa berhasil diperbarui.' });
  } catch (error) { handleDbError(res, 'PUT /api/admin/bumdesa/:id', error); }
});

app.delete('/api/admin/bumdesa/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID tidak valid.' }); return; }
    await db.delete(bumdesaEntities).where(eq(bumdesaEntities.id, id));
    res.json({ message: 'Data BUMDesa berhasil dihapus.' });
  } catch (error) { handleDbError(res, 'DELETE /api/admin/bumdesa/:id', error); }
});

// ---------- BIDANG EKONOMI: UMKM ----------

const umkmSchema = z.object({
  villageId: z.coerce.number().int().positive(),
  businessName: z.string().trim().min(2).max(180),
  ownerName: z.string().trim().min(2).max(140),
  category: z.string().trim().max(80).default('Kuliner'),
  address: z.string().trim().max(300).default('-'),
  latitude: optionalCoord,
  longitude: optionalLng,
  phone: z.string().trim().max(40).default('-'),
  productName: z.string().trim().min(2).max(240),
  productPhotoUrl: z.string().trim().max(500).default(''),
  hasNib: z.boolean().default(false),
  nibNumber: z.string().trim().max(80).default(''),
  hasHalal: z.boolean().default(false),
  halalNumber: z.string().trim().max(80).default(''),
  marketingChannel: z.enum(['Online', 'Offline', 'Keduanya']).default('Offline'),
  marketingLink: z.string().trim().max(400).default(''),
  monthlyTurnover: z.coerce.number().min(0).default(0),
  isActive: z.boolean().default(true),
});

app.post('/api/admin/umkm', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const parsed = umkmSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data UMKM belum lengkap atau tidak valid.', details: parsed.error.flatten() }); return; }
    const [created] = await db.insert(umkmEntities).values(parsed.data).returning();
    res.status(201).json({ item: created, message: 'Data UMKM berhasil ditambahkan.' });
  } catch (error) { handleDbError(res, 'POST /api/admin/umkm', error); }
});

app.put('/api/admin/umkm/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID tidak valid.' }); return; }
    const parsed = umkmSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data UMKM tidak valid.', details: parsed.error.flatten() }); return; }
    const [updated] = await db.update(umkmEntities).set({ ...parsed.data, updatedAt: new Date() }).where(eq(umkmEntities.id, id)).returning();
    if (!updated) { res.status(404).json({ error: 'Data UMKM tidak ditemukan.' }); return; }
    res.json({ item: updated, message: 'Data UMKM berhasil diperbarui.' });
  } catch (error) { handleDbError(res, 'PUT /api/admin/umkm/:id', error); }
});

app.delete('/api/admin/umkm/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID tidak valid.' }); return; }
    await db.delete(umkmEntities).where(eq(umkmEntities.id, id));
    res.json({ message: 'Data UMKM berhasil dihapus.' });
  } catch (error) { handleDbError(res, 'DELETE /api/admin/umkm/:id', error); }
});

// ---------- BIDANG EKONOMI: KDMP / KKMP (INPRES NO. 9/2025) ----------

const kdmpSchema = z.object({
  villageId: z.coerce.number().int().positive(),
  entityType: z.enum(['KDMP', 'KKMP']).default('KDMP'),
  name: z.string().trim().min(2).max(200),
  address: z.string().trim().max(300).default('-'),
  latitude: optionalCoord,
  longitude: optionalLng,
  musdesusNo: z.string().trim().max(120).default('-'),
  musdesusDate: z.string().trim().max(20).default(''),
  notaryActNo: z.string().trim().max(160).default('-'),
  ahuLegalNo: z.string().trim().max(140).default('-'),
  nib: z.string().trim().max(80).default('-'),
  npwp: z.string().trim().max(80).default('-'),
  managementJson: z.object({
    ketua: z.string().trim().max(120).optional().default(''),
    sekretaris: z.string().trim().max(120).optional().default(''),
    bendahara: z.string().trim().max(120).optional().default(''),
    pengawasExOfficio: z.string().trim().max(120).optional().default(''),
    pengawasInternal: z.string().trim().max(120).optional().default(''),
  }).default({ ketua: '', sekretaris: '', bendahara: '', pengawasExOfficio: '', pengawasInternal: '' }),
  membersMale: z.coerce.number().int().min(0).default(0),
  membersFemale: z.coerce.number().int().min(0).default(0),
  principalSavings: z.coerce.number().min(0).default(0),
  mandatorySavings: z.coerce.number().min(0).default(0),
  workingCapital: z.coerce.number().min(0).default(0),
  geraiUnitsJson: z.array(z.string().trim().min(1).max(120)).default([]),
  simkopdesStatus: z.string().trim().max(60).default('Terdaftar'),
  operationalStatus: z.string().trim().max(60).default('Aktif'),
  notes: z.string().trim().max(1000).default(''),
});

app.post('/api/admin/kdmp', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const parsed = kdmpSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data KDMP/KKMP belum lengkap atau tidak valid.', details: parsed.error.flatten() }); return; }
    const [created] = await db.insert(kdmpEntities).values(parsed.data).returning();
    res.status(201).json({ item: created, message: 'Data KDMP/KKMP berhasil disimpan.' });
  } catch (error) { handleDbError(res, 'POST /api/admin/kdmp', error); }
});

app.put('/api/admin/kdmp/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID tidak valid.' }); return; }
    const parsed = kdmpSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data KDMP/KKMP tidak valid.', details: parsed.error.flatten() }); return; }
    const [updated] = await db.update(kdmpEntities).set({ ...parsed.data, updatedAt: new Date() }).where(eq(kdmpEntities.id, id)).returning();
    if (!updated) { res.status(404).json({ error: 'Data KDMP/KKMP tidak ditemukan.' }); return; }
    res.json({ item: updated, message: 'Data KDMP/KKMP berhasil diperbarui.' });
  } catch (error) { handleDbError(res, 'PUT /api/admin/kdmp/:id', error); }
});

app.delete('/api/admin/kdmp/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID tidak valid.' }); return; }
    await db.delete(kdmpEntities).where(eq(kdmpEntities.id, id));
    res.json({ message: 'Data KDMP/KKMP berhasil dihapus.' });
  } catch (error) { handleDbError(res, 'DELETE /api/admin/kdmp/:id', error); }
});

// ---------- PENCAPAIAN & PENGHARGAAN KECAMATAN ----------

const awardCategorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(300).default(''),
  accentColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default('#D97706'),
  sortOrder: z.coerce.number().int().min(1).max(999).default(1),
});

app.post('/api/admin/award-categories', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const parsed = awardCategorySchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data kategori penghargaan tidak valid.', details: parsed.error.flatten() }); return; }
    const slug = parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `kategori-${Date.now()}`;
    const [created] = await db.insert(awardCategories).values({ ...parsed.data, slug }).returning();
    res.status(201).json({ item: created, message: 'Kategori penghargaan berhasil ditambahkan.' });
  } catch (error) { handleDbError(res, 'POST /api/admin/award-categories', error); }
});

app.put('/api/admin/award-categories/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID kategori tidak valid.' }); return; }
    const parsed = awardCategorySchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data kategori penghargaan tidak valid.', details: parsed.error.flatten() }); return; }
    const slug = parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `kategori-${id}`;
    const [updated] = await db.update(awardCategories).set({ ...parsed.data, slug }).where(eq(awardCategories.id, id)).returning();
    if (!updated) { res.status(404).json({ error: 'Kategori tidak ditemukan.' }); return; }
    res.json({ item: updated, message: 'Kategori penghargaan berhasil diperbarui.' });
  } catch (error) { handleDbError(res, 'PUT /api/admin/award-categories/:id', error); }
});

app.delete('/api/admin/award-categories/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID kategori tidak valid.' }); return; }
    const used = await db.select({ id: districtAwards.id }).from(districtAwards).where(eq(districtAwards.categoryId, id)).limit(1);
    if (used.length > 0) {
      res.status(400).json({ error: 'Kategori masih digunakan oleh penghargaan. Pindahkan atau hapus penghargaan terkait terlebih dahulu.' });
      return;
    }
    await db.delete(awardCategories).where(eq(awardCategories.id, id));
    res.json({ message: 'Kategori penghargaan berhasil dihapus.' });
  } catch (error) { handleDbError(res, 'DELETE /api/admin/award-categories/:id', error); }
});

const awardSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
  title: z.string().trim().min(3).max(240),
  year: z.coerce.number().int().min(1990).max(2100),
  level: z.enum(['Kecamatan', 'Kabupaten', 'Provinsi', 'Nasional']).default('Kabupaten'),
  issuer: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1500).default(''),
  photoUrl: z.string().trim().max(500).default(''),
  receivedDate: z.string().trim().max(20).default(''),
  isPublished: z.boolean().default(true),
});

app.post('/api/admin/awards', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const parsed = awardSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data penghargaan belum lengkap.', details: parsed.error.flatten() }); return; }
    const [created] = await db.insert(districtAwards).values(parsed.data).returning();
    res.status(201).json({ item: created, message: 'Penghargaan kecamatan berhasil ditambahkan.' });
  } catch (error) { handleDbError(res, 'POST /api/admin/awards', error); }
});

app.put('/api/admin/awards/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID penghargaan tidak valid.' }); return; }
    const parsed = awardSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data penghargaan tidak valid.', details: parsed.error.flatten() }); return; }
    const [updated] = await db.update(districtAwards).set({ ...parsed.data, updatedAt: new Date() }).where(eq(districtAwards.id, id)).returning();
    if (!updated) { res.status(404).json({ error: 'Penghargaan tidak ditemukan.' }); return; }
    res.json({ item: updated, message: 'Penghargaan kecamatan berhasil diperbarui.' });
  } catch (error) { handleDbError(res, 'PUT /api/admin/awards/:id', error); }
});

app.delete('/api/admin/awards/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID penghargaan tidak valid.' }); return; }
    await db.delete(districtAwards).where(eq(districtAwards.id, id));
    res.json({ message: 'Penghargaan kecamatan berhasil dihapus.' });
  } catch (error) { handleDbError(res, 'DELETE /api/admin/awards/:id', error); }
});

// ---------- MODUL MANAJEMEN SPPD (PERPRES 72/2025 & PERMENDAGRI 1/2023) ----------

const budgetCodeSchema = z.object({
  code: z.string().trim().min(3).max(60),
  name: z.string().trim().min(3).max(200),
  category: z.string().trim().min(2).max(100).default('Perjalanan Dinas'),
  fiscalYear: z.coerce.number().int().min(2020).max(2100).default(2027),
  annualBudget: z.coerce.number().min(0).default(0),
  description: z.string().trim().max(500).default(''),
  isActive: z.boolean().default(true),
});

app.post('/api/admin/budget-codes', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const parsed = budgetCodeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data kode rekening belum lengkap.', details: parsed.error.flatten() });
      return;
    }
    const [created] = await db.insert(budgetCodes).values({
      ...parsed.data,
      annualBudget: Math.round(parsed.data.annualBudget),
    }).returning();
    res.status(201).json({ item: created, message: 'Kode rekening DPA/APBDes berhasil ditambahkan.' });
  } catch (error) { handleDbError(res, 'POST /api/admin/budget-codes', error); }
});

app.put('/api/admin/budget-codes/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID kode rekening tidak valid.' }); return; }
    const parsed = budgetCodeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data kode rekening tidak valid.', details: parsed.error.flatten() });
      return;
    }
    const [updated] = await db.update(budgetCodes).set({
      ...parsed.data,
      annualBudget: Math.round(parsed.data.annualBudget),
      updatedAt: new Date(),
    }).where(eq(budgetCodes.id, id)).returning();
    if (!updated) { res.status(404).json({ error: 'Kode rekening tidak ditemukan.' }); return; }
    // Keep snapshot text aligned for existing references
    await db.update(sppdMaster).set({ kodeRekeningApbdes: updated.code }).where(eq(sppdMaster.budgetCodeId, id));
    res.json({ item: updated, message: 'Kode rekening DPA/APBDes berhasil diperbarui.' });
  } catch (error) { handleDbError(res, 'PUT /api/admin/budget-codes/:id', error); }
});

app.delete('/api/admin/budget-codes/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID kode rekening tidak valid.' }); return; }
    const used = await db.select({ id: sppdMaster.id }).from(sppdMaster).where(eq(sppdMaster.budgetCodeId, id)).limit(1);
    if (used.length > 0) {
      res.status(400).json({ error: 'Kode rekening masih digunakan pada data SPPD. Nonaktifkan saja atau pindahkan pembebanan SPPD terlebih dahulu.' });
      return;
    }
    await db.delete(budgetCodes).where(eq(budgetCodes.id, id));
    res.json({ message: 'Kode rekening DPA/APBDes berhasil dihapus.' });
  } catch (error) { handleDbError(res, 'DELETE /api/admin/budget-codes/:id', error); }
});

const sppdSettingsSchema = z.object({
  regulationTitle: z.string().trim().min(3).max(240),
  legalBasisText: z.string().trim().min(5).max(4000),
  roadFactor: z.coerce.number().min(1).max(3),
  fuelRatePerKm: z.coerce.number().min(0),
  dailyAllowanceInRegion: z.coerce.number().min(0),
  dailyAllowanceOutRegion: z.coerce.number().min(0),
  lodgingCap: z.coerce.number().min(0),
  representationCap: z.coerce.number().min(0),
  defaultOriginName: z.string().trim().min(3).max(200),
  treasurerName: z.string().trim().min(2).max(160),
  treasurerNip: z.string().trim().max(60).default(''),
});

app.put('/api/admin/sppd-settings', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const parsed = sppdSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Pengaturan standar tarif SPPD tidak valid.', details: parsed.error.flatten() });
      return;
    }
    const payload = {
      ...parsed.data,
      fuelRatePerKm: Math.round(parsed.data.fuelRatePerKm),
      dailyAllowanceInRegion: Math.round(parsed.data.dailyAllowanceInRegion),
      dailyAllowanceOutRegion: Math.round(parsed.data.dailyAllowanceOutRegion),
      lodgingCap: Math.round(parsed.data.lodgingCap),
      representationCap: Math.round(parsed.data.representationCap),
      updatedAt: new Date(),
    };
    const existing = await db.select().from(sppdSettings).limit(1);
    if (existing.length > 0) {
      const [updated] = await db.update(sppdSettings).set(payload).where(eq(sppdSettings.id, existing[0].id)).returning();
      res.json({ item: updated, message: 'Standar tarif & dasar hukum SPPD berhasil diperbarui.' });
    } else {
      const [created] = await db.insert(sppdSettings).values(payload).returning();
      res.json({ item: created, message: 'Standar tarif & dasar hukum SPPD berhasil disimpan.' });
    }
  } catch (error) { handleDbError(res, 'PUT /api/admin/sppd-settings', error); }
});

const sppdFollowerInputSchema = z.object({
  pejabatId: z.coerce.number().int().positive(),
  keterangan: z.string().trim().max(200).default('Pendamping'),
});

const sppdCostInputSchema = z.object({
  jenisBiaya: z.enum(['Uang Harian', 'Transport', 'Penginapan', 'Uang Representasi']),
  uraian: z.string().trim().max(240).default(''),
  satuan: z.string().trim().min(1).max(40).default('OH'),
  volume: z.coerce.number().min(0.1).max(1000).default(1),
  hargaSatuan: z.coerce.number().min(0).default(0),
  buktiFile: z.string().trim().max(500).default(''),
});

const sppdCreateUpdateSchema = z.object({
  noSuratTugas: z.string().trim().min(3).max(100),
  noSppd: z.string().trim().min(3).max(100),
  pejabatUtamaId: z.coerce.number().int().positive(),
  tingkatBiaya: z.string().trim().min(1).max(60).default('Tingkat C'),
  maksudPerjalanan: z.string().trim().min(5).max(1000),
  alatAngkut: z.string().trim().min(2).max(120).default('Kendaraan Dinas Roda 4'),
  lokasiBerangkat: z.string().trim().min(2).max(200).default('Kantor Kecamatan Sumedang Utara'),
  originLat: z.coerce.number().min(-90).max(90).optional(),
  originLng: z.coerce.number().min(-180).max(180).optional(),
  lokasiTujuanNama: z.string().trim().min(2).max(240),
  tujuanLat: z.coerce.number().min(-90).max(90),
  tujuanLng: z.coerce.number().min(-180).max(180),
  tglBerangkat: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal berangkat harus YYYY-MM-DD'),
  tglKembali: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal kembali harus YYYY-MM-DD'),
  budgetCodeId: z.coerce.number().int().positive().nullable().optional(),
  kodeRekeningApbdes: z.string().trim().max(60).default('5.1.02.04.01.0001'),
  keteranganLain: z.string().trim().max(1000).default(''),
  issuedDate: z.string().trim().max(20).default(''),
  statusSppd: z.enum(['Draft', 'Disetujui', 'Selesai', 'Dibatalkan']).default('Draft'),
  followers: z.array(sppdFollowerInputSchema).default([]),
  costs: z.array(sppdCostInputSchema).default([]),
});

async function resolveSppdComputedFields(data: z.infer<typeof sppdCreateUpdateSchema>) {
  const [profileRow] = await db.select().from(districtProfile).limit(1);
  const [settingRow] = await db.select().from(sppdSettings).limit(1);

  const originLat = data.originLat ?? profileRow?.mapCenterLat ?? -6.8355;
  const originLng = data.originLng ?? profileRow?.mapCenterLng ?? 107.9255;
  const roadFactor = settingRow?.roadFactor ?? 1.3;
  const dist = estimateRoadDistanceKm(originLat, originLng, data.tujuanLat, data.tujuanLng, roadFactor);
  const lamaHari = calculateTripDays(data.tglBerangkat, data.tglKembali);

  let resolvedCode = data.kodeRekeningApbdes;
  let resolvedBudgetId: number | null = data.budgetCodeId ?? null;
  if (resolvedBudgetId) {
    const [bc] = await db.select().from(budgetCodes).where(eq(budgetCodes.id, resolvedBudgetId)).limit(1);
    if (bc) {
      resolvedCode = bc.code;
    } else {
      resolvedBudgetId = null;
    }
  }

  // Deduplicate followers and exclude primary official
  const seenFollowers = new Set<number>([data.pejabatUtamaId]);
  const followers = data.followers.filter((f) => {
    if (seenFollowers.has(f.pejabatId)) return false;
    seenFollowers.add(f.pejabatId);
    return true;
  });

  const costs = data.costs.map((c) => {
    const hargaSatuan = Math.round(c.hargaSatuan);
    const subtotal = Math.round(c.volume * hargaSatuan);
    return {
      jenisBiaya: c.jenisBiaya,
      uraian: c.uraian,
      satuan: c.satuan,
      volume: c.volume,
      hargaSatuan,
      subtotal,
      buktiFile: c.buktiFile,
    };
  });

  return {
    masterValues: {
      noSuratTugas: data.noSuratTugas,
      noSppd: data.noSppd,
      pejabatUtamaId: data.pejabatUtamaId,
      tingkatBiaya: data.tingkatBiaya,
      maksudPerjalanan: data.maksudPerjalanan,
      alatAngkut: data.alatAngkut,
      lokasiBerangkat: data.lokasiBerangkat || settingRow?.defaultOriginName || 'Kantor Kecamatan Sumedang Utara',
      originLat,
      originLng,
      lokasiTujuanNama: data.lokasiTujuanNama,
      tujuanLat: data.tujuanLat,
      tujuanLng: data.tujuanLng,
      jarakLurusKm: dist.straightKm,
      estimasiJarakKm: dist.roadKm,
      tglBerangkat: data.tglBerangkat,
      tglKembali: data.tglKembali,
      lamaHari,
      budgetCodeId: resolvedBudgetId,
      kodeRekeningApbdes: resolvedCode,
      keteranganLain: data.keteranganLain,
      issuedDate: data.issuedDate || data.tglBerangkat,
      statusSppd: data.statusSppd,
    },
    followers,
    costs,
  };
}

app.post('/api/admin/sppd', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const parsed = sppdCreateUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data SPPD belum lengkap atau tidak valid.', details: parsed.error.flatten() });
      return;
    }
    if (parsed.data.tglKembali < parsed.data.tglBerangkat) {
      res.status(400).json({ error: 'Tanggal kembali tidak boleh lebih awal dari tanggal berangkat.' });
      return;
    }
    const { masterValues, followers, costs } = await resolveSppdComputedFields(parsed.data);

    const created = await db.transaction(async (tx) => {
      const [row] = await tx.insert(sppdMaster).values(masterValues).returning();
      if (followers.length > 0) {
        await tx.insert(sppdPengikut).values(followers.map((f) => ({ sppdId: row.id, pejabatId: f.pejabatId, keterangan: f.keterangan })));
      }
      if (costs.length > 0) {
        await tx.insert(sppdBiaya).values(costs.map((c) => ({ sppdId: row.id, ...c })));
      }
      return row;
    });

    res.status(201).json({ item: created, message: 'Dokumen SPPD berhasil dibuat.' });
  } catch (error) { handleDbError(res, 'POST /api/admin/sppd', error); }
});

app.put('/api/admin/sppd/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID SPPD tidak valid.' }); return; }
    const parsed = sppdCreateUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data SPPD tidak valid.', details: parsed.error.flatten() });
      return;
    }
    if (parsed.data.tglKembali < parsed.data.tglBerangkat) {
      res.status(400).json({ error: 'Tanggal kembali tidak boleh lebih awal dari tanggal berangkat.' });
      return;
    }
    const { masterValues, followers, costs } = await resolveSppdComputedFields(parsed.data);

    const updated = await db.transaction(async (tx) => {
      const [row] = await tx.update(sppdMaster).set({
        ...masterValues,
        updatedAt: new Date(),
      }).where(eq(sppdMaster.id, id)).returning();
      if (!row) return null;
      await tx.delete(sppdPengikut).where(eq(sppdPengikut.sppdId, id));
      if (followers.length > 0) {
        await tx.insert(sppdPengikut).values(followers.map((f) => ({ sppdId: id, pejabatId: f.pejabatId, keterangan: f.keterangan })));
      }
      await tx.delete(sppdBiaya).where(eq(sppdBiaya.sppdId, id));
      if (costs.length > 0) {
        await tx.insert(sppdBiaya).values(costs.map((c) => ({ sppdId: id, ...c })));
      }
      return row;
    });

    if (!updated) { res.status(404).json({ error: 'Data SPPD tidak ditemukan.' }); return; }
    res.json({ item: updated, message: 'Data SPPD berhasil diperbarui.' });
  } catch (error) { handleDbError(res, 'PUT /api/admin/sppd/:id', error); }
});

app.patch('/api/admin/sppd/:id/status', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID SPPD tidak valid.' }); return; }
    const parsed = z.object({ statusSppd: z.enum(['Draft', 'Disetujui', 'Selesai', 'Dibatalkan']) }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Status SPPD tidak valid.' }); return; }
    const [updated] = await db.update(sppdMaster).set({
      statusSppd: parsed.data.statusSppd,
      updatedAt: new Date(),
    }).where(eq(sppdMaster.id, id)).returning();
    if (!updated) { res.status(404).json({ error: 'Data SPPD tidak ditemukan.' }); return; }
    res.json({ item: updated, message: `Status SPPD diubah menjadi ${parsed.data.statusSppd}.` });
  } catch (error) { handleDbError(res, 'PATCH /api/admin/sppd/:id/status', error); }
});

const sppdReportSchema = z.object({
  ringkasanHasil: z.string().trim().min(5).max(5000),
  saranTindakLanjut: z.string().trim().max(3000).default(''),
  fotoDokumentasi: z.string().trim().max(500).default(''),
  tglLapor: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal lapor harus YYYY-MM-DD'),
  markCompleted: z.boolean().default(true),
});

app.put('/api/admin/sppd/:id/report', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID SPPD tidak valid.' }); return; }
    const parsed = sppdReportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Isi laporan hasil perjalanan dinas belum lengkap.', details: parsed.error.flatten() });
      return;
    }
    const [parent] = await db.select().from(sppdMaster).where(eq(sppdMaster.id, id)).limit(1);
    if (!parent) { res.status(404).json({ error: 'Data SPPD tidak ditemukan.' }); return; }

    const existing = await db.select().from(sppdLaporan).where(eq(sppdLaporan.sppdId, id)).limit(1);
    let reportRow;
    if (existing.length > 0) {
      const [updated] = await db.update(sppdLaporan).set({
        ringkasanHasil: parsed.data.ringkasanHasil,
        saranTindakLanjut: parsed.data.saranTindakLanjut,
        fotoDokumentasi: parsed.data.fotoDokumentasi,
        tglLapor: parsed.data.tglLapor,
        updatedAt: new Date(),
      }).where(eq(sppdLaporan.sppdId, id)).returning();
      reportRow = updated;
    } else {
      const [created] = await db.insert(sppdLaporan).values({
        sppdId: id,
        ringkasanHasil: parsed.data.ringkasanHasil,
        saranTindakLanjut: parsed.data.saranTindakLanjut,
        fotoDokumentasi: parsed.data.fotoDokumentasi,
        tglLapor: parsed.data.tglLapor,
      }).returning();
      reportRow = created;
    }

    if (parsed.data.markCompleted && parent.statusSppd !== 'Dibatalkan') {
      await db.update(sppdMaster).set({ statusSppd: 'Selesai', updatedAt: new Date() }).where(eq(sppdMaster.id, id));
    }

    res.json({ item: reportRow, message: 'Laporan hasil perjalanan dinas berhasil disimpan.' });
  } catch (error) { handleDbError(res, 'PUT /api/admin/sppd/:id/report', error); }
});

app.delete('/api/admin/sppd/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID SPPD tidak valid.' }); return; }
    await db.delete(sppdMaster).where(eq(sppdMaster.id, id));
    res.json({ message: 'Data SPPD berhasil dihapus.' });
  } catch (error) { handleDbError(res, 'DELETE /api/admin/sppd/:id', error); }
});

// ---------- MODUL KEUANGAN DPA-SKPD KECAMATAN (PP 12/2019, PERMENDAGRI 77/2020 & 90/2019) ----------

app.get('/api/admin/dpa', requireAuth, async (_req: AuthRequest, res) => {
  try {
    await initDataOnce();
    const [docs, subs, rincian, offs] = await Promise.all([
      db.select().from(dpaDokumen).orderBy(desc(dpaDokumen.tahunAnggaran), desc(dpaDokumen.id)),
      db.select().from(dpaSubKegiatan).orderBy(asc(dpaSubKegiatan.sortOrder), asc(dpaSubKegiatan.kodeSubKegiatan)),
      db.select().from(dpaRincianBelanja).orderBy(asc(dpaRincianBelanja.kodeRekening), asc(dpaRincianBelanja.id)),
      db.select({ id: districtOfficials.id, fullName: districtOfficials.fullName, nip: districtOfficials.nip }).from(districtOfficials),
    ]);
    const offMap = new Map(offs.map((o) => [o.id, o]));
    res.json({
      documents: docs,
      subKegiatans: subs.map((s) => ({
        ...s,
        pptkName: s.pptkId ? offMap.get(s.pptkId)?.fullName ?? '' : '',
        pptkNip: s.pptkId ? offMap.get(s.pptkId)?.nip ?? '' : '',
      })),
      rincian,
    });
  } catch (error) { handleDbError(res, 'GET /api/admin/dpa', error); }
});

const dpaDocumentSchema = z.object({
  tahunAnggaran: z.coerce.number().int().min(2020).max(2100),
  nomorDpa: z.string().trim().min(5).max(120),
  jenisDpa: z.enum(['DPA Murni', 'DPPA Perubahan']).default('DPA Murni'),
  kodeUrusan: z.string().trim().min(1).max(20).default('7'),
  namaUrusan: z.string().trim().min(2).max(160).default('UNSUR KEWILAYAHAN'),
  kodeBidang: z.string().trim().min(1).max(20).default('7.01'),
  namaBidang: z.string().trim().min(2).max(160).default('KECAMATAN'),
  kodeOrganisasi: z.string().trim().min(3).max(60).default('7.01.0.00.0.00.01.0000'),
  namaOrganisasi: z.string().trim().min(2).max(180).default('Kecamatan Sumedang Utara'),
  namaCamatPa: z.string().trim().max(160).default(''),
  nipCamat: z.string().trim().max(60).default(''),
  namaPpkSkpd: z.string().trim().max(160).default(''),
  nipPpkSkpd: z.string().trim().max(60).default(''),
  namaBendahara: z.string().trim().max(160).default(''),
  nipBendahara: z.string().trim().max(60).default(''),
  namaPpkdBud: z.string().trim().max(160).default('Kepala BKAD Kab. Sumedang'),
  nipPpkdBud: z.string().trim().max(60).default(''),
  tanggalPengesahan: z.string().trim().max(20).default(''),
  statusPublikasi: z.enum(['Draft', 'Terpublikasi']).default('Draft'),
  hideUnitPrice: z.boolean().default(true),
  publicDisplayMode: z.enum(['detail_no_price', 'detail_full', 'summary_only']).default('detail_no_price'),
  catatanPpid: z.string().trim().max(1000).default(''),
});

app.post('/api/admin/dpa/documents', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const parsed = dpaDocumentSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data header DPA belum lengkap.', details: parsed.error.flatten() }); return; }
    const [created] = await db.insert(dpaDokumen).values(parsed.data).returning();
    res.status(201).json({ item: created, message: 'Dokumen DPA-SKPD berhasil ditambahkan.' });
  } catch (error) { handleDbError(res, 'POST /api/admin/dpa/documents', error); }
});

app.put('/api/admin/dpa/documents/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID dokumen tidak valid.' }); return; }
    const parsed = dpaDocumentSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data header DPA tidak valid.', details: parsed.error.flatten() }); return; }
    const [updated] = await db.update(dpaDokumen).set({ ...parsed.data, updatedAt: new Date() }).where(eq(dpaDokumen.id, id)).returning();
    if (!updated) { res.status(404).json({ error: 'Dokumen DPA tidak ditemukan.' }); return; }
    res.json({ item: updated, message: 'Dokumen DPA-SKPD berhasil diperbarui.' });
  } catch (error) { handleDbError(res, 'PUT /api/admin/dpa/documents/:id', error); }
});

app.patch('/api/admin/dpa/documents/:id/ppid', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID dokumen tidak valid.' }); return; }
    const parsed = z.object({
      statusPublikasi: z.enum(['Draft', 'Terpublikasi']),
      hideUnitPrice: z.boolean(),
      publicDisplayMode: z.enum(['detail_no_price', 'detail_full', 'summary_only']),
      catatanPpid: z.string().trim().max(1000).default(''),
    }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Pengaturan publikasi PPID tidak valid.' }); return; }
    const [updated] = await db.update(dpaDokumen).set({
      ...parsed.data,
      updatedAt: new Date(),
    }).where(eq(dpaDokumen.id, id)).returning();
    if (!updated) { res.status(404).json({ error: 'Dokumen DPA tidak ditemukan.' }); return; }
    res.json({ item: updated, message: 'Pengaturan publikasi PPID berhasil disimpan.' });
  } catch (error) { handleDbError(res, 'PATCH /api/admin/dpa/documents/:id/ppid', error); }
});

app.delete('/api/admin/dpa/documents/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID dokumen tidak valid.' }); return; }
    await db.delete(dpaDokumen).where(eq(dpaDokumen.id, id));
    res.json({ message: 'Dokumen DPA beserta rinciannya berhasil dihapus.' });
  } catch (error) { handleDbError(res, 'DELETE /api/admin/dpa/documents/:id', error); }
});

const dpaSubKegiatanSchema = z.object({
  dpaId: z.coerce.number().int().positive(),
  kodeProgram: z.string().trim().min(3).max(40),
  namaProgram: z.string().trim().min(3).max(260),
  kodeKegiatan: z.string().trim().min(3).max(40),
  namaKegiatan: z.string().trim().min(3).max(260),
  kodeSubKegiatan: z.string().trim().min(3).max(60),
  namaSubKegiatan: z.string().trim().min(3).max(280),
  indikatorKinerja: z.string().trim().max(400).default(''),
  targetKinerja: z.string().trim().max(80).default('100'),
  satuan: z.string().trim().max(60).default('Persen'),
  lokasiKegiatan: z.string().trim().max(200).default('Kecamatan Sumedang Utara'),
  sumberDana: z.string().trim().max(160).default('Dana Transfer Umum - DAU'),
  pptkId: z.coerce.number().int().positive().nullable().optional(),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

app.post('/api/admin/dpa/sub-kegiatan', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const parsed = dpaSubKegiatanSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data sub-kegiatan belum lengkap.', details: parsed.error.flatten() }); return; }
    const [created] = await db.insert(dpaSubKegiatan).values({
      ...parsed.data,
      pptkId: parsed.data.pptkId ?? null,
    }).returning();
    res.status(201).json({ item: created, message: 'Sub-kegiatan berhasil ditambahkan.' });
  } catch (error) { handleDbError(res, 'POST /api/admin/dpa/sub-kegiatan', error); }
});

app.put('/api/admin/dpa/sub-kegiatan/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID sub-kegiatan tidak valid.' }); return; }
    const parsed = dpaSubKegiatanSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data sub-kegiatan tidak valid.', details: parsed.error.flatten() }); return; }
    const [updated] = await db.update(dpaSubKegiatan).set({
      ...parsed.data,
      pptkId: parsed.data.pptkId ?? null,
      updatedAt: new Date(),
    }).where(eq(dpaSubKegiatan.id, id)).returning();
    if (!updated) { res.status(404).json({ error: 'Sub-kegiatan tidak ditemukan.' }); return; }
    res.json({ item: updated, message: 'Sub-kegiatan berhasil diperbarui.' });
  } catch (error) { handleDbError(res, 'PUT /api/admin/dpa/sub-kegiatan/:id', error); }
});

app.delete('/api/admin/dpa/sub-kegiatan/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID sub-kegiatan tidak valid.' }); return; }
    await db.delete(dpaSubKegiatan).where(eq(dpaSubKegiatan.id, id));
    res.json({ message: 'Sub-kegiatan dan rincian belanjanya berhasil dihapus.' });
  } catch (error) { handleDbError(res, 'DELETE /api/admin/dpa/sub-kegiatan/:id', error); }
});

const dpaRincianSchema = z.object({
  subKegiatanId: z.coerce.number().int().positive(),
  kodeRekening: z.string().trim().min(3).max(60),
  uraianBelanja: z.string().trim().min(2).max(400),
  koefisienVolume: z.coerce.number().min(0).default(1),
  satuan: z.string().trim().max(60).default('Paket'),
  hargaSatuan: z.coerce.number().min(0).default(0),
  ppn: z.coerce.number().min(0).max(100).default(0),
  paguMurni: z.coerce.number().min(0).default(0),
  paguPerubahan: z.coerce.number().min(0).default(0),
  rencanaTw1: z.coerce.number().min(0).default(0),
  rencanaTw2: z.coerce.number().min(0).default(0),
  rencanaTw3: z.coerce.number().min(0).default(0),
  rencanaTw4: z.coerce.number().min(0).default(0),
  realisasiTw1: z.coerce.number().min(0).default(0),
  realisasiTw2: z.coerce.number().min(0).default(0),
  realisasiTw3: z.coerce.number().min(0).default(0),
  realisasiTw4: z.coerce.number().min(0).default(0),
  isExcludedPpid: z.boolean().default(false),
});

app.post('/api/admin/dpa/rincian', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const parsed = dpaRincianSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data rincian belanja belum lengkap.', details: parsed.error.flatten() }); return; }
    const d = parsed.data;
    const [created] = await db.insert(dpaRincianBelanja).values({
      ...d,
      hargaSatuan: Math.round(d.hargaSatuan),
      paguMurni: Math.round(d.paguMurni),
      paguPerubahan: Math.round(d.paguPerubahan),
      rencanaTw1: Math.round(d.rencanaTw1),
      rencanaTw2: Math.round(d.rencanaTw2),
      rencanaTw3: Math.round(d.rencanaTw3),
      rencanaTw4: Math.round(d.rencanaTw4),
      realisasiTw1: Math.round(d.realisasiTw1),
      realisasiTw2: Math.round(d.realisasiTw2),
      realisasiTw3: Math.round(d.realisasiTw3),
      realisasiTw4: Math.round(d.realisasiTw4),
    }).returning();
    res.status(201).json({ item: created, message: 'Rincian belanja berhasil ditambahkan.' });
  } catch (error) { handleDbError(res, 'POST /api/admin/dpa/rincian', error); }
});

app.put('/api/admin/dpa/rincian/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID rincian belanja tidak valid.' }); return; }
    const parsed = dpaRincianSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Data rincian belanja tidak valid.', details: parsed.error.flatten() }); return; }
    const d = parsed.data;
    const [updated] = await db.update(dpaRincianBelanja).set({
      ...d,
      hargaSatuan: Math.round(d.hargaSatuan),
      paguMurni: Math.round(d.paguMurni),
      paguPerubahan: Math.round(d.paguPerubahan),
      rencanaTw1: Math.round(d.rencanaTw1),
      rencanaTw2: Math.round(d.rencanaTw2),
      rencanaTw3: Math.round(d.rencanaTw3),
      rencanaTw4: Math.round(d.rencanaTw4),
      realisasiTw1: Math.round(d.realisasiTw1),
      realisasiTw2: Math.round(d.realisasiTw2),
      realisasiTw3: Math.round(d.realisasiTw3),
      realisasiTw4: Math.round(d.realisasiTw4),
      updatedAt: new Date(),
    }).where(eq(dpaRincianBelanja.id, id)).returning();
    if (!updated) { res.status(404).json({ error: 'Rincian belanja tidak ditemukan.' }); return; }
    res.json({ item: updated, message: 'Rincian belanja & realisasi berhasil diperbarui.' });
  } catch (error) { handleDbError(res, 'PUT /api/admin/dpa/rincian/:id', error); }
});

app.delete('/api/admin/dpa/rincian/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID rincian tidak valid.' }); return; }
    await db.update(budgetCodes).set({ dpaRincianId: null }).where(eq(budgetCodes.dpaRincianId, id));
    await db.delete(dpaRincianBelanja).where(eq(dpaRincianBelanja.id, id));
    res.json({ message: 'Rincian belanja berhasil dihapus.' });
  } catch (error) { handleDbError(res, 'DELETE /api/admin/dpa/rincian/:id', error); }
});

const dpaImportRowSchema = z.object({
  kodeProgram: z.string().trim().min(2).max(40),
  namaProgram: z.string().trim().min(2).max(260),
  kodeKegiatan: z.string().trim().min(2).max(40),
  namaKegiatan: z.string().trim().min(2).max(260),
  kodeSubKegiatan: z.string().trim().min(2).max(60),
  namaSubKegiatan: z.string().trim().min(2).max(280),
  sumberDana: z.string().trim().max(160).default('Dana Transfer Umum - DAU'),
  kodeRekening: z.string().trim().min(3).max(60),
  uraianBelanja: z.string().trim().min(2).max(400),
  koefisienVolume: z.coerce.number().min(0).default(1),
  satuan: z.string().trim().max(60).default('Paket'),
  hargaSatuan: z.coerce.number().min(0).default(0),
  ppn: z.coerce.number().min(0).max(100).default(0),
  paguMurni: z.coerce.number().min(0).default(0),
  paguPerubahan: z.coerce.number().min(0).default(0),
  realisasiTw1: z.coerce.number().min(0).default(0),
  realisasiTw2: z.coerce.number().min(0).default(0),
  realisasiTw3: z.coerce.number().min(0).default(0),
  realisasiTw4: z.coerce.number().min(0).default(0),
});

app.post('/api/admin/dpa/import', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const parsed = z.object({
      dpaId: z.coerce.number().int().positive(),
      onDuplicate: z.enum(['skip', 'update']).default('skip'),
      rows: z.array(dpaImportRowSchema).min(1).max(500),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Format data impor tidak valid.', details: parsed.error.flatten() });
      return;
    }

    const [doc] = await db.select().from(dpaDokumen).where(eq(dpaDokumen.id, parsed.data.dpaId)).limit(1);
    if (!doc) { res.status(404).json({ error: 'Dokumen DPA tujuan tidak ditemukan.' }); return; }

    const summary = await db.transaction(async (tx) => {
      const existingSubs = await tx.select().from(dpaSubKegiatan).where(eq(dpaSubKegiatan.dpaId, doc.id));
      const subByCode = new Map(existingSubs.map((s) => [s.kodeSubKegiatan, s]));

      let inserted = 0;
      let updated = 0;
      let skipped = 0;
      let createdSubs = 0;

      for (const r of parsed.data.rows) {
        let sub = subByCode.get(r.kodeSubKegiatan);
        if (!sub) {
          const [newSub] = await tx.insert(dpaSubKegiatan).values({
            dpaId: doc.id,
            kodeProgram: r.kodeProgram,
            namaProgram: r.namaProgram,
            kodeKegiatan: r.kodeKegiatan,
            namaKegiatan: r.namaKegiatan,
            kodeSubKegiatan: r.kodeSubKegiatan,
            namaSubKegiatan: r.namaSubKegiatan,
            sumberDana: r.sumberDana,
            sortOrder: subByCode.size + 1,
          }).returning();
          sub = newSub;
          subByCode.set(r.kodeSubKegiatan, newSub);
          createdSubs++;
        }

        const existingItems = await tx
          .select()
          .from(dpaRincianBelanja)
          .where(eq(dpaRincianBelanja.subKegiatanId, sub.id));
        const dup = existingItems.find((x) => x.kodeRekening === r.kodeRekening);

        const activePagu = r.paguPerubahan > 0 ? r.paguPerubahan : r.paguMurni;
        const quarterPlan = Math.round(activePagu / 4);
        const itemValues = {
          subKegiatanId: sub.id,
          kodeRekening: r.kodeRekening,
          uraianBelanja: r.uraianBelanja,
          koefisienVolume: r.koefisienVolume,
          satuan: r.satuan,
          hargaSatuan: Math.round(r.hargaSatuan),
          ppn: r.ppn,
          paguMurni: Math.round(r.paguMurni),
          paguPerubahan: Math.round(r.paguPerubahan),
          rencanaTw1: quarterPlan,
          rencanaTw2: quarterPlan,
          rencanaTw3: quarterPlan,
          rencanaTw4: Math.round(activePagu) - quarterPlan * 3,
          realisasiTw1: Math.round(r.realisasiTw1),
          realisasiTw2: Math.round(r.realisasiTw2),
          realisasiTw3: Math.round(r.realisasiTw3),
          realisasiTw4: Math.round(r.realisasiTw4),
        };

        if (dup) {
          if (parsed.data.onDuplicate === 'update') {
            await tx.update(dpaRincianBelanja).set({ ...itemValues, updatedAt: new Date() }).where(eq(dpaRincianBelanja.id, dup.id));
            updated++;
          } else {
            skipped++;
          }
        } else {
          await tx.insert(dpaRincianBelanja).values(itemValues);
          inserted++;
        }
      }
      return { inserted, updated, skipped, createdSubs };
    });

    res.json({
      ...summary,
      message: `Impor selesai: ${summary.inserted} baris baru, ${summary.updated} diperbarui, ${summary.skipped} dilewati (${summary.createdSubs} sub-kegiatan baru).`,
    });
  } catch (error) { handleDbError(res, 'POST /api/admin/dpa/import', error); }
});

app.post('/api/admin/dpa/sync-sppd', requireAuth, requireRole(['super_admin', 'verifikator']), async (req: AuthRequest, res) => {
  try {
    const parsed = z.object({ dpaId: z.coerce.number().int().positive() }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Pilih dokumen DPA terlebih dahulu.' }); return; }

    const [doc] = await db.select().from(dpaDokumen).where(eq(dpaDokumen.id, parsed.data.dpaId)).limit(1);
    if (!doc) { res.status(404).json({ error: 'Dokumen DPA tidak ditemukan.' }); return; }

    const subs = await db.select().from(dpaSubKegiatan).where(eq(dpaSubKegiatan.dpaId, doc.id));
    const subMap = new Map(subs.map((s) => [s.id, s]));
    const allRincian = subs.length > 0 ? await db.select().from(dpaRincianBelanja) : [];
    const travelItems = allRincian.filter((r) => subMap.has(r.subKegiatanId) && isSppdTravelAccount(r.kodeRekening));

    if (travelItems.length === 0) {
      res.status(400).json({ error: 'Tidak ditemukan kode rekening perjalanan dinas (5.1.02.04.01.*) pada dokumen DPA ini.' });
      return;
    }

    let synced = 0;
    let created = 0;
    const existingCodes = await db.select().from(budgetCodes);
    const bcByCode = new Map(existingCodes.map((b) => [b.code, b]));

    for (const item of travelItems) {
      const sub = subMap.get(item.subKegiatanId)!;
      const activePagu = item.paguPerubahan > 0 ? item.paguPerubahan : item.paguMurni;
      const label = `${sub.kodeSubKegiatan} · ${sub.namaSubKegiatan}`;
      const match = bcByCode.get(item.kodeRekening);
      if (match) {
        await db.update(budgetCodes).set({
          name: item.uraianBelanja,
          fiscalYear: doc.tahunAnggaran,
          annualBudget: Math.round(activePagu),
          dpaRincianId: item.id,
          dpaSubKegiatanLabel: label,
          dpaSourceNomor: doc.nomorDpa,
          isActive: true,
          updatedAt: new Date(),
        }).where(eq(budgetCodes.id, match.id));
        synced++;
      } else {
        await db.insert(budgetCodes).values({
          code: item.kodeRekening,
          name: item.uraianBelanja,
          category: 'Perjalanan Dinas',
          fiscalYear: doc.tahunAnggaran,
          annualBudget: Math.round(activePagu),
          description: `Disinkronkan dari ${doc.nomorDpa}`,
          isActive: true,
          dpaRincianId: item.id,
          dpaSubKegiatanLabel: label,
          dpaSourceNomor: doc.nomorDpa,
        });
        created++;
      }
    }

    res.json({
      synced,
      created,
      message: `Sinkronisasi SPPD berhasil: ${synced} kode rekening diperbarui dan ${created} ditambahkan dari ${doc.nomorDpa}.`,
    });
  } catch (error) { handleDbError(res, 'POST /api/admin/dpa/sync-sppd', error); }
});

// ---------- OPENGRAPH SOCIAL SHARE HTML INJECTOR & VITE MOUNTING ----------

const PORT = Number(process.env['PORT'] ?? 3000);

function injectNewsOgTags(html: string, req: express.Request, article: { slug: string; title: string; excerpt: string; content: string; imageUrl: string | null }): string {
  const title = escapeHtmlAttr(`${article.title} — Kecamatan Sumedang Utara`);
  const descText = escapeHtmlAttr((article.excerpt || stripHtmlTags(article.content)).slice(0, 180));
  const imgUrl = escapeHtmlAttr(resolveAbsoluteUrl(req, article.imageUrl));
  const canonicalUrl = escapeHtmlAttr(resolveAbsoluteUrl(req, `/berita/${article.slug}`));

  return html
    .replace(/<title>.*?<\/title>/i, `<title>${title}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${descText}" />`)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${title}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${descText}" />`)
    .replace(
      /<\/head>/i,
      `  <meta property="og:image" content="${imgUrl}" />\n  <meta property="og:url" content="${canonicalUrl}" />\n  <meta name="twitter:image" content="${imgUrl}" />\n  <meta name="twitter:title" content="${title}" />\n  <meta name="twitter:description" content="${descText}" />\n</head>`,
    );
}

async function startServer() {
  let vite: ViteDevServer | null = null;
  if (process.env['NODE_ENV'] !== 'production') {
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
  }

  // ==================== EXTENDED MODULES (ITEMS 1, 2, 3, 9, 10, 11) ====================

  // ---------- PUBLIC: Guestbook Options & Self Check-in ----------
  app.get('/api/public/guestbook/meta', async (_req, res) => {
    try {
      await initDataOnce();
      const [profileRows, officialRows] = await Promise.all([
        db.select().from(districtProfile).limit(1),
        db
          .select({ id: districtOfficials.id, fullName: districtOfficials.fullName, position: districtOfficials.position, section: districtOfficials.section })
          .from(districtOfficials)
          .where(eq(districtOfficials.isActive, true))
          .orderBy(asc(districtOfficials.sortOrder)),
      ]);
      res.json({ profile: profileRows[0] ?? null, officials: officialRows });
    } catch (error) {
      handleDbError(res, 'GET /api/public/guestbook/meta', error);
    }
  });

  app.post('/api/public/guestbook/upload-photo', async (req, res) => {
    try {
      const { dataUrl } = req.body as { dataUrl?: string };
      if (!dataUrl || typeof dataUrl !== 'string' || !/^data:image\/(png|jpeg|jpg|webp);base64,/.test(dataUrl)) {
        res.status(400).json({ error: 'Format foto tidak valid (hanya PNG/JPEG/WEBP).' });
        return;
      }
      if (dataUrl.length > 3_200_000) {
        res.status(400).json({ error: 'Ukuran foto maksimal ~2 MB.' });
        return;
      }
      const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
      if (!match) {
        res.status(400).json({ error: 'Data foto tidak dapat dibaca.' });
        return;
      }
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const buffer = Buffer.from(match[2], 'base64');
      const uploadDir = path.resolve(__dirname, 'public', 'uploads');
      fs.mkdirSync(uploadDir, { recursive: true });
      const fileName = `guest_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
      fs.writeFileSync(path.join(uploadDir, fileName), buffer);
      res.status(201).json({ url: `/uploads/${fileName}` });
    } catch (error) {
      handleDbError(res, 'POST /api/public/guestbook/upload-photo', error);
    }
  });

  const guestbookCreateSchema = z.object({
    visitorName: z.string().trim().min(2).max(160),
    visitorType: z.enum(['Kunjungan Dinas', 'Tamu Umum']).default('Tamu Umum'),
    institution: z.string().trim().max(200).default('-'),
    phone: z.string().trim().max(40).default('-'),
    targetOfficialId: z.number().int().positive().nullable().optional(),
    targetUnit: z.string().trim().min(2).max(140).default('Pelayanan Umum / PATEN'),
    purpose: z.string().trim().min(3).max(800),
    photoUrl: z.string().max(500).default(''),
    source: z.enum(['qr_public', 'receptionist']).default('qr_public'),
    notes: z.string().max(500).default(''),
  });

  app.post('/api/public/guestbook', async (req, res) => {
    try {
      await initDataOnce();
      const parsed = guestbookCreateSchema.safeParse({ ...req.body, source: 'qr_public' });
      if (!parsed.success) {
        res.status(400).json({ error: 'Data buku tamu belum lengkap.', details: parsed.error.flatten() });
        return;
      }
      const d = parsed.data;
      const [created] = await db
        .insert(guestbookEntries)
        .values({
          visitorName: d.visitorName,
          visitorType: d.visitorType,
          institution: d.institution || '-',
          phone: d.phone || '-',
          targetOfficialId: d.targetOfficialId ?? null,
          targetUnit: d.targetUnit,
          purpose: d.purpose,
          photoUrl: d.photoUrl.startsWith('/uploads/') || d.photoUrl.startsWith('http') ? d.photoUrl : '',
          source: 'qr_public',
          notes: d.notes || '',
        })
        .returning();
      res.status(201).json({ entry: created, message: 'Terima kasih, kunjungan Anda telah tercatat.' });
    } catch (error) {
      handleDbError(res, 'POST /api/public/guestbook', error);
    }
  });

  // ---------- ADMIN: BULK IMPORT SDM DESA & BIDANG EKONOMI ----------
  app.post(
    '/api/admin/import/sdm',
    requireAuth,
    requireRole(['super_admin', 'verifikator', 'operator']),
    async (req: AuthRequest, res) => {
      try {
        await initDataOnce();
        const { kind, rows, mode = 'insert' } = req.body as {
          kind?: 'perangkat' | 'pkk' | 'kader';
          rows?: Record<string, unknown>[];
          mode?: 'insert' | 'upsert';
        };
        if (!kind || !Array.isArray(rows) || rows.length === 0) {
          res.status(400).json({ error: 'Jenis sub-menu dan daftar baris impor wajib diisi.' });
          return;
        }
        const allVillages = await db.select().from(villages);
        const findVillageId = (raw: string) => {
          const norm = String(raw || '').trim().toLowerCase();
          return (
            allVillages.find((v) => v.kemendagriCode.toLowerCase() === norm)?.id ??
            allVillages.find((v) => v.name.toLowerCase() === norm)?.id ??
            allVillages.find((v) => v.name.toLowerCase().includes(norm) || norm.includes(v.name.toLowerCase()))?.id ??
            null
          );
        };

        let inserted = 0;
        let updated = 0;
        let skipped = 0;

        await db.transaction(async (tx) => {
          for (const row of rows.slice(0, 500)) {
            const villageId = findVillageId(String(row.villageName ?? ''));
            const fullName = String(row.fullName ?? '').trim();
            if (!villageId || !fullName) {
              skipped++;
              continue;
            }
            if (kind === 'perangkat') {
              const position = String(row.position ?? 'Staf Desa').trim();
              const existing = mode === 'upsert'
                ? (await tx.select().from(villageStaff).where(eq(villageStaff.villageId, villageId)))
                    .find((x) => x.fullName.toLowerCase() === fullName.toLowerCase())
                : undefined;
              const vals = {
                villageId,
                fullName,
                position,
                appointedDate: String(row.appointedDate ?? '2024-01-01'),
                birthDate: String(row.birthDate ?? '1990-01-01'),
                education: String(row.education ?? 'SMA/SMK'),
                phone: String(row.phone ?? '-'),
                isActive: row.isActive !== false,
              };
              if (existing) {
                await tx.update(villageStaff).set({ ...vals, updatedAt: new Date() }).where(eq(villageStaff.id, existing.id));
                updated++;
              } else {
                await tx.insert(villageStaff).values(vals);
                inserted++;
              }
            } else if (kind === 'pkk') {
              const existing = mode === 'upsert'
                ? (await tx.select().from(pkkMembers).where(eq(pkkMembers.villageId, villageId)))
                    .find((x) => x.fullName.toLowerCase() === fullName.toLowerCase())
                : undefined;
              const vals = {
                villageId,
                fullName,
                position: String(row.position ?? 'Anggota'),
                pokja: String(row.pokja ?? 'Pokja I'),
                appointedDate: String(row.appointedDate ?? '2024-01-01'),
                birthDate: String(row.birthDate ?? '1990-01-01'),
                education: String(row.education ?? 'SMA/SMK'),
                phone: String(row.phone ?? '-'),
                isActive: row.isActive !== false,
              };
              if (existing) {
                await tx.update(pkkMembers).set({ ...vals, updatedAt: new Date() }).where(eq(pkkMembers.id, existing.id));
                updated++;
              } else {
                await tx.insert(pkkMembers).values(vals);
                inserted++;
              }
            } else {
              const existing = mode === 'upsert'
                ? (await tx.select().from(healthCadres).where(eq(healthCadres.villageId, villageId)))
                    .find((x) => x.fullName.toLowerCase() === fullName.toLowerCase())
                : undefined;
              const vals = {
                villageId,
                fullName,
                cadreType: String(row.cadreType ?? 'Kader Posyandu'),
                posyanduName: String(row.posyanduName ?? '-'),
                skNumber: String(row.skNumber ?? '-'),
                appointedDate: String(row.appointedDate ?? '2024-01-01'),
                birthDate: String(row.birthDate ?? '1990-01-01'),
                education: String(row.education ?? 'SMA/SMK'),
                phone: String(row.phone ?? '-'),
                isActive: row.isActive !== false,
              };
              if (existing) {
                await tx.update(healthCadres).set({ ...vals, updatedAt: new Date() }).where(eq(healthCadres.id, existing.id));
                updated++;
              } else {
                await tx.insert(healthCadres).values(vals);
                inserted++;
              }
            }
          }
        });

        res.json({
          inserted,
          updated,
          skipped,
          message: `Sinkronisasi SDM berhasil: ${inserted} data baru, ${updated} diperbarui, ${skipped} dilewati.`,
        });
      } catch (error) {
        handleDbError(res, 'POST /api/admin/import/sdm', error);
      }
    },
  );

  app.post(
    '/api/admin/import/economy',
    requireAuth,
    requireRole(['super_admin', 'verifikator', 'operator']),
    async (req: AuthRequest, res) => {
      try {
        await initDataOnce();
        const { kind, rows, mode = 'upsert' } = req.body as {
          kind?: 'bumdesa' | 'umkm' | 'kdmp';
          rows?: Record<string, unknown>[];
          mode?: 'insert' | 'upsert';
        };
        if (!kind || !Array.isArray(rows) || rows.length === 0) {
          res.status(400).json({ error: 'Jenis sub-menu dan daftar baris impor wajib diisi.' });
          return;
        }
        const allVillages = await db.select().from(villages);
        const findVillageId = (raw: string) => {
          const norm = String(raw || '').trim().toLowerCase();
          return (
            allVillages.find((v) => v.kemendagriCode.toLowerCase() === norm)?.id ??
            allVillages.find((v) => v.name.toLowerCase() === norm)?.id ??
            allVillages.find((v) => v.name.toLowerCase().includes(norm) || norm.includes(v.name.toLowerCase()))?.id ??
            null
          );
        };

        let inserted = 0;
        let updated = 0;
        let skipped = 0;

        await db.transaction(async (tx) => {
          for (const row of rows.slice(0, 500)) {
            const villageId = findVillageId(String(row.villageName ?? ''));
            if (!villageId) {
              skipped++;
              continue;
            }
            if (kind === 'bumdesa') {
              const name = String(row.name ?? '').trim();
              if (!name) { skipped++; continue; }
              const existing = mode === 'upsert'
                ? (await tx.select().from(bumdesaEntities).where(eq(bumdesaEntities.villageId, villageId)))
                    .find((x) => x.name.toLowerCase() === name.toLowerCase())
                : undefined;
              const vals = {
                villageId,
                name,
                officeAddress: String(row.officeAddress ?? '-'),
                latitude: typeof row.latitude === 'number' && Number.isFinite(row.latitude) ? row.latitude : null,
                longitude: typeof row.longitude === 'number' && Number.isFinite(row.longitude) ? row.longitude : null,
                legalEntityStatus: String(row.legalEntityStatus ?? 'Berbadan Hukum'),
                legalEntityNo: String(row.legalEntityNo ?? '-'),
                skNumber: String(row.skNumber ?? '-'),
                managementJson: row.managementJson ?? {},
                businessUnitsJson: Array.isArray(row.businessUnitsJson) ? row.businessUnitsJson : [],
                vision: String(row.vision ?? ''),
                mission: String(row.mission ?? ''),
                featuredProducts: String(row.featuredProducts ?? ''),
                initialCapital: Math.max(0, Math.round(Number(row.initialCapital ?? 0))),
                annualRevenue: Math.max(0, Math.round(Number(row.annualRevenue ?? 0))),
                employeeCount: Math.max(0, Math.round(Number(row.employeeCount ?? 0))),
                phone: String(row.phone ?? '-'),
                operationalStatus: String(row.operationalStatus ?? 'Aktif'),
              };
              if (existing) {
                await tx.update(bumdesaEntities).set({ ...vals, updatedAt: new Date() }).where(eq(bumdesaEntities.id, existing.id));
                updated++;
              } else {
                await tx.insert(bumdesaEntities).values(vals);
                inserted++;
              }
            } else if (kind === 'umkm') {
              const businessName = String(row.businessName ?? '').trim();
              if (!businessName) { skipped++; continue; }
              const existing = mode === 'upsert'
                ? (await tx.select().from(umkmEntities).where(eq(umkmEntities.villageId, villageId)))
                    .find((x) => x.businessName.toLowerCase() === businessName.toLowerCase())
                : undefined;
              const vals = {
                villageId,
                businessName,
                ownerName: String(row.ownerName ?? '-'),
                category: String(row.category ?? 'Kuliner'),
                address: String(row.address ?? '-'),
                latitude: typeof row.latitude === 'number' && Number.isFinite(row.latitude) ? row.latitude : null,
                longitude: typeof row.longitude === 'number' && Number.isFinite(row.longitude) ? row.longitude : null,
                phone: String(row.phone ?? '-'),
                productName: String(row.productName ?? '-'),
                hasNib: Boolean(row.hasNib),
                nibNumber: String(row.nibNumber ?? ''),
                hasHalal: Boolean(row.hasHalal),
                halalNumber: String(row.halalNumber ?? ''),
                marketingChannel: String(row.marketingChannel ?? 'Offline'),
                marketingLink: String(row.marketingLink ?? ''),
                monthlyTurnover: Math.max(0, Math.round(Number(row.monthlyTurnover ?? 0))),
                isActive: true,
              };
              if (existing) {
                await tx.update(umkmEntities).set({ ...vals, updatedAt: new Date() }).where(eq(umkmEntities.id, existing.id));
                updated++;
              } else {
                await tx.insert(umkmEntities).values(vals);
                inserted++;
              }
            } else {
              const name = String(row.name ?? '').trim();
              if (!name) { skipped++; continue; }
              const existing = mode === 'upsert'
                ? (await tx.select().from(kdmpEntities).where(eq(kdmpEntities.villageId, villageId)))
                    .find((x) => x.name.toLowerCase() === name.toLowerCase())
                : undefined;
              const vals = {
                villageId,
                entityType: String(row.entityType ?? 'KDMP') === 'KKMP' ? 'KKMP' : 'KDMP',
                name,
                address: String(row.address ?? '-'),
                latitude: typeof row.latitude === 'number' && Number.isFinite(row.latitude) ? row.latitude : null,
                longitude: typeof row.longitude === 'number' && Number.isFinite(row.longitude) ? row.longitude : null,
                musdesusNo: String(row.musdesusNo ?? '-'),
                notaryActNo: String(row.notaryActNo ?? '-'),
                ahuLegalNo: String(row.ahuLegalNo ?? '-'),
                nib: String(row.nib ?? '-'),
                npwp: String(row.npwp ?? '-'),
                managementJson: row.managementJson ?? {},
                membersMale: Math.max(0, Math.round(Number(row.membersMale ?? 0))),
                membersFemale: Math.max(0, Math.round(Number(row.membersFemale ?? 0))),
                principalSavings: Math.max(0, Math.round(Number(row.principalSavings ?? 0))),
                mandatorySavings: Math.max(0, Math.round(Number(row.mandatorySavings ?? 0))),
                workingCapital: Math.max(0, Math.round(Number(row.workingCapital ?? 0))),
                geraiUnitsJson: Array.isArray(row.geraiUnitsJson) ? row.geraiUnitsJson : [],
                simkopdesStatus: String(row.simkopdesStatus ?? 'Terdaftar'),
                operationalStatus: String(row.operationalStatus ?? 'Aktif'),
              };
              if (existing) {
                await tx.update(kdmpEntities).set({ ...vals, updatedAt: new Date() }).where(eq(kdmpEntities.id, existing.id));
                updated++;
              } else {
                await tx.insert(kdmpEntities).values(vals);
                inserted++;
              }
            }
          }
        });

        res.json({
          inserted,
          updated,
          skipped,
          message: `Sinkronisasi Ekonomi berhasil: ${inserted} data baru, ${updated} diperbarui, ${skipped} dilewati.`,
        });
      } catch (error) {
        handleDbError(res, 'POST /api/admin/import/economy', error);
      }
    },
  );

  // ---------- ADMIN: POI CATEGORIES & MAP POIs ----------
  app.get('/api/admin/pois', requireAuth, async (_req, res) => {
    try {
      await initDataOnce();
      const [cats, pois, vs] = await Promise.all([
        db.select().from(poiCategories).orderBy(asc(poiCategories.sortOrder), asc(poiCategories.name)),
        db.select().from(mapPois).orderBy(asc(mapPois.name)),
        db.select({ id: villages.id, name: villages.name }).from(villages),
      ]);
      const catMap = new Map(cats.map((c) => [c.id, c]));
      const vMap = new Map(vs.map((v) => [v.id, v.name]));
      res.json({
        categories: cats,
        pois: pois.map((p) => ({
          ...p,
          categoryName: catMap.get(p.categoryId)?.name ?? 'Lain-lain',
          categoryIconKey: catMap.get(p.categoryId)?.iconKey ?? 'MapPin',
          categoryColor: catMap.get(p.categoryId)?.color ?? '#0F294A',
          villageName: p.villageId ? vMap.get(p.villageId) ?? '' : '',
        })),
      });
    } catch (error) {
      handleDbError(res, 'GET /api/admin/pois', error);
    }
  });

  app.post('/api/admin/poi-categories', requireAuth, requireRole(['super_admin', 'verifikator']), async (req, res) => {
    try {
      const schema = z.object({
        name: z.string().trim().min(2).max(80),
        iconKey: z.string().trim().min(1).max(40).default('MapPin'),
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#0F294A'),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Input kategori POI tidak valid.' }); return; }
      const slug = parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `cat-${Date.now()}`;
      const [created] = await db.insert(poiCategories).values({ ...parsed.data, slug, sortOrder: 99 }).returning();
      res.status(201).json({ category: created, message: 'Kategori lokasi berhasil ditambahkan.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/poi-categories', error);
    }
  });

  app.delete('/api/admin/poi-categories/:id', requireAuth, requireRole(['super_admin']), async (req, res) => {
    try {
      const id = Number(req.params.id);
      await db.delete(poiCategories).where(eq(poiCategories.id, id));
      res.json({ message: 'Kategori berhasil dihapus.' });
    } catch (error) {
      handleDbError(res, 'DELETE /api/admin/poi-categories/:id', error);
    }
  });

  const poiSchema = z.object({
    categoryId: z.number().int().positive(),
    villageId: z.number().int().positive().nullable().optional(),
    name: z.string().trim().min(2).max(160),
    address: z.string().trim().max(240).default('-'),
    description: z.string().trim().max(800).default(''),
    phone: z.string().trim().max(50).default(''),
    photoUrl: z.string().max(1_000_000).default(''),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    isPublished: z.boolean().default(true),
  });

  app.post('/api/admin/pois', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const parsed = poiSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Input titik lokasi tidak valid.', details: parsed.error.flatten() }); return; }
      const d = parsed.data;
      const [created] = await db.insert(mapPois).values({ ...d, villageId: d.villageId ?? null }).returning();
      res.status(201).json({ poi: created, message: 'Titik lokasi berhasil ditambahkan ke peta.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/pois', error);
    }
  });

  app.put('/api/admin/pois/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const id = Number(req.params.id);
      const parsed = poiSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Input titik lokasi tidak valid.' }); return; }
      const d = parsed.data;
      const [updated] = await db.update(mapPois).set({ ...d, villageId: d.villageId ?? null, updatedAt: new Date() }).where(eq(mapPois.id, id)).returning();
      res.json({ poi: updated, message: 'Titik lokasi berhasil diperbarui.' });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/pois/:id', error);
    }
  });

  app.delete('/api/admin/pois/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req, res) => {
    try {
      await db.delete(mapPois).where(eq(mapPois.id, Number(req.params.id)));
      res.json({ message: 'Titik lokasi dihapus.' });
    } catch (error) {
      handleDbError(res, 'DELETE /api/admin/pois/:id', error);
    }
  });

  // ---------- ADMIN: MANAJEMEN ASET & INVENTARIS KECAMATAN (KIB A-F / SIPADES) ----------
  const districtAssetSchema = z.object({
    kibType: z.enum(['KIB A', 'KIB B', 'KIB C', 'KIB D', 'KIB E', 'KIB F']),
    locationCode: z.string().trim().min(2).max(60).default('12.10.32.11.18.0001'),
    assetCode: z.string().trim().min(2).max(60),
    registerNo: z.string().trim().min(1).max(20).default('0001'),
    barcodeValue: z.string().trim().max(120).optional(),
    sipadesRefCode: z.string().trim().max(80).default(''),
    assetName: z.string().trim().min(2).max(240),
    brandType: z.string().trim().max(160).default('-'),
    material: z.string().trim().max(120).default('-'),
    yearAcquired: z.number().int().min(1945).max(2050).default(2025),
    acquiredDate: z.string().max(20).default(''),
    originSource: z.string().trim().max(80).default('APBD Kabupaten'),
    areaOrLength: z.string().trim().max(80).default(''),
    unit: z.string().trim().max(40).default('Unit'),
    quantity: z.number().int().min(1).default(1),
    acquisitionValue: z.number().min(0).default(0),
    bookValue: z.number().min(0).default(0),
    condition: z.enum(['Baik', 'Kurang Baik', 'Rusak Berat']).default('Baik'),
    certificateNo: z.string().trim().max(120).default(''),
    licensePlate: z.string().trim().max(40).default(''),
    roomLocation: z.string().trim().max(200).default('Kantor Kecamatan'),
    responsiblePerson: z.string().trim().max(120).default(''),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    photoUrl: z.string().max(1_000_000).default(''),
    notes: z.string().max(800).default(''),
  });

  app.get('/api/admin/district-assets', requireAuth, async (_req, res) => {
    try {
      await initDataOnce();
      const rows = await db.select().from(districtAssets).orderBy(asc(districtAssets.kibType), asc(districtAssets.assetCode), asc(districtAssets.registerNo));
      res.json({ assets: rows });
    } catch (error) {
      handleDbError(res, 'GET /api/admin/district-assets', error);
    }
  });

  app.post('/api/admin/district-assets', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const parsed = districtAssetSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Input aset kecamatan tidak valid.', details: parsed.error.flatten() }); return; }
      const d = parsed.data;
      const barcodeValue = d.barcodeValue?.trim() || `KEC-${d.kibType.replace(/\s+/g, '')}-${d.assetCode.replace(/[^A-Za-z0-9]/g, '')}-${d.registerNo}-${Date.now().toString().slice(-3)}`;
      const [created] = await db
        .insert(districtAssets)
        .values({
          ...d,
          barcodeValue,
          acquisitionValue: Math.round(d.acquisitionValue),
          bookValue: Math.round(d.bookValue || d.acquisitionValue),
          latitude: d.latitude ?? null,
          longitude: d.longitude ?? null,
        })
        .returning();
      res.status(201).json({ asset: created, message: 'Aset kantor kecamatan berhasil dicatat.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/district-assets', error);
    }
  });

  app.put('/api/admin/district-assets/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const id = Number(req.params.id);
      const parsed = districtAssetSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Input aset kecamatan tidak valid.' }); return; }
      const d = parsed.data;
      const [updated] = await db
        .update(districtAssets)
        .set({
          ...d,
          acquisitionValue: Math.round(d.acquisitionValue),
          bookValue: Math.round(d.bookValue || d.acquisitionValue),
          latitude: d.latitude ?? null,
          longitude: d.longitude ?? null,
          updatedAt: new Date(),
        })
        .where(eq(districtAssets.id, id))
        .returning();
      res.json({ asset: updated, message: 'Data aset kecamatan diperbarui.' });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/district-assets/:id', error);
    }
  });

  app.delete('/api/admin/district-assets/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req, res) => {
    try {
      await db.delete(districtAssets).where(eq(districtAssets.id, Number(req.params.id)));
      res.json({ message: 'Aset kecamatan dihapus.' });
    } catch (error) {
      handleDbError(res, 'DELETE /api/admin/district-assets/:id', error);
    }
  });

  app.post('/api/admin/district-assets/import-sipades', requireAuth, requireRole(['super_admin', 'verifikator']), async (req, res) => {
    try {
      const { rows, duplicateStrategy = 'update' } = req.body as {
        rows?: Record<string, unknown>[];
        duplicateStrategy?: 'skip' | 'update';
      };
      if (!Array.isArray(rows) || rows.length === 0) {
        res.status(400).json({ error: 'Tidak ada baris aset SIPADES untuk diimpor.' });
        return;
      }
      let inserted = 0;
      let updated = 0;
      let skipped = 0;

      await db.transaction(async (tx) => {
        const existingAll = await tx.select().from(districtAssets);
        const byBarcode = new Map(existingAll.map((a) => [a.barcodeValue.toLowerCase(), a]));

        for (const r of rows.slice(0, 1000)) {
          const parsed = districtAssetSchema.safeParse(r);
          if (!parsed.success) { skipped++; continue; }
          const d = parsed.data;
          const barcodeValue = d.barcodeValue?.trim() || `KEC-${d.kibType.replace(/\s+/g, '')}-${d.assetCode.replace(/[^A-Za-z0-9]/g, '')}-${d.registerNo}`;
          const hit = byBarcode.get(barcodeValue.toLowerCase());
          if (hit) {
            if (duplicateStrategy === 'skip') { skipped++; continue; }
            await tx.update(districtAssets).set({
              ...d,
              barcodeValue,
              acquisitionValue: Math.round(d.acquisitionValue),
              bookValue: Math.round(d.bookValue || d.acquisitionValue),
              latitude: d.latitude ?? hit.latitude,
              longitude: d.longitude ?? hit.longitude,
              updatedAt: new Date(),
            }).where(eq(districtAssets.id, hit.id));
            updated++;
          } else {
            const [created] = await tx.insert(districtAssets).values({
              ...d,
              barcodeValue,
              acquisitionValue: Math.round(d.acquisitionValue),
              bookValue: Math.round(d.bookValue || d.acquisitionValue),
              latitude: d.latitude ?? null,
              longitude: d.longitude ?? null,
            }).returning();
            byBarcode.set(barcodeValue.toLowerCase(), created);
            inserted++;
          }
        }
      });

      res.json({ inserted, updated, skipped, message: `Impor SIPADES selesai: ${inserted} aset baru, ${updated} diperbarui, ${skipped} dilewati.` });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/district-assets/import-sipades', error);
    }
  });

  // ---------- ADMIN: KOORDINASI & PEMBINAAN DESA (MONEV & AGREGAT) ----------
  app.get('/api/admin/village-coordination', requireAuth, async (_req, res) => {
    try {
      await initDataOnce();
      const [vs, monevs, aggs] = await Promise.all([
        db.select().from(villages).orderBy(asc(villages.name)),
        db.select().from(villageMonev).orderBy(desc(villageMonev.fiscalYear), asc(villageMonev.villageId)),
        db.select().from(villageAggregateRecaps).orderBy(desc(villageAggregateRecaps.periodLabel), asc(villageAggregateRecaps.villageId)),
      ]);
      const vMap = new Map(vs.map((v) => [v.id, v]));
      res.json({
        monev: monevs.map((m) => ({
          ...m,
          villageName: vMap.get(m.villageId)?.name ?? '-',
          villageStatusType: vMap.get(m.villageId)?.statusType ?? 'Desa',
        })),
        aggregates: aggs.map((a) => ({
          ...a,
          villageName: vMap.get(a.villageId)?.name ?? '-',
          villageStatusType: vMap.get(a.villageId)?.statusType ?? 'Desa',
        })),
      });
    } catch (error) {
      handleDbError(res, 'GET /api/admin/village-coordination', error);
    }
  });

  app.put('/api/admin/village-monev/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const id = Number(req.params.id);
      const b = req.body;
      const [updated] = await db.update(villageMonev).set({
        apbdesStatus: String(b.apbdesStatus ?? 'Belum'),
        apbdesDate: String(b.apbdesDate ?? ''),
        lppdStatus: String(b.lppdStatus ?? 'Belum'),
        lppdDate: String(b.lppdDate ?? ''),
        lkpjStatus: String(b.lkpjStatus ?? 'Belum'),
        ddTarget: Math.max(0, Math.round(Number(b.ddTarget ?? 0))),
        ddRealized: Math.max(0, Math.round(Number(b.ddRealized ?? 0))),
        addTarget: Math.max(0, Math.round(Number(b.addTarget ?? 0))),
        addRealized: Math.max(0, Math.round(Number(b.addRealized ?? 0))),
        notes: String(b.notes ?? ''),
        updatedAt: new Date(),
      }).where(eq(villageMonev.id, id)).returning();
      res.json({ monev: updated, message: 'Status Monev desa diperbarui.' });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/village-monev/:id', error);
    }
  });

  app.put('/api/admin/village-aggregates/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const id = Number(req.params.id);
      const b = req.body;
      const [updated] = await db.update(villageAggregateRecaps).set({
        pbbTarget: Math.max(0, Math.round(Number(b.pbbTarget ?? 0))),
        pbbRealized: Math.max(0, Math.round(Number(b.pbbRealized ?? 0))),
        povertyCount: Math.max(0, Math.round(Number(b.povertyCount ?? 0))),
        kpmBansosCount: Math.max(0, Math.round(Number(b.kpmBansosCount ?? 0))),
        trantibumIncidents: Math.max(0, Math.round(Number(b.trantibumIncidents ?? 0))),
        disasterIncidents: Math.max(0, Math.round(Number(b.disasterIncidents ?? 0))),
        trantibumNotes: String(b.trantibumNotes ?? ''),
        updatedAt: new Date(),
      }).where(eq(villageAggregateRecaps.id, id)).returning();
      res.json({ aggregate: updated, message: 'Rekap agregat wilayah diperbarui.' });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/village-aggregates/:id', error);
    }
  });

  app.post('/api/admin/village-aggregates/pull-sync', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (_req, res) => {
    try {
      const [pbbRows, aggs] = await Promise.all([db.select().from(recapPbb), db.select().from(villageAggregateRecaps)]);
      const pbbMap = new Map(pbbRows.map((p) => [p.villageId, p]));
      let synced = 0;
      for (const a of aggs) {
        const pbb = pbbMap.get(a.villageId);
        if (pbb) {
          await db.update(villageAggregateRecaps).set({
            pbbTarget: pbb.targetAmount,
            pbbRealized: pbb.realizedAmount,
            updatedAt: new Date(),
          }).where(eq(villageAggregateRecaps.id, a.id));
          synced++;
        }
      }
      res.json({ synced, message: `Sinkronisasi PBB-P2 dari data desa selesai (${synced} desa/kelurahan).` });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/village-aggregates/pull-sync', error);
    }
  });

  app.put('/api/admin/villages/:id/profile', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const id = Number(req.params.id);
      const b = req.body;
      const [updated] = await db.update(villages).set({
        headName: String(b.headName ?? '').trim(),
        headTitle: String(b.headTitle ?? 'Kepala Desa').trim(),
        domainUrl: String(b.domainUrl ?? '').trim(),
        postalCode: String(b.postalCode ?? '45321').trim(),
        areaKm2: Number(b.areaKm2 ?? 2.4),
        elevationM: Math.round(Number(b.elevationM ?? 480)),
        hamletCount: Math.max(1, Math.round(Number(b.hamletCount ?? 1))),
        rwCount: Math.max(1, Math.round(Number(b.rwCount ?? 1))),
        rtCount: Math.max(1, Math.round(Number(b.rtCount ?? 1))),
      }).where(eq(villages.id, id)).returning();
      res.json({ village: updated, message: 'Profil desa/kelurahan diperbarui & disinkronkan.' });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/villages/:id/profile', error);
    }
  });

  // ---------- ADMIN: BUKU TAMU DIGITAL ----------
  app.get('/api/admin/guestbook', requireAuth, async (_req, res) => {
    try {
      await initDataOnce();
      const [rows, offs] = await Promise.all([
        db.select().from(guestbookEntries).orderBy(desc(guestbookEntries.checkInAt)),
        db.select({ id: districtOfficials.id, fullName: districtOfficials.fullName }).from(districtOfficials),
      ]);
      const oMap = new Map(offs.map((o) => [o.id, o.fullName]));
      res.json({
        entries: rows.map((r) => ({
          ...r,
          targetOfficialName: r.targetOfficialId ? oMap.get(r.targetOfficialId) ?? '' : '',
        })),
      });
    } catch (error) {
      handleDbError(res, 'GET /api/admin/guestbook', error);
    }
  });

  app.post('/api/admin/guestbook', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const parsed = guestbookCreateSchema.safeParse({ ...req.body, source: 'receptionist' });
      if (!parsed.success) { res.status(400).json({ error: 'Input kunjungan tamu tidak valid.' }); return; }
      const d = parsed.data;
      const [created] = await db.insert(guestbookEntries).values({
        visitorName: d.visitorName,
        visitorType: d.visitorType,
        institution: d.institution || '-',
        phone: d.phone || '-',
        targetOfficialId: d.targetOfficialId ?? null,
        targetUnit: d.targetUnit,
        purpose: d.purpose,
        photoUrl: d.photoUrl || '',
        source: 'receptionist',
        notes: d.notes || '',
      }).returning();
      res.status(201).json({ entry: created, message: 'Kunjungan tamu berhasil dicatat.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/guestbook', error);
    }
  });

  app.patch('/api/admin/guestbook/:id/checkout', requireAuth, async (req, res) => {
    try {
      const [updated] = await db.update(guestbookEntries).set({ checkOutAt: new Date() }).where(eq(guestbookEntries.id, Number(req.params.id))).returning();
      res.json({ entry: updated, message: 'Tamu ditandai selesai berkunjung.' });
    } catch (error) {
      handleDbError(res, 'PATCH /api/admin/guestbook/:id/checkout', error);
    }
  });

  app.delete('/api/admin/guestbook/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req, res) => {
    try {
      await db.delete(guestbookEntries).where(eq(guestbookEntries.id, Number(req.params.id)));
      res.json({ message: 'Catatan tamu dihapus.' });
    } catch (error) {
      handleDbError(res, 'DELETE /api/admin/guestbook/:id', error);
    }
  });

  // ---------- ADMIN: DATA KEPEGAWAIAN (ASN & NON-ASN) + KEHADIRAN/KINERJA ----------
  app.get('/api/admin/employees', requireAuth, async (_req, res) => {
    try {
      await initDataOnce();
      const [emps, atts] = await Promise.all([
        db.select().from(employees).orderBy(asc(employees.employeeStatus), asc(employees.fullName)),
        db.select().from(employeeAttendancePerf).orderBy(desc(employeeAttendancePerf.periodMonth)),
      ]);
      const eMap = new Map(emps.map((e) => [e.id, e]));
      res.json({
        employees: emps,
        attendance: atts.map((a) => ({
          ...a,
          employeeName: eMap.get(a.employeeId)?.fullName ?? '-',
          employeeNip: eMap.get(a.employeeId)?.nip ?? '-',
          employeeStatus: eMap.get(a.employeeId)?.employeeStatus ?? '-',
          employeePosition: eMap.get(a.employeeId)?.position ?? '-',
          workUnit: eMap.get(a.employeeId)?.workUnit ?? '-',
        })),
      });
    } catch (error) {
      handleDbError(res, 'GET /api/admin/employees', error);
    }
  });

  const employeeSchema = z.object({
    employeeStatus: z.enum(['PNS', 'PPPK', 'Non-ASN / THL']).default('PNS'),
    nip: z.string().trim().max(40).default('-'),
    nik: z.string().trim().max(30).default(''),
    fullName: z.string().trim().min(2).max(160),
    gender: z.enum(['Laki-laki', 'Perempuan']).default('Laki-laki'),
    birthPlaceDate: z.string().trim().max(120).default(''),
    position: z.string().trim().min(2).max(160),
    rankGrade: z.string().trim().max(80).default('-'),
    workUnit: z.string().trim().min(2).max(120).default('Sekretariat Kecamatan'),
    orgUnitKey: z.enum(['camat', 'sekmat', 'subbag', 'seksi', 'fungsional']).default('seksi'),
    parentRoleKey: z.string().trim().max(40).default('sekmat'),
    education: z.string().trim().max(40).default('S1'),
    tmtDate: z.string().max(20).default(''),
    phone: z.string().trim().max(40).default('-'),
    email: z.string().trim().max(120).default(''),
    photoUrl: z.string().max(1_000_000).default(''),
    isActive: z.boolean().default(true),
    syncToOfficials: z.boolean().optional(),
  });

  async function syncEmployeeToOfficial(empId: number) {
    const [emp] = await db.select().from(employees).where(eq(employees.id, empId));
    if (!emp) return null;
    if (emp.officialId) {
      const [upd] = await db.update(districtOfficials).set({
        fullName: emp.fullName,
        position: emp.position,
        nip: emp.nip || '-',
        rankGrade: emp.rankGrade || '-',
        section: emp.workUnit,
        orgUnitKey: emp.orgUnitKey,
        parentRoleKey: emp.parentRoleKey,
        phone: emp.phone || '-',
        photoUrl: emp.photoUrl || '',
        isActive: emp.isActive,
      }).where(eq(districtOfficials.id, emp.officialId)).returning();
      await db.update(employees).set({ isSyncedOfficial: true, updatedAt: new Date() }).where(eq(employees.id, emp.id));
      return upd;
    }
    const [createdOff] = await db.insert(districtOfficials).values({
      fullName: emp.fullName,
      position: emp.position,
      nip: emp.nip || '-',
      rankGrade: emp.rankGrade || '-',
      section: emp.workUnit,
      roleKey: emp.orgUnitKey === 'camat' ? 'camat' : emp.orgUnitKey === 'sekmat' ? 'sekmat' : 'fungsional',
      orgUnitKey: emp.orgUnitKey,
      parentRoleKey: emp.parentRoleKey || 'sekmat',
      phone: emp.phone || '-',
      photoUrl: emp.photoUrl || '',
      sortOrder: 12,
      isPrimarySigner: emp.orgUnitKey === 'camat',
      isActive: emp.isActive,
    }).returning();
    await db.update(employees).set({ officialId: createdOff.id, isSyncedOfficial: true, updatedAt: new Date() }).where(eq(employees.id, emp.id));
    return createdOff;
  }

  app.post('/api/admin/employees', requireAuth, requireRole(['super_admin', 'verifikator']), async (req, res) => {
    try {
      const parsed = employeeSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Input pegawai tidak valid.', details: parsed.error.flatten() }); return; }
      const { syncToOfficials, ...rest } = parsed.data;
      const [created] = await db.insert(employees).values(rest).returning();
      if (syncToOfficials) {
        await syncEmployeeToOfficial(created.id);
      }
      res.status(201).json({ employee: created, message: syncToOfficials ? 'Pegawai disimpan & disinkronkan ke Jajaran Pejabat.' : 'Data pegawai berhasil ditambahkan.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/employees', error);
    }
  });

  app.put('/api/admin/employees/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req, res) => {
    try {
      const id = Number(req.params.id);
      const parsed = employeeSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Input pegawai tidak valid.' }); return; }
      const { syncToOfficials, ...rest } = parsed.data;
      const [updated] = await db.update(employees).set({ ...rest, updatedAt: new Date() }).where(eq(employees.id, id)).returning();
      if (syncToOfficials || updated?.isSyncedOfficial) {
        await syncEmployeeToOfficial(id);
      }
      res.json({ employee: updated, message: 'Data pegawai berhasil diperbarui.' });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/employees/:id', error);
    }
  });

  app.post('/api/admin/employees/:id/sync-official', requireAuth, requireRole(['super_admin', 'verifikator']), async (req, res) => {
    try {
      const official = await syncEmployeeToOfficial(Number(req.params.id));
      if (!official) { res.status(404).json({ error: 'Pegawai tidak ditemukan.' }); return; }
      res.json({ official, message: 'Data pegawai berhasil disinkronkan ke Jajaran Pejabat & SPPD.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/employees/:id/sync-official', error);
    }
  });

  app.delete('/api/admin/employees/:id', requireAuth, requireRole(['super_admin']), async (req, res) => {
    try {
      await db.delete(employees).where(eq(employees.id, Number(req.params.id)));
      res.json({ message: 'Data pegawai dihapus.' });
    } catch (error) {
      handleDbError(res, 'DELETE /api/admin/employees/:id', error);
    }
  });

  app.post('/api/admin/employee-attendance', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const b = req.body;
      const employeeId = Number(b.employeeId);
      const periodMonth = String(b.periodMonth ?? new Date().toISOString().slice(0, 7));
      const existing = (await db.select().from(employeeAttendancePerf).where(eq(employeeAttendancePerf.employeeId, employeeId)))
        .find((a) => a.periodMonth === periodMonth);
      const vals = {
        employeeId,
        periodMonth,
        workDays: Math.max(1, Math.round(Number(b.workDays ?? 22))),
        presentDays: Math.max(0, Math.round(Number(b.presentDays ?? 0))),
        permitDays: Math.max(0, Math.round(Number(b.permitDays ?? 0))),
        sickDays: Math.max(0, Math.round(Number(b.sickDays ?? 0))),
        leaveDays: Math.max(0, Math.round(Number(b.leaveDays ?? 0))),
        alphaDays: Math.max(0, Math.round(Number(b.alphaDays ?? 0))),
        performanceScore: Math.max(0, Math.min(100, Number(b.performanceScore ?? 90))),
        performancePredicate: String(b.performancePredicate ?? 'Baik'),
        notes: String(b.notes ?? ''),
      };
      const [saved] = existing
        ? await db.update(employeeAttendancePerf).set({ ...vals, updatedAt: new Date() }).where(eq(employeeAttendancePerf.id, existing.id)).returning()
        : await db.insert(employeeAttendancePerf).values(vals).returning();
      res.json({ attendance: saved, message: 'Rekap kehadiran & kinerja berhasil disimpan.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/employee-attendance', error);
    }
  });

  app.post('/api/admin/employee-attendance/import', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const { rows } = req.body as { rows?: Record<string, unknown>[] };
      if (!Array.isArray(rows) || rows.length === 0) { res.status(400).json({ error: 'Tidak ada baris rekap untuk diimpor.' }); return; }
      const allEmps = await db.select().from(employees);
      let imported = 0;
      let skipped = 0;
      await db.transaction(async (tx) => {
        for (const r of rows.slice(0, 500)) {
          const ident = String(r.identifier ?? '').trim().toLowerCase();
          const emp = allEmps.find((e) => (e.nip !== '-' && e.nip.toLowerCase() === ident) || e.fullName.toLowerCase() === ident || e.fullName.toLowerCase().includes(ident));
          if (!emp) { skipped++; continue; }
          const periodMonth = String(r.periodMonth ?? new Date().toISOString().slice(0, 7));
          const existing = (await tx.select().from(employeeAttendancePerf).where(eq(employeeAttendancePerf.employeeId, emp.id)))
            .find((a) => a.periodMonth === periodMonth);
          const vals = {
            employeeId: emp.id,
            periodMonth,
            workDays: Math.max(1, Math.round(Number(r.workDays ?? 22))),
            presentDays: Math.max(0, Math.round(Number(r.presentDays ?? 0))),
            permitDays: Math.max(0, Math.round(Number(r.permitDays ?? 0))),
            sickDays: Math.max(0, Math.round(Number(r.sickDays ?? 0))),
            leaveDays: Math.max(0, Math.round(Number(r.leaveDays ?? 0))),
            alphaDays: Math.max(0, Math.round(Number(r.alphaDays ?? 0))),
            performanceScore: Math.max(0, Math.min(100, Number(r.performanceScore ?? 90))),
            performancePredicate: String(r.performancePredicate ?? 'Baik'),
            notes: String(r.notes ?? ''),
          };
          if (existing) {
            await tx.update(employeeAttendancePerf).set({ ...vals, updatedAt: new Date() }).where(eq(employeeAttendancePerf.id, existing.id));
          } else {
            await tx.insert(employeeAttendancePerf).values(vals);
          }
          imported++;
        }
      });
      res.json({ imported, skipped, message: `Impor kehadiran & kinerja selesai: ${imported} tersimpan, ${skipped} dilewati.` });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/employee-attendance/import', error);
    }
  });

  // ---------- CMS: SANITIZER HELPER ----------
  const isSafeUrlOrUpload = (val: string): boolean => {
    const t = val.trim();
    if (!t) return true;
    if (t.startsWith('/uploads/') || t.startsWith('/src/assets/')) return true;
    try {
      const u = new URL(t);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  };

  // ---------- PUBLIC CMS: AGENDA, DOKUMEN, GALERI, TAUTAN & PENGADUAN ----------
  app.get('/api/public/documents', async (req, res) => {
    try {
      await initDataOnce();
      const cat = String(req.query.category ?? '').trim();
      const yearParam = String(req.query.year ?? '').trim();
      const q = String(req.query.q ?? '').trim().toLowerCase();
      let rows = await db
        .select()
        .from(publicDocuments)
        .where(eq(publicDocuments.isPublished, true))
        .orderBy(desc(publicDocuments.fiscalYear), desc(publicDocuments.publishedAt), desc(publicDocuments.id));
      if (cat && cat !== 'all') rows = rows.filter((r) => r.category === cat);
      if (yearParam && yearParam !== 'all') rows = rows.filter((r) => String(r.fiscalYear) === yearParam);
      if (q) rows = rows.filter((r) => `${r.title} ${r.docNumber} ${r.description} ${r.category}`.toLowerCase().includes(q));
      res.json({ documents: rows });
    } catch (error) {
      handleDbError(res, 'GET /api/public/documents', error);
    }
  });

  app.get('/api/public/documents/:id/download', async (req, res) => {
    try {
      await initDataOnce();
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: 'ID dokumen tidak valid.' }); return; }
      const [doc] = await db.select().from(publicDocuments).where(eq(publicDocuments.id, id)).limit(1);
      if (!doc || !doc.isPublished) { res.status(404).json({ error: 'Dokumen tidak ditemukan.' }); return; }

      await db
        .update(publicDocuments)
        .set({ downloadCount: sql`${publicDocuments.downloadCount} + 1` })
        .where(eq(publicDocuments.id, id));

      if (doc.fileUrl.startsWith('/uploads/docs/')) {
        const filename = path.basename(doc.fileUrl);
        const resolved = path.resolve(UPLOADS_DOCS, filename);
        if (resolved.startsWith(UPLOADS_DOCS + path.sep) && fs.existsSync(resolved)) {
          res.download(resolved, path.basename(doc.fileName || filename));
          return;
        }
        res.status(404).json({ error: 'Berkas fisik tidak ditemukan di server.' });
        return;
      }

      if (isSafeUrlOrUpload(doc.fileUrl)) {
        res.redirect(302, doc.fileUrl);
        return;
      }
      res.status(400).json({ error: 'Tautan dokumen tidak valid.' });
    } catch (error) {
      handleDbError(res, 'GET /api/public/documents/:id/download', error);
    }
  });

  app.get('/api/public/gallery', async (req, res) => {
    try {
      await initDataOnce();
      const mediaType = String(req.query.type ?? '').trim();
      const [items, links] = await Promise.all([
        db.select().from(galleryItems).where(eq(galleryItems.isPublished, true)).orderBy(asc(galleryItems.sortOrder), desc(galleryItems.eventDate)),
        db.select().from(externalLinks).where(eq(externalLinks.isActive, true)).orderBy(asc(externalLinks.sortOrder), asc(externalLinks.title)),
      ]);
      const filtered = mediaType === 'foto' || mediaType === 'infografis'
        ? items.filter((i) => i.mediaType === mediaType)
        : items;
      res.json({ items: filtered, externalLinks: links });
    } catch (error) {
      handleDbError(res, 'GET /api/public/gallery', error);
    }
  });

  app.post('/api/public/upload/complaint-photo', (req, res) => {
    imageUpload.single('file')(req, res, (err: unknown) => {
      if (err) {
        const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto bukti.';
        res.status(400).json({ error: msg });
        return;
      }
      const file = req.file;
      if (!file) { res.status(400).json({ error: 'File gambar belum dipilih.' }); return; }
      res.status(201).json({ url: `/uploads/images/${file.filename}`, filename: file.filename });
    });
  });

  const complaintCreateSchema = z.object({
    reporterName: z.string().trim().min(2).max(120).optional(),
    reporterContact: z.string().trim().max(100).optional(),
    isAnonymous: z.boolean().default(false),
    category: z.enum(['Pelayanan Publik', 'Infrastruktur', 'Trantibum', 'Bantuan Sosial', 'Perizinan', 'Lainnya']).default('Pelayanan Publik'),
    subject: z.string().trim().min(5).max(180),
    message: z.string().trim().min(10).max(3000),
    location: z.string().trim().max(240).default(''),
    attachmentUrl: z.string().trim().max(500).default(''),
  });

  app.post('/api/public/complaints', async (req, res) => {
    try {
      await initDataOnce();
      const parsed = complaintCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Mohon lengkapi subjek (min. 5 karakter) dan uraian laporan (min. 10 karakter).' });
        return;
      }
      const d = parsed.data;
      if (d.attachmentUrl && !isSafeUrlOrUpload(d.attachmentUrl)) {
        res.status(400).json({ error: 'URL lampiran tidak valid.' });
        return;
      }
      const year = new Date().getFullYear();
      const existing = await db.select({ id: citizenComplaints.id }).from(citizenComplaints).orderBy(desc(citizenComplaints.id)).limit(1);
      const nextNum = (existing[0]?.id ?? 0) + 1;
      const ticketCode = `ADU-${year}-${String(nextNum).padStart(4, '0')}`;
      const [created] = await db
        .insert(citizenComplaints)
        .values({
          ticketCode,
          reporterName: d.isAnonymous ? 'Anonim' : (d.reporterName?.trim() || 'Warga'),
          reporterContact: d.isAnonymous ? '-' : (d.reporterContact?.trim() || '-'),
          isAnonymous: d.isAnonymous,
          category: d.category,
          subject: d.subject,
          message: d.message,
          location: d.location,
          attachmentUrl: d.attachmentUrl,
          status: 'Baru',
          assignedUnit: 'Pengelola Pengaduan Kecamatan',
          responseNote: '',
          sp4nTicketNo: '',
        })
        .returning();
      res.status(201).json({
        ticketCode: created.ticketCode,
        status: created.status,
        createdAt: created.createdAt,
        message: 'Laporan berhasil dikirim. Simpan kode tiket untuk melacak tindak lanjut.',
      });
    } catch (error) {
      handleDbError(res, 'POST /api/public/complaints', error);
    }
  });

  app.get('/api/public/complaints/track/:ticketCode', async (req, res) => {
    try {
      await initDataOnce();
      const code = String(req.params.ticketCode ?? '').trim().toUpperCase();
      if (!code || code.length < 5) { res.status(400).json({ error: 'Masukkan kode tiket yang valid.' }); return; }
      const [row] = await db.select().from(citizenComplaints).where(eq(citizenComplaints.ticketCode, code)).limit(1);
      if (!row) { res.status(404).json({ error: 'Kode tiket tidak ditemukan. Periksa kembali penulisan kode.' }); return; }
      res.json({
        complaint: {
          ticketCode: row.ticketCode,
          reporterLabel: row.isAnonymous ? 'Anonim (Dirahasiakan)' : row.reporterName,
          category: row.category,
          subject: row.subject,
          location: row.location,
          status: row.status,
          assignedUnit: row.assignedUnit,
          responseNote: row.responseNote,
          sp4nTicketNo: row.sp4nTicketNo,
          respondedAt: row.respondedAt,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
        },
      });
    } catch (error) {
      handleDbError(res, 'GET /api/public/complaints/track/:ticketCode', error);
    }
  });

  // ---------- ADMIN CMS: 1. AGENDA CAMAT ----------
  const agendaSchema = z.object({
    title: z.string().trim().min(3).max(200),
    category: z.enum(['Rapat Koordinasi', 'Kunjungan Kerja', 'Sosialisasi', 'Upacara', 'Lainnya']).default('Rapat Koordinasi'),
    eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().trim().max(10).default('09:00'),
    endTime: z.string().trim().max(10).default('11:30'),
    location: z.string().trim().min(2).max(200),
    picUnit: z.string().trim().max(120).default('Sekretariat Kecamatan'),
    description: z.string().trim().max(1200).default(''),
    status: z.enum(['Terjadwal', 'Berlangsung', 'Selesai', 'Dibatalkan']).default('Terjadwal'),
    isPublished: z.boolean().default(true),
  });

  app.get('/api/admin/agendas', requireAuth, async (_req, res) => {
    try {
      await initDataOnce();
      const rows = await db.select().from(districtAgendas).orderBy(desc(districtAgendas.eventDate), asc(districtAgendas.startTime));
      res.json({ agendas: rows });
    } catch (error) {
      handleDbError(res, 'GET /api/admin/agendas', error);
    }
  });

  app.post('/api/admin/agendas', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const parsed = agendaSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Input agenda tidak valid.' }); return; }
      const [created] = await db.insert(districtAgendas).values(parsed.data).returning();
      res.status(201).json({ agenda: created, message: 'Agenda Camat berhasil ditambahkan.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/agendas', error);
    }
  });

  app.put('/api/admin/agendas/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const parsed = agendaSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Input agenda tidak valid.' }); return; }
      const [updated] = await db.update(districtAgendas).set({ ...parsed.data, updatedAt: new Date() }).where(eq(districtAgendas.id, Number(req.params.id))).returning();
      if (!updated) { res.status(404).json({ error: 'Agenda tidak ditemukan.' }); return; }
      res.json({ agenda: updated, message: 'Agenda Camat diperbarui.' });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/agendas/:id', error);
    }
  });

  app.delete('/api/admin/agendas/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req, res) => {
    try {
      await db.delete(districtAgendas).where(eq(districtAgendas.id, Number(req.params.id)));
      res.json({ message: 'Agenda berhasil dihapus.' });
    } catch (error) {
      handleDbError(res, 'DELETE /api/admin/agendas/:id', error);
    }
  });

  // ---------- ADMIN CMS: 2. PRODUK HUKUM & DOKUMEN PUBLIK ----------
  const publicDocSchema = z.object({
    category: z.enum(['Renstra', 'Renja', 'LKJIP', 'SOP Pelayanan', 'Maklumat Pelayanan', 'Produk Hukum']).default('Renstra'),
    docNumber: z.string().trim().max(100).default('-'),
    title: z.string().trim().min(3).max(240),
    fiscalYear: z.number().int().min(2000).max(2050).default(2026),
    description: z.string().trim().max(1500).default(''),
    fileUrl: z.string().trim().min(1).max(600),
    fileName: z.string().trim().max(240).default('dokumen.pdf'),
    fileSize: z.number().int().min(0).default(0),
    mimeType: z.string().trim().max(120).default('application/pdf'),
    sourceType: z.enum(['upload', 'external']).default('upload'),
    isPublished: z.boolean().default(true),
    publishedAt: z.string().max(20).default(() => new Date().toISOString().slice(0, 10)),
  });

  app.get('/api/admin/public-documents', requireAuth, async (_req, res) => {
    try {
      await initDataOnce();
      const rows = await db.select().from(publicDocuments).orderBy(desc(publicDocuments.fiscalYear), desc(publicDocuments.publishedAt), desc(publicDocuments.id));
      res.json({ documents: rows });
    } catch (error) {
      handleDbError(res, 'GET /api/admin/public-documents', error);
    }
  });

  app.post('/api/admin/public-documents', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const parsed = publicDocSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Input dokumen publik tidak valid.' }); return; }
      if (!isSafeUrlOrUpload(parsed.data.fileUrl)) { res.status(400).json({ error: 'URL berkas dokumen tidak valid (hanya http/https atau unggahan server).' }); return; }
      const [created] = await db.insert(publicDocuments).values(parsed.data).returning();
      res.status(201).json({ document: created, message: 'Dokumen publik berhasil dipublikasikan.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/public-documents', error);
    }
  });

  app.put('/api/admin/public-documents/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const parsed = publicDocSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Input dokumen publik tidak valid.' }); return; }
      if (!isSafeUrlOrUpload(parsed.data.fileUrl)) { res.status(400).json({ error: 'URL berkas dokumen tidak valid.' }); return; }
      const [updated] = await db.update(publicDocuments).set({ ...parsed.data, updatedAt: new Date() }).where(eq(publicDocuments.id, Number(req.params.id))).returning();
      if (!updated) { res.status(404).json({ error: 'Dokumen tidak ditemukan.' }); return; }
      res.json({ document: updated, message: 'Dokumen publik berhasil diperbarui.' });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/public-documents/:id', error);
    }
  });

  app.delete('/api/admin/public-documents/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req, res) => {
    try {
      await db.delete(publicDocuments).where(eq(publicDocuments.id, Number(req.params.id)));
      res.json({ message: 'Dokumen publik berhasil dihapus.' });
    } catch (error) {
      handleDbError(res, 'DELETE /api/admin/public-documents/:id', error);
    }
  });

  // ---------- ADMIN CMS: 3. KANAL PENGADUAN & ASPIRASI ----------
  const complaintUpdateSchema = z.object({
    status: z.enum(['Baru', 'Diverifikasi', 'Diproses', 'Dialihkan ke SP4N-LAPOR!', 'Selesai', 'Ditolak']),
    assignedUnit: z.string().trim().max(160).default('Pengelola Pengaduan Kecamatan'),
    responseNote: z.string().trim().max(2500).default(''),
    sp4nTicketNo: z.string().trim().max(100).default(''),
  });

  app.get('/api/admin/complaints', requireAuth, async (_req, res) => {
    try {
      await initDataOnce();
      const rows = await db.select().from(citizenComplaints).orderBy(desc(citizenComplaints.createdAt));
      res.json({ complaints: rows });
    } catch (error) {
      handleDbError(res, 'GET /api/admin/complaints', error);
    }
  });

  app.patch('/api/admin/complaints/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const parsed = complaintUpdateSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Input tindak lanjut tidak valid.' }); return; }
      const d = parsed.data;
      const [updated] = await db
        .update(citizenComplaints)
        .set({
          status: d.status,
          assignedUnit: d.assignedUnit,
          responseNote: d.responseNote,
          sp4nTicketNo: d.sp4nTicketNo,
          respondedAt: d.responseNote || d.status !== 'Baru' ? new Date() : null,
          updatedAt: new Date(),
        })
        .where(eq(citizenComplaints.id, Number(req.params.id)))
        .returning();
      if (!updated) { res.status(404).json({ error: 'Laporan tidak ditemukan.' }); return; }
      res.json({ complaint: updated, message: 'Status tindak lanjut laporan diperbarui.' });
    } catch (error) {
      handleDbError(res, 'PATCH /api/admin/complaints/:id', error);
    }
  });

  app.delete('/api/admin/complaints/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req, res) => {
    try {
      await db.delete(citizenComplaints).where(eq(citizenComplaints.id, Number(req.params.id)));
      res.json({ message: 'Laporan pengaduan dihapus.' });
    } catch (error) {
      handleDbError(res, 'DELETE /api/admin/complaints/:id', error);
    }
  });

  // ---------- ADMIN CMS: 4. GALERI, INFOGRAFIS & TAUTAN EKSTERNAL ----------
  const gallerySchema = z.object({
    mediaType: z.enum(['foto', 'infografis']).default('foto'),
    title: z.string().trim().min(3).max(200),
    album: z.string().trim().max(120).default('Kegiatan Kecamatan'),
    description: z.string().trim().max(1000).default(''),
    imageUrl: z.string().trim().min(1).max(600),
    eventDate: z.string().max(20).default(() => new Date().toISOString().slice(0, 10)),
    sortOrder: z.number().int().min(0).max(9999).default(0),
    isPublished: z.boolean().default(true),
  });

  app.get('/api/admin/gallery', requireAuth, async (_req, res) => {
    try {
      await initDataOnce();
      const rows = await db.select().from(galleryItems).orderBy(asc(galleryItems.sortOrder), desc(galleryItems.eventDate));
      res.json({ items: rows });
    } catch (error) {
      handleDbError(res, 'GET /api/admin/gallery', error);
    }
  });

  app.post('/api/admin/gallery', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const parsed = gallerySchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Input galeri/infografis tidak valid.' }); return; }
      if (!isSafeUrlOrUpload(parsed.data.imageUrl)) { res.status(400).json({ error: 'URL gambar tidak valid.' }); return; }
      const [created] = await db.insert(galleryItems).values(parsed.data).returning();
      res.status(201).json({ item: created, message: 'Media berhasil ditambahkan ke galeri.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/gallery', error);
    }
  });

  app.put('/api/admin/gallery/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const parsed = gallerySchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Input galeri/infografis tidak valid.' }); return; }
      if (!isSafeUrlOrUpload(parsed.data.imageUrl)) { res.status(400).json({ error: 'URL gambar tidak valid.' }); return; }
      const [updated] = await db.update(galleryItems).set({ ...parsed.data, updatedAt: new Date() }).where(eq(galleryItems.id, Number(req.params.id))).returning();
      if (!updated) { res.status(404).json({ error: 'Item galeri tidak ditemukan.' }); return; }
      res.json({ item: updated, message: 'Media galeri diperbarui.' });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/gallery/:id', error);
    }
  });

  app.delete('/api/admin/gallery/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req, res) => {
    try {
      await db.delete(galleryItems).where(eq(galleryItems.id, Number(req.params.id)));
      res.json({ message: 'Item galeri berhasil dihapus.' });
    } catch (error) {
      handleDbError(res, 'DELETE /api/admin/gallery/:id', error);
    }
  });

  const externalLinkSchema = z.object({
    title: z.string().trim().min(3).max(160),
    category: z.enum(['Pemerintah Kabupaten', 'Layanan Digital', 'Kanal Pengaduan', 'Transparansi', 'Provinsi & Nasional']).default('Pemerintah Kabupaten'),
    url: z.string().trim().min(8).max(400),
    description: z.string().trim().max(400).default(''),
    sortOrder: z.number().int().min(0).max(9999).default(0),
    isActive: z.boolean().default(true),
  });

  app.get('/api/admin/external-links', requireAuth, async (_req, res) => {
    try {
      await initDataOnce();
      const rows = await db.select().from(externalLinks).orderBy(asc(externalLinks.sortOrder), asc(externalLinks.title));
      res.json({ links: rows });
    } catch (error) {
      handleDbError(res, 'GET /api/admin/external-links', error);
    }
  });

  app.post('/api/admin/external-links', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const parsed = externalLinkSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Input tautan layanan tidak valid.' }); return; }
      if (!/^https?:\/\//i.test(parsed.data.url)) { res.status(400).json({ error: 'URL harus diawali https:// atau http://' }); return; }
      const [created] = await db.insert(externalLinks).values(parsed.data).returning();
      res.status(201).json({ link: created, message: 'Tautan layanan eksternal ditambahkan.' });
    } catch (error) {
      handleDbError(res, 'POST /api/admin/external-links', error);
    }
  });

  app.put('/api/admin/external-links/:id', requireAuth, requireRole(['super_admin', 'verifikator', 'operator']), async (req, res) => {
    try {
      const parsed = externalLinkSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Input tautan layanan tidak valid.' }); return; }
      if (!/^https?:\/\//i.test(parsed.data.url)) { res.status(400).json({ error: 'URL harus diawali https:// atau http://' }); return; }
      const [updated] = await db.update(externalLinks).set({ ...parsed.data, updatedAt: new Date() }).where(eq(externalLinks.id, Number(req.params.id))).returning();
      if (!updated) { res.status(404).json({ error: 'Tautan tidak ditemukan.' }); return; }
      res.json({ link: updated, message: 'Tautan layanan eksternal diperbarui.' });
    } catch (error) {
      handleDbError(res, 'PUT /api/admin/external-links/:id', error);
    }
  });

  app.delete('/api/admin/external-links/:id', requireAuth, requireRole(['super_admin', 'verifikator']), async (req, res) => {
    try {
      await db.delete(externalLinks).where(eq(externalLinks.id, Number(req.params.id)));
      res.json({ message: 'Tautan layanan eksternal dihapus.' });
    } catch (error) {
      handleDbError(res, 'DELETE /api/admin/external-links/:id', error);
    }
  });

  // Server-side OpenGraph tags for social share crawlers (WhatsApp, Facebook, X)
  app.get('/berita/:slug', async (req, res, next) => {
    try {
      await initDataOnce();
      const slug = String(req.params.slug ?? '').trim();
      const [article] = await db
        .select()
        .from(newsItems)
        .where(eq(newsItems.slug, slug))
        .limit(1);

      const templatePath = vite
        ? path.resolve(__dirname, 'index.html')
        : path.resolve(__dirname, 'dist', 'index.html');
      let html = fs.readFileSync(templatePath, 'utf-8');
      if (vite) {
        html = await vite.transformIndexHtml(req.originalUrl, html);
      }
      if (article && article.isPublished) {
        html = injectNewsOgTags(html, req, article);
      }
      res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
    } catch (err) {
      next(err);
    }
  });

  if (vite) {
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Portal Kecamatan server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
