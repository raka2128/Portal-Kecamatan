import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  Download,
  FileBarChart2,
  HeartPulse,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { HealthCadre, PkkMember, Village, VillageStaff } from '../../shared/types';
import { calculateAge, calculateTenure } from '../../shared/format';
import { authFetch } from '../../lib/api';
import {
  downloadSdmTemplate,
  exportRowsToExcel,
  parseSdmImportRows,
} from '../../lib/excelTemplates';
import { SpreadsheetImportModal } from './SpreadsheetImportModal';

export type SdmSubTab = 'perangkat' | 'pkk' | 'kader';

interface SdmDesaModuleProps {
  subTab: SdmSubTab;
  onSubTabChange: (tab: SdmSubTab) => void;
  villages: Village[];
  staff: VillageStaff[];
  pkkMembers: PkkMember[];
  healthCadres: HealthCadre[];
  canDelete: boolean;
  onRefresh: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const POKJA_OPTIONS = ['Pengurus Inti', 'Pokja I', 'Pokja II', 'Pokja III', 'Pokja IV'];
const CADRE_TYPES = ['Kader Posyandu', 'KPM Stunting', 'Kader KB', 'Kader Lansia', 'Jumantik'];
const EDU_OPTIONS = ['SD', 'SMP', 'SMA/SMK', 'D3', 'S1', 'S2/S3'];

export const SdmDesaModule: React.FC<SdmDesaModuleProps> = ({
  subTab,
  onSubTabChange,
  villages,
  staff,
  pkkMembers,
  healthCadres,
  canDelete,
  onRefresh,
  onNotify,
}) => {
  const [villageFilter, setVillageFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [showRecap, setShowRecap] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);

  const [form, setForm] = useState({
    villageId: villages[0]?.id ?? 0,
    fullName: '',
    position: '',
    pokja: 'Pengurus Inti',
    cadreType: 'Kader Posyandu',
    posyanduName: '',
    skNumber: '',
    appointedDate: '2022-01-10',
    birthDate: '1988-05-15',
    education: 'SMA/SMK',
    phone: '',
    isActive: true,
  });

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((r) => {
      if (villageFilter !== 'all' && String(r.villageId) !== villageFilter) return false;
      if (!q) return true;
      return `${r.fullName} ${r.position} ${r.villageName ?? ''}`.toLowerCase().includes(q);
    });
  }, [staff, villageFilter, search]);

  const filteredPkk = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pkkMembers.filter((r) => {
      if (villageFilter !== 'all' && String(r.villageId) !== villageFilter) return false;
      if (!q) return true;
      return `${r.fullName} ${r.position} ${r.pokja} ${r.villageName ?? ''}`.toLowerCase().includes(q);
    });
  }, [pkkMembers, villageFilter, search]);

  const filteredCadres = useMemo(() => {
    const q = search.trim().toLowerCase();
    return healthCadres.filter((r) => {
      if (villageFilter !== 'all' && String(r.villageId) !== villageFilter) return false;
      if (!q) return true;
      return `${r.fullName} ${r.cadreType} ${r.posyanduName} ${r.villageName ?? ''}`.toLowerCase().includes(q);
    });
  }, [healthCadres, villageFilter, search]);

  const chartData = useMemo(() => {
    return villages.map((v) => ({
      name: v.name,
      Perangkat: staff.filter((s) => s.villageId === v.id).length,
      PKK: pkkMembers.filter((p) => p.villageId === v.id).length,
      'Kader Kesehatan': healthCadres.filter((c) => c.villageId === v.id).length,
    }));
  }, [villages, staff, pkkMembers, healthCadres]);

  const subTotals = useMemo(() => {
    const vMatch = (vid: number) => villageFilter === 'all' || String(vid) === villageFilter;
    const pCount = staff.filter((x) => vMatch(x.villageId)).length;
    const kCount = pkkMembers.filter((x) => vMatch(x.villageId)).length;
    const cCount = healthCadres.filter((x) => vMatch(x.villageId)).length;
    return { pCount, kCount, cCount, total: pCount + kCount + cCount };
  }, [staff, pkkMembers, healthCadres, villageFilter]);

  const openCreate = () => {
    setEditId(null);
    setForm({
      villageId: villageFilter !== 'all' ? Number(villageFilter) : (villages[0]?.id ?? 0),
      fullName: '',
      position: subTab === 'pkk' ? 'Anggota Pokja I' : 'Staf Desa',
      pokja: 'Pengurus Inti',
      cadreType: 'Kader Posyandu',
      posyanduName: '',
      skNumber: '',
      appointedDate: '2023-01-10',
      birthDate: '1990-01-10',
      education: 'SMA/SMK',
      phone: '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEditStaff = (row: VillageStaff) => {
    setEditId(row.id);
    setForm({
      ...form,
      villageId: row.villageId,
      fullName: row.fullName,
      position: row.position,
      appointedDate: row.appointedDate,
      birthDate: row.birthDate,
      education: row.education,
      phone: row.phone,
      isActive: row.isActive,
    });
    setModalOpen(true);
  };

  const openEditPkk = (row: PkkMember) => {
    setEditId(row.id);
    setForm({
      ...form,
      villageId: row.villageId,
      fullName: row.fullName,
      position: row.position,
      pokja: row.pokja,
      appointedDate: row.appointedDate,
      birthDate: row.birthDate,
      education: row.education,
      phone: row.phone,
      isActive: row.isActive,
    });
    setModalOpen(true);
  };

  const openEditCadre = (row: HealthCadre) => {
    setEditId(row.id);
    setForm({
      ...form,
      villageId: row.villageId,
      fullName: row.fullName,
      cadreType: row.cadreType,
      posyanduName: row.posyanduName,
      skNumber: row.skNumber,
      appointedDate: row.appointedDate,
      birthDate: row.birthDate,
      education: row.education,
      phone: row.phone,
      isActive: row.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const endpointBase =
        subTab === 'perangkat'
          ? '/api/admin/staff'
          : subTab === 'pkk'
            ? '/api/admin/pkk'
            : '/api/admin/health-cadres';

      const payload =
        subTab === 'perangkat'
          ? {
              villageId: Number(form.villageId),
              fullName: form.fullName,
              position: form.position,
              appointedDate: form.appointedDate,
              birthDate: form.birthDate,
              education: form.education,
              phone: form.phone || '-',
              isActive: form.isActive,
            }
          : subTab === 'pkk'
            ? {
                villageId: Number(form.villageId),
                fullName: form.fullName,
                position: form.position,
                pokja: form.pokja,
                appointedDate: form.appointedDate,
                birthDate: form.birthDate,
                education: form.education,
                phone: form.phone || '-',
                isActive: form.isActive,
              }
            : {
                villageId: Number(form.villageId),
                fullName: form.fullName,
                cadreType: form.cadreType,
                posyanduName: form.posyanduName || '-',
                skNumber: form.skNumber || '-',
                appointedDate: form.appointedDate,
                birthDate: form.birthDate,
                education: form.education,
                phone: form.phone || '-',
                isActive: form.isActive,
              };

      await authFetch(editId ? `${endpointBase}/${editId}` : endpointBase, {
        method: editId ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });

      onNotify('success', editId ? 'Data SDM desa diperbarui.' : 'Data SDM desa berhasil ditambahkan.');
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan data.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    const endpointBase =
      subTab === 'perangkat'
        ? '/api/admin/staff'
        : subTab === 'pkk'
          ? '/api/admin/pkk'
          : '/api/admin/health-cadres';
    try {
      await authFetch(`${endpointBase}/${id}`, { method: 'DELETE' });
      onNotify('success', 'Data berhasil dihapus.');
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus data.');
    }
  };

  const exportCsv = () => {
    const rows: string[][] = [];
    if (subTab === 'perangkat') {
      rows.push(['Desa', 'Nama Lengkap', 'Jabatan', 'Tanggal Dilantik', 'Masa Kerja', 'Tanggal Lahir', 'Usia', 'Pendidikan', 'Telepon', 'Status']);
      filteredStaff.forEach((r) => {
        rows.push([r.villageName ?? '', r.fullName, r.position, r.appointedDate, calculateTenure(r.appointedDate).label, r.birthDate, `${calculateAge(r.birthDate)} th`, r.education, r.phone, r.isActive ? 'Aktif' : 'Nonaktif']);
      });
    } else if (subTab === 'pkk') {
      rows.push(['Desa', 'Nama Lengkap', 'Jabatan', 'Pokja', 'Tanggal Dilantik', 'Masa Kerja', 'Tanggal Lahir', 'Usia', 'Pendidikan', 'Telepon', 'Status']);
      filteredPkk.forEach((r) => {
        rows.push([r.villageName ?? '', r.fullName, r.position, r.pokja, r.appointedDate, calculateTenure(r.appointedDate).label, r.birthDate, `${calculateAge(r.birthDate)} th`, r.education, r.phone, r.isActive ? 'Aktif' : 'Nonaktif']);
      });
    } else {
      rows.push(['Desa', 'Nama Lengkap', 'Jenis Kader', 'Posyandu', 'Nomor SK', 'Tanggal SK', 'Masa Kerja', 'Usia', 'Pendidikan', 'Telepon', 'Status']);
      filteredCadres.forEach((r) => {
        rows.push([r.villageName ?? '', r.fullName, r.cadreType, r.posyanduName, r.skNumber, r.appointedDate, calculateTenure(r.appointedDate).label, `${calculateAge(r.birthDate)} th`, r.education, r.phone, r.isActive ? 'Aktif' : 'Nonaktif']);
      });
    }
    const csv = rows.map((line) => line.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sdm-desa-${subTab}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Sub-menu switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
          {([
            { id: 'perangkat' as SdmSubTab, label: '1. Perangkat Desa', icon: UserCheck },
            { id: 'pkk' as SdmSubTab, label: '2. PKK', icon: Users },
            { id: 'kader' as SdmSubTab, label: '3. Kader Kesehatan', icon: HeartPulse },
          ]).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSubTabChange(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0F294A] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#0F294A] hover:bg-white/80'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRecap((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
              showRecap
                ? 'border-[#0F294A] bg-[#0F294A] text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <FileBarChart2 className="w-3.5 h-3.5" /> Laporan Rekap
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#0F294A]/30 bg-slate-50 text-[#0F294A] hover:bg-slate-100 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> Impor / Template
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Ekspor CSV
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#059669] text-white hover:bg-[#047857] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah {subTab === 'perangkat' ? 'Perangkat' : subTab === 'pkk' ? 'Pengurus PKK' : 'Kader'}
          </button>
        </div>
      </div>

      {showRecap && (
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0F294A]">
                Laporan Rekapitulasi {subTab === 'perangkat' ? 'Perangkat Desa' : subTab === 'pkk' ? 'Pengurus TP-PKK' : 'Kader Kesehatan'} per Desa
              </h3>
              <p className="text-xs text-slate-500">Ringkasan jumlah aktif, nonaktif, dan pendidikan terakhir (S1/D3/SMA/lainnya).</p>
            </div>
            <div className="flex items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => {
                  const rows = villages.map((v) => {
                    const list = subTab === 'perangkat'
                      ? staff.filter((x) => x.villageId === v.id)
                      : subTab === 'pkk'
                        ? pkkMembers.filter((x) => x.villageId === v.id)
                        : healthCadres.filter((x) => x.villageId === v.id);
                    const active = list.filter((x) => x.isActive).length;
                    const s1Plus = list.filter((x) => ['S1', 'S2/S3', 'D3'].includes(x.education)).length;
                    return [v.kemendagriCode, `${v.statusType} ${v.name}`, list.length, active, list.length - active, s1Plus];
                  });
                  exportRowsToExcel(
                    `rekap-sdm-${subTab}.xlsx`,
                    `Rekap ${subTab}`,
                    ['Kode Kemendagri', 'Desa / Kelurahan', 'Total', 'Aktif', 'Nonaktif', 'Pendidikan D3/S1+'],
                    rows,
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Unduh Excel
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Cetak
              </button>
            </div>
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Kode</th>
                  <th className="px-3 py-2 font-semibold">Desa / Kelurahan</th>
                  <th className="px-3 py-2 font-semibold text-right">Total</th>
                  <th className="px-3 py-2 font-semibold text-right">Aktif</th>
                  <th className="px-3 py-2 font-semibold text-right">Nonaktif</th>
                  <th className="px-3 py-2 font-semibold text-right">D3/S1/S2+</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {villages.map((v) => {
                  const list = subTab === 'perangkat'
                    ? staff.filter((x) => x.villageId === v.id)
                    : subTab === 'pkk'
                      ? pkkMembers.filter((x) => x.villageId === v.id)
                      : healthCadres.filter((x) => x.villageId === v.id);
                  const active = list.filter((x) => x.isActive).length;
                  const s1Plus = list.filter((x) => ['S1', 'S2/S3', 'D3'].includes(x.education)).length;
                  return (
                    <tr key={v.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-mono text-slate-500">{v.kemendagriCode}</td>
                      <td className="px-3 py-2 font-semibold text-[#0F294A]">{v.statusType} {v.name}</td>
                      <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">{list.length}</td>
                      <td className="px-3 py-2 text-right font-mono text-emerald-700 tabular-nums">{active}</td>
                      <td className="px-3 py-2 text-right font-mono text-slate-500 tabular-nums">{list.length - active}</td>
                      <td className="px-3 py-2 text-right font-mono text-blue-700 tabular-nums">{s1Plus}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total SDM Desa', val: subTotals.total, sub: villageFilter === 'all' ? '8 desa terintegrasi' : 'Desa terpilih', color: 'text-[#0F294A]' },
          { label: 'Perangkat Desa', val: subTotals.pCount, sub: 'Kades, Sekdes, Kaur, Kasi', color: 'text-[#1D4ED8]' },
          { label: 'Pengurus PKK', val: subTotals.kCount, sub: 'Pengurus Inti & Pokja I–IV', color: 'text-[#059669]' },
          { label: 'Kader Kesehatan', val: subTotals.cCount, sub: 'Posyandu, KPM, KB, Lansia', color: 'text-[#D97706]' },
        ].map((kpi) => (
          <div key={kpi.label} className="civic-card bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
            <div className={`text-2xl font-bold font-mono tabular-nums mt-1 ${kpi.color}`}>{kpi.val}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Comparative Chart per Village */}
      <div className="civic-card bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F294A]">Grafik Rekapitulasi SDM Desa</h3>
            <p className="text-xs text-slate-500">Perbandingan jumlah Perangkat Desa, PKK, dan Kader Kesehatan di setiap desa.</p>
          </div>
          <select
            value={villageFilter}
            onChange={(e) => setVillageFilter(e.target.value)}
            className="text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800"
          >
            <option value="all">Seluruh Desa ({villages.length})</option>
            {villages.map((v) => (
              <option key={v.id} value={String(v.id)}>
                {v.statusType} {v.name}
              </option>
            ))}
          </select>
        </div>
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={villageFilter === 'all' ? chartData : chartData.filter((d) => {
              const vv = villages.find((v) => String(v.id) === villageFilter);
              return vv ? d.name === vv.name : true;
            })}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#334155' }} />
              <YAxis tick={{ fontSize: 11, fill: '#334155' }} allowDecimals={false} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="Perangkat" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="PKK" fill="#059669" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Kader Kesehatan" fill="#F59E0B" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Table Section */}
      <div className="civic-card bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-slate-200">
          <div className="text-sm font-bold text-[#0F294A]">
            {subTab === 'perangkat'
              ? `Daftar Perangkat Desa (${filteredStaff.length})`
              : subTab === 'pkk'
                ? `Daftar Pengurus PKK (${filteredPkk.length})`
                : `Daftar Kader Kesehatan (${filteredCadres.length})`}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, jabatan, desa..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Desa</th>
                <th className="px-4 py-2.5 font-semibold">Nama Lengkap</th>
                <th className="px-4 py-2.5 font-semibold">
                  {subTab === 'perangkat' ? 'Jabatan' : subTab === 'pkk' ? 'Jabatan / Pokja' : 'Jenis Kader / Posyandu'}
                </th>
                <th className="px-4 py-2.5 font-semibold">Masa Kerja</th>
                <th className="px-4 py-2.5 font-semibold">Usia</th>
                <th className="px-4 py-2.5 font-semibold">Pendidikan · Kontak</th>
                <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {subTab === 'perangkat' &&
                filteredStaff.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-medium text-slate-700">{r.villageName}</td>
                    <td className="px-4 py-2.5 font-semibold text-[#0F294A]">{r.fullName}</td>
                    <td className="px-4 py-2.5 text-slate-700">{r.position}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">
                      {calculateTenure(r.appointedDate).label}
                      <div className="text-[10px] text-slate-400">Sejak {r.appointedDate}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">{calculateAge(r.birthDate)} th</td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {r.education} · <span className="font-mono">{r.phone}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <button type="button" onClick={() => openEditStaff(r)} className="p-1.5 text-slate-600 hover:text-[#0F294A] cursor-pointer" title="Edit">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {canDelete && (
                        <button type="button" onClick={() => handleDelete(r.id)} className="p-1.5 text-red-600 hover:text-red-800 cursor-pointer" title="Hapus">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}

              {subTab === 'pkk' &&
                filteredPkk.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-medium text-slate-700">{r.villageName}</td>
                    <td className="px-4 py-2.5 font-semibold text-[#0F294A]">{r.fullName}</td>
                    <td className="px-4 py-2.5 text-slate-700">
                      <div>{r.position}</div>
                      <div className="text-[11px] text-[#059669]">{r.pokja}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">
                      {calculateTenure(r.appointedDate).label}
                      <div className="text-[10px] text-slate-400">Sejak {r.appointedDate}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">{calculateAge(r.birthDate)} th</td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {r.education} · <span className="font-mono">{r.phone}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <button type="button" onClick={() => openEditPkk(r)} className="p-1.5 text-slate-600 hover:text-[#0F294A] cursor-pointer" title="Edit">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {canDelete && (
                        <button type="button" onClick={() => handleDelete(r.id)} className="p-1.5 text-red-600 hover:text-red-800 cursor-pointer" title="Hapus">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}

              {subTab === 'kader' &&
                filteredCadres.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-medium text-slate-700">{r.villageName}</td>
                    <td className="px-4 py-2.5 font-semibold text-[#0F294A]">{r.fullName}</td>
                    <td className="px-4 py-2.5 text-slate-700">
                      <div>{r.cadreType}</div>
                      <div className="text-[11px] text-[#D97706]">{r.posyanduName} · SK: {r.skNumber}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">
                      {calculateTenure(r.appointedDate).label}
                      <div className="text-[10px] text-slate-400">Sejak {r.appointedDate}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">{calculateAge(r.birthDate)} th</td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {r.education} · <span className="font-mono">{r.phone}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <button type="button" onClick={() => openEditCadre(r)} className="p-1.5 text-slate-600 hover:text-[#0F294A] cursor-pointer" title="Edit">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {canDelete && (
                        <button type="button" onClick={() => handleDelete(r.id)} className="p-1.5 text-red-600 hover:text-red-800 cursor-pointer" title="Hapus">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}

              {((subTab === 'perangkat' && filteredStaff.length === 0) ||
                (subTab === 'pkk' && filteredPkk.length === 0) ||
                (subTab === 'kader' && filteredCadres.length === 0)) && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Tidak ada data yang cocok dengan filter saat ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] overflow-y-auto p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#0F294A]">
                {editId ? 'Edit' : 'Tambah'} {subTab === 'perangkat' ? 'Perangkat Desa' : subTab === 'pkk' ? 'Pengurus PKK' : 'Kader Kesehatan'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Desa / Kelurahan</label>
                <select
                  value={form.villageId}
                  onChange={(e) => setForm({ ...form, villageId: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  required
                >
                  {villages.map((v) => (
                    <option key={v.id} value={v.id}>{v.statusType} {v.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  required
                />
              </div>
              {subTab !== 'kader' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Jabatan</label>
                    <input
                      type="text"
                      value={form.position}
                      onChange={(e) => setForm({ ...form, position: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      required
                    />
                  </div>
                  {subTab === 'pkk' && (
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Pokja</label>
                      <select
                        value={form.pokja}
                        onChange={(e) => setForm({ ...form, pokja: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      >
                        {POKJA_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Jenis Kader</label>
                    <select
                      value={form.cadreType}
                      onChange={(e) => setForm({ ...form, cadreType: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    >
                      {CADRE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nama Posyandu</label>
                    <input
                      type="text"
                      value={form.posyanduName}
                      onChange={(e) => setForm({ ...form, posyanduName: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      placeholder="Posyandu Melati 01"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">Nomor SK Penugasan</label>
                    <input
                      type="text"
                      value={form.skNumber}
                      onChange={(e) => setForm({ ...form, skNumber: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tanggal Mulai / SK</label>
                  <input
                    type="date"
                    value={form.appointedDate}
                    onChange={(e) => setForm({ ...form, appointedDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tanggal Lahir</label>
                  <input
                    type="date"
                    value={form.birthDate}
                    onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pendidikan</label>
                  <select
                    value={form.education}
                    onChange={(e) => setForm({ ...form, education: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  >
                    {EDU_OPTIONS.map((ed) => <option key={ed} value={ed}>{ed}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Telepon / WA</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 cursor-pointer">
                  Batal
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold hover:bg-[#193F6F] disabled:opacity-60 cursor-pointer">
                  {saving ? 'Menyimpan...' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <SpreadsheetImportModal
        open={importOpen}
        title={`Impor Excel/CSV — ${subTab === 'perangkat' ? 'Perangkat Desa' : subTab === 'pkk' ? 'Pengurus PKK' : 'Kader Kesehatan'}`}
        description="Unduh template resmi, isi data per desa, lalu unggah untuk sinkronisasi otomatis ke database portal."
        onClose={() => setImportOpen(false)}
        onDownloadTemplate={() => downloadSdmTemplate(subTab, villages[0]?.name || 'Margamukti')}
        parseRows={(raw) => parseSdmImportRows(subTab, raw)}
        previewColumns={[
          { header: 'Desa', getValue: (r) => r.villageName },
          { header: 'Nama Lengkap', getValue: (r) => r.fullName },
          { header: subTab === 'kader' ? 'Jenis Kader' : 'Jabatan', getValue: (r) => ('cadreType' in r ? String(r.cadreType) : String(r.position)) },
          { header: 'Pendidikan', getValue: (r) => r.education },
        ]}
        onCommit={async (rows) => {
          const res = await authFetch('/api/admin/import/sdm', {
            method: 'POST',
            body: JSON.stringify({ kind: subTab, rows }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Gagal mengimpor data SDM.');
          onNotify('success', data.message);
          onRefresh();
          return data;
        }}
      />
    </div>
  );
};
