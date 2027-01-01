import React, { useMemo, useRef, useState } from 'react';
import {
  Building2,
  Download,
  FileBarChart2,
  Landmark,
  MapPin,
  Pencil,
  Plus,
  Printer,
  Search,
  Store,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { BumdesaEntity, KdmpEntity, UmkmEntity, Village } from '../../shared/types';
import { formatRupiah, safeImageUrl } from '../../shared/format';
import { authFetch, uploadServerFile } from '../../lib/api';
import { KeylessMapPicker } from '../KeylessMapPicker';
import {
  downloadEconomyTemplate,
  exportRowsToExcel,
  parseEconomyImportRows,
} from '../../lib/excelTemplates';
import { SpreadsheetImportModal } from './SpreadsheetImportModal';

export type EconomySubTab = 'bumdesa' | 'umkm' | 'kdmp';

interface BidangEkonomiModuleProps {
  subTab: EconomySubTab;
  onSubTabChange: (tab: EconomySubTab) => void;
  villages: Village[];
  bumdesa: BumdesaEntity[];
  umkm: UmkmEntity[];
  kdmp: KdmpEntity[];
  mapCenter: [number, number];
  canDelete: boolean;
  onRefresh: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const GERAI_OPTIONS = [
  'Gerai Sembako Murah',
  'Unit Simpan Pinjam (USP)',
  'Apotek / Klinik Desa',
  'Logistik & Gudang Beku (Cold Storage)',
  'Agen Pupuk & Sarana Tani',
  'Unit Jasa & Digitalisasi',
];

const UMKM_CATEGORIES = ['Kuliner', 'Kerajinan', 'Fashion', 'Pertanian/Olahan', 'Jasa', 'Perdagangan'];

export const BidangEkonomiModule: React.FC<BidangEkonomiModuleProps> = ({
  subTab,
  onSubTabChange,
  villages,
  bumdesa,
  umkm,
  kdmp,
  mapCenter,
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
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [bumForm, setBumForm] = useState({
    villageId: villages[0]?.id ?? 0,
    name: '',
    officeAddress: '',
    latitude: null as number | null,
    longitude: null as number | null,
    legalEntityStatus: 'Berbadan Hukum',
    legalEntityNo: '',
    legalEntityDate: '',
    skNumber: '',
    skDate: '',
    direktur: '',
    sekretaris: '',
    bendahara: '',
    pengawas: '',
    penasihat: '',
    businessUnitsText: '',
    vision: '',
    mission: '',
    featuredProducts: '',
    initialCapital: 0,
    annualRevenue: 0,
    employeeCount: 0,
    phone: '',
    operationalStatus: 'Aktif',
  });

  const [umkmForm, setUmkmForm] = useState({
    villageId: villages[0]?.id ?? 0,
    businessName: '',
    ownerName: '',
    category: 'Kuliner',
    address: '',
    latitude: null as number | null,
    longitude: null as number | null,
    phone: '',
    productName: '',
    productPhotoUrl: '',
    hasNib: false,
    nibNumber: '',
    hasHalal: false,
    halalNumber: '',
    marketingChannel: 'Offline' as 'Online' | 'Offline' | 'Keduanya',
    marketingLink: '',
    monthlyTurnover: 0,
    isActive: true,
  });

  const [kdmpForm, setKdmpForm] = useState({
    villageId: villages[0]?.id ?? 0,
    entityType: 'KDMP' as 'KDMP' | 'KKMP',
    name: '',
    address: '',
    latitude: null as number | null,
    longitude: null as number | null,
    musdesusNo: '',
    musdesusDate: '',
    notaryActNo: '',
    ahuLegalNo: '',
    nib: '',
    npwp: '',
    ketua: '',
    sekretaris: '',
    bendahara: '',
    pengawasExOfficio: '',
    pengawasInternal: '',
    membersMale: 0,
    membersFemale: 0,
    principalSavings: 0,
    mandatorySavings: 0,
    workingCapital: 0,
    geraiUnitsJson: [] as string[],
    simkopdesStatus: 'Terdaftar',
    operationalStatus: 'Aktif',
    notes: '',
  });

  const q = search.trim().toLowerCase();
  const filteredBumdesa = useMemo(
    () => bumdesa.filter((b) => (villageFilter === 'all' || String(b.villageId) === villageFilter) && (!q || `${b.name} ${b.villageName ?? ''} ${b.featuredProducts}`.toLowerCase().includes(q))),
    [bumdesa, villageFilter, q],
  );
  const filteredUmkm = useMemo(
    () => umkm.filter((u) => (villageFilter === 'all' || String(u.villageId) === villageFilter) && (!q || `${u.businessName} ${u.ownerName} ${u.productName} ${u.villageName ?? ''}`.toLowerCase().includes(q))),
    [umkm, villageFilter, q],
  );
  const filteredKdmp = useMemo(
    () => kdmp.filter((k) => (villageFilter === 'all' || String(k.villageId) === villageFilter) && (!q || `${k.name} ${k.entityType} ${k.villageName ?? ''}`.toLowerCase().includes(q))),
    [kdmp, villageFilter, q],
  );

  const openCreate = () => {
    const defaultVid = villageFilter !== 'all' ? Number(villageFilter) : (villages[0]?.id ?? 0);
    setEditId(null);
    if (subTab === 'bumdesa') {
      setBumForm({
        villageId: defaultVid,
        name: '',
        officeAddress: '',
        latitude: mapCenter[0],
        longitude: mapCenter[1],
        legalEntityStatus: 'Berbadan Hukum',
        legalEntityNo: '',
        legalEntityDate: '',
        skNumber: '',
        skDate: '',
        direktur: '',
        sekretaris: '',
        bendahara: '',
        pengawas: '',
        penasihat: '',
        businessUnitsText: '',
        vision: '',
        mission: '',
        featuredProducts: '',
        initialCapital: 0,
        annualRevenue: 0,
        employeeCount: 0,
        phone: '',
        operationalStatus: 'Aktif',
      });
    } else if (subTab === 'umkm') {
      setUmkmForm({
        villageId: defaultVid,
        businessName: '',
        ownerName: '',
        category: 'Kuliner',
        address: '',
        latitude: mapCenter[0],
        longitude: mapCenter[1],
        phone: '',
        productName: '',
        productPhotoUrl: '',
        hasNib: false,
        nibNumber: '',
        hasHalal: false,
        halalNumber: '',
        marketingChannel: 'Offline',
        marketingLink: '',
        monthlyTurnover: 0,
        isActive: true,
      });
    } else {
      setKdmpForm({
        villageId: defaultVid,
        entityType: 'KDMP',
        name: '',
        address: '',
        latitude: mapCenter[0],
        longitude: mapCenter[1],
        musdesusNo: '',
        musdesusDate: '',
        notaryActNo: '',
        ahuLegalNo: '',
        nib: '',
        npwp: '',
        ketua: '',
        sekretaris: '',
        bendahara: '',
        pengawasExOfficio: '',
        pengawasInternal: '',
        membersMale: 0,
        membersFemale: 0,
        principalSavings: 0,
        mandatorySavings: 0,
        workingCapital: 0,
        geraiUnitsJson: ['Gerai Sembako Murah'],
        simkopdesStatus: 'Proses Verifikasi',
        operationalStatus: 'Aktif',
        notes: '',
      });
    }
    setModalOpen(true);
  };

  const openEditBumdesa = (b: BumdesaEntity) => {
    setEditId(b.id);
    setBumForm({
      villageId: b.villageId,
      name: b.name,
      officeAddress: b.officeAddress,
      latitude: b.latitude,
      longitude: b.longitude,
      legalEntityStatus: b.legalEntityStatus,
      legalEntityNo: b.legalEntityNo,
      legalEntityDate: b.legalEntityDate,
      skNumber: b.skNumber,
      skDate: b.skDate,
      direktur: b.managementJson?.direktur ?? '',
      sekretaris: b.managementJson?.sekretaris ?? '',
      bendahara: b.managementJson?.bendahara ?? '',
      pengawas: b.managementJson?.pengawas ?? '',
      penasihat: b.managementJson?.penasihat ?? '',
      businessUnitsText: (b.businessUnitsJson ?? []).join(', '),
      vision: b.vision,
      mission: b.mission,
      featuredProducts: b.featuredProducts,
      initialCapital: Number(b.initialCapital ?? 0),
      annualRevenue: Number(b.annualRevenue ?? 0),
      employeeCount: Number(b.employeeCount ?? 0),
      phone: b.phone,
      operationalStatus: b.operationalStatus,
    });
    setModalOpen(true);
  };

  const openEditUmkm = (u: UmkmEntity) => {
    setEditId(u.id);
    setUmkmForm({
      villageId: u.villageId,
      businessName: u.businessName,
      ownerName: u.ownerName,
      category: u.category,
      address: u.address,
      latitude: u.latitude,
      longitude: u.longitude,
      phone: u.phone,
      productName: u.productName,
      productPhotoUrl: u.productPhotoUrl,
      hasNib: u.hasNib,
      nibNumber: u.nibNumber,
      hasHalal: u.hasHalal,
      halalNumber: u.halalNumber,
      marketingChannel: (u.marketingChannel === 'Online' || u.marketingChannel === 'Keduanya' ? u.marketingChannel : 'Offline'),
      marketingLink: u.marketingLink,
      monthlyTurnover: Number(u.monthlyTurnover ?? 0),
      isActive: u.isActive,
    });
    setModalOpen(true);
  };

  const openEditKdmp = (k: KdmpEntity) => {
    setEditId(k.id);
    setKdmpForm({
      villageId: k.villageId,
      entityType: k.entityType === 'KKMP' ? 'KKMP' : 'KDMP',
      name: k.name,
      address: k.address,
      latitude: k.latitude,
      longitude: k.longitude,
      musdesusNo: k.musdesusNo,
      musdesusDate: k.musdesusDate,
      notaryActNo: k.notaryActNo,
      ahuLegalNo: k.ahuLegalNo,
      nib: k.nib,
      npwp: k.npwp,
      ketua: k.managementJson?.ketua ?? '',
      sekretaris: k.managementJson?.sekretaris ?? '',
      bendahara: k.managementJson?.bendahara ?? '',
      pengawasExOfficio: k.managementJson?.pengawasExOfficio ?? '',
      pengawasInternal: k.managementJson?.pengawasInternal ?? '',
      membersMale: k.membersMale,
      membersFemale: k.membersFemale,
      principalSavings: Number(k.principalSavings ?? 0),
      mandatorySavings: Number(k.mandatorySavings ?? 0),
      workingCapital: Number(k.workingCapital ?? 0),
      geraiUnitsJson: Array.isArray(k.geraiUnitsJson) ? k.geraiUnitsJson : [],
      simkopdesStatus: k.simkopdesStatus,
      operationalStatus: k.operationalStatus,
      notes: k.notes,
    });
    setModalOpen(true);
  };

  const handlePhotoUpload = async (file: File) => {
    setUploadingPhoto(true);
    try {
      const res = await uploadServerFile('/api/admin/upload/image', file);
      setUmkmForm((prev) => ({ ...prev, productPhotoUrl: res.url }));
      onNotify('success', 'Foto produk UMKM berhasil diunggah.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (subTab === 'bumdesa') {
        const units = bumForm.businessUnitsText.split(',').map((s) => s.trim()).filter(Boolean);
        await authFetch(editId ? `/api/admin/bumdesa/${editId}` : '/api/admin/bumdesa', {
          method: editId ? 'PUT' : 'POST',
          body: JSON.stringify({
            villageId: bumForm.villageId,
            name: bumForm.name,
            officeAddress: bumForm.officeAddress || '-',
            latitude: bumForm.latitude,
            longitude: bumForm.longitude,
            legalEntityStatus: bumForm.legalEntityStatus,
            legalEntityNo: bumForm.legalEntityNo || '-',
            legalEntityDate: bumForm.legalEntityDate,
            skNumber: bumForm.skNumber || '-',
            skDate: bumForm.skDate,
            managementJson: {
              direktur: bumForm.direktur,
              sekretaris: bumForm.sekretaris,
              bendahara: bumForm.bendahara,
              pengawas: bumForm.pengawas,
              penasihat: bumForm.penasihat,
            },
            businessUnitsJson: units,
            vision: bumForm.vision,
            mission: bumForm.mission,
            featuredProducts: bumForm.featuredProducts,
            initialCapital: Number(bumForm.initialCapital || 0),
            annualRevenue: Number(bumForm.annualRevenue || 0),
            employeeCount: Number(bumForm.employeeCount || 0),
            phone: bumForm.phone || '-',
            operationalStatus: bumForm.operationalStatus,
          }),
        });
      } else if (subTab === 'umkm') {
        await authFetch(editId ? `/api/admin/umkm/${editId}` : '/api/admin/umkm', {
          method: editId ? 'PUT' : 'POST',
          body: JSON.stringify(umkmForm),
        });
      } else {
        await authFetch(editId ? `/api/admin/kdmp/${editId}` : '/api/admin/kdmp', {
          method: editId ? 'PUT' : 'POST',
          body: JSON.stringify({
            villageId: kdmpForm.villageId,
            entityType: kdmpForm.entityType,
            name: kdmpForm.name,
            address: kdmpForm.address || '-',
            latitude: kdmpForm.latitude,
            longitude: kdmpForm.longitude,
            musdesusNo: kdmpForm.musdesusNo || '-',
            musdesusDate: kdmpForm.musdesusDate,
            notaryActNo: kdmpForm.notaryActNo || '-',
            ahuLegalNo: kdmpForm.ahuLegalNo || '-',
            nib: kdmpForm.nib || '-',
            npwp: kdmpForm.npwp || '-',
            managementJson: {
              ketua: kdmpForm.ketua,
              sekretaris: kdmpForm.sekretaris,
              bendahara: kdmpForm.bendahara,
              pengawasExOfficio: kdmpForm.pengawasExOfficio,
              pengawasInternal: kdmpForm.pengawasInternal,
            },
            membersMale: Number(kdmpForm.membersMale || 0),
            membersFemale: Number(kdmpForm.membersFemale || 0),
            principalSavings: Number(kdmpForm.principalSavings || 0),
            mandatorySavings: Number(kdmpForm.mandatorySavings || 0),
            workingCapital: Number(kdmpForm.workingCapital || 0),
            geraiUnitsJson: kdmpForm.geraiUnitsJson,
            simkopdesStatus: kdmpForm.simkopdesStatus,
            operationalStatus: kdmpForm.operationalStatus,
            notes: kdmpForm.notes,
          }),
        });
      }
      onNotify('success', 'Data bidang ekonomi berhasil disimpan.');
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan data.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    const endpoint = subTab === 'bumdesa' ? '/api/admin/bumdesa' : subTab === 'umkm' ? '/api/admin/umkm' : '/api/admin/kdmp';
    try {
      await authFetch(`${endpoint}/${id}`, { method: 'DELETE' });
      onNotify('success', 'Data berhasil dihapus.');
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus data.');
    }
  };

  const toggleGerai = (unit: string) => {
    setKdmpForm((prev) => ({
      ...prev,
      geraiUnitsJson: prev.geraiUnitsJson.includes(unit)
        ? prev.geraiUnitsJson.filter((u) => u !== unit)
        : [...prev.geraiUnitsJson, unit],
    }));
  };

  return (
    <div className="space-y-6">
      {/* Sub-menu Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
          {([
            { id: 'bumdesa' as EconomySubTab, label: '1. BUMDesa', icon: Building2 },
            { id: 'umkm' as EconomySubTab, label: '2. UMKM', icon: Store },
            { id: 'kdmp' as EconomySubTab, label: '3. KDMP / KKMP', icon: Landmark },
          ]).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSubTabChange(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  active ? 'bg-[#0F294A] text-white shadow-sm' : 'text-slate-600 hover:text-[#0F294A] hover:bg-white/80'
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
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#059669] text-white hover:bg-[#047857] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah {subTab === 'bumdesa' ? 'BUMDesa' : subTab === 'umkm' ? 'UMKM' : 'KDMP/KKMP'}
          </button>
        </div>
      </div>

      {showRecap && (
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0F294A]">
                Laporan Rekapitulasi {subTab === 'bumdesa' ? 'BUMDesa' : subTab === 'umkm' ? 'UMKM Binaan' : 'KDMP / KKMP'} per Desa
              </h3>
              <p className="text-xs text-slate-500">Agregat jumlah unit, legalitas, omzet/modal, dan anggota.</p>
            </div>
            <div className="flex items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => {
                  if (subTab === 'bumdesa') {
                    exportRowsToExcel(
                      'rekap-bumdesa.xlsx',
                      'Rekap BUMDesa',
                      ['Kode', 'Desa', 'Jumlah BUMDesa', 'Berbadan Hukum', 'Total Modal Awal', 'Total Omzet Tahunan'],
                      villages.map((v) => {
                        const list = bumdesa.filter((b) => b.villageId === v.id);
                        return [
                          v.kemendagriCode,
                          `${v.statusType} ${v.name}`,
                          list.length,
                          list.filter((b) => b.legalEntityStatus === 'Berbadan Hukum').length,
                          list.reduce((s, b) => s + Number(b.initialCapital || 0), 0),
                          list.reduce((s, b) => s + Number(b.annualRevenue || 0), 0),
                        ];
                      }),
                    );
                  } else if (subTab === 'umkm') {
                    exportRowsToExcel(
                      'rekap-umkm.xlsx',
                      'Rekap UMKM',
                      ['Kode', 'Desa', 'Jumlah UMKM', 'Memiliki NIB', 'Bersertifikat Halal', 'Total Omzet Bulanan'],
                      villages.map((v) => {
                        const list = umkm.filter((u) => u.villageId === v.id);
                        return [
                          v.kemendagriCode,
                          `${v.statusType} ${v.name}`,
                          list.length,
                          list.filter((u) => u.hasNib).length,
                          list.filter((u) => u.hasHalal).length,
                          list.reduce((s, u) => s + Number(u.monthlyTurnover || 0), 0),
                        ];
                      }),
                    );
                  } else {
                    exportRowsToExcel(
                      'rekap-kdmp-kkmp.xlsx',
                      'Rekap KDMP',
                      ['Kode', 'Desa', 'Jumlah Koperasi', 'Total Anggota', 'Total Modal Kerja', 'Terdaftar SIMKOPDES'],
                      villages.map((v) => {
                        const list = kdmp.filter((k) => k.villageId === v.id);
                        return [
                          v.kemendagriCode,
                          `${v.statusType} ${v.name}`,
                          list.length,
                          list.reduce((s, k) => s + Number(k.membersMale || 0) + Number(k.membersFemale || 0), 0),
                          list.reduce((s, k) => s + Number(k.workingCapital || 0), 0),
                          list.filter((k) => k.simkopdesStatus === 'Terdaftar').length,
                        ];
                      }),
                    );
                  }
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
                  <th className="px-3 py-2 font-semibold">Desa / Kelurahan</th>
                  <th className="px-3 py-2 font-semibold text-right">Jumlah</th>
                  <th className="px-3 py-2 font-semibold text-right">
                    {subTab === 'bumdesa' ? 'Berbadan Hukum' : subTab === 'umkm' ? 'Ber-NIB / Halal' : 'Total Anggota'}
                  </th>
                  <th className="px-3 py-2 font-semibold text-right">
                    {subTab === 'bumdesa' ? 'Total Omzet/Thn' : subTab === 'umkm' ? 'Total Omzet/Bln' : 'Total Modal Kerja'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {villages.map((v) => {
                  if (subTab === 'bumdesa') {
                    const list = bumdesa.filter((b) => b.villageId === v.id);
                    return (
                      <tr key={v.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-semibold text-[#0F294A]">{v.statusType} {v.name}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{list.length}</td>
                        <td className="px-3 py-2 text-right font-mono text-emerald-700 tabular-nums">{list.filter((b) => b.legalEntityStatus === 'Berbadan Hukum').length}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{formatRupiah(list.reduce((s, b) => s + Number(b.annualRevenue || 0), 0))}</td>
                      </tr>
                    );
                  }
                  if (subTab === 'umkm') {
                    const list = umkm.filter((u) => u.villageId === v.id);
                    return (
                      <tr key={v.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-semibold text-[#0F294A]">{v.statusType} {v.name}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{list.length}</td>
                        <td className="px-3 py-2 text-right font-mono text-emerald-700 tabular-nums">{list.filter((u) => u.hasNib).length} / {list.filter((u) => u.hasHalal).length}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{formatRupiah(list.reduce((s, u) => s + Number(u.monthlyTurnover || 0), 0))}</td>
                      </tr>
                    );
                  }
                  const list = kdmp.filter((k) => k.villageId === v.id);
                  return (
                    <tr key={v.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-semibold text-[#0F294A]">{v.statusType} {v.name}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{list.length}</td>
                      <td className="px-3 py-2 text-right font-mono text-emerald-700 tabular-nums">{list.reduce((s, k) => s + Number(k.membersMale || 0) + Number(k.membersFemale || 0), 0)}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{formatRupiah(list.reduce((s, k) => s + Number(k.workingCapital || 0), 0))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">Total BUMDesa</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#0F294A] mt-1">{bumdesa.length}</div>
          <div className="text-[11px] text-emerald-700 mt-0.5">{bumdesa.filter((b) => b.legalEntityStatus === 'Berbadan Hukum').length} berbadan hukum</div>
        </div>
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">Total UMKM Binaan</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#1D4ED8] mt-1">{umkm.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{umkm.filter((u) => u.hasNib).length} ber-NIB · {umkm.filter((u) => u.hasHalal).length} bersertifikat halal</div>
        </div>
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">KDMP / KKMP</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#EA580C] mt-1">{kdmp.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{kdmp.filter((k) => k.simkopdesStatus === 'Terdaftar').length} terdaftar SIMKOPDES</div>
        </div>
        <div className="civic-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">Total Anggota Koperasi</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#059669] mt-1">
            {kdmp.reduce((s, k) => s + Number(k.membersMale || 0) + Number(k.membersFemale || 0), 0).toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Sesuai Inpres No. 9 Tahun 2025</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama usaha, produk, atau desa..."
            className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
          />
        </div>
        <select
          value={villageFilter}
          onChange={(e) => setVillageFilter(e.target.value)}
          className="text-xs font-medium px-3 py-2 rounded-lg border border-slate-300 bg-white"
        >
          <option value="all">Seluruh Desa ({villages.length})</option>
          {villages.map((v) => (
            <option key={v.id} value={String(v.id)}>{v.statusType} {v.name}</option>
          ))}
        </select>
      </div>

      {/* Content Views */}
      {subTab === 'bumdesa' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredBumdesa.map((b) => (
            <article key={b.id} className="civic-card bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold text-[#059669]">{b.villageName} · {b.legalEntityStatus} · {b.operationalStatus}</div>
                  <h4 className="text-base font-bold text-[#0F294A] mt-0.5">{b.name}</h4>
                  <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" /> {b.officeAddress}
                    {b.latitude != null && b.longitude != null && (
                      <span className="font-mono text-[10px] text-slate-400 ml-1">({b.latitude.toFixed(4)}, {b.longitude.toFixed(4)})</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={() => openEditBumdesa(b)} className="p-1.5 rounded border border-slate-200 text-slate-600 hover:text-[#0F294A] cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                  {canDelete && <button type="button" onClick={() => handleDelete(b.id)} className="p-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                <div><span className="text-slate-500">Direktur:</span> <strong className="text-slate-800">{b.managementJson?.direktur || '-'}</strong></div>
                <div><span className="text-slate-500">Sekretaris:</span> <strong className="text-slate-800">{b.managementJson?.sekretaris || '-'}</strong></div>
                <div><span className="text-slate-500">Bendahara:</span> <strong className="text-slate-800">{b.managementJson?.bendahara || '-'}</strong></div>
                <div><span className="text-slate-500">Pengawas:</span> <strong className="text-slate-800">{b.managementJson?.pengawas || '-'}</strong></div>
              </div>

              <div className="text-xs text-slate-600 space-y-1">
                <div><span className="text-slate-500">Badan Hukum:</span> <span className="font-mono">{b.legalEntityNo || '-'}</span></div>
                <div><span className="text-slate-500">SK Penetapan:</span> <span className="font-mono">{b.skNumber || '-'}</span></div>
                <div><span className="text-slate-500">Unit Usaha:</span> {(b.businessUnitsJson ?? []).join(', ') || '-'}</div>
                <div><span className="text-slate-500">Produk Unggulan:</span> <strong className="text-slate-800">{b.featuredProducts || '-'}</strong></div>
                <div><span className="text-slate-500">Modal / Omzet Tahunan:</span> <span className="font-mono tabular-nums font-semibold text-[#0F294A]">{formatRupiah(Number(b.initialCapital || 0))} / {formatRupiah(Number(b.annualRevenue || 0))}</span></div>
              </div>
              {b.vision && <div className="text-xs text-slate-600 italic border-t border-slate-100 pt-2">Visi: “{b.vision}”</div>}
            </article>
          ))}
        </div>
      )}

      {subTab === 'umkm' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredUmkm.map((u) => {
            const photo = safeImageUrl(u.productPhotoUrl);
            return (
              <article key={u.id} className="civic-card bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden">
                  {photo ? (
                    <img src={photo} alt={u.productName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                      <Store className="w-10 h-10 mb-1" />
                      <span className="text-xs">Belum ada foto produk</span>
                    </div>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col gap-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold text-[#1D4ED8]">{u.villageName} · {u.category}</div>
                      <h4 className="text-sm font-bold text-[#0F294A] mt-0.5">{u.businessName}</h4>
                      <div className="text-slate-500">Pemilik: {u.ownerName}</div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button type="button" onClick={() => openEditUmkm(u)} className="p-1.5 rounded border border-slate-200 text-slate-600 hover:text-[#0F294A] cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                      {canDelete && <button type="button" onClick={() => handleDelete(u.id)} className="p-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}
                    </div>
                  </div>
                  <div className="text-slate-700 font-medium">{u.productName}</div>
                  <div className="text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{u.address}</span>
                  </div>
                  <div className="border-t border-slate-100 pt-2 mt-auto space-y-1 text-[11px] text-slate-600">
                    <div>NIB: <strong className={u.hasNib ? 'text-emerald-700' : 'text-slate-500'}>{u.hasNib ? `Ya (${u.nibNumber || 'terdaftar'})` : 'Tidak'}</strong></div>
                    <div>Sertifikasi Halal: <strong className={u.hasHalal ? 'text-emerald-700' : 'text-slate-500'}>{u.hasHalal ? `Ya (${u.halalNumber || 'terdaftar'})` : 'Tidak'}</strong></div>
                    <div>Pemasaran: <strong className="text-[#0F294A]">{u.marketingChannel}</strong> · Omzet: <span className="font-mono tabular-nums">{formatRupiah(Number(u.monthlyTurnover || 0))}/bln</span></div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {subTab === 'kdmp' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredKdmp.map((k) => {
            const totalAnggota = Number(k.membersMale || 0) + Number(k.membersFemale || 0);
            return (
              <article key={k.id} className="civic-card bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold text-[#EA580C]">
                      {k.entityType} · {k.villageName} · SIMKOPDES: {k.simkopdesStatus}
                    </div>
                    <h4 className="text-base font-bold text-[#0F294A] mt-0.5">{k.name}</h4>
                    <div className="text-xs text-slate-500 mt-0.5">{k.address}</div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button type="button" onClick={() => openEditKdmp(k)} className="p-1.5 rounded border border-slate-200 text-slate-600 hover:text-[#0F294A] cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                    {canDelete && <button type="button" onClick={() => handleDelete(k.id)} className="p-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                  <div><span className="text-slate-500">Ketua:</span> <strong>{k.managementJson?.ketua || '-'}</strong></div>
                  <div><span className="text-slate-500">Sekretaris:</span> <strong>{k.managementJson?.sekretaris || '-'}</strong></div>
                  <div><span className="text-slate-500">Bendahara:</span> <strong>{k.managementJson?.bendahara || '-'}</strong></div>
                  <div><span className="text-slate-500">Pengawas Ex-Officio:</span> <strong>{k.managementJson?.pengawasExOfficio || '-'}</strong></div>
                </div>

                <div className="text-xs text-slate-600 space-y-1">
                  <div>Musdesus: <span className="font-mono">{k.musdesusNo}</span> {k.musdesusDate ? `(${k.musdesusDate})` : ''}</div>
                  <div>SK AHU Badan Hukum: <span className="font-mono">{k.ahuLegalNo}</span></div>
                  <div>NIB / NPWP: <span className="font-mono">{k.nib} · {k.npwp}</span></div>
                  <div>Anggota: <strong className="font-mono tabular-nums">{totalAnggota}</strong> orang ({k.membersMale} L / {k.membersFemale} P)</div>
                  <div>Simpanan Pokok &amp; Wajib: <span className="font-mono tabular-nums font-semibold text-[#0F294A]">{formatRupiah(Number(k.principalSavings || 0) + Number(k.mandatorySavings || 0))}</span> · Modal Kerja: <span className="font-mono tabular-nums">{formatRupiah(Number(k.workingCapital || 0))}</span></div>
                  <div>Unit Gerai: <strong>{(k.geraiUnitsJson ?? []).join(', ') || '-'}</strong></div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* CRUD Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#0F294A]">
                {editId ? 'Edit' : 'Tambah'} {subTab === 'bumdesa' ? 'Data BUMDesa' : subTab === 'umkm' ? 'Data UMKM' : 'Data KDMP / KKMP (Inpres No. 9/2025)'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleSave} className="space-y-3 text-xs">
              {subTab === 'bumdesa' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Desa</label>
                      <select value={bumForm.villageId} onChange={(e) => setBumForm({ ...bumForm, villageId: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" required>
                        {villages.map((v) => <option key={v.id} value={v.id}>{v.statusType} {v.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Nama BUMDesa</label>
                      <input type="text" value={bumForm.name} onChange={(e) => setBumForm({ ...bumForm, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" required />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Alamat Kantor</label>
                    <input type="text" value={bumForm.officeAddress} onChange={(e) => setBumForm({ ...bumForm, officeAddress: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                  </div>
                  <KeylessMapPicker
                    latitude={bumForm.latitude}
                    longitude={bumForm.longitude}
                    defaultCenter={mapCenter}
                    label="Geotag Lokasi Kantor BUMDesa (klik peta)"
                    onChange={(lat, lng) => setBumForm((prev) => ({ ...prev, latitude: lat, longitude: lng }))}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Status Badan Hukum</label>
                      <select value={bumForm.legalEntityStatus} onChange={(e) => setBumForm({ ...bumForm, legalEntityStatus: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                        <option value="Berbadan Hukum">Berbadan Hukum</option>
                        <option value="Dalam Proses">Dalam Proses</option>
                        <option value="Belum">Belum</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">No. Badan Hukum (AHU)</label>
                      <input type="text" value={bumForm.legalEntityNo} onChange={(e) => setBumForm({ ...bumForm, legalEntityNo: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">No. SK Penetapan</label>
                      <input type="text" value={bumForm.skNumber} onChange={(e) => setBumForm({ ...bumForm, skNumber: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input type="text" placeholder="Nama Direktur" value={bumForm.direktur} onChange={(e) => setBumForm({ ...bumForm, direktur: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    <input type="text" placeholder="Nama Sekretaris" value={bumForm.sekretaris} onChange={(e) => setBumForm({ ...bumForm, sekretaris: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    <input type="text" placeholder="Nama Bendahara" value={bumForm.bendahara} onChange={(e) => setBumForm({ ...bumForm, bendahara: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    <input type="text" placeholder="Nama Pengawas" value={bumForm.pengawas} onChange={(e) => setBumForm({ ...bumForm, pengawas: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Unit Usaha (pisahkan dengan koma)</label>
                    <input type="text" value={bumForm.businessUnitsText} onChange={(e) => setBumForm({ ...bumForm, businessUnitsText: e.target.value })} placeholder="Air Bersih, Sembako, Wisata Desa" className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Produk Unggulan</label>
                    <input type="text" value={bumForm.featuredProducts} onChange={(e) => setBumForm({ ...bumForm, featuredProducts: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Visi</label>
                      <textarea rows={2} value={bumForm.vision} onChange={(e) => setBumForm({ ...bumForm, vision: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Misi</label>
                      <textarea rows={2} value={bumForm.mission} onChange={(e) => setBumForm({ ...bumForm, mission: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Modal Awal (Rp)</label>
                      <input type="number" value={bumForm.initialCapital} onChange={(e) => setBumForm({ ...bumForm, initialCapital: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Omzet/Thn (Rp)</label>
                      <input type="number" value={bumForm.annualRevenue} onChange={(e) => setBumForm({ ...bumForm, annualRevenue: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Pegawai</label>
                      <input type="number" value={bumForm.employeeCount} onChange={(e) => setBumForm({ ...bumForm, employeeCount: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Status</label>
                      <select value={bumForm.operationalStatus} onChange={(e) => setBumForm({ ...bumForm, operationalStatus: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                        <option value="Aktif">Aktif</option>
                        <option value="Berkembang">Berkembang</option>
                        <option value="Perlu Pembinaan">Perlu Pembinaan</option>
                        <option value="Tidak Aktif">Tidak Aktif</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              {subTab === 'umkm' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Desa</label>
                      <select value={umkmForm.villageId} onChange={(e) => setUmkmForm({ ...umkmForm, villageId: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" required>
                        {villages.map((v) => <option key={v.id} value={v.id}>{v.statusType} {v.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Kategori Usaha</label>
                      <select value={umkmForm.category} onChange={(e) => setUmkmForm({ ...umkmForm, category: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                        {UMKM_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Nama Usaha</label>
                      <input type="text" value={umkmForm.businessName} onChange={(e) => setUmkmForm({ ...umkmForm, businessName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" required />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Nama Pemilik</label>
                      <input type="text" value={umkmForm.ownerName} onChange={(e) => setUmkmForm({ ...umkmForm, ownerName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" required />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Produk Utama</label>
                      <input type="text" value={umkmForm.productName} onChange={(e) => setUmkmForm({ ...umkmForm, productName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" required />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">No. Telepon / WA</label>
                      <input type="text" value={umkmForm.phone} onChange={(e) => setUmkmForm({ ...umkmForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Alamat Lengkap</label>
                    <input type="text" value={umkmForm.address} onChange={(e) => setUmkmForm({ ...umkmForm, address: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                  </div>
                  <KeylessMapPicker
                    latitude={umkmForm.latitude}
                    longitude={umkmForm.longitude}
                    defaultCenter={mapCenter}
                    label="Geotag Lokasi UMKM (klik peta)"
                    onChange={(lat, lng) => setUmkmForm((prev) => ({ ...prev, latitude: lat, longitude: lng }))}
                  />
                  <div>
                    <label className="block font-semibold mb-1">Foto Produk</label>
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handlePhotoUpload(f);
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        disabled={uploadingPhoto}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" /> {uploadingPhoto ? 'Mengunggah...' : 'Unggah Foto Produk'}
                      </button>
                      {umkmForm.productPhotoUrl && (
                        <img src={safeImageUrl(umkmForm.productPhotoUrl) ?? ''} alt="Preview" className="w-16 h-12 rounded-lg object-cover border border-slate-200" />
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div>
                      <label className="inline-flex items-center gap-2 font-semibold mb-1.5">
                        <input type="checkbox" checked={umkmForm.hasNib} onChange={(e) => setUmkmForm({ ...umkmForm, hasNib: e.target.checked })} />
                        Memiliki NIB (Ya / Tidak)
                      </label>
                      {umkmForm.hasNib && (
                        <input type="text" placeholder="Nomor NIB" value={umkmForm.nibNumber} onChange={(e) => setUmkmForm({ ...umkmForm, nibNumber: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white" />
                      )}
                    </div>
                    <div>
                      <label className="inline-flex items-center gap-2 font-semibold mb-1.5">
                        <input type="checkbox" checked={umkmForm.hasHalal} onChange={(e) => setUmkmForm({ ...umkmForm, hasHalal: e.target.checked })} />
                        Sertifikasi Halal (Ya / Tidak)
                      </label>
                      {umkmForm.hasHalal && (
                        <input type="text" placeholder="Nomor Sertifikat Halal" value={umkmForm.halalNumber} onChange={(e) => setUmkmForm({ ...umkmForm, halalNumber: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white" />
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Pemasaran</label>
                      <select value={umkmForm.marketingChannel} onChange={(e) => setUmkmForm({ ...umkmForm, marketingChannel: e.target.value as 'Online' | 'Offline' | 'Keduanya' })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                        <option value="Offline">Offline</option>
                        <option value="Online">Online</option>
                        <option value="Keduanya">Keduanya (Online &amp; Offline)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Tautan Toko Online</label>
                      <input type="text" placeholder="https://..." value={umkmForm.marketingLink} onChange={(e) => setUmkmForm({ ...umkmForm, marketingLink: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Omzet / Bulan (Rp)</label>
                      <input type="number" value={umkmForm.monthlyTurnover} onChange={(e) => setUmkmForm({ ...umkmForm, monthlyTurnover: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    </div>
                  </div>
                </>
              )}

              {subTab === 'kdmp' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Desa / Kelurahan</label>
                      <select value={kdmpForm.villageId} onChange={(e) => setKdmpForm({ ...kdmpForm, villageId: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" required>
                        {villages.map((v) => <option key={v.id} value={v.id}>{v.statusType} {v.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Kategori</label>
                      <select value={kdmpForm.entityType} onChange={(e) => setKdmpForm({ ...kdmpForm, entityType: e.target.value as 'KDMP' | 'KKMP' })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                        <option value="KDMP">KDMP (Desa)</option>
                        <option value="KKMP">KKMP (Kelurahan)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Status SIMKOPDES</label>
                      <select value={kdmpForm.simkopdesStatus} onChange={(e) => setKdmpForm({ ...kdmpForm, simkopdesStatus: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                        <option value="Terdaftar">Terdaftar</option>
                        <option value="Proses Verifikasi">Proses Verifikasi</option>
                        <option value="Belum">Belum</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Nama Koperasi Merah Putih</label>
                    <input type="text" value={kdmpForm.name} onChange={(e) => setKdmpForm({ ...kdmpForm, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" required />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input type="text" placeholder="No. Berita Acara Musdesus" value={kdmpForm.musdesusNo} onChange={(e) => setKdmpForm({ ...kdmpForm, musdesusNo: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    <input type="date" value={kdmpForm.musdesusDate} onChange={(e) => setKdmpForm({ ...kdmpForm, musdesusDate: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    <input type="text" placeholder="No. Akta Notaris" value={kdmpForm.notaryActNo} onChange={(e) => setKdmpForm({ ...kdmpForm, notaryActNo: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    <input type="text" placeholder="No. SK AHU Badan Hukum" value={kdmpForm.ahuLegalNo} onChange={(e) => setKdmpForm({ ...kdmpForm, ahuLegalNo: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    <input type="text" placeholder="NIB Koperasi" value={kdmpForm.nib} onChange={(e) => setKdmpForm({ ...kdmpForm, nib: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    <input type="text" placeholder="NPWP Koperasi" value={kdmpForm.npwp} onChange={(e) => setKdmpForm({ ...kdmpForm, npwp: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input type="text" placeholder="Ketua Pengurus" value={kdmpForm.ketua} onChange={(e) => setKdmpForm({ ...kdmpForm, ketua: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    <input type="text" placeholder="Sekretaris" value={kdmpForm.sekretaris} onChange={(e) => setKdmpForm({ ...kdmpForm, sekretaris: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    <input type="text" placeholder="Bendahara" value={kdmpForm.bendahara} onChange={(e) => setKdmpForm({ ...kdmpForm, bendahara: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    <input type="text" placeholder="Pengawas Ex-Officio (Kades/Lurah)" value={kdmpForm.pengawasExOfficio} onChange={(e) => setKdmpForm({ ...kdmpForm, pengawasExOfficio: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <div>
                      <label className="block font-semibold mb-1">Anggota L</label>
                      <input type="number" value={kdmpForm.membersMale} onChange={(e) => setKdmpForm({ ...kdmpForm, membersMale: Number(e.target.value) })} className="w-full px-2 py-1.5 rounded-lg border border-slate-300" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Anggota P</label>
                      <input type="number" value={kdmpForm.membersFemale} onChange={(e) => setKdmpForm({ ...kdmpForm, membersFemale: Number(e.target.value) })} className="w-full px-2 py-1.5 rounded-lg border border-slate-300" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Simp. Pokok</label>
                      <input type="number" value={kdmpForm.principalSavings} onChange={(e) => setKdmpForm({ ...kdmpForm, principalSavings: Number(e.target.value) })} className="w-full px-2 py-1.5 rounded-lg border border-slate-300" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Simp. Wajib</label>
                      <input type="number" value={kdmpForm.mandatorySavings} onChange={(e) => setKdmpForm({ ...kdmpForm, mandatorySavings: Number(e.target.value) })} className="w-full px-2 py-1.5 rounded-lg border border-slate-300" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Modal Kerja</label>
                      <input type="number" value={kdmpForm.workingCapital} onChange={(e) => setKdmpForm({ ...kdmpForm, workingCapital: Number(e.target.value) })} className="w-full px-2 py-1.5 rounded-lg border border-slate-300" />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1.5">Unit Gerai Layanan (Inpres No. 9/2025)</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {GERAI_OPTIONS.map((unit) => (
                        <label key={unit} className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={kdmpForm.geraiUnitsJson.includes(unit)}
                            onChange={() => toggleGerai(unit)}
                          />
                          <span>{unit}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 cursor-pointer">Batal</button>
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
        title={`Impor Excel/CSV — ${subTab === 'bumdesa' ? 'BUMDesa' : subTab === 'umkm' ? 'UMKM Binaan' : 'KDMP / KKMP'}`}
        description="Unduh template resmi, isi data per desa, lalu unggah untuk sinkronisasi otomatis ke database portal."
        onClose={() => setImportOpen(false)}
        onDownloadTemplate={() => downloadEconomyTemplate(subTab, villages[0]?.name || 'Margamukti')}
        parseRows={(raw) => parseEconomyImportRows(subTab, raw) as unknown as Record<string, unknown>[]}
        previewColumns={[
          { header: 'Desa', getValue: (r) => String(r.villageName ?? '') },
          { header: 'Nama', getValue: (r) => String(r.businessName ?? r.name ?? '') },
          { header: 'Info', getValue: (r) => String(r.ownerName ?? r.entityType ?? r.legalEntityStatus ?? '') },
        ]}
        onCommit={async (rows) => {
          const res = await authFetch('/api/admin/import/economy', {
            method: 'POST',
            body: JSON.stringify({ kind: subTab, rows }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Gagal mengimpor data ekonomi.');
          onNotify('success', data.message);
          onRefresh();
          return data;
        }}
      />
    </div>
  );
};
