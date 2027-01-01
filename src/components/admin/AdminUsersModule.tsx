import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Clock,
  X,
} from 'lucide-react';
import type { AdminAccount, AdminDashboardData } from '../../shared/types.ts';
import { formatDateTime, ROLE_LABELS } from '../../shared/format.ts';
import { authFetch } from '../../lib/api.ts';

interface AdminUsersModuleProps {
  data: AdminDashboardData;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function AdminUsersModule({
  data,
  onRefresh,
  onToast,
}: AdminUsersModuleProps) {
  const accounts = data.adminUsers ?? [];
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resetTarget, setResetTarget] = useState<AdminAccount | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [actingId, setActingId] = useState<number | null>(null);

  const [form, setForm] = useState({
    username: '',
    displayName: '',
    email: '',
    password: '',
    role: 'verifikator' as 'verifikator' | 'operator',
    section: 'Seksi Pemerintahan',
    verifyImmediately: false,
  });

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (form.password.length < 4) {
      onToast('error', 'Kata sandi minimal 4 karakter.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await authFetch('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal membuat akun Sub Admin.');
      setShowCreate(false);
      setForm({
        username: '',
        displayName: '',
        email: '',
        password: '',
        role: 'verifikator',
        section: 'Seksi Pemerintahan',
        verifyImmediately: false,
      });
      await onRefresh();
      onToast('success', json.message);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal membuat akun.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (acc: AdminAccount) => {
    setActingId(acc.id);
    try {
      const res = await authFetch(`/api/admin/users/${acc.id}/verify`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memverifikasi akun.');
      await onRefresh();
      onToast('success', json.message);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal memverifikasi akun.');
    } finally {
      setActingId(null);
    }
  };

  const handleToggleActive = async (acc: AdminAccount) => {
    setActingId(acc.id);
    try {
      const res = await authFetch(`/api/admin/users/${acc.id}/status`, {
        method: 'POST',
        body: JSON.stringify({ isActive: !acc.isActive }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memperbarui status akun.');
      await onRefresh();
      onToast('success', json.message);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal memperbarui status.');
    } finally {
      setActingId(null);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (newPassword.length < 4) {
      onToast('error', 'Kata sandi baru minimal 4 karakter.');
      return;
    }
    setActingId(resetTarget.id);
    try {
      const res = await authFetch(`/api/admin/users/${resetTarget.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal mengganti kata sandi.');
      setResetTarget(null);
      setNewPassword('');
      onToast('success', json.message);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengganti kata sandi.');
    } finally {
      setActingId(null);
    }
  };

  const handleDelete = async (acc: AdminAccount) => {
    setActingId(acc.id);
    try {
      const res = await authFetch(`/api/admin/users/${acc.id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menghapus akun.');
      await onRefresh();
      onToast('success', json.message);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus akun.');
    } finally {
      setActingId(null);
    }
  };

  const pendingCount = accounts.filter((a) => !a.isVerified).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#0F294A]">Manajemen Akun Super Admin & Sub Admin</h2>
          <p className="text-sm text-slate-600">
            Hanya Super Admin yang dapat membuat, memverifikasi, menonaktifkan, atau mereset kata sandi akun Sub Admin.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((p) => !p)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193F6F]"
        >
          <Plus className="h-4 w-4" />
          Buat Akun Sub Admin
        </button>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total Akun Terdaftar</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
            {accounts.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Menunggu Verifikasi Super Admin</p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-600 tabular-nums">
            {pendingCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Akun Terverifikasi & Aktif</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {accounts.filter((a) => a.isVerified && a.isActive).length}
          </p>
        </div>
      </div>

      {/* Create Sub Admin Form */}
      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-[#0F294A]">Form Pembuatan Akun Sub Admin Baru</h3>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Username Login *
              </label>
              <input
                required
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="contoh: kasi_pem"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap *
              </label>
              <input
                required
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                placeholder="Deden Kurniawan, S.IP."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kata Sandi Awal *
              </label>
              <input
                required
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Minimal 4 karakter"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Peran Sub Admin *
              </label>
              <select
                value={form.role}
                onChange={(e) =>
                  setForm({ ...form, role: e.target.value as 'verifikator' | 'operator' })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="verifikator">Sub Admin · Verifikator Seksi</option>
                <option value="operator">Sub Admin · Operator Kecamatan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Seksi / Unit Kerja *
              </label>
              <input
                required
                value={form.section}
                onChange={(e) => setForm({ ...form, section: e.target.value })}
                placeholder="Seksi Pemerintahan"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email (Opsional)
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="nama@sumedangutara.go.id"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              id="verify-now"
              type="checkbox"
              checked={form.verifyImmediately}
              onChange={(e) => setForm({ ...form, verifyImmediately: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 accent-[#0F294A]"
            />
            <label htmlFor="verify-now" className="text-xs font-medium text-slate-700">
              Langsung verifikasi dan aktifkan akun ini sekarang (jika tidak dicentang, akun menunggu tombol Verifikasi)
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193F6F] disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Akun Sub Admin'}
            </button>
          </div>
        </form>
      )}

      {/* Accounts Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Username & Nama</th>
                <th className="px-4 py-3">Peran & Seksi</th>
                <th className="px-4 py-3">Status Verifikasi</th>
                <th className="px-4 py-3">Login Terakhir</th>
                <th className="px-4 py-3 text-right">Aksi Super Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {accounts.map((acc) => {
                const isSelf = acc.id === data.user.id;
                const isSuper = acc.role === 'super_admin';
                return (
                  <tr key={acc.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center gap-1.5 font-bold text-[#0F294A]">
                        {isSuper && <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                        <span className="font-mono">{acc.username}</span>
                        {isSelf && (
                          <span className="text-[10px] font-sans font-medium text-slate-400">(Anda)</span>
                        )}
                      </div>
                      <div className="text-slate-700">{acc.displayName}</div>
                      {acc.email && <div className="text-[11px] text-slate-400">{acc.email}</div>}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-semibold text-slate-800">
                        {ROLE_LABELS[acc.role] ?? acc.role}
                      </div>
                      <div className="text-slate-500">{acc.section}</div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      {!acc.isVerified ? (
                        <div className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          <Clock className="h-3.5 w-3.5" />
                          Menunggu Verifikasi
                        </div>
                      ) : !acc.isActive ? (
                        <div className="inline-flex items-center gap-1 font-semibold text-red-700">
                          <UserX className="h-3.5 w-3.5" />
                          Dinonaktifkan
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Terverifikasi & Aktif
                        </div>
                      )}
                      {acc.verifiedBy && (
                        <div className="text-[11px] text-slate-400">
                          Diverifikasi: {acc.verifiedBy}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {acc.lastLoginAt ? formatDateTime(acc.lastLoginAt) : 'Belum pernah'}
                    </td>
                    <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {!acc.isVerified && !isSuper && (
                          <button
                            type="button"
                            disabled={actingId === acc.id}
                            onClick={() => handleVerify(acc)}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Verifikasi
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(acc);
                            setNewPassword('');
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                          title="Ganti kata sandi"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Password
                        </button>
                        {!isSuper && acc.isVerified && (
                          <button
                            type="button"
                            disabled={actingId === acc.id}
                            onClick={() => handleToggleActive(acc)}
                            className={`rounded-md border px-2.5 py-1.5 font-semibold ${
                              acc.isActive
                                ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {acc.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        )}
                        {!isSuper && !isSelf && (
                          <button
                            type="button"
                            disabled={actingId === acc.id}
                            onClick={() => handleDelete(acc)}
                            className="rounded-md border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                            title="Hapus akun Sub Admin"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setResetTarget(null)}
        >
          <form
            onSubmit={handleResetPassword}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0F294A]">
                Ubah Kata Sandi ({resetTarget.username})
              </h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kata Sandi Baru *
              </label>
              <input
                required
                type="password"
                minLength={4}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Masukkan kata sandi baru (min. 4 karakter)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={actingId === resetTarget.id}
                className="rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193F6F] disabled:opacity-60"
              >
                Simpan Kata Sandi
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
