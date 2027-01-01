import React, { useState, useRef, useEffect } from 'react';
import { Upload, X, Copy, Trash2, FolderOpen } from 'lucide-react';
import { fetchWithCredentials } from '../fetchUtil';
import { useAuth } from '../contexts/AuthContext';
import { PreviewContent } from './PanelPreview';

interface Asset {
  id: string;
  name: string;
  type: 'image' | 'video' | 'audio' | 'font' | 'document';
  size: number;
  url: string;
  mimeType?: string;
  createdAt?: string;
}

const FILTERS = ['all', 'image', 'video', 'audio', 'font', 'document'] as const;

const AssetsPanel: React.FC<{ onClose?: () => void; onPreviewContent?: (c: PreviewContent) => void }> = ({ onClose, onPreviewContent }) => {
  const { isAuthenticated, openAuthModal } = useAuth();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [filter, setFilter] = useState<typeof FILTERS[number]>('all');
  const [selected, setSelected] = useState<Asset | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      setAssets([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchWithCredentials('/api/assets?sourceApp=canvas', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.assets) {
          setAssets(
            data.assets.map((a: any) => ({
              id: a.id,
              name: a.name,
              type: a.type || 'document',
              size: a.size || 0,
              url: a.url || '',
              mimeType: a.mimeType,
              createdAt: a.createdAt,
            }))
          );
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const typeIcon = (type: Asset['type']) => {
    switch (type) {
      case 'image': return '🖼️';
      case 'video': return '🎬';
      case 'audio': return '🎵';
      case 'font': return '🔤';
      default: return '📄';
    }
  };

  const handleUpload = async (files: FileList) => {
    if (!files.length) return;
    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }
    setUploadError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      Array.from(files).forEach((file) => formData.append('files', file));
      formData.append('sourceApp', 'canvas');

      const res = await fetchWithCredentials('/api/assets/upload', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.success) {
        setUploadError(data.error || `Upload failed (HTTP ${res.status})`);
        return;
      }

      if (data.assets) {
        const newAssets: Asset[] = data.assets.map((a: any) => ({
          id: a.id,
          name: a.name,
          type: a.type || 'document',
          size: a.size || 0,
          url: a.url || '',
          mimeType: a.mimeType,
          createdAt: a.createdAt,
        }));
        setAssets((prev) => [...newAssets, ...prev]);
      } else if (data.asset) {
        setAssets((prev) => [
          {
            id: data.asset.id,
            name: data.asset.name,
            type: data.asset.type || 'document',
            size: data.asset.size || 0,
            url: data.asset.url || '',
            mimeType: data.asset.mimeType,
            createdAt: data.asset.createdAt,
          },
          ...prev,
        ]);
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const deleteAsset = async (id: string) => {
    try {
      await fetchWithCredentials(`/api/assets/${id}`, { method: 'DELETE', credentials: 'include' });
    } catch {
      /* continue */
    }
    setAssets((prev) => prev.filter((a) => a.id !== id));
    if (selected?.id === id) setSelected(null);
  };

  const filtered = filter === 'all' ? assets : assets.filter((a) => a.type === filter);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-white dark:bg-[#070709] font-sans">
      <div className="px-5 py-3.5 border-b border-black/[0.08] dark:border-white/[0.09] flex items-center justify-between shrink-0">
        <div>
          <h3 className="text-xs font-semibold text-zinc-950 dark:text-white tracking-tight">Assets Library</h3>
          <p className="text-[11px] text-zinc-500 mt-0.5">Stored in Cloudflare D1 (up to 1.5 MB)</p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
        {uploadError && (
          <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300">
            {uploadError}
          </div>
        )}

        {/* Upload Area */}
        <div
          className="p-6 bg-zinc-50 dark:bg-black border border-dashed border-black/[0.15] dark:border-white/[0.15] hover:border-zinc-950 dark:hover:border-white/40 rounded-xl text-center cursor-pointer transition-colors"
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (e.dataTransfer.files.length) handleUpload(e.dataTransfer.files);
          }}
        >
          <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => e.target.files && handleUpload(e.target.files)} />
          {uploading ? (
            <>
              <div className="w-6 h-6 border-2 border-zinc-900 dark:border-white border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Uploading...</p>
            </>
          ) : (
            <>
              <div className="w-10 h-10 mx-auto rounded-xl bg-white dark:bg-[#0c0c0f] border border-black/[0.08] dark:border-white/[0.1] flex items-center justify-center text-zinc-700 dark:text-zinc-300 mb-2.5">
                <Upload className="w-4 h-4" />
              </div>
              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Drop files or click to upload</p>
              <p className="text-[11px] text-zinc-500 mt-1">Images, SVGs, fonts, audio, documents</p>
            </>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-[11px] font-medium capitalize rounded-lg whitespace-nowrap transition-colors border ${
                filter === f
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-black border-transparent font-semibold'
                  : 'bg-zinc-50 dark:bg-black border-black/[0.08] dark:border-white/[0.1] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Assets Grid */}
        {loading ? (
          <div className="py-10 flex items-center justify-center">
            <div className="w-5 h-5 border-2 border-zinc-900 dark:border-white border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 bg-zinc-50 dark:bg-black border border-black/[0.08] dark:border-white/[0.09] rounded-xl text-center">
            <FolderOpen className="w-6 h-6 mx-auto text-zinc-400 dark:text-zinc-600 mb-2" />
            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">No assets yet</p>
            <p className="text-[11px] text-zinc-500 mt-0.5">Uploaded assets get instant live URLs.</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {filtered.map((asset) => (
              <div
                key={asset.id}
                onClick={() => {
                  setSelected(asset);
                  if (onPreviewContent) {
                    if (asset.type === 'image') onPreviewContent({ type: 'image', src: asset.url, title: asset.name, icon: '🖼️' });
                    else if (asset.type === 'video') onPreviewContent({ type: 'video', src: asset.url, title: asset.name, icon: '🎬' });
                    else
                      onPreviewContent({
                        type: 'html',
                        title: 'ASSET_DETAIL',
                        icon: '📦',
                        html: `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>*{box-sizing:border-box;margin:0;padding:0}body{background:#000;color:#f4f4f5;font-family:Inter,system-ui,sans-serif;padding:32px}.card{background:#070709;border:1px solid rgba(255,255,255,0.1);border-radius:14px;padding:24px;max-width:480px}h2{font-size:14px;font-weight:700;color:#fff;margin-bottom:16px}.row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.08);font-size:12px}.label{color:#71717a}.value{color:#e4e4e7;font-weight:600}.url{word-break:break-all;color:#34d399;font-family:monospace;font-size:11px;margin-top:12px}</style></head><body><div class="card"><h2>${asset.name.replace(/</g, '&lt;')}</h2><div class="row"><span class="label">Type</span><span class="value">${asset.type}</span></div><div class="row"><span class="label">Size</span><span class="value">${formatSize(asset.size)}</span></div><div class="url">${asset.url}</div></div></body></html>`,
                      });
                  }
                }}
                className={`p-2 bg-zinc-50 dark:bg-black rounded-xl cursor-pointer transition-all border ${
                  selected?.id === asset.id
                    ? 'border-zinc-950 dark:border-white/40 shadow-sm'
                    : 'border-black/[0.08] dark:border-white/[0.09] hover:border-black/20 dark:hover:border-white/25'
                }`}
              >
                <div className="aspect-square bg-white dark:bg-[#0c0c0f] rounded-lg flex items-center justify-center mb-1.5 overflow-hidden border border-black/[0.05] dark:border-white/[0.06]">
                  {asset.type === 'image' ? (
                    <img src={asset.url} alt={asset.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-lg">{typeIcon(asset.type)}</span>
                  )}
                </div>
                <p className="text-[10px] font-medium text-zinc-800 dark:text-zinc-200 truncate">{asset.name}</p>
                <p className="text-[9px] text-zinc-500">{formatSize(asset.size)}</p>
              </div>
            ))}
          </div>
        )}

        {selected && (
          <div className="p-3.5 bg-zinc-50 dark:bg-black border border-black/[0.1] dark:border-white/[0.12] rounded-xl space-y-2.5">
            <div className="flex items-center gap-2">
              <span>{typeIcon(selected.type)}</span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">{selected.name}</p>
                <p className="text-[10px] text-zinc-500">
                  {selected.type} · {formatSize(selected.size)}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(selected.url);
                  setCopiedId(selected.id);
                  setTimeout(() => setCopiedId(null), 2000);
                }}
                className="flex-1 h-8 inline-flex items-center justify-center gap-1.5 bg-zinc-950 text-white dark:bg-white dark:text-black text-[11px] font-semibold rounded-lg"
              >
                <Copy className="w-3 h-3" />
                <span>{copiedId === selected.id ? 'Copied URL' : 'Copy URL'}</span>
              </button>
              <button
                onClick={() => deleteAsset(selected.id)}
                className="h-8 w-8 inline-flex items-center justify-center bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 rounded-lg transition-colors"
                title="Delete asset"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AssetsPanel;
