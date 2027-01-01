import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  Italic,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Link2,
  Image as ImageIcon,
  Paperclip,
  Video,
  Plus,
  Trash2,
  Save,
  FileText,
  ExternalLink,
  Share2,
  Check,
  Edit3,
} from 'lucide-react';
import type { NewsAttachment, NewsItem, NewsVideoItem } from '../../shared/types';
import { authFetch, uploadServerFile } from '../../lib/api';
import { formatDateTime, formatFileSize, getSocialShareUrls, safeImageUrl } from '../../shared/format';

interface NewsEditorModuleProps {
  news: NewsItem[];
  onRefresh: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const CATEGORIES: Array<'Berita' | 'Pengumuman' | 'Agenda' | 'Publikasi Data'> = [
  'Berita',
  'Pengumuman',
  'Agenda',
  'Publikasi Data',
];

export const NewsEditorModule: React.FC<NewsEditorModuleProps> = ({
  news,
  onRefresh,
  onNotify,
}) => {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<'Berita' | 'Pengumuman' | 'Agenda' | 'Publikasi Data'>('Berita');
  const [excerpt, setExcerpt] = useState('');
  const [authorName, setAuthorName] = useState('Humas Kecamatan Sumedang Utara');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [attachments, setAttachments] = useState<NewsAttachment[]>([]);
  const [videoUrls, setVideoUrls] = useState<NewsVideoItem[]>([]);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPublished, setIsPublished] = useState(true);

  const [newVideoPlatform, setNewVideoPlatform] = useState<'youtube' | 'tiktok' | 'instagram'>('youtube');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newVideoTitle, setNewVideoTitle] = useState('');

  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkHref, setLinkHref] = useState('https://');
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [uploadingInline, setUploadingInline] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const editorRef = useRef<HTMLDivElement | null>(null);
  const thumbInputRef = useRef<HTMLInputElement | null>(null);
  const inlineImgInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editorRef.current && editingId === null && !title) {
      editorRef.current.innerHTML = '<p>Tulis isi berita atau pengumuman resmi kecamatan di sini...</p>';
    }
  }, [editingId, title]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('Berita');
    setExcerpt('');
    setAuthorName('Humas Kecamatan Sumedang Utara');
    setImageUrl('');
    setAttachments([]);
    setVideoUrls([]);
    setIsFeatured(false);
    setIsPublished(true);
    if (editorRef.current) {
      editorRef.current.innerHTML = '<p>Tulis isi berita atau pengumuman resmi kecamatan di sini...</p>';
    }
  };

  const loadForEdit = (item: NewsItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setCategory((CATEGORIES.includes(item.category as typeof CATEGORIES[number]) ? item.category : 'Berita') as typeof CATEGORIES[number]);
    setExcerpt(item.excerpt);
    setAuthorName(item.authorName || 'Humas Kecamatan Sumedang Utara');
    setImageUrl(item.imageUrl || '');
    setAttachments(Array.isArray(item.attachments) ? item.attachments : []);
    setVideoUrls(Array.isArray(item.videoUrls) ? item.videoUrls : []);
    setIsFeatured(Boolean(item.isFeatured));
    setIsPublished(item.isPublished !== false);
    if (editorRef.current) {
      editorRef.current.innerHTML = item.content.includes('<')
        ? item.content
        : item.content
            .split('\n\n')
            .map((p) => `<p>${p.replace(/</g, '&lt;')}</p>`)
            .join('');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const execCmd = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
  };

  const handleInsertLink = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = linkHref.trim();
    if (!cleaned || (!cleaned.startsWith('http://') && !cleaned.startsWith('https://'))) {
      onNotify('error', 'URL tautan harus diawali http:// atau https://');
      return;
    }
    execCmd('createLink', cleaned);
    setLinkModalOpen(false);
    setLinkHref('https://');
  };

  const handleThumbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingThumb(true);
    try {
      const uploaded = await uploadServerFile('/api/admin/upload/image', file);
      setImageUrl(uploaded.url);
      onNotify('success', 'Thumbnail berita berhasil diunggah.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengunggah thumbnail.');
    } finally {
      setUploadingThumb(false);
      if (thumbInputRef.current) thumbInputRef.current.value = '';
    }
  };

  const handleInlineImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingInline(true);
    try {
      const uploaded = await uploadServerFile('/api/admin/upload/image', file);
      editorRef.current?.focus();
      document.execCommand(
        'insertHTML',
        false,
        `<p style="text-align:center"><img src="${uploaded.url}" alt="${uploaded.name.replace(/"/g, '')}" class="rounded-lg max-w-full my-3" /></p>`,
      );
      onNotify('success', 'Foto berhasil disisipkan ke dalam artikel.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setUploadingInline(false);
      if (inlineImgInputRef.current) inlineImgInputRef.current.value = '';
    }
  };

  const handleDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDoc(true);
    try {
      const uploaded = await uploadServerFile('/api/admin/upload/document', file);
      setAttachments((prev) => [
        ...prev,
        {
          name: uploaded.name,
          url: uploaded.url,
          sizeBytes: uploaded.sizeBytes,
          mimeType: uploaded.mimeType,
        },
      ]);
      onNotify('success', `Dokumen "${uploaded.name}" berhasil dilampirkan.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengunggah dokumen.');
    } finally {
      setUploadingDoc(false);
      if (docInputRef.current) docInputRef.current.value = '';
    }
  };

  const handleAddVideo = () => {
    const trimmed = newVideoUrl.trim();
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      onNotify('error', 'Masukkan link video yang valid (https://...).');
      return;
    }
    setVideoUrls((prev) => [
      ...prev,
      { platform: newVideoPlatform, url: trimmed, title: newVideoTitle.trim() || `Video ${newVideoPlatform}` },
    ]);
    setNewVideoUrl('');
    setNewVideoTitle('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const contentHtml = editorRef.current?.innerHTML ?? '';
    if (!title.trim() || !excerpt.trim() || contentHtml.replace(/<[^>]+>/g, '').trim().length < 4) {
      onNotify('error', 'Judul, ringkasan, dan isi berita wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        category,
        excerpt: excerpt.trim(),
        content: contentHtml,
        imageUrl: imageUrl || null,
        attachments,
        videoUrls,
        authorName: authorName.trim() || 'Humas Kecamatan Sumedang Utara',
        isFeatured,
        isPublished,
      };
      const url = editingId ? `/api/admin/news/${editingId}` : '/api/admin/news';
      const method = editingId ? 'PUT' : 'POST';
      const res = await authFetch(url, {
        method,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan berita.');
      onNotify('success', data.message);
      resetForm();
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan berita.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: NewsItem) => {
    try {
      const res = await authFetch(`/api/admin/news/${item.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus berita.');
      onNotify('success', data.message);
      if (editingId === item.id) resetForm();
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus berita.');
    }
  };

  const handleCopyShareLink = (item: NewsItem) => {
    const shareUrl = `${window.location.origin}/berita/${item.slug}`;
    navigator.clipboard?.writeText(shareUrl).then(() => {
      setCopiedSlug(item.slug);
      onNotify('success', 'Tautan berita (dengan thumbnail OpenGraph) disalin ke clipboard.');
      setTimeout(() => setCopiedSlug(null), 2000);
    });
  };

  return (
    <div className="space-y-6">
      {/* Editor Form */}
      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-[#0F294A]">
              {editingId ? 'Edit Berita / Pengumuman' : 'Tulis Berita & Pengumuman Baru'}
            </h2>
            <p className="text-sm text-slate-600">
              Dilengkapi rich text editor, upload foto/lampiran dokumen ke server, tautan video YouTube/TikTok/Instagram, dan tautan share ber-thumbnail.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Batal Edit / Baru
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-8">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Judul Berita / Pengumuman</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Musrenbang Kecamatan Sumedang Utara Tahun 2027"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20"
              required
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Kategori</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as typeof CATEGORIES[number])}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-8">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Ringkasan Singkat (juga tampil di pratinjau media sosial)</label>
            <textarea
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              rows={2}
              placeholder="Ringkasan padat 1–2 kalimat mengenai berita ini..."
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20"
              required
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Penulis / Sumber</label>
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20"
            />
            <div className="flex items-center gap-4 mt-2.5 text-xs text-slate-700">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
                Berita Utama
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
                Terbitkan
              </label>
            </div>
          </div>
        </div>

        {/* Rich Text Editor */}
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Isi Konten (Rich Text Editor)</label>
          <div className="border border-slate-300 rounded-lg overflow-hidden">
            <div className="flex flex-wrap items-center gap-1 bg-slate-50 border-b border-slate-200 px-2.5 py-1.5">
              <button type="button" onClick={() => execCmd('bold')} title="Tebal (Bold)" className="p-1.5 rounded hover:bg-slate-200 text-slate-700 cursor-pointer"><Bold className="w-4 h-4" /></button>
              <button type="button" onClick={() => execCmd('italic')} title="Miring (Italic)" className="p-1.5 rounded hover:bg-slate-200 text-slate-700 cursor-pointer"><Italic className="w-4 h-4" /></button>
              <span className="w-px h-5 bg-slate-300 mx-1" />
              <button type="button" onClick={() => execCmd('justifyLeft')} title="Rata Kiri" className="p-1.5 rounded hover:bg-slate-200 text-slate-700 cursor-pointer"><AlignLeft className="w-4 h-4" /></button>
              <button type="button" onClick={() => execCmd('justifyCenter')} title="Rata Tengah" className="p-1.5 rounded hover:bg-slate-200 text-slate-700 cursor-pointer"><AlignCenter className="w-4 h-4" /></button>
              <button type="button" onClick={() => execCmd('justifyRight')} title="Rata Kanan" className="p-1.5 rounded hover:bg-slate-200 text-slate-700 cursor-pointer"><AlignRight className="w-4 h-4" /></button>
              <button type="button" onClick={() => execCmd('justifyFull')} title="Rata Kanan-Kiri (Justify)" className="p-1.5 rounded hover:bg-slate-200 text-slate-700 cursor-pointer"><AlignJustify className="w-4 h-4" /></button>
              <span className="w-px h-5 bg-slate-300 mx-1" />
              <button type="button" onClick={() => setLinkModalOpen((v) => !v)} title="Sisipkan Hyperlink" className="px-2 py-1 rounded hover:bg-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-1 cursor-pointer"><Link2 className="w-3.5 h-3.5" /> Link</button>
              <button
                type="button"
                onClick={() => inlineImgInputRef.current?.click()}
                disabled={uploadingInline}
                title="Unggah & Sisipkan Foto ke Isi Artikel"
                className="px-2 py-1 rounded hover:bg-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5" /> {uploadingInline ? 'Mengunggah...' : 'Sisipkan Foto'}
              </button>
              <input ref={inlineImgInputRef} type="file" accept="image/*" onChange={handleInlineImageUpload} className="hidden" />
            </div>

            {linkModalOpen && (
              <div className="bg-slate-100 border-b border-slate-200 px-3 py-2 flex flex-wrap items-center gap-2">
                <input
                  type="url"
                  value={linkHref}
                  onChange={(e) => setLinkHref(e.target.value)}
                  placeholder="https://contoh.go.id"
                  className="flex-1 min-w-[200px] px-2.5 py-1 rounded border border-slate-300 text-xs bg-white"
                />
                <button
                  type="button"
                  onClick={handleInsertLink}
                  className="px-3 py-1 rounded bg-[#0F294A] text-white text-xs font-medium cursor-pointer"
                >
                  Terapkan Link
                </button>
                <button
                  type="button"
                  onClick={() => setLinkModalOpen(false)}
                  className="px-2 py-1 text-xs text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
              </div>
            )}

            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              className="min-h-[220px] p-4 text-sm text-slate-800 leading-relaxed focus:outline-none prose max-w-none [&_a]:text-[#0F294A] [&_a]:underline [&_img]:max-w-full [&_img]:rounded-lg"
            />
          </div>
        </div>

        {/* Media: Thumbnail, Attachments, Video Links */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 pt-2">
          {/* Thumbnail */}
          <div className="border border-slate-200 rounded-lg p-4 space-y-3 bg-slate-50/50">
            <div className="text-xs font-semibold text-[#0F294A] uppercase tracking-wide">Thumbnail Berita (OpenGraph)</div>
            {imageUrl ? (
              <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-white">
                <img src={safeImageUrl(imageUrl)} alt="Thumbnail berita" className="w-full h-36 object-cover" />
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="absolute top-2 right-2 p-1.5 rounded-md bg-white/90 text-rose-700 hover:bg-white shadow cursor-pointer"
                  title="Hapus thumbnail"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="h-36 rounded-lg border border-dashed border-slate-300 flex flex-col items-center justify-center text-xs text-slate-500 bg-white">
                <ImageIcon className="w-6 h-6 mb-1 text-slate-400" />
                Belum ada thumbnail
              </div>
            )}
            <button
              type="button"
              onClick={() => thumbInputRef.current?.click()}
              disabled={uploadingThumb}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {uploadingThumb ? 'Mengunggah Gambar...' : 'Unggah Foto Thumbnail'}
            </button>
            <input ref={thumbInputRef} type="file" accept="image/*" onChange={handleThumbUpload} className="hidden" />
          </div>

          {/* Attachments */}
          <div className="border border-slate-200 rounded-lg p-4 space-y-3 bg-slate-50/50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0F294A] uppercase tracking-wide">Lampiran Dokumen</span>
              <button
                type="button"
                onClick={() => docInputRef.current?.click()}
                disabled={uploadingDoc}
                className="text-xs font-medium text-[#059669] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Paperclip className="w-3.5 h-3.5" />
                {uploadingDoc ? 'Mengunggah...' : 'Tambah File'}
              </button>
              <input
                ref={docInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
                onChange={handleDocUpload}
                className="hidden"
              />
            </div>
            {attachments.length === 0 ? (
              <p className="text-xs text-slate-500">PDF, Word, Excel, atau PPT (maks. 15 MB per file).</p>
            ) : (
              <ul className="space-y-1.5">
                {attachments.map((att, idx) => (
                  <li key={`${att.url}-${idx}`} className="flex items-center justify-between gap-2 text-xs bg-white border border-slate-200 rounded px-2.5 py-1.5">
                    <span className="inline-flex items-center gap-1.5 truncate text-slate-700">
                      <FileText className="w-3.5 h-3.5 text-[#0F294A] shrink-0" />
                      <span className="truncate">{att.name}</span>
                      {att.sizeBytes ? <span className="text-slate-400 shrink-0">({formatFileSize(att.sizeBytes)})</span> : null}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-rose-600 hover:text-rose-800 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Video Links */}
          <div className="border border-slate-200 rounded-lg p-4 space-y-2.5 bg-slate-50/50">
            <div className="text-xs font-semibold text-[#0F294A] uppercase tracking-wide flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5" /> Link Video (YouTube / TikTok / IG)
            </div>
            <div className="flex gap-1.5">
              <select
                value={newVideoPlatform}
                onChange={(e) => setNewVideoPlatform(e.target.value as 'youtube' | 'tiktok' | 'instagram')}
                className="px-2 py-1.5 rounded border border-slate-300 text-xs bg-white"
              >
                <option value="youtube">YouTube</option>
                <option value="tiktok">TikTok</option>
                <option value="instagram">Instagram</option>
              </select>
              <input
                type="url"
                value={newVideoUrl}
                onChange={(e) => setNewVideoUrl(e.target.value)}
                placeholder="https://youtube.com/watch?v=..."
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded border border-slate-300 text-xs bg-white"
              />
              <button
                type="button"
                onClick={handleAddVideo}
                className="px-2.5 py-1.5 rounded bg-[#0F294A] text-white text-xs cursor-pointer"
                title="Tambah video"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              type="text"
              value={newVideoTitle}
              onChange={(e) => setNewVideoTitle(e.target.value)}
              placeholder="Judul singkat video (opsional)"
              className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-xs bg-white"
            />
            {videoUrls.length > 0 && (
              <ul className="space-y-1.5 pt-1">
                {videoUrls.map((vid, idx) => (
                  <li key={`${vid.url}-${idx}`} className="flex items-center justify-between gap-2 text-xs bg-white border border-slate-200 rounded px-2.5 py-1.5">
                    <span className="truncate text-slate-700">
                      <strong className="uppercase text-[10px] text-[#0F294A] mr-1">{vid.platform}</strong>
                      {vid.title || vid.url}
                    </span>
                    <button
                      type="button"
                      onClick={() => setVideoUrls((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-rose-600 hover:text-rose-800 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#059669] text-white text-sm font-medium hover:bg-[#047857] transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Terbitkan Berita'}
          </button>
        </div>
      </form>

      {/* Published News List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#0F294A]">Daftar Berita &amp; Pengumuman ({news.length})</h3>
          <span className="text-xs text-slate-500">URL share otomatis memuat thumbnail OpenGraph</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide border-b border-slate-200">
                <th className="py-3 px-4">Artikel</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">Media</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi &amp; Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {news.map((item) => {
                const shareUrl = `${window.location.origin}/berita/${item.slug}`;
                const share = getSocialShareUrls(shareUrl, item.title);
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 max-w-md">
                      <div className="flex items-start gap-3">
                        {item.imageUrl ? (
                          <img
                            src={safeImageUrl(item.imageUrl)}
                            alt={item.title}
                            className="w-16 h-11 rounded object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-11 rounded bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                            <ImageIcon className="w-4 h-4 text-slate-400" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 line-clamp-1">{item.title}</div>
                          <div className="text-xs text-slate-500 mt-0.5 tabular-nums">{formatDateTime(item.publishedAt)} · {item.authorName}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700">{item.category}</td>
                    <td className="py-3 px-4 text-xs text-slate-600 tabular-nums">
                      {(item.attachments?.length ?? 0)} dok · {(item.videoUrls?.length ?? 0)} video
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className={item.isPublished !== false ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                        {item.isPublished !== false ? 'Terbit' : 'Draf'}
                      </span>
                      {item.isFeatured && <span className="ml-2 text-[#0F294A] font-semibold">· Utama</span>}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <a
                          href={`/berita/${item.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                          title="Buka halaman artikel publik"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <a
                          href={share.whatsapp}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-800 text-[11px] font-medium hover:bg-emerald-100"
                          title="Bagikan ke WhatsApp"
                        >
                          WA
                        </a>
                        <a
                          href={share.facebook}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 rounded border border-blue-200 bg-blue-50 text-blue-800 text-[11px] font-medium hover:bg-blue-100"
                          title="Bagikan ke Facebook"
                        >
                          FB
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyShareLink(item)}
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          title="Salin link OpenGraph (Instagram / medsos)"
                        >
                          {copiedSlug === item.slug ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => loadForEdit(item)}
                          className="p-1.5 rounded border border-slate-200 text-[#0F294A] hover:bg-slate-100 cursor-pointer"
                          title="Edit berita"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Hapus berita"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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
    </div>
  );
};
