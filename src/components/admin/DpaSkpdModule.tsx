import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Link2,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AdminDashboardData,
  DpaAdminPayload,
  DpaDocument,
  DpaRincianBelanja,
  DpaSubKegiatan,
} from '../../shared/types.ts';
import { authFetch } from '../../lib/api.ts';
import {
  buildDpaHierarchy,
  computeRincianCalculatedPagu,
  isSppdTravelAccount,
} from '../../shared/dpaHelpers.ts';
import { formatDateLong, formatRupiah } from '../../shared/format.ts';
import {
  downloadDpaExcelTemplate,
  exportDpaToCsv,
  exportDpaToExcel,
} from '../../lib/dpaExcel.ts';
import { DpaImportModal } from './DpaImportModal.tsx';
import { DpaPrintPreviewModal } from './DpaPrintPreviewModal.tsx';

type DpaSubTab = 'tree' | 'ppid' | 'header';

interface DpaSkpdModuleProps {
  data: AdminDashboardData;
  onRefreshDashboard: () => Promise<void>;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function DpaSkpdModule({ data, onRefreshDashboard, onToast }: DpaSkpdModuleProps) {
  const [payload, setPayload] = useState<DpaAdminPayload>({ documents: [], subKegiatans: [], rincian: [] });
  const [loading, setLoading] = useState(true);
  const [selectedDocId, setSelectedDocId] = useState<number>(0);
  const [subTab, setSubTab] = useState<DpaSubTab>('tree');
  const [search, setSearch] = useState('');
  const [filterProgram, setFilterProgram] = useState('all');

  const [expandedPrograms, setExpandedPrograms] = useState<Set<string>>(new Set());
  const [expandedKegiatans, setExpandedKegiatans] = useState<Set<string>>(new Set());
  const [expandedSubs, setExpandedSubs] = useState<Set<number>>(new Set());

  const [inlineEditId, setInlineEditId] = useState<number | null>(null);
  const [inlineDraft, setInlineDraft] = useState<Partial<DpaRincianBelanja>>({});
  const [inlineSaving, setInlineSaving] = useState(false);

  const [showImportModal, setShowImportModal] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [syncingSppd, setSyncingSppd] = useState(false);

  const [docModalOpen, setDocModalOpen] = useState(false);
  const [docForm, setDocForm] = useState<Omit<DpaDocument, 'id' | 'createdAt' | 'updatedAt'> & { id: number | null } | null>(null);
  const [docSaving, setDocSaving] = useState(false);

  const [subModalOpen, setSubModalOpen] = useState(false);
  const [subForm, setSubForm] = useState<Omit<DpaSubKegiatan, 'id' | 'pptkName' | 'pptkNip' | 'createdAt' | 'updatedAt'> & { id: number | null } | null>(null);
  const [subSaving, setSubSaving] = useState(false);

  const [rincianModalOpen, setRincianModalOpen] = useState(false);
  const [rincianForm, setRincianForm] = useState<(Omit<DpaRincianBelanja, 'id' | 'metrics'> & { id: number | null }) | null>(null);
  const [rincianSaving, setRincianSaving] = useState(false);

  const [ppidDraft, setPpidDraft] = useState({
    statusPublikasi: 'Draft' as 'Draft' | 'Terpublikasi',
    hideUnitPrice: true,
    publicDisplayMode: 'detail_no_price' as 'detail_no_price' | 'detail_full' | 'summary_only',
    catatanPpid: '',
  });
  const [ppidSaving, setPpidSaving] = useState(false);

  const canManageStructure =
    data.user.role === 'super_admin' || data.user.role === 'verifikator';

  const loadDpaData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/dpa');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memuat data DPA-SKPD.');
      setPayload(json);
      setSelectedDocId((prev) => {
        if (prev && json.documents.some((d: DpaDocument) => d.id === prev)) return prev;
        const preferred =
          json.documents.find((d: DpaDocument) => d.jenisDpa === 'DPPA Perubahan') ??
          json.documents[0];
        return preferred?.id ?? 0;
      });
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal memuat DPA-SKPD.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadDpaData();
  }, [loadDpaData]);

  const selectedDoc = useMemo(
    () => payload.documents.find((d) => d.id === selectedDocId) ?? payload.documents[0] ?? null,
    [payload.documents, selectedDocId],
  );

  useEffect(() => {
    if (!selectedDoc) return;
    setPpidDraft({
      statusPublikasi: (selectedDoc.statusPublikasi === 'Terpublikasi' ? 'Terpublikasi' : 'Draft'),
      hideUnitPrice: selectedDoc.hideUnitPrice,
      publicDisplayMode: (
        selectedDoc.publicDisplayMode === 'detail_full' || selectedDoc.publicDisplayMode === 'summary_only'
          ? selectedDoc.publicDisplayMode
          : 'detail_no_price'
      ),
      catatanPpid: selectedDoc.catatanPpid || '',
    });
  }, [selectedDoc]);

  const docSubs = useMemo(
    () => (selectedDoc ? payload.subKegiatans.filter((s) => s.dpaId === selectedDoc.id) : []),
    [payload.subKegiatans, selectedDoc],
  );

  const docRincian = useMemo(() => {
    const subIds = new Set(docSubs.map((s) => s.id));
    return payload.rincian.filter((r) => subIds.has(r.subKegiatanId));
  }, [payload.rincian, docSubs]);

  const hierarchy = useMemo(() => {
    if (!selectedDoc) {
      return buildDpaHierarchy('DPA Murni', [], []);
    }
    return buildDpaHierarchy(selectedDoc.jenisDpa, docSubs, docRincian);
  }, [selectedDoc, docSubs, docRincian]);

  // Auto-expand first program on initial load
  useEffect(() => {
    if (hierarchy.programs.length > 0 && expandedPrograms.size === 0) {
      const p0 = hierarchy.programs[0];
      setExpandedPrograms(new Set([p0.kodeProgram]));
      if (p0.kegiatans[0]) {
        setExpandedKegiatans(new Set([p0.kegiatans[0].kodeKegiatan]));
        if (p0.kegiatans[0].subKegiatans[0]) {
          setExpandedSubs(new Set([p0.kegiatans[0].subKegiatans[0].id]));
        }
      }
    }
  }, [hierarchy.programs, expandedPrograms.size]);

  const filteredPrograms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hierarchy.programs
      .filter((p) => filterProgram === 'all' || p.kodeProgram === filterProgram)
      .map((p) => {
        if (!q) return p;
        const kegiatans = p.kegiatans
          .map((k) => {
            const subKegiatans = k.subKegiatans
              .map((s) => {
                const subMatch =
                  s.namaSubKegiatan.toLowerCase().includes(q) ||
                  s.kodeSubKegiatan.toLowerCase().includes(q) ||
                  k.namaKegiatan.toLowerCase().includes(q) ||
                  p.namaProgram.toLowerCase().includes(q);
                const rincian = s.rincian.filter(
                  (r) =>
                    subMatch ||
                    r.kodeRekening.toLowerCase().includes(q) ||
                    r.uraianBelanja.toLowerCase().includes(q),
                );
                if (subMatch || rincian.length > 0) {
                  return { ...s, rincian: subMatch ? s.rincian : rincian };
                }
                return null;
              })
              .filter(Boolean) as typeof k.subKegiatans;
            if (subKegiatans.length > 0) return { ...k, subKegiatans };
            return null;
          })
          .filter(Boolean) as typeof p.kegiatans;
        if (kegiatans.length > 0) return { ...p, kegiatans };
        return null;
      })
      .filter(Boolean) as typeof hierarchy.programs;
  }, [hierarchy.programs, filterProgram, search]);

  const toggleSet = <T,>(setter: React.Dispatch<React.SetStateAction<Set<T>>>, key: T) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const expandAll = () => {
    const progs = new Set<string>();
    const kegs = new Set<string>();
    const subs = new Set<number>();
    for (const p of hierarchy.programs) {
      progs.add(p.kodeProgram);
      for (const k of p.kegiatans) {
        kegs.add(k.kodeKegiatan);
        for (const s of k.subKegiatans) subs.add(s.id);
      }
    }
    setExpandedPrograms(progs);
    setExpandedKegiatans(kegs);
    setExpandedSubs(subs);
  };

  const collapseAll = () => {
    setExpandedPrograms(new Set());
    setExpandedKegiatans(new Set());
    setExpandedSubs(new Set());
  };

  const startInlineEdit = (r: DpaRincianBelanja) => {
    setInlineEditId(r.id);
    setInlineDraft({ ...r });
  };

  const saveInlineEdit = async (orig: DpaRincianBelanja) => {
    setInlineSaving(true);
    try {
      const body = {
        subKegiatanId: orig.subKegiatanId,
        kodeRekening: inlineDraft.kodeRekening ?? orig.kodeRekening,
        uraianBelanja: inlineDraft.uraianBelanja ?? orig.uraianBelanja,
        koefisienVolume: Number(inlineDraft.koefisienVolume ?? orig.koefisienVolume ?? 1),
        satuan: inlineDraft.satuan ?? orig.satuan,
        hargaSatuan: Number(inlineDraft.hargaSatuan ?? orig.hargaSatuan ?? 0),
        ppn: Number(inlineDraft.ppn ?? orig.ppn ?? 0),
        paguMurni: Number(inlineDraft.paguMurni ?? orig.paguMurni ?? 0),
        paguPerubahan: Number(inlineDraft.paguPerubahan ?? orig.paguPerubahan ?? 0),
        rencanaTw1: orig.rencanaTw1,
        rencanaTw2: orig.rencanaTw2,
        rencanaTw3: orig.rencanaTw3,
        rencanaTw4: orig.rencanaTw4,
        realisasiTw1: Number(inlineDraft.realisasiTw1 ?? orig.realisasiTw1 ?? 0),
        realisasiTw2: Number(inlineDraft.realisasiTw2 ?? orig.realisasiTw2 ?? 0),
        realisasiTw3: Number(inlineDraft.realisasiTw3 ?? orig.realisasiTw3 ?? 0),
        realisasiTw4: Number(inlineDraft.realisasiTw4 ?? orig.realisasiTw4 ?? 0),
        isExcludedPpid: Boolean(inlineDraft.isExcludedPpid ?? orig.isExcludedPpid),
      };
      const res = await authFetch(`/api/admin/dpa/rincian/${orig.id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan perubahan inline.');
      setInlineEditId(null);
      onToast('success', 'Rincian & realisasi berhasil diperbarui.');
      await loadDpaData();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setInlineSaving(false);
    }
  };

  const handleSavePpid = async () => {
    if (!selectedDoc) return;
    setPpidSaving(true);
    try {
      const res = await authFetch(`/api/admin/dpa/documents/${selectedDoc.id}/ppid`, {
        method: 'PATCH',
        body: JSON.stringify(ppidDraft),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan pengaturan PPID.');
      onToast('success', json.message || 'Pengaturan publikasi PPID tersimpan.');
      await loadDpaData();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan PPID.');
    } finally {
      setPpidSaving(false);
    }
  };

  const handleSyncSppd = async () => {
    if (!selectedDoc) return;
    setSyncingSppd(true);
    try {
      const res = await authFetch('/api/admin/dpa/sync-sppd', {
        method: 'POST',
        body: JSON.stringify({ dpaId: selectedDoc.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal menyinkronkan kode rekening ke SPPD.');
      onToast('success', json.message || 'Kode rekening SPPD tersinkronisasi dengan DPA-SKPD.');
      await onRefreshDashboard();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal sinkronisasi SPPD.');
    } finally {
      setSyncingSppd(false);
    }
  };

  const openCreateDoc = () => {
    const camat = data.officials.find((o) => o.isPrimarySigner) ?? data.officials[0];
    const sekmat = data.officials.find((o) => o.roleKey === 'sekmat') ?? data.officials[1];
    setDocForm({
      id: null,
      tahunAnggaran: 2027,
      nomorDpa: 'DPA/A.1/7.01.0.00.0.00.01.0000/001/2027',
      jenisDpa: 'DPA Murni',
      kodeUrusan: '7',
      namaUrusan: 'UNSUR KEWILAYAHAN',
      kodeBidang: '7.01',
      namaBidang: 'KECAMATAN',
      kodeOrganisasi: '7.01.0.00.0.00.01.0000',
      namaOrganisasi: `Kecamatan ${data.profile.districtName}`,
      namaCamatPa: camat?.fullName ?? '',
      nipCamat: camat?.nip ?? '',
      namaPpkSkpd: sekmat?.fullName ?? '',
      nipPpkSkpd: sekmat?.nip ?? '',
      namaBendahara: data.sppdSettings?.treasurerName ?? '',
      nipBendahara: data.sppdSettings?.treasurerNip ?? '',
      namaPpkdBud: 'Kepala BKAD Kab. Sumedang',
      nipPpkdBud: '19740518 199803 1 004',
      tanggalPengesahan: new Date().toISOString().slice(0, 10),
      statusPublikasi: 'Draft',
      hideUnitPrice: true,
      publicDisplayMode: 'detail_no_price',
      catatanPpid: '',
    });
    setDocModalOpen(true);
  };

  const openEditDoc = (d: DpaDocument) => {
    setDocForm({ ...d });
    setDocModalOpen(true);
  };

  const handleSaveDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docForm) return;
    setDocSaving(true);
    try {
      const url = docForm.id ? `/api/admin/dpa/documents/${docForm.id}` : '/api/admin/dpa/documents';
      const method = docForm.id ? 'PUT' : 'POST';
      const res = await authFetch(url, { method, body: JSON.stringify(docForm) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan dokumen DPA.');
      onToast('success', json.message || 'Dokumen DPA tersimpan.');
      setDocModalOpen(false);
      await loadDpaData();
      if (json.item?.id) setSelectedDocId(json.item.id);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan dokumen.');
    } finally {
      setDocSaving(false);
    }
  };

  const handleDeleteDoc = async (d: DpaDocument) => {
    if (!window.confirm(`Hapus dokumen ${d.nomorDpa} beserta seluruh sub-kegiatan dan rinciannya?`)) return;
    try {
      const res = await authFetch(`/api/admin/dpa/documents/${d.id}`, { method: 'DELETE' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal menghapus dokumen.');
      onToast('success', json.message || 'Dokumen DPA dihapus.');
      setSelectedDocId(0);
      await loadDpaData();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus.');
    }
  };

  const openCreateSub = () => {
    if (!selectedDoc) return;
    setSubForm({
      id: null,
      dpaId: selectedDoc.id,
      kodeProgram: '7.01.01',
      namaProgram: 'PROGRAM PENUNJANG URUSAN PEMERINTAHAN DAERAH KABUPATEN/KOTA',
      kodeKegiatan: '7.01.01.2.06',
      namaKegiatan: 'Administrasi Umum Perangkat Daerah',
      kodeSubKegiatan: '7.01.01.2.06.',
      namaSubKegiatan: '',
      indikatorKinerja: '',
      targetKinerja: '100',
      satuan: 'Persen',
      lokasiKegiatan: `Kecamatan ${data.profile.districtName}`,
      sumberDana: 'Dana Transfer Umum - DAU',
      pptkId: data.officials[1]?.id ?? null,
      sortOrder: docSubs.length + 1,
    });
    setSubModalOpen(true);
  };

  const openEditSub = (s: DpaSubKegiatan) => {
    setSubForm({
      id: s.id,
      dpaId: s.dpaId,
      kodeProgram: s.kodeProgram,
      namaProgram: s.namaProgram,
      kodeKegiatan: s.kodeKegiatan,
      namaKegiatan: s.namaKegiatan,
      kodeSubKegiatan: s.kodeSubKegiatan,
      namaSubKegiatan: s.namaSubKegiatan,
      indikatorKinerja: s.indikatorKinerja,
      targetKinerja: s.targetKinerja,
      satuan: s.satuan,
      lokasiKegiatan: s.lokasiKegiatan,
      sumberDana: s.sumberDana,
      pptkId: s.pptkId,
      sortOrder: s.sortOrder,
    });
    setSubModalOpen(true);
  };

  const handleSaveSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subForm) return;
    setSubSaving(true);
    try {
      const url = subForm.id ? `/api/admin/dpa/sub-kegiatan/${subForm.id}` : '/api/admin/dpa/sub-kegiatan';
      const method = subForm.id ? 'PUT' : 'POST';
      const res = await authFetch(url, { method, body: JSON.stringify(subForm) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan sub-kegiatan.');
      onToast('success', json.message || 'Sub-kegiatan tersimpan.');
      setSubModalOpen(false);
      await loadDpaData();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan sub-kegiatan.');
    } finally {
      setSubSaving(false);
    }
  };

  const handleDeleteSub = async (s: DpaSubKegiatan) => {
    if (!window.confirm(`Hapus sub-kegiatan ${s.kodeSubKegiatan} (${s.namaSubKegiatan}) beserta rinciannya?`)) return;
    try {
      const res = await authFetch(`/api/admin/dpa/sub-kegiatan/${s.id}`, { method: 'DELETE' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal menghapus sub-kegiatan.');
      onToast('success', json.message || 'Sub-kegiatan dihapus.');
      await loadDpaData();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus.');
    }
  };

  const openCreateRincian = (subKegiatanId: number) => {
    setRincianForm({
      id: null,
      subKegiatanId,
      kodeRekening: '5.1.02.01.01.',
      uraianBelanja: '',
      koefisienVolume: 1,
      satuan: 'Paket',
      hargaSatuan: 0,
      ppn: 0,
      paguMurni: 0,
      paguPerubahan: 0,
      rencanaTw1: 0,
      rencanaTw2: 0,
      rencanaTw3: 0,
      rencanaTw4: 0,
      realisasiTw1: 0,
      realisasiTw2: 0,
      realisasiTw3: 0,
      realisasiTw4: 0,
      isExcludedPpid: false,
    });
    setRincianModalOpen(true);
  };

  const handleSaveRincian = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rincianForm) return;
    setRincianSaving(true);
    try {
      const url = rincianForm.id ? `/api/admin/dpa/rincian/${rincianForm.id}` : '/api/admin/dpa/rincian';
      const method = rincianForm.id ? 'PUT' : 'POST';
      const res = await authFetch(url, { method, body: JSON.stringify(rincianForm) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan rincian belanja.');
      onToast('success', json.message || 'Rincian belanja tersimpan.');
      setRincianModalOpen(false);
      await loadDpaData();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan rincian.');
    } finally {
      setRincianSaving(false);
    }
  };

  const handleDeleteRincian = async (r: DpaRincianBelanja) => {
    if (!window.confirm(`Hapus rincian rekening ${r.kodeRekening} (${r.uraianBelanja})?`)) return;
    try {
      const res = await authFetch(`/api/admin/dpa/rincian/${r.id}`, { method: 'DELETE' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal menghapus rincian.');
      onToast('success', json.message || 'Rincian dihapus.');
      await loadDpaData();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus.');
    }
  };

  if (loading && payload.documents.length === 0) {
    return (
      <div className="civic-card rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Memuat data Keuangan DPA-SKPD Kecamatan...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-[#0F294A] tracking-tight">
            Keuangan DPA-SKPD Kecamatan
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Standar PP No. 12/2019, Permendagri No. 77/2020, Permendagri No. 90/2019 (SIPD RI), dan UU No. 14/2008 (KIP).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/transparansi-anggaran"
            target="_blank"
            rel="noreferrer"
            className="civic-3d-btn inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Lihat Portal Publik
          </a>
          {canManageStructure && (
            <button
              type="button"
              onClick={openCreateDoc}
              className="civic-3d-btn inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#193F6F] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Dokumen DPA Baru
            </button>
          )}
        </div>
      </div>

      {/* Document selector & quick toolbar */}
      {selectedDoc ? (
        <div className="civic-card rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
              <label className="text-xs font-bold text-slate-600">Dokumen Aktif:</label>
              <select
                value={selectedDoc.id}
                onChange={(e) => {
                  setSelectedDocId(Number(e.target.value));
                  setExpandedPrograms(new Set());
                  setFilterProgram('all');
                }}
                className="flex-1 max-w-xl rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#0F294A]"
              >
                {payload.documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    TA {d.tahunAnggaran} · {d.jenisDpa} — {d.nomorDpa} ({d.statusPublikasi})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {canManageStructure && (
                <button
                  type="button"
                  disabled={syncingSppd}
                  onClick={() => void handleSyncSppd()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100 disabled:opacity-60 cursor-pointer"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {syncingSppd ? 'Menyinkronkan...' : 'Sinkron ke SPPD'}
                </button>
              )}
              <button
                type="button"
                onClick={downloadDpaExcelTemplate}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                title="Download Template Excel DPA"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Template Excel
              </button>
              {canManageStructure && (
                <button
                  type="button"
                  onClick={() => setShowImportModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Impor
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  exportDpaToExcel(selectedDoc, filteredPrograms, { hideUnitPrice: false });
                  onToast('success', 'Laporan Excel (.xlsx) berhasil diunduh.');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Excel
              </button>
              <button
                type="button"
                onClick={() => {
                  exportDpaToCsv(selectedDoc, filteredPrograms, { hideUnitPrice: false });
                  onToast('success', 'Laporan CSV berhasil diunduh.');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => setShowPrintModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#193F6F] cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak F4/A4
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 border-t border-slate-100 pt-2">
            <span>Urusan: <b className="font-mono text-slate-800">{selectedDoc.kodeUrusan}</b> · {selectedDoc.namaUrusan}</span>
            <span>Bidang: <b className="font-mono text-slate-800">{selectedDoc.kodeBidang}</b> · {selectedDoc.namaBidang}</span>
            <span>Publikasi: <b className={selectedDoc.statusPublikasi === 'Terpublikasi' ? 'text-emerald-700' : 'text-amber-700'}>{selectedDoc.statusPublikasi}</b></span>
            <span>Harga Satuan Publik: <b>{selectedDoc.hideUnitPrice ? 'Disembunyikan (PPID)' : 'Ditampilkan'}</b></span>
          </div>
        </div>
      ) : (
        <div className="civic-card rounded-xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <Wallet className="mx-auto h-10 w-10 text-slate-400" />
          <p className="text-sm font-semibold text-slate-700">Belum ada dokumen DPA-SKPD.</p>
          {canManageStructure && (
            <button
              type="button"
              onClick={openCreateDoc}
              className="rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              Buat Dokumen DPA Pertama
            </button>
          )}
        </div>
      )}

      {selectedDoc && (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="civic-card rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold text-slate-500">Total Pagu Anggaran Aktif</div>
              <div className="mt-2 font-mono text-xl font-extrabold text-[#0F294A] tabular-nums">
                {formatRupiah(hierarchy.grandTotals.activePagu)}
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                Murni: {formatRupiah(hierarchy.grandTotals.paguMurni)}
                {hierarchy.grandTotals.selisihPagu !== 0 && (
                  <span className={hierarchy.grandTotals.selisihPagu > 0 ? ' text-emerald-700' : ' text-red-600'}>
                    {' '}({hierarchy.grandTotals.selisihPagu > 0 ? '+' : ''}{formatRupiah(hierarchy.grandTotals.selisihPagu)})
                  </span>
                )}
              </div>
            </div>

            <div className="civic-card rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold text-slate-500">Total Realisasi Belanja</div>
              <div className="mt-2 font-mono text-xl font-extrabold text-emerald-700 tabular-nums">
                {formatRupiah(hierarchy.grandTotals.totalRealisasi)}
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                TW1–TW4 terkumpul dari {docRincian.length} rekening
              </div>
            </div>

            <div className="civic-card rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold text-slate-500">Sisa Anggaran</div>
              <div className="mt-2 font-mono text-xl font-extrabold text-slate-800 tabular-nums">
                {formatRupiah(hierarchy.grandTotals.sisaAnggaran)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Belum terserap dari pagu aktif
              </div>
            </div>

            <div className="civic-card rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold text-slate-500">Capaian Serapan Anggaran</div>
              <div className="mt-2 font-mono text-2xl font-extrabold text-blue-700 tabular-nums">
                {hierarchy.grandTotals.persenSerapan.toFixed(2)}%
              </div>
              <div className="mt-2 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all"
                  style={{ width: `${Math.min(100, hierarchy.grandTotals.persenSerapan)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Sub-tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSubTab('tree')}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer ${
                  subTab === 'tree' ? 'bg-[#0F294A] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Hierarki &amp; Rincian Anggaran
              </button>
              <button
                type="button"
                onClick={() => setSubTab('ppid')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer ${
                  subTab === 'ppid' ? 'bg-[#0F294A] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Kontrol Publikasi PPID
              </button>
              <button
                type="button"
                onClick={() => setSubTab('header')}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer ${
                  subTab === 'header' ? 'bg-[#0F294A] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Identitas &amp; Pejabat Pengesah
              </button>
            </div>
            <button
              type="button"
              onClick={() => void loadDpaData()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Muat Ulang
            </button>
          </div>

          {/* SUB-TAB 1: COLLAPSIBLE TREE TABLE */}
          {subTab === 'tree' && (
            <div className="space-y-3">
              <div className="civic-card rounded-xl border border-slate-200 bg-white p-3.5 flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari program, sub-kegiatan, kode rekening, uraian..."
                    className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
                <select
                  value={filterProgram}
                  onChange={(e) => setFilterProgram(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 max-w-xs"
                >
                  <option value="all">Semua Program</option>
                  {hierarchy.programs.map((p) => (
                    <option key={p.kodeProgram} value={p.kodeProgram}>
                      {p.kodeProgram} — {p.namaProgram.slice(0, 40)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={expandAll}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Buka Semua
                </button>
                <button
                  type="button"
                  onClick={collapseAll}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Tutup Semua
                </button>
                <button
                  type="button"
                  onClick={openCreateSub}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0F294A] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#193F6F] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Sub-Kegiatan
                </button>
              </div>

              <div className="civic-card overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1160px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold uppercase tracking-wider text-slate-600">
                        <th className="px-3 py-3 w-[34%]">Hierarki Kode / Uraian</th>
                        <th className="px-2 py-3 text-right">Pagu Murni</th>
                        <th className="px-2 py-3 text-right">Pagu Perubahan</th>
                        <th className="px-2 py-3 text-right">Selisih (+/-)</th>
                        <th className="px-2 py-3 text-right">Realisasi TW1–TW4</th>
                        <th className="px-2 py-3 text-right">Sisa</th>
                        <th className="px-2 py-3 text-right">Serapan</th>
                        <th className="px-3 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredPrograms.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                            Belum ada program / sub-kegiatan yang cocok. Klik &ldquo;Sub-Kegiatan&rdquo; atau &ldquo;Impor&rdquo;.
                          </td>
                        </tr>
                      ) : (
                        filteredPrograms.map((p) => {
                          const pOpen = expandedPrograms.has(p.kodeProgram);
                          return (
                            <Fragment key={`prog-group-${p.kodeProgram}`}>
                              {/* PROGRAM ROW */}
                              <tr key={`p-${p.kodeProgram}`} className="bg-[#0F294A]/5 font-bold text-[#0F294A]">
                                <td className="px-3 py-2.5">
                                  <button
                                    type="button"
                                    onClick={() => toggleSet(setExpandedPrograms, p.kodeProgram)}
                                    className="flex items-start gap-1.5 text-left cursor-pointer"
                                  >
                                    {pOpen ? <ChevronDown className="h-4 w-4 shrink-0 mt-0.5" /> : <ChevronRight className="h-4 w-4 shrink-0 mt-0.5" />}
                                    <span>
                                      <span className="font-mono text-[11px] mr-1.5">{p.kodeProgram}</span>
                                      {p.namaProgram}
                                    </span>
                                  </button>
                                </td>
                                <td className="px-2 py-2.5 text-right font-mono tabular-nums">{formatRupiah(p.totals.paguMurni)}</td>
                                <td className="px-2 py-2.5 text-right font-mono tabular-nums">{formatRupiah(p.totals.paguPerubahan)}</td>
                                <td className="px-2 py-2.5 text-right font-mono tabular-nums">{formatRupiah(p.totals.selisihPagu)}</td>
                                <td className="px-2 py-2.5 text-right font-mono text-emerald-700 tabular-nums">{formatRupiah(p.totals.totalRealisasi)}</td>
                                <td className="px-2 py-2.5 text-right font-mono tabular-nums">{formatRupiah(p.totals.sisaAnggaran)}</td>
                                <td className="px-2 py-2.5 text-right font-mono tabular-nums">{p.totals.persenSerapan.toFixed(1)}%</td>
                                <td className="px-3 py-2.5 text-right text-[10px] text-slate-500">Program</td>
                              </tr>

                              {pOpen && p.kegiatans.map((k) => {
                                const kOpen = expandedKegiatans.has(k.kodeKegiatan);
                                return (
                                  <Fragment key={`keg-group-${k.kodeKegiatan}`}>
                                    {/* KEGIATAN ROW */}
                                    <tr key={`k-${k.kodeKegiatan}`} className="bg-slate-50 font-semibold text-slate-800">
                                      <td className="pl-7 pr-3 py-2">
                                        <button
                                          type="button"
                                          onClick={() => toggleSet(setExpandedKegiatans, k.kodeKegiatan)}
                                          className="flex items-start gap-1.5 text-left cursor-pointer"
                                        >
                                          {kOpen ? <ChevronDown className="h-3.5 w-3.5 shrink-0 mt-0.5" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0 mt-0.5" />}
                                          <span>
                                            <span className="font-mono text-[10.5px] text-slate-500 mr-1.5">{k.kodeKegiatan}</span>
                                            {k.namaKegiatan}
                                          </span>
                                        </button>
                                      </td>
                                      <td className="px-2 py-2 text-right font-mono tabular-nums">{formatRupiah(k.totals.paguMurni)}</td>
                                      <td className="px-2 py-2 text-right font-mono tabular-nums">{formatRupiah(k.totals.paguPerubahan)}</td>
                                      <td className="px-2 py-2 text-right font-mono tabular-nums">{formatRupiah(k.totals.selisihPagu)}</td>
                                      <td className="px-2 py-2 text-right font-mono text-emerald-700 tabular-nums">{formatRupiah(k.totals.totalRealisasi)}</td>
                                      <td className="px-2 py-2 text-right font-mono tabular-nums">{formatRupiah(k.totals.sisaAnggaran)}</td>
                                      <td className="px-2 py-2 text-right font-mono tabular-nums">{k.totals.persenSerapan.toFixed(1)}%</td>
                                      <td className="px-3 py-2 text-right text-[10px] text-slate-400">Kegiatan</td>
                                    </tr>

                                    {kOpen && k.subKegiatans.map((s) => {
                                      const sOpen = expandedSubs.has(s.id);
                                      return (
                                        <Fragment key={`sub-group-${s.id}`}>
                                          {/* SUB-KEGIATAN ROW */}
                                          <tr key={`s-${s.id}`} className="bg-blue-50/30 font-medium text-slate-900">
                                            <td className="pl-12 pr-3 py-2">
                                              <div className="flex items-start gap-1.5">
                                                <button
                                                  type="button"
                                                  onClick={() => toggleSet(setExpandedSubs, s.id)}
                                                  className="mt-0.5 cursor-pointer"
                                                >
                                                  {sOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                                                </button>
                                                <div>
                                                  <div className="font-semibold">
                                                    <span className="font-mono text-[10.5px] text-blue-800 mr-1.5">{s.kodeSubKegiatan}</span>
                                                    {s.namaSubKegiatan}
                                                  </div>
                                                  <div className="text-[10px] text-slate-500">
                                                    Sumber: {s.sumberDana} · Target: {s.targetKinerja} {s.satuan}
                                                    {s.pptkName ? ` · PPTK: ${s.pptkName}` : ''}
                                                  </div>
                                                </div>
                                              </div>
                                            </td>
                                            <td className="px-2 py-2 text-right font-mono tabular-nums">{formatRupiah(s.totals.paguMurni)}</td>
                                            <td className="px-2 py-2 text-right font-mono tabular-nums">{formatRupiah(s.totals.paguPerubahan)}</td>
                                            <td className="px-2 py-2 text-right font-mono tabular-nums">{formatRupiah(s.totals.selisihPagu)}</td>
                                            <td className="px-2 py-2 text-right font-mono text-emerald-700 tabular-nums">{formatRupiah(s.totals.totalRealisasi)}</td>
                                            <td className="px-2 py-2 text-right font-mono tabular-nums">{formatRupiah(s.totals.sisaAnggaran)}</td>
                                            <td className="px-2 py-2 text-right font-mono tabular-nums">{s.totals.persenSerapan.toFixed(1)}%</td>
                                            <td className="px-3 py-2 text-right whitespace-nowrap">
                                              <div className="inline-flex items-center gap-1">
                                                <button
                                                  type="button"
                                                  onClick={() => openCreateRincian(s.id)}
                                                  title="Tambah Kode Rekening"
                                                  className="rounded bg-emerald-600 p-1 text-white hover:bg-emerald-700 cursor-pointer"
                                                >
                                                  <Plus className="h-3 w-3" />
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => openEditSub(s)}
                                                  title="Edit Sub-Kegiatan"
                                                  className="rounded border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-100 cursor-pointer"
                                                >
                                                  <Edit3 className="h-3 w-3" />
                                                </button>
                                                {canManageStructure && (
                                                  <button
                                                    type="button"
                                                    onClick={() => void handleDeleteSub(s)}
                                                    title="Hapus Sub-Kegiatan"
                                                    className="rounded border border-red-200 bg-red-50 p-1 text-red-600 hover:bg-red-100 cursor-pointer"
                                                  >
                                                    <Trash2 className="h-3 w-3" />
                                                  </button>
                                                )}
                                              </div>
                                            </td>
                                          </tr>

                                          {/* RINCIAN KODE REKENING ROWS */}
                                          {sOpen && s.rincian.map((r) => {
                                            const editing = inlineEditId === r.id;
                                            const travelLinked = isSppdTravelAccount(r.kodeRekening);
                                            if (editing) {
                                              return (
                                                <tr key={`r-${r.id}`} className="bg-amber-50/70">
                                                  <td colSpan={8} className="pl-16 pr-3 py-3">
                                                    <div className="space-y-2">
                                                      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px]">
                                                        <label className="col-span-2">
                                                          <span className="font-bold text-slate-600">Kode Rekening</span>
                                                          <input
                                                            type="text"
                                                            value={inlineDraft.kodeRekening ?? ''}
                                                            onChange={(e) => setInlineDraft({ ...inlineDraft, kodeRekening: e.target.value })}
                                                            className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono"
                                                          />
                                                        </label>
                                                        <label className="col-span-2 sm:col-span-4">
                                                          <span className="font-bold text-slate-600">Uraian Belanja</span>
                                                          <input
                                                            type="text"
                                                            value={inlineDraft.uraianBelanja ?? ''}
                                                            onChange={(e) => setInlineDraft({ ...inlineDraft, uraianBelanja: e.target.value })}
                                                            className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
                                                          />
                                                        </label>
                                                        <label>
                                                          <span className="font-bold text-slate-600">Koefisien</span>
                                                          <input
                                                            type="number"
                                                            step="0.5"
                                                            value={inlineDraft.koefisienVolume ?? 1}
                                                            onChange={(e) => setInlineDraft({ ...inlineDraft, koefisienVolume: Number(e.target.value) })}
                                                            className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono"
                                                          />
                                                        </label>
                                                        <label>
                                                          <span className="font-bold text-slate-600">Harga Satuan</span>
                                                          <input
                                                            type="number"
                                                            value={inlineDraft.hargaSatuan ?? 0}
                                                            onChange={(e) => setInlineDraft({ ...inlineDraft, hargaSatuan: Number(e.target.value) })}
                                                            className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono"
                                                          />
                                                        </label>
                                                        <label>
                                                          <span className="font-bold text-slate-600">PPN (%)</span>
                                                          <input
                                                            type="number"
                                                            value={inlineDraft.ppn ?? 0}
                                                            onChange={(e) => setInlineDraft({ ...inlineDraft, ppn: Number(e.target.value) })}
                                                            className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono"
                                                          />
                                                        </label>
                                                        <label>
                                                          <span className="font-bold text-slate-600">Pagu Murni</span>
                                                          <input
                                                            type="number"
                                                            value={inlineDraft.paguMurni ?? 0}
                                                            onChange={(e) => setInlineDraft({ ...inlineDraft, paguMurni: Number(e.target.value) })}
                                                            className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono"
                                                          />
                                                        </label>
                                                        <label className="col-span-2">
                                                          <span className="font-bold text-slate-600">Pagu Perubahan</span>
                                                          <input
                                                            type="number"
                                                            value={inlineDraft.paguPerubahan ?? 0}
                                                            onChange={(e) => setInlineDraft({ ...inlineDraft, paguPerubahan: Number(e.target.value) })}
                                                            className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono"
                                                          />
                                                        </label>
                                                        <label>
                                                          <span className="font-bold text-slate-600">Realisasi TW1</span>
                                                          <input
                                                            type="number"
                                                            value={inlineDraft.realisasiTw1 ?? 0}
                                                            onChange={(e) => setInlineDraft({ ...inlineDraft, realisasiTw1: Number(e.target.value) })}
                                                            className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono"
                                                          />
                                                        </label>
                                                        <label>
                                                          <span className="font-bold text-slate-600">Realisasi TW2</span>
                                                          <input
                                                            type="number"
                                                            value={inlineDraft.realisasiTw2 ?? 0}
                                                            onChange={(e) => setInlineDraft({ ...inlineDraft, realisasiTw2: Number(e.target.value) })}
                                                            className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono"
                                                          />
                                                        </label>
                                                        <label>
                                                          <span className="font-bold text-slate-600">Realisasi TW3</span>
                                                          <input
                                                            type="number"
                                                            value={inlineDraft.realisasiTw3 ?? 0}
                                                            onChange={(e) => setInlineDraft({ ...inlineDraft, realisasiTw3: Number(e.target.value) })}
                                                            className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono"
                                                          />
                                                        </label>
                                                        <label>
                                                          <span className="font-bold text-slate-600">Realisasi TW4</span>
                                                          <input
                                                            type="number"
                                                            value={inlineDraft.realisasiTw4 ?? 0}
                                                            onChange={(e) => setInlineDraft({ ...inlineDraft, realisasiTw4: Number(e.target.value) })}
                                                            className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono"
                                                          />
                                                        </label>
                                                        <label className="col-span-2 flex items-end gap-2 pb-1 text-[11px] font-semibold text-slate-700">
                                                          <input
                                                            type="checkbox"
                                                            checked={Boolean(inlineDraft.isExcludedPpid)}
                                                            onChange={(e) => setInlineDraft({ ...inlineDraft, isExcludedPpid: e.target.checked })}
                                                          />
                                                          Kecualikan baris dari Portal Publik (PPID)
                                                        </label>
                                                      </div>
                                                      <div className="flex justify-end gap-2">
                                                        <button
                                                          type="button"
                                                          onClick={() => setInlineEditId(null)}
                                                          className="rounded border border-slate-300 bg-white px-3 py-1 text-[11px] font-semibold cursor-pointer"
                                                        >
                                                          Batal
                                                        </button>
                                                        <button
                                                          type="button"
                                                          disabled={inlineSaving}
                                                          onClick={() => void saveInlineEdit(r)}
                                                          className="inline-flex items-center gap-1 rounded bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white cursor-pointer"
                                                        >
                                                          <Save className="h-3 w-3" />
                                                          {inlineSaving ? 'Menyimpan...' : 'Simpan Inline'}
                                                        </button>
                                                      </div>
                                                    </div>
                                                  </td>
                                                </tr>
                                              );
                                            }
                                            return (
                                              <tr key={`r-${r.id}`} className="hover:bg-slate-50/80 text-[11.5px]">
                                                <td className="pl-16 pr-3 py-2">
                                                  <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="font-mono text-[10.5px] font-bold text-slate-600">{r.kodeRekening}</span>
                                                    {travelLinked && (
                                                      <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-blue-700">
                                                        <Link2 className="h-2.5 w-2.5" /> SPPD
                                                      </span>
                                                    )}
                                                    {r.isExcludedPpid && (
                                                      <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-amber-700">
                                                        <EyeOff className="h-2.5 w-2.5" /> Dikecualikan PPID
                                                      </span>
                                                    )}
                                                  </div>
                                                  <div className="text-slate-800">{r.uraianBelanja}</div>
                                                  <div className="font-mono text-[10px] text-slate-400">
                                                    {r.koefisienVolume} {r.satuan} × {formatRupiah(r.hargaSatuan)}{r.ppn > 0 ? ` + PPN ${r.ppn}%` : ''}
                                                  </div>
                                                </td>
                                                <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-600">{formatRupiah(r.paguMurni)}</td>
                                                <td className="px-2 py-2 text-right font-mono tabular-nums font-semibold text-slate-900">{formatRupiah(r.paguPerubahan)}</td>
                                                <td className={`px-2 py-2 text-right font-mono tabular-nums ${r.metrics.selisihPagu > 0 ? 'text-emerald-700' : r.metrics.selisihPagu < 0 ? 'text-red-600' : 'text-slate-400'}`}>
                                                  {r.metrics.selisihPagu > 0 ? '+' : ''}{formatRupiah(r.metrics.selisihPagu)}
                                                </td>
                                                <td className="px-2 py-2 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                                                  {formatRupiah(r.metrics.totalRealisasi)}
                                                </td>
                                                <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-700">{formatRupiah(r.metrics.sisaAnggaran)}</td>
                                                <td className="px-2 py-2 text-right font-mono tabular-nums">{r.metrics.persenSerapan.toFixed(1)}%</td>
                                                <td className="px-3 py-2 text-right whitespace-nowrap">
                                                  <div className="inline-flex items-center gap-1">
                                                    <button
                                                      type="button"
                                                      onClick={() => startInlineEdit(r)}
                                                      title="Edit Inline Nominal & Realisasi"
                                                      className="rounded border border-slate-300 bg-white p-1 text-slate-700 hover:bg-amber-50 hover:border-amber-300 cursor-pointer"
                                                    >
                                                      <Edit3 className="h-3 w-3" />
                                                    </button>
                                                    {canManageStructure && (
                                                      <button
                                                        type="button"
                                                        onClick={() => void handleDeleteRincian(r)}
                                                        title="Hapus Rekening"
                                                        className="rounded border border-red-200 bg-red-50 p-1 text-red-600 hover:bg-red-100 cursor-pointer"
                                                      >
                                                        <Trash2 className="h-3 w-3" />
                                                      </button>
                                                    )}
                                                  </div>
                                                </td>
                                              </tr>
                                            );
                                          })}
                                        </Fragment>
                                      );
                                    })}
                                  </Fragment>
                                );
                              })}
                            </Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SUB-TAB 2: KONTROL PUBLIKASI PPID */}
          {subTab === 'ppid' && (
            <div className="civic-card rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div>
                <h2 className="text-sm font-bold text-[#0F294A]">
                  Kontrol Keterbukaan Informasi Publik (PPID Pembantu)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Aturan privasi ditegakkan langsung di server: data yang disembunyikan tidak akan pernah dikirim ke browser masyarakat pada halaman <span className="font-mono">/transparansi-anggaran</span>.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="text-xs font-bold text-slate-800">Status Publikasi Dokumen</div>
                  <div className="flex items-center gap-2">
                    {(['Draft', 'Terpublikasi'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setPpidDraft({ ...ppidDraft, statusPublikasi: st })}
                        className={`rounded-lg px-4 py-2 text-xs font-bold cursor-pointer ${
                          ppidDraft.statusPublikasi === st
                            ? st === 'Terpublikasi'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-500 text-slate-950'
                            : 'bg-white border border-slate-300 text-slate-700'
                        }`}
                      >
                        {st === 'Terpublikasi' ? 'Terpublikasi di Portal Publik' : 'Draft (Internal Saja)'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="text-xs font-bold text-slate-800">Mode Tampilan Publik</div>
                  <select
                    value={ppidDraft.publicDisplayMode}
                    onChange={(e) => {
                      const val = e.target.value as 'detail_no_price' | 'detail_full' | 'summary_only';
                      setPpidDraft({
                        ...ppidDraft,
                        publicDisplayMode: val,
                        hideUnitPrice: val !== 'detail_full',
                      });
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                  >
                    <option value="detail_no_price">Rincian Kode Rekening — Tanpa Harga Satuan (Default PPID)</option>
                    <option value="detail_full">Rincian Lengkap — Termasuk Koefisien &amp; Harga Satuan</option>
                    <option value="summary_only">Ringkasan Pagu &amp; Realisasi per Sub-Kegiatan Saja</option>
                  </select>
                </div>
              </div>

              <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ppidDraft.hideUnitPrice}
                  onChange={(e) => setPpidDraft({ ...ppidDraft, hideUnitPrice: e.target.checked })}
                  className="rounded border-slate-300"
                />
                {ppidDraft.hideUnitPrice ? <EyeOff className="h-4 w-4 text-amber-600" /> : <Eye className="h-4 w-4 text-emerald-600" />}
                Sembunyikan kolom koefisien &amp; harga satuan sensitif di Portal Publik
              </label>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Catatan Keterangan PPID (Ditampilkan di Halaman Publik &amp; Cetak)</label>
                <textarea
                  rows={3}
                  value={ppidDraft.catatanPpid}
                  onChange={(e) => setPpidDraft({ ...ppidDraft, catatanPpid: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              {canManageStructure && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={ppidSaving}
                    onClick={() => void handleSavePpid()}
                    className="civic-3d-btn rounded-lg bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#193F6F] disabled:opacity-60 cursor-pointer"
                  >
                    {ppidSaving ? 'Menyimpan...' : 'Simpan Kontrol Publikasi PPID'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 3: IDENTITAS DOKUMEN & PEJABAT */}
          {subTab === 'header' && (
            <div className="civic-card rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#0F294A]">Identitas Header Dokumen DPA-SKPD</h2>
                  <p className="text-xs text-slate-500">Nomor, klasifikasi SIPD RI, serta pejabat penandatangan resmi.</p>
                </div>
                {canManageStructure && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditDoc(selectedDoc)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F294A] bg-white px-3 py-1.5 text-xs font-bold text-[#0F294A] hover:bg-blue-50 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit Header DPA
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteDoc(selectedDoc)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Hapus Dokumen
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3 text-xs">
                <div><span className="text-slate-500">Nomor DPA:</span> <b className="font-mono text-[#0F294A]">{selectedDoc.nomorDpa}</b></div>
                <div><span className="text-slate-500">Tahun / Jenis:</span> <b>{selectedDoc.tahunAnggaran} · {selectedDoc.jenisDpa}</b></div>
                <div><span className="text-slate-500">Kode Urusan:</span> <b className="font-mono">{selectedDoc.kodeUrusan}</b> — {selectedDoc.namaUrusan}</div>
                <div><span className="text-slate-500">Kode Bidang:</span> <b className="font-mono">{selectedDoc.kodeBidang}</b> — {selectedDoc.namaBidang}</div>
                <div><span className="text-slate-500">Organisasi SKPD:</span> <b className="font-mono">{selectedDoc.kodeOrganisasi}</b> — {selectedDoc.namaOrganisasi}</div>
                <div><span className="text-slate-500">Tanggal Pengesahan:</span> <b>{formatDateLong(selectedDoc.tanggalPengesahan)}</b></div>
                <div><span className="text-slate-500">Camat / PA:</span> <b>{selectedDoc.namaCamatPa}</b> (NIP. {selectedDoc.nipCamat || '-'})</div>
                <div><span className="text-slate-500">PPK-SKPD:</span> <b>{selectedDoc.namaPpkSkpd}</b> (NIP. {selectedDoc.nipPpkSkpd || '-'})</div>
                <div><span className="text-slate-500">Bendahara Pengeluaran:</span> <b>{selectedDoc.namaBendahara}</b> (NIP. {selectedDoc.nipBendahara || '-'})</div>
                <div><span className="text-slate-500">PPKD / BUD:</span> <b>{selectedDoc.namaPpkdBud}</b> (NIP. {selectedDoc.nipPpkdBud || '-'})</div>
              </div>
            </div>
          )}
        </>
      )}

      {/* MODAL: CREATE / EDIT DOCUMENT */}
      {docModalOpen && docForm && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/70 p-4">
          <form onSubmit={handleSaveDoc} className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between bg-[#0F294A] px-5 py-3.5 text-white">
              <h2 className="text-sm font-bold">{docForm.id ? 'Edit Header DPA-SKPD' : 'Dokumen DPA-SKPD Baru'}</h2>
              <button type="button" onClick={() => setDocModalOpen(false)} className="rounded bg-white/10 p-1 cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs max-h-[75vh] overflow-y-auto">
              <div className="sm:col-span-2">
                <label className="font-bold text-slate-700">Nomor DPA</label>
                <input type="text" required value={docForm.nomorDpa} onChange={(e) => setDocForm({ ...docForm, nomorDpa: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Tahun Anggaran</label>
                <input type="number" required value={docForm.tahunAnggaran} onChange={(e) => setDocForm({ ...docForm, tahunAnggaran: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Jenis DPA</label>
                <select value={docForm.jenisDpa} onChange={(e) => setDocForm({ ...docForm, jenisDpa: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5">
                  <option value="DPA Murni">DPA Murni</option>
                  <option value="DPPA Perubahan">DPPA Perubahan</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700">Kode Organisasi SKPD</label>
                <input type="text" value={docForm.kodeOrganisasi} onChange={(e) => setDocForm({ ...docForm, kodeOrganisasi: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Tanggal Pengesahan</label>
                <input type="date" value={docForm.tanggalPengesahan} onChange={(e) => setDocForm({ ...docForm, tanggalPengesahan: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Nama Camat (PA)</label>
                <input type="text" value={docForm.namaCamatPa} onChange={(e) => setDocForm({ ...docForm, namaCamatPa: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </div>
              <div>
                <label className="font-bold text-slate-700">NIP Camat</label>
                <input type="text" value={docForm.nipCamat} onChange={(e) => setDocForm({ ...docForm, nipCamat: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Nama PPK-SKPD</label>
                <input type="text" value={docForm.namaPpkSkpd} onChange={(e) => setDocForm({ ...docForm, namaPpkSkpd: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </div>
              <div>
                <label className="font-bold text-slate-700">NIP PPK-SKPD</label>
                <input type="text" value={docForm.nipPpkSkpd} onChange={(e) => setDocForm({ ...docForm, nipPpkSkpd: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Nama Bendahara</label>
                <input type="text" value={docForm.namaBendahara} onChange={(e) => setDocForm({ ...docForm, namaBendahara: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </div>
              <div>
                <label className="font-bold text-slate-700">NIP Bendahara</label>
                <input type="text" value={docForm.nipBendahara} onChange={(e) => setDocForm({ ...docForm, nipBendahara: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Nama PPKD / BUD</label>
                <input type="text" value={docForm.namaPpkdBud} onChange={(e) => setDocForm({ ...docForm, namaPpkdBud: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </div>
              <div>
                <label className="font-bold text-slate-700">NIP PPKD / BUD</label>
                <input type="text" value={docForm.nipPpkdBud} onChange={(e) => setDocForm({ ...docForm, nipPpkdBud: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono" />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button type="button" onClick={() => setDocModalOpen(false)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold cursor-pointer">Batal</button>
              <button type="submit" disabled={docSaving} className="rounded-lg bg-[#0F294A] px-5 py-2 text-xs font-bold text-white cursor-pointer">{docSaving ? 'Menyimpan...' : 'Simpan Dokumen'}</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: CREATE / EDIT SUB-KEGIATAN */}
      {subModalOpen && subForm && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/70 p-4">
          <form onSubmit={handleSaveSub} className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between bg-[#0F294A] px-5 py-3.5 text-white">
              <h2 className="text-sm font-bold">{subForm.id ? 'Edit Sub-Kegiatan DPA' : 'Tambah Sub-Kegiatan (SIPD RI)'}</h2>
              <button type="button" onClick={() => setSubModalOpen(false)} className="rounded bg-white/10 p-1 cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs max-h-[75vh] overflow-y-auto">
              <div>
                <label className="font-bold text-slate-700">Kode Program</label>
                <input type="text" required value={subForm.kodeProgram} onChange={(e) => setSubForm({ ...subForm, kodeProgram: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Nama Program</label>
                <input type="text" required value={subForm.namaProgram} onChange={(e) => setSubForm({ ...subForm, namaProgram: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Kode Kegiatan</label>
                <input type="text" required value={subForm.kodeKegiatan} onChange={(e) => setSubForm({ ...subForm, kodeKegiatan: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Nama Kegiatan</label>
                <input type="text" required value={subForm.namaKegiatan} onChange={(e) => setSubForm({ ...subForm, namaKegiatan: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Kode Sub-Kegiatan</label>
                <input type="text" required value={subForm.kodeSubKegiatan} onChange={(e) => setSubForm({ ...subForm, kodeSubKegiatan: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Nama Sub-Kegiatan</label>
                <input type="text" required value={subForm.namaSubKegiatan} onChange={(e) => setSubForm({ ...subForm, namaSubKegiatan: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-slate-700">Indikator Kinerja</label>
                <input type="text" value={subForm.indikatorKinerja} onChange={(e) => setSubForm({ ...subForm, indikatorKinerja: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Target &amp; Satuan</label>
                <div className="mt-1 flex gap-2">
                  <input type="text" value={subForm.targetKinerja} onChange={(e) => setSubForm({ ...subForm, targetKinerja: e.target.value })} className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono" />
                  <input type="text" value={subForm.satuan} onChange={(e) => setSubForm({ ...subForm, satuan: e.target.value })} className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5" />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-700">Sumber Dana</label>
                <input type="text" value={subForm.sumberDana} onChange={(e) => setSubForm({ ...subForm, sumberDana: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Lokasi Kegiatan</label>
                <input type="text" value={subForm.lokasiKegiatan} onChange={(e) => setSubForm({ ...subForm, lokasiKegiatan: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </div>
              <div>
                <label className="font-bold text-slate-700">PPTK (Pejabat Kecamatan)</label>
                <select value={subForm.pptkId ?? ''} onChange={(e) => setSubForm({ ...subForm, pptkId: e.target.value ? Number(e.target.value) : null })} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5">
                  <option value="">-- Pilih PPTK --</option>
                  {data.officials.map((o) => (
                    <option key={o.id} value={o.id}>{o.fullName} — {o.position}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button type="button" onClick={() => setSubModalOpen(false)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold cursor-pointer">Batal</button>
              <button type="submit" disabled={subSaving} className="rounded-lg bg-[#0F294A] px-5 py-2 text-xs font-bold text-white cursor-pointer">{subSaving ? 'Menyimpan...' : 'Simpan'}</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: CREATE RINCIAN */}
      {rincianModalOpen && rincianForm && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/70 p-4">
          <form onSubmit={handleSaveRincian} className="w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between bg-[#0F294A] px-5 py-3.5 text-white">
              <h2 className="text-sm font-bold">Tambah Rincian Kode Rekening (6 Level)</h2>
              <button type="button" onClick={() => setRincianModalOpen(false)} className="rounded bg-white/10 p-1 cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <div className="p-5 grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2">
                <label className="font-bold text-slate-700">Kode Rekening (misal 5.1.02.01.01.0024)</label>
                <input type="text" required value={rincianForm.kodeRekening} onChange={(e) => setRincianForm({ ...rincianForm, kodeRekening: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono" />
              </div>
              <div className="col-span-2">
                <label className="font-bold text-slate-700">Uraian Belanja</label>
                <input type="text" required value={rincianForm.uraianBelanja} onChange={(e) => setRincianForm({ ...rincianForm, uraianBelanja: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Koefisien / Volume</label>
                <input type="number" step="0.5" min="0" value={rincianForm.koefisienVolume ?? 1} onChange={(e) => {
                  const vol = Number(e.target.value);
                  const calc = computeRincianCalculatedPagu(vol, Number(rincianForm.hargaSatuan ?? 0), rincianForm.ppn);
                  setRincianForm({ ...rincianForm, koefisienVolume: vol, paguMurni: calc });
                }} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Satuan</label>
                <input type="text" value={rincianForm.satuan} onChange={(e) => setRincianForm({ ...rincianForm, satuan: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Harga Satuan (Rp)</label>
                <input type="number" min="0" value={rincianForm.hargaSatuan ?? 0} onChange={(e) => {
                  const hs = Number(e.target.value);
                  const calc = computeRincianCalculatedPagu(Number(rincianForm.koefisienVolume ?? 1), hs, rincianForm.ppn);
                  setRincianForm({ ...rincianForm, hargaSatuan: hs, paguMurni: calc });
                }} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono" />
              </div>
              <div>
                <label className="font-bold text-slate-700">PPN (%)</label>
                <input type="number" min="0" max="100" value={rincianForm.ppn} onChange={(e) => {
                  const ppn = Number(e.target.value);
                  const calc = computeRincianCalculatedPagu(Number(rincianForm.koefisienVolume ?? 1), Number(rincianForm.hargaSatuan ?? 0), ppn);
                  setRincianForm({ ...rincianForm, ppn, paguMurni: calc });
                }} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Pagu Murni (Rp)</label>
                <input type="number" min="0" value={rincianForm.paguMurni} onChange={(e) => setRincianForm({ ...rincianForm, paguMurni: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono" />
              </div>
              <div>
                <label className="font-bold text-slate-700">Pagu Perubahan (Rp)</label>
                <input type="number" min="0" value={rincianForm.paguPerubahan} onChange={(e) => setRincianForm({ ...rincianForm, paguPerubahan: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono" />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button type="button" onClick={() => setRincianModalOpen(false)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold cursor-pointer">Batal</button>
              <button type="submit" disabled={rincianSaving} className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white cursor-pointer">{rincianSaving ? 'Menyimpan...' : 'Tambah Rekening'}</button>
            </div>
          </form>
        </div>
      )}

      {/* IMPORT & PRINT MODALS */}
      {showImportModal && selectedDoc && (
        <DpaImportModal
          doc={selectedDoc}
          existingSubs={docSubs}
          existingRincian={docRincian}
          onClose={() => setShowImportModal(false)}
          onImported={loadDpaData}
          onToast={onToast}
        />
      )}

      {showPrintModal && selectedDoc && (
        <DpaPrintPreviewModal
          doc={selectedDoc}
          profile={data.profile}
          programs={hierarchy.programs}
          grandTotals={hierarchy.grandTotals}
          hideUnitPriceForPrint={false}
          onClose={() => setShowPrintModal(false)}
        />
      )}
    </div>
  );
}
