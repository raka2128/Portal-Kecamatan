import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  Send,
  AlertTriangle,
  X,
} from 'lucide-react';
import type { AdminDashboardData } from '../../shared/types.ts';
import { formatDateTime } from '../../shared/format.ts';
import { authFetch } from '../../lib/api.ts';

interface IntegrationModuleProps {
  data: AdminDashboardData;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error', text: string) => void;
  onGoToQueue: () => void;
}

interface GeneratedSecretModal {
  villageName: string;
  apiKey: string;
  webhookSecret: string;
}

export function IntegrationModule({
  data,
  onRefresh,
  onToast,
  onGoToQueue,
}: IntegrationModuleProps) {
  const { villages, apiKeys, syncLogs } = data;

  const [showAddForm, setShowAddForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [syncingVillageId, setSyncingVillageId] = useState<number | null>(null);
  const [simCategory, setSimCategory] = useState<Record<number, string>>({});
  const [generatedModal, setGeneratedModal] = useState<GeneratedSecretModal | null>(null);

  const [form, setForm] = useState({
    kemendagriCode: '',
    name: '',
    statusType: 'Desa',
    domainUrl: '',
    headName: '',
    postalCode: '45321',
    areaKm2: '2.5',
    centerLat: '-6.832',
    centerLng: '107.931',
  });

  const handleCopy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onToast('success', `${label} berhasil disalin.`);
    } catch {
      onToast('error', `Gagal menyalin ${label}.`);
    }
  };

  const handleCreateVillage = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await authFetch('/api/admin/villages', {
        method: 'POST',
        body: JSON.stringify({
          kemendagriCode: form.kemendagriCode,
          name: form.name,
          statusType: form.statusType,
          domainUrl: form.domainUrl,
          headName: form.headName,
          postalCode: form.postalCode,
          areaKm2: Number(form.areaKm2) || 2.5,
          centerLat: Number(form.centerLat) || -6.832,
          centerLng: Number(form.centerLng) || 107.931,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menambah desa baru.');

      setGeneratedModal({
        villageName: json.village.name,
        apiKey: json.credentials.apiKey,
        webhookSecret: json.credentials.webhookSecret,
      });
      setShowAddForm(false);
      setForm({
        kemendagriCode: '',
        name: '',
        statusType: 'Desa',
        domainUrl: '',
        headName: '',
        postalCode: '45321',
        areaKm2: '2.5',
        centerLat: '-6.832',
        centerLng: '107.931',
      });
      await onRefresh();
      onToast('success', `Node portal ${json.village.name} berhasil didaftarkan.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menambah desa.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRotateKey = async (villageId: number, villageName: string) => {
    try {
      const res = await authFetch(`/api/admin/villages/${villageId}/rotate-key`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal merotasi API Key.');
      setGeneratedModal({
        villageName,
        apiKey: json.credentials.apiKey,
        webhookSecret: json.credentials.webhookSecret,
      });
      await onRefresh();
      onToast('success', `API Key node ${villageName} berhasil diperbarui.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal merotasi key.');
    }
  };

  const handleSimulateSync = async (villageId: number, villageName: string) => {
    setSyncingVillageId(villageId);
    const category = simCategory[villageId] ?? 'Mutasi Penduduk';
    try {
      const res = await authFetch(`/api/admin/villages/${villageId}/simulate-sync`, {
        method: 'POST',
        body: JSON.stringify({ category }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menjalankan sinkronisasi.');
      await onRefresh();
      onToast('success', json.message || `Data baru dari ${villageName} masuk antrean verifikasi.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Sinkronisasi gagal.');
    } finally {
      setSyncingVillageId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#0F294A]">Manajemen Integrasi & API Node Desa</h2>
          <p className="text-sm text-slate-600">
            Kelola pendaftaran portal desa, kredensial webhook, dan lakukan simulasi sinkronisasi data masuk.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onGoToQueue}
            className="whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Buka Antrean Verifikasi
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193F6F]"
          >
            <Plus className="h-4 w-4" />
            Tambah Node Desa
          </button>
        </div>
      </div>

      {/* Add Village Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateVillage}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-[#0F294A]">Registrasi Portal Desa Baru</h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kode Kemendagri Desa *
              </label>
              <input
                required
                value={form.kemendagriCode}
                onChange={(e) => setForm({ ...form, kemendagriCode: e.target.value })}
                placeholder="32.11.18.2013"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Desa / Kelurahan *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Contoh: Rancamulya"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status Wilayah</label>
              <select
                value={form.statusType}
                onChange={(e) => setForm({ ...form, statusType: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Desa">Desa</option>
                <option value="Kelurahan">Kelurahan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Domain Portal Desa *
              </label>
              <input
                required
                value={form.domainUrl}
                onChange={(e) => setForm({ ...form, domainUrl: e.target.value })}
                placeholder="rancamulya.web.id"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Kepala Desa / Lurah *
              </label>
              <input
                required
                value={form.headName}
                onChange={(e) => setForm({ ...form, headName: e.target.value })}
                placeholder="H. Dedi Supriadi"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Luas Wilayah (km²)
              </label>
              <input
                type="number"
                step="0.01"
                value={form.areaKm2}
                onChange={(e) => setForm({ ...form, areaKm2: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193F6F] disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Simpan & Generate API Key'}
            </button>
          </div>
        </form>
      )}

      {/* Village API Nodes Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Desa & Kode Kemendagri</th>
                <th className="px-4 py-3">Domain & Kepala Desa</th>
                <th className="px-4 py-3">API Key & Webhook</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Simulasi & Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {villages.map((v) => {
                const activeKey = apiKeys.find((k) => k.villageId === v.id && k.isActive);
                const isOnline = v.syncStatus === 'online';
                return (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-semibold text-[#0F294A]">
                        {v.statusType} {v.name}
                      </div>
                      <div className="font-mono text-xs text-slate-500 tabular-nums">
                        {v.kemendagriCode}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-mono text-xs text-slate-800">{v.domainUrl}</div>
                      <div className="text-xs text-slate-500">{v.headName}</div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-mono text-xs text-slate-700">
                        {activeKey ? activeKey.keyPrefix : 'Belum ada key'}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {activeKey ? activeKey.webhookSecretPrefix : '-'}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          isOnline ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {isOnline ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        )}
                        {isOnline ? 'Terhubung' : 'Tertunda'}
                      </div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        {formatDateTime(v.lastSyncAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <select
                          aria-label={`Kategori simulasi ${v.name}`}
                          value={simCategory[v.id] ?? 'Mutasi Penduduk'}
                          onChange={(e) =>
                            setSimCategory((prev) => ({ ...prev, [v.id]: e.target.value }))
                          }
                          className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700"
                        >
                          <option value="Mutasi Penduduk">Mutasi Penduduk</option>
                          <option value="Setoran PBB">Setoran PBB</option>
                          <option value="Laporan Kesehatan/Stunting">Kesehatan/Stunting</option>
                          <option value="Pengantar Surat">Pengantar Surat</option>
                        </select>
                        <button
                          type="button"
                          disabled={syncingVillageId === v.id}
                          onClick={() => handleSimulateSync(v.id, v.name)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          <Send className="h-3.5 w-3.5" />
                          {syncingVillageId === v.id ? 'Menarik...' : 'Sync Paksa'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRotateKey(v.id, v.name)}
                          title="Rotasi API Key & Webhook Secret"
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Rotasi Key
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sync Logs Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-bold text-[#0F294A]">Log Aktivitas Sinkronisasi API</h3>
          <p className="text-xs text-slate-500">Riwayat penerimaan payload webhook dan penarikan manual terbaru.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Waktu Sync</th>
                <th className="px-4 py-2.5">Desa</th>
                <th className="px-4 py-2.5">Kategori</th>
                <th className="px-4 py-2.5 text-right">Record</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {syncLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono text-slate-500 whitespace-nowrap tabular-nums">
                    {formatDateTime(log.syncedAt)}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-slate-800 whitespace-nowrap">
                    {log.villageName}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">{log.category}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-slate-800 tabular-nums">
                    {log.recordsReceived}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap font-mono font-semibold tabular-nums">
                    <span className={log.httpStatus === 200 ? 'text-emerald-700' : 'text-red-600'}>
                      HTTP {log.httpStatus}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{log.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* One-time API Key Display Modal */}
      {generatedModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setGeneratedModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <KeyRound className="h-5 w-5 text-[#0F294A]" />
                <div>
                  <h3 className="text-base font-bold text-[#0F294A]">
                    Kredensial API Node {generatedModal.villageName}
                  </h3>
                  <p className="text-xs text-amber-700">
                    Simpan sekarang. Kunci ini hanya ditampilkan satu kali demi keamanan.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGeneratedModal(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  X-API-Key
                </label>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={generatedModal.apiKey}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy('API Key', generatedModal.apiKey)}
                    className="shrink-0 rounded-lg border border-slate-300 px-3 py-2 text-slate-700 hover:bg-slate-50"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Webhook Secret (HMAC-SHA256)
                </label>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={generatedModal.webhookSecret}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy('Webhook Secret', generatedModal.webhookSecret)}
                    className="shrink-0 rounded-lg border border-slate-300 px-3 py-2 text-slate-700 hover:bg-slate-50"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setGeneratedModal(null)}
                className="rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193F6F]"
              >
                Sudah Disimpan, Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
