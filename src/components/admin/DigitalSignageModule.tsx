import React, { useEffect, useState } from 'react';
import { Tv, Plus, Trash2, ArrowUp, ArrowDown, Save, ExternalLink, Video, LayoutTemplate, Palette, Check } from 'lucide-react';
import type { DigitalSignageConfig, SignageAnnouncementItem, SignageVideoItem } from '../../shared/types';
import { authFetch } from '../../lib/api';
import { extractYoutubeId } from '../../shared/format';
import { SIGNAGE_COLOR_THEMES, SIGNAGE_LAYOUTS } from '../signageThemes';

interface DigitalSignageModuleProps {
  signage?: DigitalSignageConfig | null;
  onRefresh: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const DigitalSignageModule: React.FC<DigitalSignageModuleProps> = ({
  signage,
  onRefresh,
  onNotify,
}) => {
  const [playlist, setPlaylist] = useState<SignageVideoItem[]>([]);
  const [maklumatText, setMaklumatText] = useState('');
  const [announcements, setAnnouncements] = useState<SignageAnnouncementItem[]>([]);
  const [agendaTickerText, setAgendaTickerText] = useState('');
  const [serviceInfoText, setServiceInfoText] = useState('');
  const [rotateIntervalSec, setRotateIntervalSec] = useState(180);
  const [layoutTemplate, setLayoutTemplate] = useState<string>('classic_left');
  const [colorTheme, setColorTheme] = useState<string>('navy_official');

  const [newVidTitle, setNewVidTitle] = useState('');
  const [newVidUrl, setNewVidUrl] = useState('');
  const [newAnnTag, setNewAnnTag] = useState('Pengumuman');
  const [newAnnTitle, setNewAnnTitle] = useState('');
  const [newAnnBody, setNewAnnBody] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (signage) {
      setPlaylist(Array.isArray(signage.playlistJson) ? signage.playlistJson : []);
      setMaklumatText(signage.maklumatText || '');
      setAnnouncements(Array.isArray(signage.announcementsJson) ? signage.announcementsJson : []);
      setAgendaTickerText(signage.agendaTickerText || '');
      setServiceInfoText(signage.serviceInfoText || '');
      setRotateIntervalSec(signage.rotateIntervalSec || 180);
      setLayoutTemplate(signage.layoutTemplate || 'classic_left');
      setColorTheme(signage.colorTheme || 'navy_official');
    }
  }, [signage]);

  const addVideo = () => {
    if (playlist.length >= 5) {
      onNotify('error', 'Maksimal 5 urutan video YouTube untuk layar informasi.');
      return;
    }
    const ytId = extractYoutubeId(newVidUrl);
    if (!ytId) {
      onNotify('error', 'Masukkan URL video YouTube yang valid (youtube.com/watch?v=... atau youtu.be/...).');
      return;
    }
    setPlaylist((prev) => [
      ...prev,
      { title: newVidTitle.trim() || `Video Informasi ${prev.length + 1}`, url: newVidUrl.trim() },
    ]);
    setNewVidTitle('');
    setNewVidUrl('');
  };

  const moveVideo = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= playlist.length) return;
    const copy = [...playlist];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setPlaylist(copy);
  };

  const addAnnouncement = () => {
    if (!newAnnTitle.trim() || !newAnnBody.trim()) {
      onNotify('error', 'Judul dan isi pengumuman wajib diisi.');
      return;
    }
    setAnnouncements((prev) => [
      ...prev,
      { tag: newAnnTag.trim() || 'Info', title: newAnnTitle.trim(), body: newAnnBody.trim() },
    ]);
    setNewAnnTitle('');
    setNewAnnBody('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch('/api/admin/signage', {
        method: 'PUT',
        body: JSON.stringify({
          playlistJson: playlist.slice(0, 5),
          maklumatText,
          announcementsJson: announcements,
          agendaTickerText,
          serviceInfoText,
          rotateIntervalSec: Number(rotateIntervalSec) || 180,
          layoutTemplate,
          colorTheme,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan konfigurasi layar informasi.');
      onNotify('success', data.message);
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi.');
    } finally {
      setSaving(false);
    }
  };

  const renderLayoutPreview = (id: string) => {
    if (id === 'cinema_wide') {
      return (
        <div className="h-14 w-full rounded bg-slate-100 p-1 grid grid-cols-12 gap-1 border border-slate-200">
          <div className="col-span-8 bg-[#0F294A]/85 rounded-sm" />
          <div className="col-span-4 flex flex-col gap-1">
            <div className="flex-1 bg-emerald-400/70 rounded-sm" />
            <div className="flex-1 bg-slate-300 rounded-sm" />
          </div>
        </div>
      );
    }
    if (id === 'info_focus') {
      return (
        <div className="h-14 w-full rounded bg-slate-100 p-1 grid grid-cols-12 gap-1 border border-slate-200">
          <div className="col-span-5 flex flex-col gap-1">
            <div className="flex-1 bg-emerald-400/70 rounded-sm" />
            <div className="flex-1 bg-slate-300 rounded-sm" />
          </div>
          <div className="col-span-7 bg-[#0F294A]/85 rounded-sm" />
        </div>
      );
    }
    if (id === 'announcement_board') {
      return (
        <div className="h-14 w-full rounded bg-slate-100 p-1 grid grid-cols-12 grid-rows-2 gap-1 border border-slate-200">
          <div className="col-span-5 bg-[#0F294A]/85 rounded-sm" />
          <div className="col-span-7 bg-emerald-400/70 rounded-sm" />
          <div className="col-span-8 bg-slate-300 rounded-sm" />
          <div className="col-span-4 bg-amber-300/80 rounded-sm" />
        </div>
      );
    }
    return (
      <div className="h-14 w-full rounded bg-slate-100 p-1 grid grid-cols-12 gap-1 border border-slate-200">
        <div className="col-span-7 bg-[#0F294A]/85 rounded-sm" />
        <div className="col-span-5 flex flex-col gap-1">
          <div className="flex-1 bg-emerald-400/70 rounded-sm" />
          <div className="flex-1 bg-slate-300 rounded-sm" />
        </div>
      </div>
    );
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#0F294A] flex items-center gap-2">
            <Tv className="w-5 h-5" />
            Layar Informasi Digital Pelayanan (TV 16:9 Mandiri)
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Atur template posisi, tema warna, urutan maksimal 5 video YouTube, Maklumat Pelayanan, Pengumuman, dan running text Agenda.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="/layar"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0F294A] text-white text-sm font-medium hover:bg-[#173a66]"
          >
            <ExternalLink className="w-4 h-4" />
            Buka Layar Monitor 16:9
          </a>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#059669] text-white text-sm font-medium hover:bg-[#047857] disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </div>

      {/* Layout Position & Color Theme Templates */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#0F294A] flex items-center gap-2">
            <LayoutTemplate className="w-4 h-4" />
            Template Posisi Layout Monitor
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SIGNAGE_LAYOUTS.map((layout) => {
              const active = layoutTemplate === layout.id;
              return (
                <button
                  key={layout.id}
                  type="button"
                  onClick={() => setLayoutTemplate(layout.id)}
                  className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
                    active
                      ? 'border-[#0F294A] ring-2 ring-[#0F294A]/20 bg-slate-50'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  {renderLayoutPreview(layout.id)}
                  <div className="mt-2 flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-[#0F294A]">{layout.label}</span>
                    {active && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{layout.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#0F294A] flex items-center gap-2">
            <Palette className="w-4 h-4" />
            Pilihan Tema Warna Layar
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SIGNAGE_COLOR_THEMES.map((theme) => {
              const active = colorTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => setColorTheme(theme.id)}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-all cursor-pointer text-left ${
                    active
                      ? 'border-[#0F294A] ring-2 ring-[#0F294A]/20 bg-slate-50'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex items-center -space-x-1 shrink-0">
                      {theme.previewSwatches.map((hex, i) => (
                        <span
                          key={`${theme.id}-${i}`}
                          className="w-5 h-5 rounded-full border border-white shadow-sm"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-bold text-[#0F294A] truncate">{theme.label}</span>
                  </div>
                  {active && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Playlist Video YouTube (max 5) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#0F294A] flex items-center gap-2">
              <Video className="w-4 h-4" />
              Urutan Pemutaran Video YouTube ({playlist.length}/5)
            </h3>
            <p className="text-xs text-slate-500">Video diputar bergantian secara rotasi otomatis pada monitor ruang pelayanan.</p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700">
            Durasi rotasi per video (detik):
            <input
              type="number"
              min={15}
              max={900}
              value={rotateIntervalSec}
              onChange={(e) => setRotateIntervalSec(Number(e.target.value))}
              className="w-20 px-2 py-1 rounded border border-slate-300 font-mono text-xs tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
          <input
            type="text"
            value={newVidTitle}
            onChange={(e) => setNewVidTitle(e.target.value)}
            placeholder="Judul video (contoh: Profil Pelayanan PATEN)"
            className="md:col-span-4 px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="url"
            value={newVidUrl}
            onChange={(e) => setNewVidUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            className="md:col-span-6 px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <button
            type="button"
            onClick={addVideo}
            disabled={playlist.length >= 5}
            className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0F294A] text-white text-sm font-medium hover:bg-[#173a66] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah
          </button>
        </div>

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
          {playlist.length === 0 ? (
            <div className="p-4 text-xs text-slate-500 text-center">Belum ada video YouTube ditambahkan.</div>
          ) : (
            playlist.map((item, idx) => (
              <div key={`${item.url}-${idx}`} className="flex items-center justify-between gap-3 px-4 py-2.5 bg-slate-50/50">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 h-6 rounded bg-[#0F294A] text-white text-xs font-mono font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">{item.title}</div>
                    <div className="text-xs font-mono text-slate-500 truncate">{item.url}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={() => moveVideo(idx, -1)} disabled={idx === 0} className="p-1 rounded border border-slate-200 bg-white text-slate-600 disabled:opacity-40 cursor-pointer">
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => moveVideo(idx, 1)} disabled={idx === playlist.length - 1} className="p-1 rounded border border-slate-200 bg-white text-slate-600 disabled:opacity-40 cursor-pointer">
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlaylist((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1 rounded border border-rose-200 bg-white text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Maklumat & Info Pelayanan */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          <label className="block text-sm font-semibold text-[#0F294A]">Maklumat Pelayanan</label>
          <textarea
            rows={4}
            value={maklumatText}
            onChange={(e) => setMaklumatText(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm leading-relaxed"
            required
          />
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          <label className="block text-sm font-semibold text-[#0F294A]">Informasi Pelayanan</label>
          <textarea
            rows={4}
            value={serviceInfoText}
            onChange={(e) => setServiceInfoText(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm leading-relaxed"
            required
          />
        </div>
      </div>

      {/* Running Text Agenda */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
        <label className="block text-sm font-semibold text-[#0F294A]">
          Teks Berjalan (Running Text) Agenda &amp; Acara Kecamatan
        </label>
        <p className="text-xs text-slate-500">Gunakan pemisah <code className="font-mono bg-slate-100 px-1 rounded">•</code> antar jadwal acara.</p>
        <textarea
          rows={2}
          value={agendaTickerText}
          onChange={(e) => setAgendaTickerText(e.target.value)}
          className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
          required
        />
      </div>

      {/* Announcements Panel */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[#0F294A]">Daftar Pengumuman Rotasi Layar ({announcements.length})</h3>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
          <input
            type="text"
            value={newAnnTag}
            onChange={(e) => setNewAnnTag(e.target.value)}
            placeholder="Label (mis: PBB-P2)"
            className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="text"
            value={newAnnTitle}
            onChange={(e) => setNewAnnTitle(e.target.value)}
            placeholder="Judul pengumuman"
            className="md:col-span-4 px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="text"
            value={newAnnBody}
            onChange={(e) => setNewAnnBody(e.target.value)}
            placeholder="Isi singkat pengumuman..."
            className="md:col-span-4 px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <button
            type="button"
            onClick={addAnnouncement}
            className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0F294A] text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {announcements.map((a, idx) => (
            <div key={`${a.title}-${idx}`} className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/60 flex flex-col justify-between gap-2">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[#059669]">{a.tag || 'Info'}</span>
                  <button
                    type="button"
                    onClick={() => setAnnouncements((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-rose-600 hover:text-rose-800 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-sm font-semibold text-[#0F294A]">{a.title}</div>
                <div className="text-xs text-slate-600 mt-1">{a.body}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </form>
  );
};
