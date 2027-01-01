import React, { useMemo, useState } from 'react';
import { Users, Download, BarChart3 } from 'lucide-react';
import type {
  LabelValueItem,
  PopulationDemographic,
  PopulationRecap,
  PyramidBucket,
  Village,
} from '../../shared/types';
import { exportToCsv, formatNumber, formatPercent } from '../../shared/format';

interface Demographics3DModuleProps {
  villages: Village[];
  population: PopulationRecap[];
  demographics: PopulationDemographic[];
}

const PALETTE_3D = [
  { front: '#0F294A', top: '#1E4A7D', side: '#08182C' },
  { front: '#059669', top: '#34D399', side: '#046144' },
  { front: '#2563EB', top: '#60A5FA', side: '#1D4ED8' },
  { front: '#D97706', top: '#FBBF24', side: '#9A5404' },
  { front: '#0D9488', top: '#2DD4BF', side: '#0B635C' },
  { front: '#4F46E5', top: '#818CF8', side: '#3730A3' },
  { front: '#64748B', top: '#94A3B8', side: '#475569' },
];

function mergeLabelValues(lists: LabelValueItem[][]): LabelValueItem[] {
  const map = new Map<string, number>();
  lists.forEach((list) => {
    list.forEach((item) => {
      map.set(item.label, (map.get(item.label) ?? 0) + Number(item.value || 0));
    });
  });
  return Array.from(map.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

function mergePyramids(lists: PyramidBucket[][]): PyramidBucket[] {
  const order: string[] = [];
  const map = new Map<string, { male: number; female: number }>();
  lists.forEach((list) => {
    list.forEach((b) => {
      if (!map.has(b.ageGroup)) {
        order.push(b.ageGroup);
        map.set(b.ageGroup, { male: 0, female: 0 });
      }
      const cur = map.get(b.ageGroup)!;
      cur.male += Number(b.male || 0);
      cur.female += Number(b.female || 0);
    });
  });
  return order.map((ageGroup) => ({ ageGroup, ...map.get(ageGroup)! }));
}

const Bar3DChart: React.FC<{ title: string; subtitle: string; items: LabelValueItem[]; height?: number }> = ({
  title,
  subtitle,
  items,
  height = 260,
}) => {
  const total = items.reduce((s, i) => s + i.value, 0);
  const maxVal = Math.max(1, ...items.map((i) => i.value));
  const width = 560;
  const padLeft = 48;
  const padRight = 24;
  const padTop = 34;
  const padBottom = 64;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;
  const slotW = items.length > 0 ? chartW / items.length : chartW;
  const barW = Math.min(46, slotW * 0.56);
  const depthX = 10;
  const depthY = 8;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-[#0F294A]">{title}</h3>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto min-w-[360px]">
          <defs>
            {PALETTE_3D.map((c, idx) => (
              <linearGradient key={idx} id={`barGrad3d-${title.replace(/\W/g, '')}-${idx}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={c.top} />
                <stop offset="55%" stopColor={c.front} />
                <stop offset="100%" stopColor={c.side} />
              </linearGradient>
            ))}
          </defs>

          {/* Subtle 3D Gridlines & Floor Plane */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padTop + chartH * (1 - t);
            return (
              <g key={t}>
                <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="#E2E8F0" strokeDasharray={t === 0 ? '' : '3 3'} />
                <text x={padLeft - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#64748B" fontFamily="JetBrains Mono, monospace">
                  {formatNumber(Math.round(maxVal * t))}
                </text>
              </g>
            );
          })}
          <polygon
            points={`${padLeft},${padTop + chartH} ${padLeft + depthX},${padTop + chartH - depthY} ${width - padRight + depthX},${padTop + chartH - depthY} ${width - padRight},${padTop + chartH}`}
            fill="#F1F5F9"
          />

          {/* 3D Extruded Bars */}
          {items.map((item, idx) => {
            const c = PALETTE_3D[idx % PALETTE_3D.length];
            const barH = Math.max(4, (item.value / maxVal) * chartH);
            const x = padLeft + idx * slotW + (slotW - barW) / 2;
            const y = padTop + chartH - barH;
            const shortLabel = item.label.length > 13 ? `${item.label.slice(0, 12)}…` : item.label;

            return (
              <g key={item.label}>
                {/* Floor drop shadow */}
                <ellipse cx={x + barW / 2 + 4} cy={padTop + chartH + 2} rx={barW * 0.52} ry={3.5} fill="rgba(15,41,74,0.12)" />
                {/* Right side face */}
                <polygon
                  points={`${x + barW},${y} ${x + barW + depthX},${y - depthY} ${x + barW + depthX},${padTop + chartH - depthY} ${x + barW},${padTop + chartH}`}
                  fill={c.side}
                />
                {/* Top face */}
                <polygon
                  points={`${x},${y} ${x + depthX},${y - depthY} ${x + barW + depthX},${y - depthY} ${x + barW},${y}`}
                  fill={c.top}
                />
                {/* Front face */}
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx={1.5}
                  fill={`url(#barGrad3d-${title.replace(/\W/g, '')}-${idx % PALETTE_3D.length})`}
                />
                {/* Specular bevel line */}
                <line x1={x + 1.5} y1={y + 1.5} x2={x + barW - 1.5} y2={y + 1.5} stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" />
                {/* Value Label */}
                <text x={x + barW / 2 + 4} y={y - depthY - 5} textAnchor="middle" fontSize="10" fontWeight="700" fill="#0F294A" fontFamily="JetBrains Mono, monospace">
                  {formatNumber(item.value)}
                </text>
                {/* Axis Label */}
                <text
                  x={x + barW / 2}
                  y={padTop + chartH + 18}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#334155"
                  fontWeight="500"
                >
                  {shortLabel}
                </text>
                <text
                  x={x + barW / 2}
                  y={padTop + chartH + 31}
                  textAnchor="middle"
                  fontSize="9"
                  fill="#64748B"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {formatPercent(item.value, total)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

const Pie3DChart: React.FC<{ title: string; subtitle: string; items: LabelValueItem[] }> = ({
  title,
  subtitle,
  items,
}) => {
  const total = Math.max(1, items.reduce((s, i) => s + i.value, 0));
  const cx = 150;
  const cy = 92;
  const rx = 104;
  const ry = 54;
  const depth = 24;

  const slices = useMemo(() => {
    let angle = -Math.PI / 2;
    return items.map((item, idx) => {
      const ratio = item.value / total;
      const start = angle;
      const end = angle + ratio * Math.PI * 2;
      angle = end;
      return { ...item, start, end, ratio, color: PALETTE_3D[idx % PALETTE_3D.length] };
    });
  }, [items, total]);

  const arcPoint = (a: number, offsetY = 0) => ({
    x: cx + rx * Math.cos(a),
    y: cy + ry * Math.sin(a) + offsetY,
  });

  const makeTopSlice = (start: number, end: number) => {
    if (end - start >= Math.PI * 1.999) {
      return `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
    }
    const p1 = arcPoint(start);
    const p2 = arcPoint(end);
    const large = end - start > Math.PI ? 1 : 0;
    return `M ${cx} ${cy} L ${p1.x} ${p1.y} A ${rx} ${ry} 0 ${large} 1 ${p2.x} ${p2.y} Z`;
  };

  const makeWallSlice = (start: number, end: number) => {
    // Only extrude visible front half (0..PI)
    const clampStart = Math.max(0, start);
    const clampEnd = Math.min(Math.PI, end);
    if (clampEnd <= clampStart) return '';
    const p1 = arcPoint(clampStart, 0);
    const p2 = arcPoint(clampEnd, 0);
    const p3 = arcPoint(clampEnd, depth);
    const p4 = arcPoint(clampStart, depth);
    return `M ${p1.x} ${p1.y} A ${rx} ${ry} 0 0 1 ${p2.x} ${p2.y} L ${p3.x} ${p3.y} A ${rx} ${ry} 0 0 0 ${p4.x} ${p4.y} Z`;
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
      <div className="mb-2">
        <h3 className="text-sm font-semibold text-[#0F294A]">{title}</h3>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center flex-1">
        <div className="sm:col-span-6">
          <svg viewBox="0 0 300 186" className="w-full h-auto max-w-[280px] mx-auto">
            {/* Soft elliptical shadow */}
            <ellipse cx={cx} cy={cy + depth + 8} rx={rx * 1.02} ry={ry * 0.85} fill="rgba(15,41,74,0.12)" />
            {/* 3D Side walls */}
            {slices.map((s) => {
              const segA = s.start < 0 ? s.start + Math.PI * 2 : s.start;
              const segB = s.end < 0 ? s.end + Math.PI * 2 : s.end;
              const wall1 = makeWallSlice(s.start, s.end);
              const wall2 = s.start < 0 && segB > 0 ? makeWallSlice(segA, Math.min(Math.PI, segB)) : '';
              return (
                <g key={`wall-${s.label}`}>
                  {wall1 && <path d={wall1} fill={s.color.side} />}
                  {wall2 && <path d={wall2} fill={s.color.side} />}
                </g>
              );
            })}
            {/* Full front fallback base rim for visual solidity */}
            <path
              d={`M ${cx - rx} ${cy} A ${rx} ${ry} 0 0 0 ${cx + rx} ${cy} L ${cx + rx} ${cy + depth} A ${rx} ${ry} 0 0 1 ${cx - rx} ${cy + depth} Z`}
              fill="rgba(8,24,44,0.22)"
              pointerEvents="none"
            />
            {/* Top 3D faces */}
            {slices.map((s) => (
              <path
                key={`top-${s.label}`}
                d={makeTopSlice(s.start, s.end)}
                fill={s.color.front}
                stroke="#FFFFFF"
                strokeWidth="1.2"
              />
            ))}
          </svg>
        </div>
        <div className="sm:col-span-6 space-y-2">
          {slices.map((s) => (
            <div key={s.label} className="flex items-center justify-between text-xs gap-2">
              <span className="inline-flex items-center gap-2 text-slate-700 truncate">
                <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: s.color.front }} />
                <span className="truncate">{s.label}</span>
              </span>
              <span className="font-mono text-slate-900 font-semibold tabular-nums shrink-0">
                {formatNumber(s.value)} <span className="text-slate-500 font-normal">({formatPercent(s.value, total)})</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const Demographics3DModule: React.FC<Demographics3DModuleProps> = ({
  villages,
  population,
  demographics,
}) => {
  const [selectedVillageId, setSelectedVillageId] = useState<string>('all');

  const filteredPop = useMemo(() => {
    if (selectedVillageId === 'all') return population;
    return population.filter((p) => String(p.villageId) === selectedVillageId);
  }, [population, selectedVillageId]);

  const filteredDemo = useMemo(() => {
    if (selectedVillageId === 'all') return demographics;
    return demographics.filter((d) => String(d.villageId) === selectedVillageId);
  }, [demographics, selectedVillageId]);

  const totals = useMemo(() => {
    return filteredPop.reduce(
      (acc, p) => ({
        pop: acc.pop + Number(p.totalPopulation || 0),
        hh: acc.hh + Number(p.totalHouseholds || 0),
        male: acc.male + Number(p.maleCount || 0),
        female: acc.female + Number(p.femaleCount || 0),
        a0_14: acc.a0_14 + Number(p.age0To14 || 0),
        a15_24: acc.a15_24 + Number(p.age15To24 || 0),
        a25_44: acc.a25_44 + Number(p.age25To44 || 0),
        a45_64: acc.a45_64 + Number(p.age45To64 || 0),
        a65p: acc.a65p + Number(p.age65Plus || 0),
      }),
      { pop: 0, hh: 0, male: 0, female: 0, a0_14: 0, a15_24: 0, a25_44: 0, a45_64: 0, a65p: 0 },
    );
  }, [filteredPop]);

  const jobs = useMemo(() => mergeLabelValues(filteredDemo.map((d) => d.jobsJson || [])), [filteredDemo]);
  const religions = useMemo(() => mergeLabelValues(filteredDemo.map((d) => d.religionsJson || [])), [filteredDemo]);
  const marital = useMemo(() => mergeLabelValues(filteredDemo.map((d) => d.maritalJson || [])), [filteredDemo]);
  const pyramid = useMemo(() => mergePyramids(filteredDemo.map((d) => d.pyramidJson || [])), [filteredDemo]);

  const genderItems: LabelValueItem[] = [
    { label: 'Laki-laki', value: totals.male },
    { label: 'Perempuan', value: totals.female },
  ];

  const ageCategoryItems: LabelValueItem[] = [
    { label: '0–14 thn (Anak)', value: totals.a0_14 },
    { label: '15–24 thn (Remaja)', value: totals.a15_24 },
    { label: '25–44 thn (Produktif)', value: totals.a25_44 },
    { label: '45–64 thn (Dewasa)', value: totals.a45_64 },
    { label: '65+ thn (Lansia)', value: totals.a65p },
  ];

  const maxPyramidVal = Math.max(1, ...pyramid.map((b) => Math.max(b.male, b.female)));

  const handleExportCsv = () => {
    const label =
      selectedVillageId === 'all'
        ? 'se_kecamatan'
        : villages.find((v) => String(v.id) === selectedVillageId)?.name.toLowerCase() ?? 'desa';
    const rows: (string | number)[][] = [
      ['Ringkasan', 'Total Jiwa', totals.pop],
      ['Ringkasan', 'Total KK', totals.hh],
      ['Kelamin', 'Laki-laki', totals.male],
      ['Kelamin', 'Perempuan', totals.female],
      ...jobs.map((j) => ['Pekerjaan', j.label, j.value]),
      ...religions.map((r) => ['Agama', r.label, r.value]),
      ...marital.map((m) => ['Status Kawin', m.label, m.value]),
      ...ageCategoryItems.map((a) => ['Kategori Usia', a.label, a.value]),
    ];
    exportToCsv(`demografi_penduduk_${label}.csv`, ['Dimensi', 'Kategori', 'Jumlah Jiwa'], rows);
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#0F294A] flex items-center gap-2">
            <BarChart3 className="w-5 h-5" />
            Rekapitulasi Demografi Penduduk (Visual 3D)
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Komposisi penduduk berdasarkan pekerjaan, jenis kelamin, agama, kategori usia, status kawin, dan piramida umur se-kecamatan maupun per desa.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={selectedVillageId}
            onChange={(e) => setSelectedVillageId(e.target.value)}
            className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-[#0F294A]"
          >
            <option value="all">Seluruh Kecamatan ({villages.length} Desa)</option>
            {villages.map((v) => (
              <option key={v.id} value={String(v.id)}>
                {v.statusType} {v.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Ekspor CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Penduduk', val: formatNumber(totals.pop), sub: 'Jiwa terdaftar' },
          { label: 'Kepala Keluarga', val: formatNumber(totals.hh), sub: 'KK terverifikasi' },
          { label: 'Laki-laki', val: formatNumber(totals.male), sub: formatPercent(totals.male, totals.pop) },
          { label: 'Perempuan', val: formatNumber(totals.female), sub: formatPercent(totals.female, totals.pop) },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">{k.label}</div>
            <div className="text-2xl font-bold text-[#0F294A] mt-1 font-mono tabular-nums">{k.val}</div>
            <div className="text-xs text-emerald-700 mt-0.5 tabular-nums">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* 3D Population Pyramid */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-[#0F294A]">Piramida Penduduk 3D (Laki-laki vs Perempuan)</h3>
            <p className="text-xs text-slate-500">Distribusi kelompok umur 10 tahunan dengan proyeksi silinder berlapis</p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-3 rounded-sm bg-[#0F294A]" /> Laki-laki
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-3 rounded-sm bg-[#059669]" /> Perempuan
            </span>
          </div>
        </div>
        <div className="space-y-2.5 max-w-4xl mx-auto">
          {[...pyramid].reverse().map((bucket) => {
            const mPct = (bucket.male / maxPyramidVal) * 100;
            const fPct = (bucket.female / maxPyramidVal) * 100;
            return (
              <div key={bucket.ageGroup} className="grid grid-cols-11 items-center gap-2">
                <div className="col-span-5 flex items-center justify-end gap-2">
                  <span className="text-[11px] font-mono text-slate-600 tabular-nums shrink-0">
                    {formatNumber(bucket.male)}
                  </span>
                  <div className="w-full h-6 flex justify-end items-center">
                    <div
                      className="h-5 rounded-l-sm transition-all duration-300 relative"
                      style={{
                        width: `${Math.max(4, mPct)}%`,
                        background: 'linear-gradient(180deg, #1E4A7D 0%, #0F294A 65%, #08182C 100%)',
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), 0 3px 6px rgba(15,41,74,0.18)',
                      }}
                    />
                  </div>
                </div>
                <div className="col-span-1 text-center text-[11px] font-mono font-semibold text-[#0F294A] tabular-nums">
                  {bucket.ageGroup}
                </div>
                <div className="col-span-5 flex items-center justify-start gap-2">
                  <div className="w-full h-6 flex justify-start items-center">
                    <div
                      className="h-5 rounded-r-sm transition-all duration-300 relative"
                      style={{
                        width: `${Math.max(4, fPct)}%`,
                        background: 'linear-gradient(180deg, #34D399 0%, #059669 65%, #046144 100%)',
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4), 0 3px 6px rgba(5,150,105,0.18)',
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-mono text-slate-600 tabular-nums shrink-0">
                    {formatNumber(bucket.female)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3D Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Bar3DChart
          title="Distribusi Menurut Pekerjaan"
          subtitle="Komposisi mata pencaharian penduduk terdaftar"
          items={jobs}
        />
        <Bar3DChart
          title="Distribusi Menurut Kategori Usia"
          subtitle="Pengelompokan usia anak, remaja, produktif, dewasa, dan lansia"
          items={ageCategoryItems}
        />
        <Pie3DChart
          title="Komposisi Jenis Kelamin"
          subtitle="Perbandingan penduduk laki-laki dan perempuan"
          items={genderItems}
        />
        <Pie3DChart
          title="Komposisi Status Perkawinan"
          subtitle="Status kawin, belum kawin, cerai mati, dan cerai hidup"
          items={marital}
        />
      </div>

      <Bar3DChart
        title="Distribusi Menurut Agama"
        subtitle="Rekapitulasi pemeluk agama di wilayah terpilih"
        items={religions}
        height={240}
      />

      {/* Per-Village Summary Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2 text-sm font-semibold text-[#0F294A]">
          <Users className="w-4 h-4" />
          Rekapitulasi Per Desa ({filteredPop.length} Desa)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide border-b border-slate-200">
                <th className="py-3 px-4">Desa</th>
                <th className="py-3 px-4 text-right">Total Jiwa</th>
                <th className="py-3 px-4 text-right">KK</th>
                <th className="py-3 px-4 text-right">Laki-laki</th>
                <th className="py-3 px-4 text-right">Perempuan</th>
                <th className="py-3 px-4 text-right">Produktif (25–44)</th>
                <th className="py-3 px-4 text-right">Lansia (65+)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums font-mono text-xs">
              {filteredPop.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-sans text-sm font-medium text-slate-900">{p.villageName}</td>
                  <td className="py-2.5 px-4 text-right font-semibold text-[#0F294A]">{formatNumber(p.totalPopulation)}</td>
                  <td className="py-2.5 px-4 text-right text-slate-700">{formatNumber(p.totalHouseholds)}</td>
                  <td className="py-2.5 px-4 text-right text-slate-700">{formatNumber(p.maleCount)}</td>
                  <td className="py-2.5 px-4 text-right text-slate-700">{formatNumber(p.femaleCount)}</td>
                  <td className="py-2.5 px-4 text-right text-slate-700">{formatNumber(p.age25To44)}</td>
                  <td className="py-2.5 px-4 text-right text-slate-700">{formatNumber(p.age65Plus)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
