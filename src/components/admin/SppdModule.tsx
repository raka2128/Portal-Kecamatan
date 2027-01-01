import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Edit3,
  FileCheck2,
  FileSpreadsheet,
  Fuel,
  Link2,
  MapPin,
  Plus,
  Printer,
  Route,
  Search,
  Settings2,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AdminDashboardData,
  BudgetCode,
  SppdCostItem,
  SppdFollower,
  SppdRecord,
  SppdSettings,
} from '../../shared/types.ts';
import { authFetch, uploadServerFile } from '../../lib/api.ts';
import {
  exportToCsv,
  formatDateLong,
  formatRupiah,
  safeImageUrl,
} from '../../shared/format.ts';
import {
  calculateTripDays,
  datesOverlap,
  estimateRoadDistanceKm,
} from '../../shared/sppdHelpers.ts';
import { SppdRouteMap } from './SppdRouteMap.tsx';
import { SppdPrintPreviewModal } from './SppdPrintPreviewModal.tsx';

type SppdSubTab = 'list' | 'map' | 'budget' | 'settings';

const STATUS_BADGE: Record<string, string> = {
  Draft: 'bg-slate-100 text-slate-700 border-slate-300',
  Disetujui: 'bg-blue-50 text-blue-800 border-blue-200',
  Selesai: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Dibatalkan: 'bg-red-50 text-red-700 border-red-200',
};

const COST_TYPES: SppdCostItem['jenisBiaya'][] = [
  'Uang Harian',
  'Transport',
  'Penginapan',
  'Uang Representasi',
];

const MONTHS_ID = [
  { value: '01', label: 'Januari' },
  { value: '02', label: 'Februari' },
  { value: '03', label: 'Maret' },
  { value: '04', label: 'April' },
  { value: '05', label: 'Mei' },
  { value: '06', label: 'Juni' },
  { value: '07', label: 'Juli' },
  { value: '08', label: 'Agustus' },
  { value: '09', label: 'September' },
  { value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },
  { value: '12', label: 'Desember' },
];

interface SppdFormState {
  id: number | null;
  noSuratTugas: string;
  noSppd: string;
  pejabatUtamaId: number;
  tingkatBiaya: string;
  maksudPerjalanan: string;
  alatAngkut: string;
  lokasiBerangkat: string;
  lokasiTujuanNama: string;
  tujuanLat: number;
  tujuanLng: number;
  tglBerangkat: string;
  tglKembali: string;
  budgetCodeId: number | null;
  kodeRekeningApbdes: string;
  keteranganLain: string;
  issuedDate: string;
  statusSppd: 'Draft' | 'Disetujui' | 'Selesai' | 'Dibatalkan';
  followers: SppdFollower[];
  costs: SppdCostItem[];
}

interface SppdModuleProps {
  data: AdminDashboardData;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function SppdModule({ data, onRefresh, onToast }: SppdModuleProps) {
  const [subTab, setSubTab] = useState<SppdSubTab>('list');
  const [search, setSearch] = useState('');
  const [filterYear, setFilterYear] = useState('all');
  const [filterMonth, setFilterMonth] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterReport, setFilterReport] = useState<'all' | 'reported' | 'unreported'>('all');

  const [printRecord, setPrintRecord] = useState<SppdRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formSaving, setFormSaving] = useState(false);
  const [formState, setFormState] = useState<SppdFormState | null>(null);
  const [uploadingCostIdx, setUploadingCostIdx] = useState<number | null>(null);

  const [reportTarget, setReportTarget] = useState<SppdRecord | null>(null);
  const [reportForm, setReportForm] = useState({
    ringkasanHasil: '',
    saranTindakLanjut: '',
    fotoDokumentasi: '',
    tglLapor: new Date().toISOString().slice(0, 10),
    markCompleted: true,
  });
  const [reportUploading, setReportUploading] = useState(false);
  const [reportSaving, setReportSaving] = useState(false);

  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetSaving, setBudgetSaving] = useState(false);
  const [budgetForm, setBudgetForm] = useState({
    id: null as number | null,
    code: '',
    name: '',
    category: 'Perjalanan Dinas Dalam Daerah',
    fiscalYear: 2027,
    annualBudget: 0,
    description: '',
    isActive: true,
  });

  const settings: SppdSettings = data.sppdSettings ?? {
    id: 0,
    regulationTitle: 'Perpres No. 72 Tahun 2025 (SHSR) jo. Permendagri No. 1 Tahun 2023',
    legalBasisText: '',
    roadFactor: 1.3,
    fuelRatePerKm: 2500,
    dailyAllowanceInRegion: 170000,
    dailyAllowanceOutRegion: 430000,
    lodgingCap: 650000,
    representationCap: 150000,
    defaultOriginName: `Kantor Kecamatan ${data.profile.districtName}`,
    treasurerName: 'Rina Rahmawati, S.E.',
    treasurerNip: '19860412 201101 2 008',
  };

  const [settingsDraft, setSettingsDraft] = useState<SppdSettings>(settings);
  const [settingsSaving, setSettingsSaving] = useState(false);

  const originLat = data.profile.mapCenterLat || -6.848898192839715;
  const originLng = data.profile.mapCenterLng || 107.92749372520612;
  const sppdList = data.sppdList ?? [];
  const budgetCodes = data.budgetCodes ?? [];
  const officials = data.officials;

  const canApproveOrDelete =
    data.user.role === 'super_admin' || data.user.role === 'verifikator';

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const r of sppdList) {
      if (r.tglBerangkat?.length >= 4) years.add(r.tglBerangkat.slice(0, 4));
    }
    if (years.size === 0) years.add(String(new Date().getFullYear()));
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [sppdList]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sppdList.filter((r) => {
      if (filterYear !== 'all' && !r.tglBerangkat.startsWith(filterYear)) return false;
      if (filterMonth !== 'all' && r.tglBerangkat.slice(5, 7) !== filterMonth) return false;
      if (filterStatus !== 'all' && r.statusSppd !== filterStatus) return false;
      if (filterReport === 'reported' && !r.report) return false;
      if (filterReport === 'unreported' && (r.report || r.statusSppd === 'Dibatalkan')) return false;
      if (q) {
        const hay = `${r.noSppd} ${r.noSuratTugas} ${r.lokasiTujuanNama} ${r.pejabatUtamaName ?? ''} ${r.maksudPerjalanan} ${r.kodeRekeningApbdes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sppdList, search, filterYear, filterMonth, filterStatus, filterReport]);

  const kpi = useMemo(() => {
    const active = sppdList.filter((r) => r.statusSppd !== 'Dibatalkan');
    const totalBudget = budgetCodes
      .filter((b) => b.isActive)
      .reduce((sum, b) => sum + Number(b.annualBudget || 0), 0);
    const totalUsed = active.reduce((sum, r) => sum + Number(r.totalCost || 0), 0);
    const pct = totalBudget > 0 ? Math.round((totalUsed / totalBudget) * 1000) / 10 : 0;
    const unreported = active.filter((r) => !r.report).length;
    const approvedRunning = sppdList.filter((r) => r.statusSppd === 'Disetujui').length;
    const totalDistance = filteredRecords
      .filter((r) => r.statusSppd !== 'Dibatalkan')
      .reduce((sum, r) => sum + Number(r.estimasiJarakKm || 0), 0);
    return {
      totalTrips: active.length,
      totalBudget,
      totalUsed,
      pct,
      unreported,
      approvedRunning,
      totalDistance: Math.round(totalDistance * 10) / 10,
    };
  }, [sppdList, budgetCodes, filteredRecords]);

  // Quick presets combining regional destinations and first 2 village coordinates
  const mapPresets = useMemo(() => {
    const base = [
      { label: 'PPS Kab. Sumedang', lat: -6.8588, lng: 107.9212 },
      { label: 'Gedung Sate Bandung', lat: -6.9025, lng: 107.6188 },
      { label: 'Bakorwil Cirebon', lat: -6.7166, lng: 108.5567 },
      { label: 'Setda Kab. Garut', lat: -7.2169, lng: 107.9087 },
    ];
    for (const v of data.villages.slice(0, 3)) {
      if (Number.isFinite(v.centerLat) && Number.isFinite(v.centerLng)) {
        base.push({
          label: `${v.statusType} ${v.name}`,
          lat: Number(v.centerLat),
          lng: Number(v.centerLng),
        });
      }
    }
    return base;
  }, [data.villages]);

  // Detect schedule conflicts for currently edited SPPD form
  const scheduleConflicts = useMemo(() => {
    if (!formState || formState.statusSppd === 'Dibatalkan') return [];
    const selectedIds = new Set<number>([
      formState.pejabatUtamaId,
      ...formState.followers.map((f) => f.pejabatId),
    ]);
    const conflicts: { officialName: string; noSppd: string; dates: string; tujuan: string }[] = [];

    for (const r of sppdList) {
      if (formState.id && r.id === formState.id) continue;
      if (r.statusSppd === 'Dibatalkan') continue;
      if (!datesOverlap(formState.tglBerangkat, formState.tglKembali, r.tglBerangkat, r.tglKembali)) continue;

      if (selectedIds.has(r.pejabatUtamaId)) {
        conflicts.push({
          officialName: r.pejabatUtamaName || 'Pejabat',
          noSppd: r.noSppd,
          dates: `${r.tglBerangkat} s.d. ${r.tglKembali}`,
          tujuan: r.lokasiTujuanNama,
        });
      }
      for (const f of r.followers) {
        if (selectedIds.has(f.pejabatId)) {
          conflicts.push({
            officialName: f.pejabatName || 'Pengikut',
            noSppd: r.noSppd,
            dates: `${r.tglBerangkat} s.d. ${r.tglKembali}`,
            tujuan: r.lokasiTujuanNama,
          });
        }
      }
    }
    return conflicts;
  }, [formState, sppdList]);

  const formDistance = useMemo(() => {
    if (!formState) return { straightKm: 0, roadKm: 0 };
    return estimateRoadDistanceKm(
      originLat,
      originLng,
      formState.tujuanLat,
      formState.tujuanLng,
      settings.roadFactor,
    );
  }, [formState, originLat, originLng, settings.roadFactor]);

  const formTripDays = formState
    ? calculateTripDays(formState.tglBerangkat, formState.tglKembali)
    : 1;

  const formTotalCost = formState
    ? formState.costs.reduce((acc, c) => acc + Math.round(Number(c.volume || 0) * Number(c.hargaSatuan || 0)), 0)
    : 0;

  const openCreateSppd = () => {
    const today = new Date().toISOString().slice(0, 10);
    const seq = String(sppdList.length + 1).padStart(3, '0');
    const year = today.slice(0, 4);
    const defaultBudget = budgetCodes.find((b) => b.isActive) ?? budgetCodes[0];
    setFormState({
      id: null,
      noSuratTugas: `800.1.11.1/${seq}-ST/Kec.SmdUtara/${year}`,
      noSppd: `094/${seq}-SPPD/Kec.SmdUtara/${year}`,
      pejabatUtamaId: officials[0]?.id ?? 0,
      tingkatBiaya: 'Tingkat C',
      maksudPerjalanan: '',
      alatAngkut: 'Kendaraan Dinas Roda 4',
      lokasiBerangkat: settings.defaultOriginName || `Kantor Kecamatan ${data.profile.districtName}`,
      lokasiTujuanNama: '',
      tujuanLat: -6.8588,
      tujuanLng: 107.9212,
      tglBerangkat: today,
      tglKembali: today,
      budgetCodeId: defaultBudget?.id ?? null,
      kodeRekeningApbdes: defaultBudget?.code ?? '5.1.02.04.01.0001',
      keteranganLain: '',
      issuedDate: today,
      statusSppd: 'Draft',
      followers: [],
      costs: [
        {
          jenisBiaya: 'Uang Harian',
          uraian: 'Uang harian dalam daerah (SHSR 2025)',
          satuan: 'OH',
          volume: 1,
          hargaSatuan: settings.dailyAllowanceInRegion,
          subtotal: settings.dailyAllowanceInRegion,
          buktiFile: '',
        },
      ],
    });
    setFormOpen(true);
  };

  const openEditSppd = (rec: SppdRecord) => {
    setFormState({
      id: rec.id,
      noSuratTugas: rec.noSuratTugas,
      noSppd: rec.noSppd,
      pejabatUtamaId: rec.pejabatUtamaId,
      tingkatBiaya: rec.tingkatBiaya,
      maksudPerjalanan: rec.maksudPerjalanan,
      alatAngkut: rec.alatAngkut,
      lokasiBerangkat: rec.lokasiBerangkat,
      lokasiTujuanNama: rec.lokasiTujuanNama,
      tujuanLat: rec.tujuanLat,
      tujuanLng: rec.tujuanLng,
      tglBerangkat: rec.tglBerangkat,
      tglKembali: rec.tglKembali,
      budgetCodeId: rec.budgetCodeId,
      kodeRekeningApbdes: rec.kodeRekeningApbdes,
      keteranganLain: rec.keteranganLain,
      issuedDate: rec.issuedDate || rec.tglBerangkat,
      statusSppd: rec.statusSppd as SppdFormState['statusSppd'],
      followers: rec.followers.map((f) => ({
        pejabatId: f.pejabatId,
        keterangan: f.keterangan || 'Pendamping',
      })),
      costs: rec.costs.map((c) => ({
        jenisBiaya: c.jenisBiaya,
        uraian: c.uraian,
        satuan: c.satuan,
        volume: c.volume,
        hargaSatuan: c.hargaSatuan,
        subtotal: c.subtotal,
        buktiFile: c.buktiFile || '',
      })),
    });
    setFormOpen(true);
  };

  const applyDistanceToTransport = () => {
    if (!formState) return;
    const ppKm = Math.round(formDistance.roadKm * 2 * 10) / 10;
    const fuelCost = Math.round(ppKm * settings.fuelRatePerKm);
    const newRow: SppdCostItem = {
      jenisBiaya: 'Transport',
      uraian: `BBM/Transport PP (${formDistance.roadKm} km × 2 = ${ppKm} km @ ${formatRupiah(settings.fuelRatePerKm)}/km)`,
      satuan: 'PP',
      volume: 1,
      hargaSatuan: fuelCost,
      subtotal: fuelCost,
      buktiFile: '',
    };
    const existingIdx = formState.costs.findIndex((c) => c.jenisBiaya === 'Transport');
    const updatedCosts = [...formState.costs];
    if (existingIdx >= 0) {
      updatedCosts[existingIdx] = { ...newRow, buktiFile: updatedCosts[existingIdx].buktiFile };
    } else {
      updatedCosts.push(newRow);
    }
    setFormState({ ...formState, costs: updatedCosts });
    onToast('success', `Biaya transport PP (${ppKm} km) berhasil dihitung otomatis.`);
  };

  const handleUploadCostReceipt = async (idx: number, file: File | null) => {
    if (!file || !formState) return;
    setUploadingCostIdx(idx);
    try {
      const res = await uploadServerFile('/api/admin/upload/document', file);
      const next = [...formState.costs];
      next[idx] = { ...next[idx], buktiFile: res.url };
      setFormState({ ...formState, costs: next });
      onToast('success', 'Bukti biaya berhasil diunggah.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengunggah bukti biaya.');
    } finally {
      setUploadingCostIdx(null);
    }
  };

  const handleSaveSppd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState) return;
    if (!formState.pejabatUtamaId) {
      onToast('error', 'Pilih pelaksana tugas utama terlebih dahulu.');
      return;
    }
    if (formState.tglKembali < formState.tglBerangkat) {
      onToast('error', 'Tanggal kembali tidak boleh lebih awal dari tanggal berangkat.');
      return;
    }

    setFormSaving(true);
    try {
      const payload = {
        noSuratTugas: formState.noSuratTugas,
        noSppd: formState.noSppd,
        pejabatUtamaId: formState.pejabatUtamaId,
        tingkatBiaya: formState.tingkatBiaya,
        maksudPerjalanan: formState.maksudPerjalanan,
        alatAngkut: formState.alatAngkut,
        lokasiBerangkat: formState.lokasiBerangkat,
        originLat,
        originLng,
        lokasiTujuanNama: formState.lokasiTujuanNama,
        tujuanLat: formState.tujuanLat,
        tujuanLng: formState.tujuanLng,
        tglBerangkat: formState.tglBerangkat,
        tglKembali: formState.tglKembali,
        budgetCodeId: formState.budgetCodeId,
        kodeRekeningApbdes: formState.kodeRekeningApbdes,
        keteranganLain: formState.keteranganLain,
        issuedDate: formState.issuedDate || formState.tglBerangkat,
        statusSppd: formState.statusSppd,
        followers: formState.followers.filter((f) => f.pejabatId > 0),
        costs: formState.costs.map((c) => ({
          jenisBiaya: c.jenisBiaya,
          uraian: c.uraian,
          satuan: c.satuan,
          volume: Number(c.volume) || 1,
          hargaSatuan: Math.round(Number(c.hargaSatuan) || 0),
          buktiFile: c.buktiFile || '',
        })),
      };

      const url = formState.id ? `/api/admin/sppd/${formState.id}` : '/api/admin/sppd';
      const method = formState.id ? 'PUT' : 'POST';
      const res = await authFetch(url, { method, body: JSON.stringify(payload) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan data SPPD.');
      onToast('success', json.message || 'Data SPPD tersimpan.');
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan SPPD.');
    } finally {
      setFormSaving(false);
    }
  };

  const handleStatusChange = async (id: number, statusSppd: string) => {
    try {
      const res = await authFetch(`/api/admin/sppd/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ statusSppd }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal mengubah status SPPD.');
      onToast('success', json.message || 'Status diperbarui.');
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengubah status.');
    }
  };

  const handleDeleteSppd = async (rec: SppdRecord) => {
    if (!window.confirm(`Hapus permanen SPPD ${rec.noSppd} (${rec.lokasiTujuanNama})?`)) return;
    try {
      const res = await authFetch(`/api/admin/sppd/${rec.id}`, { method: 'DELETE' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal menghapus SPPD.');
      onToast('success', json.message || 'SPPD dihapus.');
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus SPPD.');
    }
  };

  const openReportModal = (rec: SppdRecord) => {
    setReportTarget(rec);
    setReportForm({
      ringkasanHasil: rec.report?.ringkasanHasil ?? '',
      saranTindakLanjut: rec.report?.saranTindakLanjut ?? '',
      fotoDokumentasi: rec.report?.fotoDokumentasi ?? '',
      tglLapor: rec.report?.tglLapor ?? new Date().toISOString().slice(0, 10),
      markCompleted: true,
    });
  };

  const handleUploadReportPhoto = async (file: File | null) => {
    if (!file) return;
    setReportUploading(true);
    try {
      const res = await uploadServerFile('/api/admin/upload/image', file);
      setReportForm((p) => ({ ...p, fotoDokumentasi: res.url }));
      onToast('success', 'Foto dokumentasi berhasil diunggah.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setReportUploading(false);
    }
  };

  const handleSaveReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    setReportSaving(true);
    try {
      const res = await authFetch(`/api/admin/sppd/${reportTarget.id}/report`, {
        method: 'PUT',
        body: JSON.stringify(reportForm),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan laporan hasil.');
      onToast('success', json.message || 'Laporan hasil tersimpan.');
      setReportTarget(null);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan laporan.');
    } finally {
      setReportSaving(false);
    }
  };

  const openBudgetModal = (bc?: BudgetCode) => {
    if (bc) {
      setBudgetForm({
        id: bc.id,
        code: bc.code,
        name: bc.name,
        category: bc.category,
        fiscalYear: bc.fiscalYear,
        annualBudget: bc.annualBudget,
        description: bc.description,
        isActive: bc.isActive,
      });
    } else {
      setBudgetForm({
        id: null,
        code: '5.1.02.04.01.000',
        name: '',
        category: 'Perjalanan Dinas Dalam Daerah',
        fiscalYear: 2027,
        annualBudget: 15000000,
        description: '',
        isActive: true,
      });
    }
    setBudgetModalOpen(true);
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    setBudgetSaving(true);
    try {
      const url = budgetForm.id ? `/api/admin/budget-codes/${budgetForm.id}` : '/api/admin/budget-codes';
      const method = budgetForm.id ? 'PUT' : 'POST';
      const res = await authFetch(url, { method, body: JSON.stringify(budgetForm) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan kode rekening.');
      onToast('success', json.message || 'Kode rekening tersimpan.');
      setBudgetModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan kode rekening.');
    } finally {
      setBudgetSaving(false);
    }
  };

  const handleDeleteBudget = async (bc: BudgetCode) => {
    if (!window.confirm(`Hapus kode rekening ${bc.code} (${bc.name})?`)) return;
    try {
      const res = await authFetch(`/api/admin/budget-codes/${bc.id}`, { method: 'DELETE' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal menghapus kode rekening.');
      onToast('success', json.message || 'Kode rekening dihapus.');
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus kode rekening.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsSaving(true);
    try {
      const res = await authFetch('/api/admin/sppd-settings', {
        method: 'PUT',
        body: JSON.stringify(settingsDraft),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan pengaturan SPPD.');
      onToast('success', json.message || 'Standar tarif & dasar hukum disimpan.');
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleExportCsv = () => {
    exportToCsv(
      `rekap-sppd-${data.profile.districtName.toLowerCase().replace(/\s+/g, '-')}.csv`,
      [
        'No. Surat Tugas',
        'No. SPPD',
        'Pelaksana Utama',
        'NIP',
        'Jabatan',
        'Pengikut',
        'Tujuan',
        'Tgl Berangkat',
        'Tgl Kembali',
        'Lama (Hari)',
        'Jarak Estimasi (Km)',
        'Kode Rekening',
        'Total Biaya (Rp)',
        'Status',
        'Status SPJ/Laporan',
      ],
      filteredRecords.map((r) => [
        r.noSuratTugas,
        r.noSppd,
        r.pejabatUtamaName ?? '-',
        r.pejabatUtamaNip ?? '-',
        r.pejabatUtamaPosition ?? '-',
        r.followers.map((f) => f.pejabatName).join('; '),
        r.lokasiTujuanNama,
        r.tglBerangkat,
        r.tglKembali,
        r.lamaHari,
        r.estimasiJarakKm,
        r.kodeRekeningApbdes,
        r.totalCost,
        r.statusSppd,
        r.report ? `Sudah Lapor (${r.report.tglLapor})` : 'Belum Lapor',
      ]),
    );
  };

  const ceilingWarningForCost = (c: SppdCostItem): string | null => {
    if (c.jenisBiaya === 'Penginapan' && c.hargaSatuan > settings.lodgingCap) {
      return `Melebihi plafon penginapan (${formatRupiah(settings.lodgingCap)})`;
    }
    if (c.jenisBiaya === 'Uang Representasi' && c.hargaSatuan > settings.representationCap) {
      return `Melebihi plafon representasi (${formatRupiah(settings.representationCap)})`;
    }
    if (c.jenisBiaya === 'Uang Harian' && c.hargaSatuan > settings.dailyAllowanceOutRegion) {
      return `Melebihi SHSR luar daerah (${formatRupiah(settings.dailyAllowanceOutRegion)})`;
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-[#0F294A] tracking-tight">
            Manajemen SPPD (Perjalanan Dinas Kecamatan)
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Terintegrasi dengan Pejabat Kecamatan, Pagu DPA/APBDes, Peta GIS (Haversine × {settings.roadFactor}), dan cetak resmi F4 ({settings.regulationTitle}).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="civic-3d-btn inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={openCreateSppd}
            className="civic-3d-btn inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#193F6F] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Buat SPPD Baru
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="civic-card rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total SPPD Aktif</span>
            <FileCheck2 className="h-4 w-4 text-[#0F294A]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-[#0F294A] tabular-nums">
            {kpi.totalTrips}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {kpi.approvedRunning} perjalanan berstatus Disetujui
          </div>
        </div>

        <div className="civic-card rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Serapan Anggaran SPPD</span>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono text-xl font-extrabold text-emerald-700 tabular-nums">
            {formatRupiah(kpi.totalUsed)}
          </div>
          <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full ${kpi.pct > 90 ? 'bg-red-500' : 'bg-emerald-600'}`}
              style={{ width: `${Math.min(100, kpi.pct)}%` }}
            />
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {kpi.pct}% dari pagu {formatRupiah(kpi.totalBudget)}
          </div>
        </div>

        <div className="civic-card rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Belum Laporan / SPJ</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-amber-700 tabular-nums">
            {kpi.unreported}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Wajib dilengkapi pasca perjalanan dinas
          </div>
        </div>

        <div className="civic-card rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Estimasi Jarak</span>
            <Route className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-blue-700 tabular-nums">
            {kpi.totalDistance} <span className="text-sm font-semibold">km</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Sesuai filter · faktor jalan ×{settings.roadFactor}
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        {(
          [
            { id: 'list', label: 'Daftar SPPD', icon: FileSpreadsheet },
            { id: 'map', label: 'Peta Sebaran Dinas', icon: MapPin },
            { id: 'budget', label: 'Kode Rekening & Pagu', icon: Wallet },
            { id: 'settings', label: 'Standar Tarif & Dasar Hukum', icon: Settings2 },
          ] as { id: SppdSubTab; label: string; icon: typeof FileSpreadsheet }[]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSubTab(tab.id);
                if (tab.id === 'settings') setSettingsDraft(settings);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                active
                  ? 'bg-[#0F294A] text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Shared filter bar for List & Map tabs */}
      {(subTab === 'list' || subTab === 'map') && (
        <div className="civic-card rounded-xl border border-slate-200 bg-white p-3.5 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari no. SPPD/ST, tujuan, pejabat, kode rekening..."
              className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs focus:border-[#0F294A]"
            />
          </div>
          <select
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="all">Semua Tahun</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <select
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="all">Semua Bulan</option>
            {MONTHS_ID.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="all">Semua Status</option>
            <option value="Draft">Draft</option>
            <option value="Disetujui">Disetujui</option>
            <option value="Selesai">Selesai</option>
            <option value="Dibatalkan">Dibatalkan</option>
          </select>
          {subTab === 'list' && (
            <select
              value={filterReport}
              onChange={(e) => setFilterReport(e.target.value as 'all' | 'reported' | 'unreported')}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="all">Semua Status SPJ</option>
              <option value="reported">Sudah Lapor</option>
              <option value="unreported">Belum Lapor</option>
            </select>
          )}
        </div>
      )}

      {/* TAB 1: DAFTAR SPPD */}
      {subTab === 'list' && (
        <div className="civic-card overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3">Nomor ST / SPPD</th>
                  <th className="px-4 py-3">Pelaksana &amp; Pengikut</th>
                  <th className="px-4 py-3">Tujuan &amp; Jarak GIS</th>
                  <th className="px-4 py-3">Jadwal</th>
                  <th className="px-4 py-3 text-right">Biaya &amp; Akun</th>
                  <th className="px-4 py-3">Status &amp; SPJ</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Tidak ada data SPPD yang cocok dengan filter saat ini.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/80 transition">
                      <td className="px-4 py-3 align-top">
                        <div className="font-mono text-[11px] font-bold text-[#0F294A]">
                          {rec.noSppd}
                        </div>
                        <div className="font-mono text-[10px] text-slate-500">
                          ST: {rec.noSuratTugas}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-bold text-slate-900">{rec.pejabatUtamaName}</div>
                        <div className="text-[11px] text-slate-500">
                          {rec.pejabatUtamaPosition}
                        </div>
                        {rec.followers.length > 0 && (
                          <div className="mt-1 text-[10px] font-semibold text-blue-700">
                            + {rec.followers.length} pengikut
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top max-w-[230px]">
                        <div className="font-semibold text-slate-800">{rec.lokasiTujuanNama}</div>
                        <div className="text-[11px] text-slate-500 line-clamp-1">
                          {rec.maksudPerjalanan}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
                          ±{rec.estimasiJarakKm} km (lurus {rec.jarakLurusKm} km)
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <div className="font-semibold text-slate-800">
                          {formatDateLong(rec.tglBerangkat)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          s.d. {formatDateLong(rec.tglKembali)} ({rec.lamaHari} hr)
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                        <div className="font-mono font-bold text-[#0F294A] tabular-nums">
                          {formatRupiah(rec.totalCost)}
                        </div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {rec.kodeRekeningApbdes}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap space-y-1">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${
                            STATUS_BADGE[rec.statusSppd] ?? STATUS_BADGE.Draft
                          }`}
                        >
                          {rec.statusSppd}
                        </span>
                        <div>
                          {rec.report ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" /> Sudah Lapor
                            </span>
                          ) : rec.statusSppd !== 'Dibatalkan' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700">
                              <AlertTriangle className="h-3 w-3" /> Belum SPJ
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setPrintRecord(rec)}
                            title="Cetak 5 Dokumen F4"
                            className="rounded-md bg-[#0F294A] p-1.5 text-white hover:bg-[#193F6F] cursor-pointer"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openReportModal(rec)}
                            title="Input / Edit Laporan Hasil"
                            className="rounded-md bg-emerald-600 p-1.5 text-white hover:bg-emerald-700 cursor-pointer"
                          >
                            <FileCheck2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditSppd(rec)}
                            title="Edit SPPD"
                            className="rounded-md border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          {canApproveOrDelete && rec.statusSppd === 'Draft' && (
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(rec.id, 'Disetujui')}
                              title="Setujui SPPD"
                              className="rounded-md bg-blue-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-blue-700 cursor-pointer"
                            >
                              ACC
                            </button>
                          )}
                          {canApproveOrDelete && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteSppd(rec)}
                              title="Hapus SPPD"
                              className="rounded-md border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: PETA SEBARAN DINAS */}
      {subTab === 'map' && (
        <div className="civic-card rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#0F294A]">
                Peta Sebaran Riwayat Perjalanan Dinas ({filteredRecords.length} titik)
              </h2>
              <p className="text-[11px] text-slate-500">
                Peta gratis OpenStreetMap / Esri Satelit / Topografi. Klik pin tujuan untuk melihat detail dan cetak dokumen F4.
              </p>
            </div>
            <div className="font-mono text-xs font-bold text-blue-700 tabular-nums">
              Akumulasi Jarak: ±{kpi.totalDistance} km
            </div>
          </div>

          <SppdRouteMap
            mode="overview"
            originLat={originLat}
            originLng={originLng}
            originName={settings.defaultOriginName || `Kantor Kecamatan ${data.profile.districtName}`}
            roadFactor={settings.roadFactor}
            records={filteredRecords}
            onSelectRecord={(rec) => setPrintRecord(rec)}
            heightClass="h-[460px]"
          />
        </div>
      )}

      {/* TAB 3: KODE REKENING & PAGU */}
      {subTab === 'budget' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-600">
              Master kode rekening DPA/APBDes belanja perjalanan dinas (Permendagri 77/2020 &amp; Kepmendagri 900.1.15.5).
            </p>
            {canApproveOrDelete && (
              <button
                type="button"
                onClick={() => openBudgetModal()}
                className="civic-3d-btn inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#193F6F] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Kode Rekening
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {budgetCodes.map((bc) => {
              const used = Number(bc.usedAmount ?? 0);
              const budget = Number(bc.annualBudget ?? 0);
              const remaining = budget - used;
              const pct = budget > 0 ? Math.min(100, Math.round((used / budget) * 1000) / 10) : 0;
              return (
                <div key={bc.id} className="civic-card rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#0F294A] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                          {bc.code}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500">TA {bc.fiscalYear}</span>
                        {!bc.isActive && (
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                            Nonaktif
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold text-slate-900">{bc.name}</h3>
                      <div className="text-[11px] text-slate-500">{bc.category}</div>
                      {(bc.dpaSourceNomor || bc.dpaSubKegiatanLabel) && (
                        <div className="mt-1 inline-flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800">
                          <Link2 className="h-3 w-3 shrink-0" />
                          <span className="truncate max-w-[320px]">
                            Terhubung DPA: {bc.dpaSourceNomor || 'DPA-SKPD'}
                            {bc.dpaSubKegiatanLabel ? ` · ${bc.dpaSubKegiatanLabel}` : ''}
                          </span>
                        </div>
                      )}
                    </div>
                    {canApproveOrDelete && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openBudgetModal(bc)}
                          className="rounded border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteBudget(bc)}
                          className="rounded border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1">
                      <span className="text-slate-600">Terpakai: <b className="text-[#0F294A]">{formatRupiah(used)}</b></span>
                      <span className="text-slate-600">{pct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${pct >= 90 ? 'bg-red-500' : pct >= 70 ? 'bg-amber-500' : 'bg-emerald-600'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex justify-between text-[11px] font-mono tabular-nums">
                      <span className="text-slate-500">Pagu: {formatRupiah(budget)}</span>
                      <span className={remaining < 0 ? 'font-bold text-red-600' : 'font-bold text-emerald-700'}>
                        Sisa: {formatRupiah(remaining)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: STANDAR TARIF & DASAR HUKUM */}
      {subTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="civic-card rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-[#0F294A]">
              Standar Biaya Umum (SHSR) &amp; Dasar Hukum Tata Naskah Dinas
            </h2>
            <p className="text-[11px] text-slate-500">
              Nilai awal mengacu pada Perpres No. 72 Tahun 2025 &amp; Permendagri No. 1 Tahun 2023. Seluruh angka dan teks dasar hukum dapat disesuaikan dengan Peraturan Bupati terbaru.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Judul Acuan Regulasi</label>
              <input
                type="text"
                value={settingsDraft.regulationTitle}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, regulationTitle: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                required
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Teks Dasar Hukum Surat Tugas (pisahkan tiap poin dengan baris baru)
              </label>
              <textarea
                rows={4}
                value={settingsDraft.legalBasisText}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, legalBasisText: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Faktor Koreksi Jalan GIS (contoh: 1.30 = +30% dari jarak lurus)
              </label>
              <input
                type="number"
                step="0.05"
                min="1"
                max="3"
                value={settingsDraft.roadFactor}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, roadFactor: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tarif Estimasi BBM / Transport per Km (Rp)
              </label>
              <input
                type="number"
                min="0"
                value={settingsDraft.fuelRatePerKm}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, fuelRatePerKm: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Uang Harian Dalam Daerah / Kota (Rp / OH)
              </label>
              <input
                type="number"
                min="0"
                value={settingsDraft.dailyAllowanceInRegion}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, dailyAllowanceInRegion: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Uang Harian Luar Daerah (Rp / OH)
              </label>
              <input
                type="number"
                min="0"
                value={settingsDraft.dailyAllowanceOutRegion}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, dailyAllowanceOutRegion: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Plafon Biaya Penginapan (Rp / Malam)
              </label>
              <input
                type="number"
                min="0"
                value={settingsDraft.lodgingCap}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, lodgingCap: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Plafon Uang Representasi (Rp / Hari)
              </label>
              <input
                type="number"
                min="0"
                value={settingsDraft.representationCap}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, representationCap: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Kantor Berangkat Default
              </label>
              <input
                type="text"
                value={settingsDraft.defaultOriginName}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, defaultOriginName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Bendahara Pengeluaran
                </label>
                <input
                  type="text"
                  value={settingsDraft.treasurerName}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, treasurerName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">NIP Bendahara</label>
                <input
                  type="text"
                  value={settingsDraft.treasurerNip}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, treasurerNip: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          {canApproveOrDelete ? (
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={settingsSaving}
                className="civic-3d-btn rounded-lg bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#193F6F] disabled:opacity-60 cursor-pointer"
              >
                {settingsSaving ? 'Menyimpan...' : 'Simpan Pengaturan SPPD'}
              </button>
            </div>
          ) : (
            <p className="text-[11px] italic text-slate-500">
              Hanya Super Admin atau Verifikator yang dapat mengubah standar tarif dan dasar hukum.
            </p>
          )}
        </form>
      )}

      {/* MODAL: CREATE / EDIT SPPD */}
      {formOpen && formState && (
        <div className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-slate-900/70 p-4">
          <form
            onSubmit={handleSaveSppd}
            className="my-4 w-full max-w-5xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#0F294A] px-5 py-3.5 text-white">
              <div>
                <h2 className="text-sm font-bold">
                  {formState.id ? 'Edit Dokumen SPPD' : 'Buat SPPD Baru (Terintegrasi GIS & Pejabat Kecamatan)'}
                </h2>
                <p className="text-[11px] text-slate-300">
                  Pilih pelaksana dari daftar pejabat kecamatan dan tentukan lokasi tujuan langsung di peta.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
              {/* Conflict alert */}
              {scheduleConflicts.length > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900">
                  <div className="flex items-center gap-2 font-bold mb-1">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                    Peringatan Bentrok Jadwal Perjalanan Dinas!
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                    {scheduleConflicts.map((c, idx) => (
                      <li key={idx}>
                        <b>{c.officialName}</b> sudah terjadwal pada <b>{c.noSppd}</b> ({c.dates}) ke {c.tujuan}.
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Section 1: Document Numbers & Dates */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">No. Surat Tugas (ST)</label>
                  <input
                    type="text"
                    required
                    value={formState.noSuratTugas}
                    onChange={(e) => setFormState({ ...formState, noSuratTugas: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">No. SPPD / SPD</label>
                  <input
                    type="text"
                    required
                    value={formState.noSppd}
                    onChange={(e) => setFormState({ ...formState, noSppd: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Status Dokumen</label>
                  <select
                    value={formState.statusSppd}
                    onChange={(e) =>
                      setFormState({ ...formState, statusSppd: e.target.value as SppdFormState['statusSppd'] })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Disetujui">Disetujui</option>
                    <option value="Selesai">Selesai</option>
                    <option value="Dibatalkan">Dibatalkan</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Tanggal Berangkat</label>
                  <input
                    type="date"
                    required
                    value={formState.tglBerangkat}
                    onChange={(e) => setFormState({ ...formState, tglBerangkat: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Tanggal Kembali <span className="font-normal text-blue-700">({formTripDays} hari)</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formState.tglKembali}
                    onChange={(e) => setFormState({ ...formState, tglKembali: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Tanggal Ditetapkan</label>
                  <input
                    type="date"
                    value={formState.issuedDate}
                    onChange={(e) => setFormState({ ...formState, issuedDate: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              {/* Section 2: Primary Official & Followers */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Pelaksana Tugas Utama (Pejabat Kecamatan)
                    </label>
                    <select
                      required
                      value={formState.pejabatUtamaId}
                      onChange={(e) => setFormState({ ...formState, pejabatUtamaId: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                    >
                      {officials.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.fullName} — {o.position} ({o.rankGrade || '-'} · NIP {o.nip || '-'})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Tingkat Biaya</label>
                    <select
                      value={formState.tingkatBiaya}
                      onChange={(e) => setFormState({ ...formState, tingkatBiaya: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      <option value="Tingkat A">Tingkat A (Pimpinan)</option>
                      <option value="Tingkat B">Tingkat B (Eselon III)</option>
                      <option value="Tingkat C">Tingkat C (Eselon IV / Pejabat)</option>
                      <option value="Tingkat D">Tingkat D (Staf / Pelaksana)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700">Pengikut Perjalanan Dinas</span>
                    <button
                      type="button"
                      onClick={() => {
                        const candidate = officials.find(
                          (o) =>
                            o.id !== formState.pejabatUtamaId &&
                            !formState.followers.some((f) => f.pejabatId === o.id),
                        );
                        setFormState({
                          ...formState,
                          followers: [
                            ...formState.followers,
                            { pejabatId: candidate?.id ?? officials[0]?.id ?? 0, keterangan: 'Pendamping' },
                          ],
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-[#0F294A] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F294A] hover:bg-blue-50 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> Tambah Pengikut
                    </button>
                  </div>
                  {formState.followers.map((f, idx) => (
                    <div key={idx} className="flex flex-wrap items-center gap-2">
                      <select
                        value={f.pejabatId}
                        onChange={(e) => {
                          const next = [...formState.followers];
                          next[idx] = { ...next[idx], pejabatId: Number(e.target.value) };
                          setFormState({ ...formState, followers: next });
                        }}
                        className="flex-1 min-w-[220px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        {officials.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.fullName} — {o.position}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={f.keterangan}
                        onChange={(e) => {
                          const next = [...formState.followers];
                          next[idx] = { ...next[idx], keterangan: e.target.value };
                          setFormState({ ...formState, followers: next });
                        }}
                        placeholder="Keterangan peran"
                        className="w-44 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setFormState({
                            ...formState,
                            followers: formState.followers.filter((_, i) => i !== idx),
                          });
                        }}
                        className="rounded border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 3: Purpose & Budget Code */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Maksud Perjalanan Dinas</label>
                  <textarea
                    rows={2}
                    required
                    value={formState.maksudPerjalanan}
                    onChange={(e) => setFormState({ ...formState, maksudPerjalanan: e.target.value })}
                    placeholder="Contoh: Menghadiri rapat koordinasi percepatan penurunan stunting tingkat Kabupaten Sumedang..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Alat Angkut</label>
                  <input
                    type="text"
                    required
                    value={formState.alatAngkut}
                    onChange={(e) => setFormState({ ...formState, alatAngkut: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Pembebanan Anggaran (Kode Rekening DPA/APBDes)
                  </label>
                  <select
                    value={formState.budgetCodeId ?? ''}
                    onChange={(e) => {
                      const id = e.target.value ? Number(e.target.value) : null;
                      const found = budgetCodes.find((b) => b.id === id);
                      setFormState({
                        ...formState,
                        budgetCodeId: id,
                        kodeRekeningApbdes: found?.code ?? formState.kodeRekeningApbdes,
                      });
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  >
                    {budgetCodes.map((b) => {
                      const rem = b.annualBudget - Number(b.usedAmount ?? 0);
                      return (
                        <option key={b.id} value={b.id}>
                          {b.code} — {b.name} (Sisa {formatRupiah(rem)})
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Section 4: Interactive GIS Route Picker */}
              <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold text-[#0F294A]">
                      Lokasi Tujuan &amp; Kalkulator Rute GIS (Tanpa API Key)
                    </h3>
                    <p className="text-[11px] text-slate-600">
                      Klik atau geser pin oranye (T) pada peta dari Kantor Kecamatan (K).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={applyDistanceToTransport}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                  >
                    <Fuel className="h-3.5 w-3.5" />
                    Gunakan ke Biaya Transport (PP)
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Nama Lokasi Tujuan</label>
                    <input
                      type="text"
                      required
                      value={formState.lokasiTujuanNama}
                      onChange={(e) => setFormState({ ...formState, lokasiTujuanNama: e.target.value })}
                      placeholder="Contoh: Gedung Sate Bandung"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Latitude Tujuan</label>
                    <input
                      type="number"
                      step="0.00001"
                      required
                      value={formState.tujuanLat}
                      onChange={(e) => setFormState({ ...formState, tujuanLat: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Longitude Tujuan</label>
                    <input
                      type="number"
                      step="0.00001"
                      required
                      value={formState.tujuanLng}
                      onChange={(e) => setFormState({ ...formState, tujuanLng: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono"
                    />
                  </div>
                </div>

                <SppdRouteMap
                  mode="picker"
                  originLat={originLat}
                  originLng={originLng}
                  originName={formState.lokasiBerangkat}
                  roadFactor={settings.roadFactor}
                  selectedLat={formState.tujuanLat}
                  selectedLng={formState.tujuanLng}
                  selectedName={formState.lokasiTujuanNama}
                  presets={mapPresets}
                  onPickDestination={(lat, lng, suggestedName) => {
                    setFormState((prev) =>
                      prev
                        ? {
                            ...prev,
                            tujuanLat: lat,
                            tujuanLng: lng,
                            lokasiTujuanNama: suggestedName || prev.lokasiTujuanNama,
                          }
                        : prev,
                    );
                  }}
                  heightClass="h-[290px]"
                />

                <div className="flex flex-wrap items-center gap-4 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-mono tabular-nums">
                  <span>Jarak lurus (Haversine): <b>{formDistance.straightKm} km</b></span>
                  <span>Faktor jalan: <b>×{settings.roadFactor}</b></span>
                  <span className="text-blue-700">Estimasi sekali jalan: <b>{formDistance.roadKm} km</b></span>
                  <span className="text-emerald-700">Estimasi PP: <b>{(formDistance.roadKm * 2).toFixed(1)} km</b></span>
                </div>
              </div>

              {/* Section 5: Dynamic Costs */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-extrabold text-[#0F294A]">Rincian Biaya Perjalanan Dinas</h3>
                    <p className="text-[11px] text-slate-500">
                      Sistem memberi peringatan otomatis bila satuan melebihi plafon SHSR 2025.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setFormState({
                        ...formState,
                        costs: [
                          ...formState.costs,
                          {
                            jenisBiaya: 'Uang Harian',
                            uraian: '',
                            satuan: 'OH',
                            volume: 1,
                            hargaSatuan: settings.dailyAllowanceInRegion,
                            subtotal: settings.dailyAllowanceInRegion,
                            buktiFile: '',
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-[#0F294A] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F294A] hover:bg-blue-50 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Tambah Baris Biaya
                  </button>
                </div>

                <div className="space-y-2">
                  {formState.costs.map((c, idx) => {
                    const warn = ceilingWarningForCost(c);
                    const sub = Math.round(Number(c.volume || 0) * Number(c.hargaSatuan || 0));
                    return (
                      <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <select
                            value={c.jenisBiaya}
                            onChange={(e) => {
                              const next = [...formState.costs];
                              next[idx] = { ...next[idx], jenisBiaya: e.target.value };
                              setFormState({ ...formState, costs: next });
                            }}
                            className="sm:col-span-2 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          >
                            {COST_TYPES.map((t) => (
                              <option key={t} value={t}>{t}</option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={c.uraian}
                            onChange={(e) => {
                              const next = [...formState.costs];
                              next[idx] = { ...next[idx], uraian: e.target.value };
                              setFormState({ ...formState, costs: next });
                            }}
                            placeholder="Uraian biaya"
                            className="sm:col-span-3 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          />
                          <input
                            type="number"
                            step="0.5"
                            min="0.1"
                            value={c.volume}
                            onChange={(e) => {
                              const next = [...formState.costs];
                              next[idx] = { ...next[idx], volume: Number(e.target.value) };
                              setFormState({ ...formState, costs: next });
                            }}
                            className="sm:col-span-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono"
                          />
                          <input
                            type="text"
                            value={c.satuan}
                            onChange={(e) => {
                              const next = [...formState.costs];
                              next[idx] = { ...next[idx], satuan: e.target.value };
                              setFormState({ ...formState, costs: next });
                            }}
                            placeholder="Sat."
                            className="sm:col-span-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          />
                          <input
                            type="number"
                            min="0"
                            value={c.hargaSatuan}
                            onChange={(e) => {
                              const next = [...formState.costs];
                              next[idx] = { ...next[idx], hargaSatuan: Number(e.target.value) };
                              setFormState({ ...formState, costs: next });
                            }}
                            className="sm:col-span-2 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono"
                          />
                          <div className="sm:col-span-2 text-right font-mono text-xs font-bold text-[#0F294A] tabular-nums">
                            {formatRupiah(sub)}
                          </div>
                          <div className="sm:col-span-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                setFormState({
                                  ...formState,
                                  costs: formState.costs.filter((_, i) => i !== idx),
                                })
                              }
                              className="rounded border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2">
                            <label className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                              <Upload className="h-3 w-3" />
                              {uploadingCostIdx === idx ? 'Mengunggah...' : 'Upload Bukti'}
                              <input
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png,.webp"
                                className="hidden"
                                onChange={(e) => void handleUploadCostReceipt(idx, e.target.files?.[0] ?? null)}
                              />
                            </label>
                            {c.buktiFile && (
                              <a
                                href={c.buktiFile}
                                target="_blank"
                                rel="noreferrer"
                                className="text-blue-700 underline font-semibold"
                              >
                                Lihat Bukti
                              </a>
                            )}
                          </div>
                          {warn && (
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                              <AlertTriangle className="h-3 w-3" /> {warn}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end rounded-lg bg-[#0F294A]/5 border border-[#0F294A]/20 px-4 py-2 text-sm font-extrabold text-[#0F294A] font-mono tabular-nums">
                  Total Estimasi Biaya: {formatRupiah(formTotalCost)}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Keterangan Lain-lain</label>
                <input
                  type="text"
                  value={formState.keteranganLain}
                  onChange={(e) => setFormState({ ...formState, keteranganLain: e.target.value })}
                  placeholder="Catatan tambahan (opsional)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={formSaving}
                className="civic-3d-btn rounded-lg bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#193F6F] disabled:opacity-60 cursor-pointer"
              >
                {formSaving ? 'Menyimpan...' : formState.id ? 'Simpan Perubahan' : 'Terbitkan SPPD'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: INPUT LAPORAN HASIL */}
      {reportTarget && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/70 p-4">
          <form
            onSubmit={handleSaveReport}
            className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="flex items-center justify-between bg-[#0F294A] px-5 py-3.5 text-white">
              <div>
                <h2 className="text-sm font-bold">Laporan Hasil Perjalanan Dinas</h2>
                <p className="text-[11px] text-slate-300">
                  {reportTarget.noSppd} — {reportTarget.lokasiTujuanNama}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tanggal Pelaporan</label>
                <input
                  type="date"
                  required
                  value={reportForm.tglLapor}
                  onChange={(e) => setReportForm({ ...reportForm, tglLapor: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Ringkasan Hasil Kegiatan</label>
                <textarea
                  rows={4}
                  required
                  value={reportForm.ringkasanHasil}
                  onChange={(e) => setReportForm({ ...reportForm, ringkasanHasil: e.target.value })}
                  placeholder="Tuliskan poin utama hasil rapat, koordinasi, atau monitoring..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Saran dan Tindak Lanjut</label>
                <textarea
                  rows={3}
                  value={reportForm.saranTindakLanjut}
                  onChange={(e) => setReportForm({ ...reportForm, saranTindakLanjut: e.target.value })}
                  placeholder="Langkah lanjutan atau rekomendasi untuk kecamatan..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">Foto Dokumentasi (Bukti Kehadiran)</label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    {reportUploading ? 'Mengunggah...' : 'Unggah Foto'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleUploadReportPhoto(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  {reportForm.fotoDokumentasi && safeImageUrl(reportForm.fotoDokumentasi) && (
                    <img
                      src={safeImageUrl(reportForm.fotoDokumentasi)}
                      alt="Pratinjau dokumentasi"
                      className="h-20 w-32 rounded-lg border border-slate-200 object-cover"
                    />
                  )}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reportForm.markCompleted}
                  onChange={(e) => setReportForm({ ...reportForm, markCompleted: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Otomatis ubah status SPPD menjadi <b>Selesai</b> setelah laporan disimpan
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={reportSaving}
                className="civic-3d-btn rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                {reportSaving ? 'Menyimpan...' : 'Simpan Laporan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: BUDGET CODE CRUD */}
      {budgetModalOpen && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/70 p-4">
          <form
            onSubmit={handleSaveBudget}
            className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="flex items-center justify-between bg-[#0F294A] px-5 py-3.5 text-white">
              <h2 className="text-sm font-bold">
                {budgetForm.id ? 'Edit Kode Rekening DPA/APBDes' : 'Tambah Kode Rekening Baru'}
              </h2>
              <button type="button" onClick={() => setBudgetModalOpen(false)} className="rounded bg-white/10 p-1 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Kode Rekening</label>
                  <input
                    type="text"
                    required
                    value={budgetForm.code}
                    onChange={(e) => setBudgetForm({ ...budgetForm, code: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Tahun Anggaran</label>
                  <input
                    type="number"
                    required
                    value={budgetForm.fiscalYear}
                    onChange={(e) => setBudgetForm({ ...budgetForm, fiscalYear: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Nama Belanja</label>
                <input
                  type="text"
                  required
                  value={budgetForm.name}
                  onChange={(e) => setBudgetForm({ ...budgetForm, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Kategori</label>
                  <input
                    type="text"
                    required
                    value={budgetForm.category}
                    onChange={(e) => setBudgetForm({ ...budgetForm, category: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Pagu Tahunan (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={budgetForm.annualBudget}
                    onChange={(e) => setBudgetForm({ ...budgetForm, annualBudget: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Keterangan</label>
                <textarea
                  rows={2}
                  value={budgetForm.description}
                  onChange={(e) => setBudgetForm({ ...budgetForm, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={budgetForm.isActive}
                  onChange={(e) => setBudgetForm({ ...budgetForm, isActive: e.target.checked })}
                />
                Kode rekening aktif digunakan
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button type="button" onClick={() => setBudgetModalOpen(false)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold cursor-pointer">
                Batal
              </button>
              <button type="submit" disabled={budgetSaving} className="civic-3d-btn rounded-lg bg-[#0F294A] px-5 py-2 text-xs font-bold text-white cursor-pointer">
                {budgetSaving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: F4 PRINT PREVIEW */}
      {printRecord && (
        <SppdPrintPreviewModal
          record={printRecord}
          profile={data.profile}
          settings={data.sppdSettings ?? null}
          officials={officials}
          onClose={() => setPrintRecord(null)}
        />
      )}
    </div>
  );
}
