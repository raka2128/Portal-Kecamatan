import React, { useMemo, useState } from 'react';
import { Users, Plus, Download, Edit3, Trash2, Search, X, Save } from 'lucide-react';
import type { Village, VillageStaff } from '../../shared/types';
import { authFetch } from '../../lib/api';
import { calculateAge, calculateTenure, exportToCsv, formatDateLong } from '../../shared/format';

interface VillageStaffModuleProps {
  villages: Village[];
  staff: VillageStaff[];
  onRefresh: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const POSITION_OPTIONS = [
  'Kepala Desa',
  'Sekretaris Desa',
  'Kaur Tata Usaha & Umum',
  'Kaur Keuangan',
  'Kaur Perencanaan',
  'Kasi Pemerintahan',
  'Kasi Pelayanan & Kesra',
  'Kasi Kesejahteraan',
  'Kepala Dusun',
];

export const VillageStaffModule: React.FC<VillageStaffModuleProps> = ({
  villages,
  staff,
  onRefresh,
  onNotify,
}) => {
  const [filterVillageId, setFilterVillageId] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [villageId, setVillageId] = useState<number>(villages[0]?.id ?? 0);
  const [fullName, setFullName] = useState('');
  const [position, setPosition] = useState('Sekretaris Desa');
  const [appointedDate, setAppointedDate] = useState('2020-01-15');
  const [birthDate, setBirthDate] = useState('1988-05-12');
  const [education, setEducation] = useState('S1');
  const [phone, setPhone] = useState('-');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((s) => {
      if (filterVillageId !== 'all' && String(s.villageId) !== filterVillageId) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.position.toLowerCase().includes(q) ||
        (s.villageName ?? '').toLowerCase().includes(q)
      );
    });
  }, [staff, filterVillageId, search]);

  const recapByVillage = useMemo(() => {
    return villages.map((v) => {
      const list = staff.filter((s) => s.villageId === v.id);
      const activeCount = list.filter((s) => s.isActive).length;
      const avgTenureYears = list.length > 0
        ? (list.reduce((sum, s) => {
            const t = calculateTenure(s.appointedDate);
            return sum + t.years + t.months / 12;
          }, 0) / list.length).toFixed(1)
        : '0.0';
      const avgAge = list.length > 0
        ? Math.round(list.reduce((sum, s) => sum + calculateAge(s.birthDate), 0) / list.length)
        : 0;
      return {
        villageId: v.id,
        name: v.name,
        total: list.length,
        activeCount,
        avgTenureYears,
        avgAge,
      };
    });
  }, [villages, staff]);

  const recapByPosition = useMemo(() => {
    const map = new Map<string, number>();
    filteredStaff.forEach((s) => {
      map.set(s.position, (map.get(s.position) ?? 0) + 1);
    });
    return Array.from(map.entries())
      .map(([pos, count]) => ({ pos, count }))
      .sort((a, b) => b.count - a.count);
  }, [filteredStaff]);

  const openNew = () => {
    setEditingId(null);
    setVillageId(filterVillageId !== 'all' ? Number(filterVillageId) : villages[0]?.id ?? 0);
    setFullName('');
    setPosition('Sekretaris Desa');
    setAppointedDate('2021-01-10');
    setBirthDate('1990-06-15');
    setEducation('S1');
    setPhone('-');
    setIsActive(true);
    setFormOpen(true);
  };

  const openEdit = (item: VillageStaff) => {
    setEditingId(item.id);
    setVillageId(item.villageId);
    setFullName(item.fullName);
    setPosition(item.position);
    setAppointedDate(item.appointedDate);
    setBirthDate(item.birthDate);
    setEducation(item.education || 'SMA/SMK');
    setPhone(item.phone || '-');
    setIsActive(item.isActive !== false);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        villageId: Number(villageId),
        fullName: fullName.trim(),
        position: position.trim(),
        appointedDate,
        birthDate,
        education: education.trim() || 'SMA/SMK',
        phone: phone.trim() || '-',
        isActive,
      };
      const url = editingId ? `/api/admin/staff/${editingId}` : '/api/admin/staff';
      const method = editingId ? 'PUT' : 'POST';
      const res = await authFetch(url, { method, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan data perangkat desa.');
      onNotify('success', data.message);
      setFormOpen(false);
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan data.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await authFetch(`/api/admin/staff/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus data.');
      onNotify('success', data.message);
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus data.');
    }
  };

  const handleExportCsv = () => {
    exportToCsv(
      `perangkat_desa_${filterVillageId === 'all' ? 'global' : filterVillageId}.csv`,
      ['Desa', 'Nama Lengkap', 'Jabatan', 'Tanggal Jadi Perangkat', 'Masa Kerja', 'Tanggal Lahir', 'Usia (Thn)', 'Pendidikan', 'Telepon', 'Status'],
      filteredStaff.map((s) => [
        s.villageName ?? '-',
        s.fullName,
        s.position,
        s.appointedDate,
        calculateTenure(s.appointedDate).label,
        s.birthDate,
        calculateAge(s.birthDate),
        s.education,
        s.phone,
        s.isActive ? 'Aktif' : 'Nonaktif',
      ]),
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#0F294A] flex items-center gap-2">
            <Users className="w-5 h-5" />
            Daftar &amp; Rekapitulasi Perangkat Desa
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Data global maupun per desa mencakup Nama, Jabatan, Tanggal SK (Masa Kerja otomatis), dan Tanggal Lahir (Usia otomatis).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0F294A] text-white text-sm font-medium hover:bg-[#173a66] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Perangkat Desa
          </button>
        </div>
      </div>

      {/* Add/Edit Drawer Form */}
      {formOpen && (
        <form onSubmit={handleSave} className="bg-white border-2 border-[#0F294A]/20 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-semibold text-[#0F294A]">
              {editingId ? 'Edit Data Perangkat Desa' : 'Tambah Perangkat Desa Baru'}
            </h3>
            <button type="button" onClick={() => setFormOpen(false)} className="text-slate-500 hover:text-slate-700 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Desa</label>
              <select value={villageId} onChange={(e) => setVillageId(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white" required>
                {villages.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nama Lengkap</label>
              <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Jabatan</label>
              <input list="staff-positions" value={position} onChange={(e) => setPosition(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" required />
              <datalist id="staff-positions">
                {POSITION_OPTIONS.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tanggal Jadi Perangkat (SK)</label>
              <input type="date" value={appointedDate} onChange={(e) => setAppointedDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tanggal Lahir</label>
              <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" required />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Pendidikan</label>
                <input type="text" value={education} onChange={(e) => setEducation(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Telepon</label>
                <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Status Aktif Menjabat
            </label>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#059669] text-white text-sm font-medium hover:bg-[#047857] disabled:opacity-60 cursor-pointer">
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Perangkat'}
            </button>
          </div>
        </form>
      )}

      {/* Recap per Village + per Position */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 text-sm font-semibold text-[#0F294A]">
            Rekapitulasi Jumlah &amp; Rerata Masa Kerja Per Desa
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide border-b border-slate-200">
                  <th className="py-2.5 px-4">Desa</th>
                  <th className="py-2.5 px-4 text-right">Total</th>
                  <th className="py-2.5 px-4 text-right">Aktif</th>
                  <th className="py-2.5 px-4 text-right">Rerata Masa Kerja</th>
                  <th className="py-2.5 px-4 text-right">Rerata Usia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-mono tabular-nums">
                {recapByVillage.map((r) => (
                  <tr
                    key={r.villageId}
                    onClick={() => setFilterVillageId(String(r.villageId) === filterVillageId ? 'all' : String(r.villageId))}
                    className={`cursor-pointer transition-colors ${
                      String(r.villageId) === filterVillageId ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2 px-4 font-sans text-sm font-medium text-[#0F294A]">{r.name}</td>
                    <td className="py-2 px-4 text-right font-semibold">{r.total}</td>
                    <td className="py-2 px-4 text-right text-emerald-700">{r.activeCount}</td>
                    <td className="py-2 px-4 text-right text-slate-700">{r.avgTenureYears} thn</td>
                    <td className="py-2 px-4 text-right text-slate-700">{r.avgAge} thn</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-[#0F294A] mb-3">Sebaran Jabatan ({filteredStaff.length})</h3>
          <div className="space-y-2">
            {recapByPosition.map((item) => (
              <div key={item.pos} className="flex items-center justify-between text-xs">
                <span className="text-slate-700 truncate pr-2">{item.pos}</span>
                <span className="font-mono font-semibold text-[#0F294A] tabular-nums">{item.count} org</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Directory Filter & Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterVillageId}
              onChange={(e) => setFilterVillageId(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0F294A] font-medium"
            >
              <option value="all">Semua Desa (Global)</option>
              {villages.map((v) => (
                <option key={v.id} value={String(v.id)}>{v.name}</option>
              ))}
            </select>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau jabatan..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-sm w-56"
              />
            </div>
          </div>
          <div className="text-xs text-slate-500 tabular-nums">Menampilkan {filteredStaff.length} perangkat desa</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide border-b border-slate-200">
                <th className="py-3 px-4">Nama &amp; Desa</th>
                <th className="py-3 px-4">Jabatan</th>
                <th className="py-3 px-4">Tgl SK / Masa Kerja</th>
                <th className="py-3 px-4">Tgl Lahir / Usia</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStaff.map((s) => {
                const tenure = calculateTenure(s.appointedDate);
                const age = calculateAge(s.birthDate);
                return (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{s.fullName}</div>
                      <div className="text-xs text-slate-500">{s.villageName} · {s.education} · {s.phone}</div>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-[#0F294A]">{s.position}</td>
                    <td className="py-3 px-4">
                      <div className="text-xs text-slate-800 tabular-nums">{formatDateLong(s.appointedDate)}</div>
                      <div className="text-[11px] font-mono text-emerald-700 font-semibold tabular-nums">Masa kerja: {tenure.label}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-xs text-slate-800 tabular-nums">{formatDateLong(s.birthDate)}</div>
                      <div className="text-[11px] font-mono text-slate-500 tabular-nums">{age} tahun</div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className={s.isActive ? 'text-emerald-700 font-medium' : 'text-slate-400 font-medium'}>
                        {s.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button type="button" onClick={() => openEdit(s)} className="p-1.5 rounded border border-slate-200 text-[#0F294A] hover:bg-slate-100 mr-1 cursor-pointer" title="Edit">
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => handleDelete(s.id)} className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer" title="Hapus">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
