import type {
  DpaComputedMetrics,
  DpaProgramNode,
  DpaRincianBelanja,
  DpaSubKegiatan,
} from './types.ts';

export type BelanjaMajorGroup =
  | 'Belanja Operasi'
  | 'Belanja Modal'
  | 'Belanja Tidak Terduga'
  | 'Belanja Transfer';

export type BelanjaSubGroup =
  | 'Belanja Pegawai'
  | 'Belanja Barang dan Jasa'
  | 'Belanja Operasi Lainnya'
  | 'Belanja Modal'
  | 'Belanja Tidak Terduga'
  | 'Belanja Transfer';

export function classifyExpenseCode(kodeRekening: string): {
  major: BelanjaMajorGroup;
  sub: BelanjaSubGroup;
} {
  const clean = String(kodeRekening || '').trim();
  if (clean.startsWith('5.1.01')) {
    return { major: 'Belanja Operasi', sub: 'Belanja Pegawai' };
  }
  if (clean.startsWith('5.1.02')) {
    return { major: 'Belanja Operasi', sub: 'Belanja Barang dan Jasa' };
  }
  if (clean.startsWith('5.1')) {
    return { major: 'Belanja Operasi', sub: 'Belanja Operasi Lainnya' };
  }
  if (clean.startsWith('5.2')) {
    return { major: 'Belanja Modal', sub: 'Belanja Modal' };
  }
  if (clean.startsWith('5.3')) {
    return { major: 'Belanja Tidak Terduga', sub: 'Belanja Tidak Terduga' };
  }
  if (clean.startsWith('5.4')) {
    return { major: 'Belanja Transfer', sub: 'Belanja Transfer' };
  }
  return { major: 'Belanja Operasi', sub: 'Belanja Barang dan Jasa' };
}

export function isSppdTravelAccount(kodeRekening: string): boolean {
  return String(kodeRekening || '').trim().startsWith('5.1.02.04.01');
}

export function computeRincianCalculatedPagu(
  koefisienVolume: number,
  hargaSatuan: number,
  ppnPercent = 0,
): number {
  const base = (Number(koefisienVolume) || 0) * (Number(hargaSatuan) || 0);
  const tax = base * ((Number(ppnPercent) || 0) / 100);
  return Math.round(base + tax);
}

export function computeRincianMetrics(
  row: Pick<
    DpaRincianBelanja,
    | 'kodeRekening'
    | 'paguMurni'
    | 'paguPerubahan'
    | 'realisasiTw1'
    | 'realisasiTw2'
    | 'realisasiTw3'
    | 'realisasiTw4'
    | 'rencanaTw1'
    | 'rencanaTw2'
    | 'rencanaTw3'
    | 'rencanaTw4'
  >,
  jenisDpa: string,
): DpaComputedMetrics {
  const paguMurni = Number(row.paguMurni) || 0;
  const paguPerubahan = Number(row.paguPerubahan) || 0;
  const hasChange = jenisDpa === 'DPPA Perubahan' || paguPerubahan > 0;
  const activePagu = hasChange && paguPerubahan > 0 ? paguPerubahan : paguMurni;
  const selisihPagu = paguPerubahan > 0 ? paguPerubahan - paguMurni : 0;

  const totalRealisasi =
    (Number(row.realisasiTw1) || 0) +
    (Number(row.realisasiTw2) || 0) +
    (Number(row.realisasiTw3) || 0) +
    (Number(row.realisasiTw4) || 0);

  const totalRencana =
    (Number(row.rencanaTw1) || 0) +
    (Number(row.rencanaTw2) || 0) +
    (Number(row.rencanaTw3) || 0) +
    (Number(row.rencanaTw4) || 0);

  const sisaAnggaran = activePagu - totalRealisasi;
  const persenSerapan =
    activePagu > 0 ? Number(((totalRealisasi / activePagu) * 100).toFixed(2)) : 0;

  const cls = classifyExpenseCode(row.kodeRekening);
  return {
    activePagu,
    selisihPagu,
    totalRealisasi,
    totalRencana,
    sisaAnggaran,
    persenSerapan,
    belanjaMajorGroup: cls.major,
    belanjaSubGroup: cls.sub,
  };
}

export interface DpaAggregateTotals {
  paguMurni: number;
  paguPerubahan: number;
  activePagu: number;
  selisihPagu: number;
  rencanaTw1: number;
  rencanaTw2: number;
  rencanaTw3: number;
  rencanaTw4: number;
  realisasiTw1: number;
  realisasiTw2: number;
  realisasiTw3: number;
  realisasiTw4: number;
  totalRealisasi: number;
  sisaAnggaran: number;
  persenSerapan: number;
}

export function emptyTotals(): DpaAggregateTotals {
  return {
    paguMurni: 0,
    paguPerubahan: 0,
    activePagu: 0,
    selisihPagu: 0,
    rencanaTw1: 0,
    rencanaTw2: 0,
    rencanaTw3: 0,
    rencanaTw4: 0,
    realisasiTw1: 0,
    realisasiTw2: 0,
    realisasiTw3: 0,
    realisasiTw4: 0,
    totalRealisasi: 0,
    sisaAnggaran: 0,
    persenSerapan: 0,
  };
}

function addItemToTotals(totals: DpaAggregateTotals, item: DpaRincianBelanja, m: DpaComputedMetrics) {
  totals.paguMurni += Number(item.paguMurni) || 0;
  totals.paguPerubahan += Number(item.paguPerubahan) || 0;
  totals.activePagu += m.activePagu;
  totals.selisihPagu += m.selisihPagu;
  totals.rencanaTw1 += Number(item.rencanaTw1) || 0;
  totals.rencanaTw2 += Number(item.rencanaTw2) || 0;
  totals.rencanaTw3 += Number(item.rencanaTw3) || 0;
  totals.rencanaTw4 += Number(item.rencanaTw4) || 0;
  totals.realisasiTw1 += Number(item.realisasiTw1) || 0;
  totals.realisasiTw2 += Number(item.realisasiTw2) || 0;
  totals.realisasiTw3 += Number(item.realisasiTw3) || 0;
  totals.realisasiTw4 += Number(item.realisasiTw4) || 0;
  totals.totalRealisasi += m.totalRealisasi;
  totals.sisaAnggaran = totals.activePagu - totals.totalRealisasi;
  totals.persenSerapan =
    totals.activePagu > 0
      ? Number(((totals.totalRealisasi / totals.activePagu) * 100).toFixed(2))
      : 0;
}

export function buildDpaHierarchy(
  jenisDpa: string,
  subKegiatans: DpaSubKegiatan[],
  rincianItems: DpaRincianBelanja[],
): {
  programs: DpaProgramNode[];
  grandTotals: DpaAggregateTotals;
  byExpenseGroup: { name: string; major: string; pagu: number; realisasi: number }[];
  byProgramSummary: { kode: string; nama: string; pagu: number; realisasi: number; sisa: number; persen: number }[];
} {
  const rincianBySub = new Map<number, DpaRincianBelanja[]>();
  for (const r of rincianItems) {
    const arr = rincianBySub.get(r.subKegiatanId) ?? [];
    arr.push(r);
    rincianBySub.set(r.subKegiatanId, arr);
  }

  const progMap = new Map<string, DpaProgramNode>();
  const grandTotals = emptyTotals();
  const groupTotals = new Map<string, { major: string; pagu: number; realisasi: number }>();

  for (const sub of subKegiatans) {
    let prog = progMap.get(sub.kodeProgram);
    if (!prog) {
      prog = {
        kodeProgram: sub.kodeProgram,
        namaProgram: sub.namaProgram,
        totals: emptyTotals(),
        kegiatans: [],
      };
      progMap.set(sub.kodeProgram, prog);
    }

    let keg = prog.kegiatans.find((k) => k.kodeKegiatan === sub.kodeKegiatan);
    if (!keg) {
      keg = {
        kodeKegiatan: sub.kodeKegiatan,
        namaKegiatan: sub.namaKegiatan,
        totals: emptyTotals(),
        subKegiatans: [],
      };
      prog.kegiatans.push(keg);
    }

    const subTotals = emptyTotals();
    const rawRincian = rincianBySub.get(sub.id) ?? [];
    const enrichedRincian = rawRincian.map((item) => {
      const metrics = computeRincianMetrics(item, jenisDpa);
      addItemToTotals(subTotals, item, metrics);
      addItemToTotals(keg!.totals, item, metrics);
      addItemToTotals(prog!.totals, item, metrics);
      addItemToTotals(grandTotals, item, metrics);

      const curGroup = groupTotals.get(metrics.belanjaSubGroup) ?? {
        major: metrics.belanjaMajorGroup,
        pagu: 0,
        realisasi: 0,
      };
      curGroup.pagu += metrics.activePagu;
      curGroup.realisasi += metrics.totalRealisasi;
      groupTotals.set(metrics.belanjaSubGroup, curGroup);

      return { ...item, metrics };
    });

    keg.subKegiatans.push({
      ...sub,
      totals: subTotals,
      rincian: enrichedRincian,
    });
  }

  const programs = Array.from(progMap.values()).sort((a, b) =>
    a.kodeProgram.localeCompare(b.kodeProgram),
  );
  for (const p of programs) {
    p.kegiatans.sort((a, b) => a.kodeKegiatan.localeCompare(b.kodeKegiatan));
    for (const k of p.kegiatans) {
      k.subKegiatans.sort((a, b) => a.kodeSubKegiatan.localeCompare(b.kodeSubKegiatan));
    }
  }

  const byExpenseGroup = Array.from(groupTotals.entries()).map(([name, vals]) => ({
    name,
    major: vals.major,
    pagu: vals.pagu,
    realisasi: vals.realisasi,
  }));

  const byProgramSummary = programs.map((p) => ({
    kode: p.kodeProgram,
    nama: p.namaProgram,
    pagu: p.totals.activePagu,
    realisasi: p.totals.totalRealisasi,
    sisa: p.totals.sisaAnggaran,
    persen: p.totals.persenSerapan,
  }));

  return { programs, grandTotals, byExpenseGroup, byProgramSummary };
}

export function sanitizeSpreadsheetCell(value: string | number | null | undefined): string | number {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}
