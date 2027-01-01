import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import {
  POSTGRES_DDL_SPEC,
  REST_ENDPOINTS_SPEC,
  WEBHOOK_PAYLOAD_EXAMPLE,
} from '../../shared/sqlSpec.ts';

interface TechnicalSpecModuleProps {
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function TechnicalSpecModule({ onToast }: TechnicalSpecModuleProps) {
  const [activeTab, setActiveTab] = useState<'webhook' | 'endpoints' | 'sql'>('webhook');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onToast('success', 'Cuplikan berhasil disalin ke clipboard.');
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onToast('error', 'Gagal menyalin teks.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0F294A]">Dokumentasi API, Webhook & Skema SQL</h2>
        <p className="text-sm text-slate-600">
          Panduan integrasi teknis bagi pengembang portal desa mandiri (contoh: margamukti.web.id).
        </p>
      </div>

      <div className="flex flex-wrap gap-1 rounded-xl bg-slate-200/70 p-1 w-fit">
        {[
          { id: 'webhook' as const, label: 'Payload JSON Webhook' },
          { id: 'endpoints' as const, label: 'Spesifikasi REST API' },
          { id: 'sql' as const, label: 'Skema PostgreSQL DDL' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`whitespace-nowrap shrink-0 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === tab.id ? 'bg-[#0F294A] text-white shadow-sm' : 'text-slate-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'webhook' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div>
              <h3 className="text-sm font-bold text-[#0F294A]">
                Contoh Payload Webhook Desa (margamukti.web.id → Kecamatan)
              </h3>
              <p className="text-xs text-slate-500">
                Kirim via HTTP <code className="font-mono text-slate-800">POST /api/webhooks/village-data</code> dengan header{' '}
                <code className="font-mono text-slate-800">X-API-Key</code> dan{' '}
                <code className="font-mono text-slate-800">X-Webhook-Signature</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('webhook', WEBHOOK_PAYLOAD_EXAMPLE)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copiedKey === 'webhook' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              Salin JSON
            </button>
          </div>
          <pre className="overflow-x-auto bg-slate-950 p-5 font-mono text-xs leading-relaxed text-emerald-200">
            {WEBHOOK_PAYLOAD_EXAMPLE}
          </pre>
        </div>
      )}

      {activeTab === 'endpoints' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Endpoint</th>
                  <th className="px-4 py-3">Autentikasi</th>
                  <th className="px-4 py-3">Fungsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {REST_ENDPOINTS_SPEC.map((ep, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-[#0F294A] whitespace-nowrap">
                      {ep.method}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-800 whitespace-nowrap">
                      {ep.path}
                    </td>
                    <td className="px-4 py-3 text-emerald-700 font-medium whitespace-nowrap">
                      {ep.auth}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{ep.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'sql' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div>
              <h3 className="text-sm font-bold text-[#0F294A]">Skema Database Relasional (PostgreSQL)</h3>
              <p className="text-xs text-slate-500">
                Mencakup tabel villages, api_keys, sync_logs, verification_queue, recap_population, recap_pbb, recap_health, recap_assets, dan district_letters.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('sql', POSTGRES_DDL_SPEC)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copiedKey === 'sql' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              Salin SQL
            </button>
          </div>
          <pre className="max-h-[560px] overflow-auto bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100">
            {POSTGRES_DDL_SPEC}
          </pre>
        </div>
      )}
    </div>
  );
}
