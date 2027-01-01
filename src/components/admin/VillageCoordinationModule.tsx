import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  ClipboardCheck,
  Download,
  ExternalLink,
  RefreshCw,
  Save,
  ShieldAlert,
  BarChart3,
} from 'lucide-react';
import type {
  Village,
  VillageAggregateRecap,
  VillageMonev,
  VillageStaff,
} from '../../shared/types.ts';
import { authFetch } from '../../lib/api.ts';
import { formatRupiah, sanitizeExternalUrl } from '../../shared/format.ts';
import { exportRowsToExcel } from '../../lib/excelTemplates.ts';

export type CoordSubTab = 'monev' | 'aggregates' | 'directory';

interface VillageCoordinationModuleProps {
  subTab: CoordSubTab;
  onSubTabChange: (t: CoordSubTab) => void;
  villages: Village[];
  staff: VillageStaff[];
  onRefreshParent: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function VillageCoordinationModule({
  subTab,
  onSubTabChange,
  villages,
  staff,
  onRefreshParent,
  onNotify,
}: VillageCoordinationModuleProps) {
  const [monevList, setMonevList] = useState<VillageMonev[]>([]);
  const [aggList, setAggList] = useState<VillageAggregateRecap[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingPbb, setSyncingPbb] = useState(false);

  const [editingMonev, setEditingMonev] = useState<VillageMonev | null>(null);
  const [editingAgg, setEditingAgg] = useState<VillageAggregateRecap | null>(null);
  const [editingVillage, setEditingVillage] = useState<Village | null>(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/village-coordination');
      const json = await res.json();
      if (res.ok) {
        setMonevList(json.monev ?? []);
        setAggList(json.aggregates ?? []);
      }
    } catch {
      onNotify('error', 'Gagal memuat data koordinasi & pembinaan desa.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePullSyncPbb = async () => {
    setSyncingPbb(true);
    try {
      const res = await authFetch('/api/admin/village-aggregates/pull-sync', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menarik data agregat PBB.');
      onNotify('success', json.message || 'Data PBB-P2 desa berhasil disinkronkan.');
      await loadData();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal sinkronisasi.');
    } finally {
      setSyncingPbb(false);
    }
  };

  const handleSaveMonev = async () => {
    if (!editingMonev) return;
    setSaving(true);
    try {
      const res = await authFetch(`/api/admin/village-monev/${editingMonev.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          apbdesStatus: editingMonev.apbdesStatus,
          lppdStatus: editingMonev.lppdStatus,
          lkpjStatus: editingMonev.lkpjStatus,
          ddTarget: Number(editingMonev.ddTarget || 0),
          ddRealized: Number(editingMonev.ddRealized || 0),
          addTarget: Number(editingMonev.addTarget || 0),
          addRealized: Number(editingMonev.addRealized || 0),
          notes: editingMonev.notes,
        }),
      });
      if (!res.ok) throw new Error('Gagal menyimpan monev desa.');
      setEditingMonev(null);
      onNotify('success', 'Status Monev desa diperbarui.');
      await loadData();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAgg = async () => {
    if (!editingAgg) return;
    setSaving(true);
    try {
      const res = await authFetch(`/api/admin/village-aggregates/${editingAgg.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          pbbTarget: Number(editingAgg.pbbTarget || 0),
          pbbRealized: Number(editingAgg.pbbRealized || 0),
          povertyCount: Number(editingAgg.povertyCount || 0),
          kpmBansosCount: Number(editingAgg.kpmBansosCount || 0),
          trantibumIncidents: Number(editingAgg.trantibumIncidents || 0),
          disasterIncidents: Number(editingAgg.disasterIncidents || 0),
          trantibumNotes: editingAgg.trantibumNotes,
        }),
      });
      if (!res.ok) throw new Error('Gagal menyimpan rekap agregat.');
      setEditingAgg(null);
      onNotify('success', 'Rekapitulasi agregat desa diperbarui.');
      await loadData();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveVillageProfile = async () => {
    if (!editingVillage) return;
    setSaving(true);
    try {
      const res = await authFetch(`/api/admin/villages/${editingVillage.id}/profile`, {
        method: 'PUT',
        body: JSON.stringify({
          headName: editingVillage.headName,
          headTitle: editingVillage.headTitle,
          domainUrl: editingVillage.domainUrl,
          areaKm2: Number(editingVillage.areaKm2 || 0),
          elevationM: Number(editingVillage.elevationM || 0),
        }),
      });
      if (!res.ok) throw new Error('Gagal memperbarui profil desa.');
      setEditingVillage(null);
      onNotify('success', 'Profil desa berhasil diperbarui & tersinkron ke direktori portal.');
      onRefreshParent();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui profil desa.');
    } finally {
      setSaving(false);
    }
  };

  const statusColor = (st: string) =>
    st === 'Selesai' || st === 'Disetujui' || st === 'Sudah'
      ? 'text-emerald-700 font-semibold'
      : st === 'Revisi' || st === 'Proses' || st === 'Draft'
        ? 'text-amber-700 font-semibold'
        : 'text-rose-700 font-semibold';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
          {[
            { id: 'monev' as CoordSubTab, label: '1. Monev Desa', icon: ClipboardCheck },
            { id: 'aggregates' as CoordSubTab, label: '2. Rekapitulasi Wilayah (Agregat)', icon: BarChart3 },
            { id: 'directory' as CoordSubTab, label: '3. Direktori Desa/Kelurahan', icon: Building2 },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSubTabChange(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  subTab === t.id ? 'bg-[#0F294A] text-white shadow-sm' : 'text-slate-600 hover:bg-white/80'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {subTab === 'aggregates' && (
            <button
              type="button"
              onClick={handlePullSyncPbb}
              disabled={syncingPbb}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#047857] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingPbb ? 'animate-spin' : ''}`} />
              Tarik Data PBB Desa
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (subTab === 'monev') {
                exportRowsToExcel(
                  'monev-desa.xlsx',
                  'Monev Desa',
                  ['Desa', 'Tahun', 'APBDes', 'LPPD', 'LKPJ', 'Target DD', 'Realisasi DD', 'Target ADD', 'Realisasi ADD', 'Catatan'],
                  monevList.map((m) => [m.villageName, m.fiscalYear, m.apbdesStatus, m.lppdStatus, m.lkpjStatus, m.ddTarget, m.ddRealized, m.addTarget, m.addRealized, m.notes]),
                );
              } else if (subTab === 'aggregates') {
                exportRowsToExcel(
                  'rekap-agregat-wilayah.xlsx',
                  'Agregat Wilayah',
                  ['Desa', 'Periode', 'Target PBB', 'Realisasi PBB', 'KK Miskin', 'KPM Bansos', 'Trantibum', 'Kebencanaan', 'Ringkasan'],
                  aggList.map((a) => [a.villageName, a.periodLabel, a.pbbTarget, a.pbbRealized, a.povertyCount, a.kpmBansosCount, a.trantibumIncidents, a.disasterIncidents, a.trantibumNotes]),
                );
              } else {
                exportRowsToExcel(
                  'direktori-desa.xlsx',
                  'Direktori Desa',
                  ['Kode Kemendagri', 'Jenis', 'Nama', 'Kepala', 'Domain', 'Luas km2', 'Elevasi mdpl'],
                  villages.map((v) => [v.kemendagriCode, v.statusType, v.name, v.headName, v.domainUrl, v.areaKm2, v.elevationM]),
                );
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Ekspor Excel
          </button>
        </div>
      </div>

      {/* 1. MONEV DESA */}
      {subTab === 'monev' && (
        <div className="civic-card bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Desa / Kelurahan</th>
                  <th className="px-3 py-2.5 font-semibold">APBDes</th>
                  <th className="px-3 py-2.5 font-semibold">LPPD</th>
                  <th className="px-3 py-2.5 font-semibold">LKPJ</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Realisasi DD</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Realisasi ADD</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">Memuat data monev...</td></tr>
                ) : (
                  monevList.map((m) => {
                    const ddPct = m.ddTarget > 0 ? (m.ddRealized / m.ddTarget) * 100 : 0;
                    const addPct = m.addTarget > 0 ? (m.addRealized / m.addTarget) * 100 : 0;
                    return (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5">
                          <div className="font-bold text-[#0F294A]">{m.villageName}</div>
                          <div className="text-[10px] text-slate-500">TA {m.fiscalYear}</div>
                        </td>
                        <td className={`px-3 py-2.5 ${statusColor(m.apbdesStatus)}`}>{m.apbdesStatus}</td>
                        <td className={`px-3 py-2.5 ${statusColor(m.lppdStatus)}`}>{m.lppdStatus}</td>
                        <td className={`px-3 py-2.5 ${statusColor(m.lkpjStatus)}`}>{m.lkpjStatus}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          <div className="font-semibold text-[#0F294A]">{ddPct.toFixed(1)}%</div>
                          <div className="text-[10px] text-slate-500">{formatRupiah(Number(m.ddRealized || 0))}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          <div className="font-semibold text-emerald-700">{addPct.toFixed(1)}%</div>
                          <div className="text-[10px] text-slate-500">{formatRupiah(Number(m.addRealized || 0))}</div>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button type="button" onClick={() => setEditingMonev({ ...m })} className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-[#0F294A] hover:bg-slate-100 cursor-pointer">
                            Update
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. REKAP AGREGAT */}
      {subTab === 'aggregates' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="civic-card bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Total Realisasi PBB-P2</div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
                {formatRupiah(aggList.reduce((s, a) => s + Number(a.pbbRealized || 0), 0))}
              </div>
            </div>
            <div className="civic-card bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Total KK Miskin</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                {aggList.reduce((s, a) => s + Number(a.povertyCount || 0), 0).toLocaleString('id-ID')}
              </div>
            </div>
            <div className="civic-card bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Penerima KPM Bansos</div>
              <div className="mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums">
                {aggList.reduce((s, a) => s + Number(a.kpmBansosCount || 0), 0).toLocaleString('id-ID')}
              </div>
            </div>
            <div className="civic-card bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500 flex items-center gap-1"><ShieldAlert className="w-3.5 h-3.5 text-amber-600" /> Trantibum / Bencana</div>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                {aggList.reduce((s, a) => s + Number(a.trantibumIncidents || 0), 0)} / {aggList.reduce((s, a) => s + Number(a.disasterIncidents || 0), 0)}
              </div>
            </div>
          </div>

          <div className="civic-card bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Desa / Kelurahan</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Capaian PBB-P2</th>
                    <th className="px-3 py-2.5 font-semibold text-right">KK Miskin</th>
                    <th className="px-3 py-2.5 font-semibold text-right">KPM Bansos</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Trantibum / Bencana</th>
                    <th className="px-3 py-2.5 font-semibold">Catatan Wilayah</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {aggList.map((a) => {
                    const pct = a.pbbTarget > 0 ? (a.pbbRealized / a.pbbTarget) * 100 : 0;
                    return (
                      <tr key={a.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-bold text-[#0F294A]">{a.villageName}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          <div className="font-semibold text-emerald-700">{pct.toFixed(1)}%</div>
                          <div className="text-[10px] text-slate-500">{formatRupiah(Number(a.pbbRealized || 0))}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{a.povertyCount}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{a.kpmBansosCount}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{a.trantibumIncidents} / {a.disasterIncidents}</td>
                        <td className="px-3 py-2.5 text-slate-600 max-w-[200px] truncate">{a.trantibumNotes || '-'}</td>
                        <td className="px-4 py-2.5 text-right">
                          <button type="button" onClick={() => setEditingAgg({ ...a })} className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-[#0F294A] hover:bg-slate-100 cursor-pointer">
                            Edit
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
      )}

      {/* 3. DIREKTORI DESA / KELURAHAN */}
      {subTab === 'directory' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {villages.map((v) => {
            const staffCount = staff.filter((s) => s.villageId === v.id).length;
            return (
              <div key={v.id} className="civic-card bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-slate-500">{v.kemendagriCode}</span>
                    <span className={v.syncStatus === 'online' ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                      {v.syncStatus === 'online' ? 'Terhubung' : 'Tertunda'}
                    </span>
                  </div>
                  <h4 className="mt-1 text-base font-bold text-[#0F294A]">{v.statusType} {v.name}</h4>
                  <p className="text-xs text-slate-600 mt-0.5">{v.headTitle}: <strong>{v.headName}</strong></p>
                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 border border-slate-100 p-2.5 text-[11px]">
                    <div><div className="text-slate-400">Luas</div><div className="font-mono font-semibold">{v.areaKm2} km²</div></div>
                    <div><div className="text-slate-400">Elevasi</div><div className="font-mono font-semibold">{v.elevationM} m</div></div>
                    <div><div className="text-slate-400">Perangkat</div><div className="font-mono font-semibold">{staffCount} org</div></div>
                  </div>
                </div>
                <div className="flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setEditingVillage({ ...v })}
                    className="flex-1 rounded-lg bg-[#0F294A] py-1.5 text-xs font-semibold text-white hover:bg-[#193F6F] cursor-pointer"
                  >
                    Ubah Profil
                  </button>
                  <a
                    href={sanitizeExternalUrl(v.domainUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Web
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Edit Monev */}
      {editingMonev && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setEditingMonev(null)}>
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4 text-xs" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold text-[#0F294A]">Update Monev — {editingMonev.villageName}</h3>
            <div className="grid grid-cols-3 gap-3">
              {(['apbdesStatus', 'lppdStatus', 'lkpjStatus'] as const).map((field) => (
                <div key={field}>
                  <label className="block font-semibold mb-1">{field === 'apbdesStatus' ? 'APBDes' : field === 'lppdStatus' ? 'LPPD' : 'LKPJ'}</label>
                  <select
                    value={editingMonev[field]}
                    onChange={(e) => setEditingMonev({ ...editingMonev, [field]: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
                  >
                    <option value="Belum">Belum</option>
                    <option value="Draft">Draft</option>
                    <option value="Proses">Proses</option>
                    <option value="Revisi">Revisi</option>
                    <option value="Disetujui">Disetujui</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
              ))}
              <div className="col-span-3 grid grid-cols-2 gap-3">
                <div><label className="block font-semibold mb-1">Target DD (Rp)</label><input type="number" value={editingMonev.ddTarget} onChange={(e) => setEditingMonev({ ...editingMonev, ddTarget: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
                <div><label className="block font-semibold mb-1">Realisasi DD (Rp)</label><input type="number" value={editingMonev.ddRealized} onChange={(e) => setEditingMonev({ ...editingMonev, ddRealized: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
                <div><label className="block font-semibold mb-1">Target ADD (Rp)</label><input type="number" value={editingMonev.addTarget} onChange={(e) => setEditingMonev({ ...editingMonev, addTarget: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
                <div><label className="block font-semibold mb-1">Realisasi ADD (Rp)</label><input type="number" value={editingMonev.addRealized} onChange={(e) => setEditingMonev({ ...editingMonev, addRealized: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
              </div>
              <div className="col-span-3">
                <label className="block font-semibold mb-1">Catatan Evaluasi</label>
                <textarea rows={2} value={editingMonev.notes} onChange={(e) => setEditingMonev({ ...editingMonev, notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setEditingMonev(null)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold cursor-pointer">Batal</button>
              <button type="button" disabled={saving} onClick={handleSaveMonev} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white cursor-pointer"><Save className="w-3.5 h-3.5" /> Simpan</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit Aggregate */}
      {editingAgg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setEditingAgg(null)}>
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4 text-xs" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold text-[#0F294A]">Edit Agregat Wilayah — {editingAgg.villageName}</h3>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="block font-semibold mb-1">Target PBB (Rp)</label><input type="number" value={editingAgg.pbbTarget} onChange={(e) => setEditingAgg({ ...editingAgg, pbbTarget: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
              <div><label className="block font-semibold mb-1">Realisasi PBB (Rp)</label><input type="number" value={editingAgg.pbbRealized} onChange={(e) => setEditingAgg({ ...editingAgg, pbbRealized: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
              <div><label className="block font-semibold mb-1">KK Miskin</label><input type="number" value={editingAgg.povertyCount} onChange={(e) => setEditingAgg({ ...editingAgg, povertyCount: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
              <div><label className="block font-semibold mb-1">KPM Bansos</label><input type="number" value={editingAgg.kpmBansosCount} onChange={(e) => setEditingAgg({ ...editingAgg, kpmBansosCount: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
              <div><label className="block font-semibold mb-1">Kejadian Trantibum</label><input type="number" value={editingAgg.trantibumIncidents} onChange={(e) => setEditingAgg({ ...editingAgg, trantibumIncidents: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
              <div><label className="block font-semibold mb-1">Kejadian Bencana</label><input type="number" value={editingAgg.disasterIncidents} onChange={(e) => setEditingAgg({ ...editingAgg, disasterIncidents: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
              <div className="col-span-2">
                <label className="block font-semibold mb-1">Ringkasan Trantibum / Kebencanaan</label>
                <textarea rows={2} value={editingAgg.trantibumNotes} onChange={(e) => setEditingAgg({ ...editingAgg, trantibumNotes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setEditingAgg(null)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold cursor-pointer">Batal</button>
              <button type="button" disabled={saving} onClick={handleSaveAgg} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white cursor-pointer"><Save className="w-3.5 h-3.5" /> Simpan</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit Village Profile */}
      {editingVillage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setEditingVillage(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4 text-xs" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold text-[#0F294A]">Profil {editingVillage.statusType} {editingVillage.name}</h3>
            <div className="space-y-3">
              <div><label className="block font-semibold mb-1">Nama Kepala Desa / Lurah</label><input value={editingVillage.headName} onChange={(e) => setEditingVillage({ ...editingVillage, headName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" /></div>
              <div><label className="block font-semibold mb-1">Sebutan Jabatan</label><input value={editingVillage.headTitle} onChange={(e) => setEditingVillage({ ...editingVillage, headTitle: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" /></div>
              <div><label className="block font-semibold mb-1">Alamat Web / Domain Desa</label><input value={editingVillage.domainUrl} onChange={(e) => setEditingVillage({ ...editingVillage, domainUrl: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block font-semibold mb-1">Luas (km²)</label><input type="number" step="0.01" value={editingVillage.areaKm2} onChange={(e) => setEditingVillage({ ...editingVillage, areaKm2: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
                <div><label className="block font-semibold mb-1">Elevasi (mdpl)</label><input type="number" value={editingVillage.elevationM} onChange={(e) => setEditingVillage({ ...editingVillage, elevationM: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" /></div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setEditingVillage(null)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold cursor-pointer">Batal</button>
              <button type="button" disabled={saving} onClick={handleSaveVillageProfile} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white cursor-pointer"><Save className="w-3.5 h-3.5" /> Simpan</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
