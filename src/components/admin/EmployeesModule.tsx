import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CalendarCheck,
  Download,
  Network,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type {
  DistrictOfficial,
  EmployeeAttendancePerf,
  EmployeeRecord,
} from '../../shared/types.ts';
import { authFetch, uploadServerFile } from '../../lib/api.ts';
import { safeImageUrl } from '../../shared/format.ts';
import { OfficialsOrgChart } from '../OfficialsOrgChart.tsx';
import {
  downloadAttendanceTemplate,
  exportRowsToExcel,
  parseAttendanceImportRows,
} from '../../lib/excelTemplates.ts';
import { SpreadsheetImportModal } from './SpreadsheetImportModal.tsx';

interface EmployeesModuleProps {
  officials: DistrictOfficial[];
  districtName: string;
  onRefreshParent: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const EMPTY_EMP = {
  employeeStatus: 'PNS' as 'PNS' | 'PPPK' | 'Non-ASN / THL',
  fullName: '',
  nip: '',
  rankGrade: '',
  position: '',
  workUnit: 'Sekretariat',
  orgUnitKey: 'fungsional' as 'camat' | 'sekmat' | 'subbag' | 'seksi' | 'fungsional',
  parentRoleKey: 'sekmat',
  education: 'S1',
  phone: '',
  email: '',
  photoUrl: '',
  tmtDate: '2020-01-01',
  isActive: true,
};

export function EmployeesModule({
  officials,
  districtName,
  onRefreshParent,
  onNotify,
}: EmployeesModuleProps) {
  const [tab, setTab] = useState<'list' | 'org' | 'attendance'>('list');
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [attendance, setAttendance] = useState<EmployeeAttendancePerf[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState('2026-12');

  const [empModal, setEmpModal] = useState(false);
  const [editingEmp, setEditingEmp] = useState<EmployeeRecord | null>(null);
  const [empForm, setEmpForm] = useState(EMPTY_EMP);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [attModal, setAttModal] = useState(false);
  const [importAttOpen, setImportAttOpen] = useState(false);
  const [attForm, setAttForm] = useState({
    employeeId: 0,
    periodMonth: '2026-12',
    workDays: '22',
    presentDays: '22',
    permitDays: '0',
    sickDays: '0',
    leaveDays: '0',
    alphaDays: '0',
    performanceScore: '92',
    performancePredicate: 'Sangat Baik',
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/employees');
      const json = await res.json();
      if (res.ok) {
        setEmployees(json.employees ?? []);
        setAttendance(json.attendance ?? []);
      }
    } catch {
      onNotify('error', 'Gagal memuat data kepegawaian.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const up = await uploadServerFile('/api/admin/upload/image', file);
      setEmpForm((prev) => ({ ...prev, photoUrl: up.url }));
      onNotify('success', 'Foto pegawai berhasil diunggah.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal unggah foto.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSaveEmployee = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch(
        editingEmp ? `/api/admin/employees/${editingEmp.id}` : '/api/admin/employees',
        { method: editingEmp ? 'PUT' : 'POST', body: JSON.stringify(empForm) },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan data pegawai.');
      setEmpModal(false);
      onNotify('success', editingEmp ? 'Data pegawai diperbarui.' : 'Pegawai baru ditambahkan.');
      await loadData();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncOfficial = async (emp: EmployeeRecord) => {
    try {
      const res = await authFetch(`/api/admin/employees/${emp.id}/sync-official`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyinkronkan ke Pejabat.');
      onNotify('success', json.message || `${emp.fullName} disinkronkan ke Jajaran Pejabat Kecamatan.`);
      await loadData();
      onRefreshParent();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal sinkron.');
    }
  };

  const handleDeleteEmployee = async (id: number) => {
    try {
      const res = await authFetch(`/api/admin/employees/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus pegawai.');
      onNotify('success', 'Data pegawai dihapus.');
      await loadData();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus.');
    }
  };

  const handleSaveAttendance = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch('/api/admin/employee-attendance', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: Number(attForm.employeeId),
          periodMonth: attForm.periodMonth,
          workDays: Number(attForm.workDays) || 22,
          presentDays: Number(attForm.presentDays) || 0,
          permitDays: Number(attForm.permitDays) || 0,
          sickDays: Number(attForm.sickDays) || 0,
          leaveDays: Number(attForm.leaveDays) || 0,
          alphaDays: Number(attForm.alphaDays) || 0,
          performanceScore: Number(attForm.performanceScore) || 90,
          performancePredicate: attForm.performancePredicate,
          notes: attForm.notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan kehadiran & kinerja.');
      setAttModal(false);
      onNotify('success', 'Rekap kehadiran & kinerja berhasil disimpan.');
      await loadData();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  const filteredEmployees = employees.filter((e) => {
    if (statusFilter !== 'all' && e.employeeStatus !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${e.fullName} ${e.nip} ${e.position} ${e.workUnit}`.toLowerCase().includes(q);
  });

  const filteredAtt = attendance.filter((a) => !periodFilter || a.periodMonth === periodFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-xl p-5">
        <div>
          <h2 className="text-lg font-bold text-[#0F294A] flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-600" />
            Data Kepegawaian Kecamatan (ASN &amp; Non-ASN)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Database PNS, PPPK &amp; Non-ASN · Sinkron otomatis ke Jajaran Pejabat (SPPD, DPA &amp; Carousel) · Rekap kehadiran &amp; kinerja bulanan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportAttOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F294A]/30 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F294A] hover:bg-slate-100 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> Impor Kehadiran
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingEmp(null);
              setEmpForm(EMPTY_EMP);
              setEmpModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857] cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Tambah Pegawai
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Pegawai</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">{employees.length}</div>
        </div>
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">ASN PNS</div>
          <div className="mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums">{employees.filter((e) => e.employeeStatus === 'PNS').length}</div>
        </div>
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">ASN PPPK</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">{employees.filter((e) => e.employeeStatus === 'PPPK').length}</div>
        </div>
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Non-ASN / Honorer</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">{employees.filter((e) => e.employeeStatus === 'Non-ASN / THL').length}</div>
        </div>
      </div>

      <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
        {[
          { id: 'list' as const, label: 'Database Pegawai', icon: Users },
          { id: 'org' as const, label: 'Struktur Organisasi', icon: Network },
          { id: 'attendance' as const, label: 'Kehadiran & Kinerja Bulanan', icon: CalendarCheck },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                tab === t.id ? 'bg-[#0F294A] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'list' && (
        <div className="civic-card bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama, NIP, jabatan..." className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs" />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
              <option value="all">Semua Status</option>
              <option value="PNS">PNS</option>
              <option value="PPPK">PPPK</option>
              <option value="Non-ASN / THL">Non-ASN / THL</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Pegawai &amp; NIP</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold">Jabatan &amp; Unit Kerja</th>
                  <th className="px-4 py-2.5 font-semibold">Pangkat / Gol</th>
                  <th className="px-4 py-2.5 font-semibold">Sinkron Pejabat</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">Memuat data pegawai...</td></tr>
                ) : (
                  filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          {safeImageUrl(emp.photoUrl) ? (
                            <img src={safeImageUrl(emp.photoUrl)} alt={emp.fullName} className="w-8 h-10 rounded object-cover object-top border border-slate-200 shrink-0" />
                          ) : (
                            <div className="w-8 h-10 rounded bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center text-[10px] font-bold text-slate-400">
                              {emp.fullName.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-[#0F294A]">{emp.fullName}</div>
                            <div className="font-mono text-[10px] text-slate-500">{emp.nip || 'Non-NIP'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-slate-700">{emp.employeeStatus}</td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-800">{emp.position}</div>
                        <div className="text-[11px] text-slate-500">{emp.workUnit}</div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{emp.rankGrade || '-'}</td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => handleSyncOfficial(emp)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          {emp.isSyncedOfficial || emp.officialId ? 'Perbarui Pejabat' : 'Sinkron Pejabat'}
                        </button>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEmp(emp);
                            setEmpForm({
                              employeeStatus: (emp.employeeStatus === 'PPPK' || emp.employeeStatus === 'Non-ASN / THL'
                                ? emp.employeeStatus
                                : 'PNS') as typeof EMPTY_EMP.employeeStatus,
                              fullName: emp.fullName,
                              nip: emp.nip,
                              rankGrade: emp.rankGrade,
                              position: emp.position,
                              workUnit: emp.workUnit,
                              orgUnitKey: emp.orgUnitKey as typeof EMPTY_EMP.orgUnitKey,
                              parentRoleKey: emp.parentRoleKey,
                              education: emp.education,
                              phone: emp.phone,
                              email: emp.email,
                              photoUrl: emp.photoUrl,
                              tmtDate: emp.tmtDate || '',
                              isActive: emp.isActive,
                            });
                            setEmpModal(true);
                          }}
                          className="p-1.5 text-slate-600 hover:text-[#0F294A] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => handleDeleteEmployee(emp.id)} className="p-1.5 text-rose-600 hover:text-rose-800 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'org' && (
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-5">
          <OfficialsOrgChart officials={officials} districtName={districtName} />
        </div>
      )}

      {tab === 'attendance' && (
        <div className="civic-card bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-700">Periode Bulan:</span>
              <input type="month" value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-mono" />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  exportRowsToExcel(
                    `kehadiran-kinerja-${periodFilter || 'all'}.xlsx`,
                    'Kehadiran Kinerja',
                    ['Pegawai', 'NIP', 'Periode', 'Hari Kerja', 'Hadir', 'Izin', 'Sakit', 'Cuti', 'Alpa', 'Skor Kinerja', 'Predikat', 'Catatan'],
                    filteredAtt.map((a) => [a.employeeName, a.employeeNip, a.periodMonth, a.workDays, a.presentDays, a.permitDays, a.sickDays, a.leaveDays, a.alphaDays, a.performanceScore, a.performancePredicate, a.notes]),
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Ekspor Excel
              </button>
              <button
                type="button"
                onClick={() => {
                  setAttForm({
                    employeeId: employees[0]?.id ?? 0,
                    periodMonth: periodFilter || '2026-12',
                    workDays: '22',
                    presentDays: '22',
                    permitDays: '0',
                    sickDays: '0',
                    leaveDays: '0',
                    alphaDays: '0',
                    performanceScore: '92',
                    performancePredicate: 'Sangat Baik',
                    notes: '',
                  });
                  setAttModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Input Manual
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Pegawai</th>
                  <th className="px-3 py-2.5 font-semibold">Periode</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Hadir / Kerja</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Izin / Sakit / Cuti / Alpa</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Nilai Kinerja</th>
                  <th className="px-3 py-2.5 font-semibold">Predikat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAtt.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">Belum ada rekap kehadiran pada periode ini.</td></tr>
                ) : (
                  filteredAtt.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5">
                        <div className="font-bold text-[#0F294A]">{a.employeeName}</div>
                        <div className="font-mono text-[10px] text-slate-500">{a.employeeNip || '-'}</div>
                      </td>
                      <td className="px-3 py-2.5 font-mono">{a.periodMonth}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-emerald-700">{a.presentDays} / {a.workDays} hr</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">{a.permitDays} / {a.sickDays} / {a.leaveDays} / {a.alphaDays}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-[#0F294A]">{Number(a.performanceScore).toFixed(1)}</td>
                      <td className="px-3 py-2.5 font-semibold text-emerald-700">{a.performancePredicate}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Employee Modal */}
      {empModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setEmpModal(false)}>
          <form onSubmit={handleSaveEmployee} onClick={(e) => e.stopPropagation()} className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0F294A]">{editingEmp ? 'Edit Pegawai' : 'Tambah Pegawai Baru'}</h3>
              <button type="button" onClick={() => setEmpModal(false)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Status Kepegawaian *</label>
                <select value={empForm.employeeStatus} onChange={(e) => setEmpForm({ ...empForm, employeeStatus: e.target.value as typeof EMPTY_EMP.employeeStatus })} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="PNS">ASN PNS</option>
                  <option value="PPPK">ASN PPPK</option>
                  <option value="Non-ASN / THL">Non-ASN / THL</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">NIP / NI PPPK</label>
                <input value={empForm.nip} onChange={(e) => setEmpForm({ ...empForm, nip: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Nama Lengkap &amp; Gelar *</label>
                <input required value={empForm.fullName} onChange={(e) => setEmpForm({ ...empForm, fullName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Jabatan *</label>
                <input required value={empForm.position} onChange={(e) => setEmpForm({ ...empForm, position: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Unit / Seksi Kerja</label>
                <input value={empForm.workUnit} onChange={(e) => setEmpForm({ ...empForm, workUnit: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Pangkat / Golongan</label>
                <input value={empForm.rankGrade} onChange={(e) => setEmpForm({ ...empForm, rankGrade: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Level Struktur Organisasi</label>
                <select value={empForm.orgUnitKey} onChange={(e) => setEmpForm({ ...empForm, orgUnitKey: e.target.value as typeof EMPTY_EMP.orgUnitKey })} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="camat">Camat</option>
                  <option value="sekmat">Sekretaris Kecamatan</option>
                  <option value="subbag">Subbagian</option>
                  <option value="seksi">Seksi Teknis</option>
                  <option value="fungsional">Fungsional / Pelaksana</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">No. HP / WA</label>
                <input value={empForm.phone} onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Foto Resmi</label>
                <label className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-semibold text-slate-700 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> {uploadingPhoto ? 'Mengunggah...' : 'Unggah Foto'}
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" onClick={() => setEmpModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold cursor-pointer">Batal</button>
              <button type="submit" disabled={saving} className="rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white cursor-pointer">{saving ? 'Menyimpan...' : 'Simpan Pegawai'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Attendance Modal */}
      {attModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setAttModal(false)}>
          <form onSubmit={handleSaveAttendance} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-3 text-xs">
            <h3 className="text-base font-bold text-[#0F294A]">Input Rekap Kehadiran &amp; Kinerja</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block font-semibold mb-1">Pegawai</label>
                <select value={attForm.employeeId} onChange={(e) => setAttForm({ ...attForm, employeeId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName} ({e.employeeStatus})</option>)}
                </select>
              </div>
              <div><label className="block font-semibold mb-1">Periode</label><input type="month" value={attForm.periodMonth} onChange={(e) => setAttForm({ ...attForm, periodMonth: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
              <div><label className="block font-semibold mb-1">Hari Kerja</label><input type="number" value={attForm.workDays} onChange={(e) => setAttForm({ ...attForm, workDays: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
              <div><label className="block font-semibold mb-1">Hadir</label><input type="number" value={attForm.presentDays} onChange={(e) => setAttForm({ ...attForm, presentDays: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
              <div><label className="block font-semibold mb-1">Izin / Sakit / Cuti / Alpa</label>
                <div className="grid grid-cols-4 gap-1">
                  <input type="number" title="Izin" value={attForm.permitDays} onChange={(e) => setAttForm({ ...attForm, permitDays: e.target.value })} className="rounded border border-slate-300 px-1.5 py-1.5 font-mono" />
                  <input type="number" title="Sakit" value={attForm.sickDays} onChange={(e) => setAttForm({ ...attForm, sickDays: e.target.value })} className="rounded border border-slate-300 px-1.5 py-1.5 font-mono" />
                  <input type="number" title="Cuti" value={attForm.leaveDays} onChange={(e) => setAttForm({ ...attForm, leaveDays: e.target.value })} className="rounded border border-slate-300 px-1.5 py-1.5 font-mono" />
                  <input type="number" title="Alpa" value={attForm.alphaDays} onChange={(e) => setAttForm({ ...attForm, alphaDays: e.target.value })} className="rounded border border-slate-300 px-1.5 py-1.5 font-mono" />
                </div>
              </div>
              <div><label className="block font-semibold mb-1">Nilai Kinerja (0-100)</label><input type="number" step="0.1" value={attForm.performanceScore} onChange={(e) => setAttForm({ ...attForm, performanceScore: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
              <div><label className="block font-semibold mb-1">Predikat</label>
                <select value={attForm.performancePredicate} onChange={(e) => setAttForm({ ...attForm, performancePredicate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option>Sangat Baik</option>
                  <option>Baik</option>
                  <option>Butuh Perbaikan</option>
                  <option>Kurang</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setAttModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold cursor-pointer">Batal</button>
              <button type="submit" disabled={saving} className="rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white cursor-pointer">{saving ? 'Menyimpan...' : 'Simpan'}</button>
            </div>
          </form>
        </div>
      )}

      <SpreadsheetImportModal
        open={importAttOpen}
        title="Impor Excel Rekap Kehadiran & Kinerja"
        description="Cocokkan pegawai berdasarkan NIP atau Nama Lengkap. Unduh template untuk format yang benar."
        onClose={() => setImportAttOpen(false)}
        onDownloadTemplate={downloadAttendanceTemplate}
        parseRows={parseAttendanceImportRows}
        previewColumns={[
          { header: 'NIP / Nama', getValue: (r) => r.identifier },
          { header: 'Periode', getValue: (r) => r.periodMonth },
          { header: 'Hadir', getValue: (r) => `${r.presentDays}/${r.workDays}` },
          { header: 'Skor', getValue: (r) => String(r.performanceScore) },
        ]}
        onCommit={async (rows) => {
          const res = await authFetch('/api/admin/employee-attendance/import', {
            method: 'POST',
            body: JSON.stringify({ rows }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Gagal mengimpor rekap kehadiran.');
          onNotify('success', data.message);
          await loadData();
          return data;
        }}
      />
    </div>
  );
}
