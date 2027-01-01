import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, X, Plus, FolderCode, Copy, Trash2, ExternalLink } from 'lucide-react';
import { fetchWithCredentials } from '../fetchUtil';
import { useAuth } from '../contexts/AuthContext';
import { PreviewContent } from './PanelPreview';

interface ProjectPanelProps {
  onClose?: () => void;
  onPreviewContent?: (content: PreviewContent) => void;
  onLoadProject?: (slug: string) => void;
  currentProjectSlug?: string | null;
}

const ProjectPanel: React.FC<ProjectPanelProps> = ({
  onClose,
  onPreviewContent,
  onLoadProject,
  currentProjectSlug,
}) => {
  const { isAuthenticated, openAuthModal } = useAuth();
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const loadProjects = useCallback(async () => {
    if (!isAuthenticated) {
      setProjects([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetchWithCredentials('/api/workspace/projects?limit=50&sourceApp=canvas', {
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        setProjects(data.projects || []);
      }
    } catch (err) {
      console.error('Failed to load projects:', err);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleDelete = async (slug: string, name: string) => {
    if (!confirm(`Delete project "${name}"?`)) return;
    const res = await fetchWithCredentials(`/api/workspace/projects/${encodeURIComponent(slug)}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.slug !== slug));
    }
  };

  const handleDuplicate = async (slug: string) => {
    const res = await fetchWithCredentials(`/api/workspace/projects/${encodeURIComponent(slug)}/duplicate`, {
      method: 'POST',
      credentials: 'include',
    });
    if (res.ok) {
      loadProjects();
    }
  };

  const selectProject = (p: any) => {
    setSelectedId(p.id);
    if (!onPreviewContent) return;

    const lastUpdated = p.updatedAt
      ? new Date(p.updatedAt).toLocaleString()
      : p.createdAt
        ? new Date(p.createdAt).toLocaleString()
        : 'Unknown';
    const deployedUrl = p.deployedUrl || null;
    const language = p.language || 'html';
    const fileCount = p.fileCount ?? '—';

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #000000; color: #f4f4f5; font-family: Inter, system-ui, sans-serif; padding: 32px; }
  .card { background: #070709; border: 1px solid rgba(255,255,255,0.1); border-radius: 16px; padding: 28px; max-width: 580px; margin: 0 auto; }
  h1 { font-size: 20px; font-weight: 700; color: #fff; margin-bottom: 6px; }
  .desc { font-size: 13px; color: #a1a1aa; margin-bottom: 20px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px; }
  .stat { background: #000000; border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; padding: 14px; }
  .stat-label { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: #71717a; margin-bottom: 6px; }
  .stat-value { font-size: 14px; font-weight: 600; color: #f4f4f5; }
  .url-box { background: #000000; border: 1px solid rgba(52,211,153,0.3); border-radius: 10px; padding: 12px 14px; margin-bottom: 16px; font-size: 12px; color: #34d399; font-family: monospace; word-break: break-all; }
  .url-box a { color: #34d399; text-decoration: none; }
</style>
</head>
<body>
<div class="card">
  <h1>${String(p.name || 'Untitled Project').replace(/</g, '&lt;')}</h1>
  <div class="desc">${String(p.description || 'Saved Brainary D1 workspace project').replace(/</g, '&lt;')}</div>
  ${deployedUrl ? `<div class="url-box">Live Site: <a href="${deployedUrl}" target="_blank">${deployedUrl}</a></div>` : ''}
  <div class="grid">
    <div class="stat"><div class="stat-label">Language</div><div class="stat-value">${language}</div></div>
    <div class="stat"><div class="stat-label">Files</div><div class="stat-value">${fileCount}</div></div>
    <div class="stat"><div class="stat-label">Slug</div><div class="stat-value">${p.slug}</div></div>
    <div class="stat"><div class="stat-label">Last Updated</div><div class="stat-value" style="font-size:12px">${lastUpdated}</div></div>
  </div>
</div>
</body>
</html>`;

    onPreviewContent({
      type: 'html',
      title: 'PROJECT_DETAILS',
      subtitle: p.name,
      icon: '📁',
      html,
    });
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-white dark:bg-[#070709] font-sans">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-black/[0.08] dark:border-white/[0.09] flex items-center justify-between shrink-0">
        <div>
          <h3 className="text-xs font-semibold text-zinc-950 dark:text-white tracking-tight">Saved Projects</h3>
          <p className="text-[11px] text-zinc-500 mt-0.5">Cloudflare D1 workspace persistence</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={loadProjects}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
            title="Refresh"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
              title="Close"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* New project toggle */}
      <div className="px-4 pt-3.5 pb-2.5 shrink-0">
        {!creating ? (
          <button
            onClick={() => {
              if (!isAuthenticated) {
                openAuthModal('login');
                return;
              }
              setCreating(true);
            }}
            className="w-full h-9 inline-flex items-center justify-center gap-1.5 bg-zinc-950 text-white dark:bg-white dark:text-black hover:bg-zinc-800 dark:hover:bg-zinc-200 text-xs font-semibold rounded-xl transition-colors shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Cloud Project</span>
          </button>
        ) : (
          <div className="space-y-2.5 p-3.5 bg-zinc-50 dark:bg-black border border-black/[0.1] dark:border-white/[0.12] rounded-xl">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Project name"
              className="w-full h-9 bg-white dark:bg-[#0c0c0f] border border-black/[0.12] dark:border-white/[0.12] text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 text-xs rounded-lg px-3 focus:border-zinc-950 dark:focus:border-white/40 outline-none"
              autoFocus
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Description (optional)"
              className="w-full h-9 bg-white dark:bg-[#0c0c0f] border border-black/[0.12] dark:border-white/[0.12] text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 text-xs rounded-lg px-3 focus:border-zinc-950 dark:focus:border-white/40 outline-none"
            />
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  if (!newName.trim()) return;
                  if (!isAuthenticated) {
                    openAuthModal('login');
                    return;
                  }
                  try {
                    const res = await fetchWithCredentials('/api/workspace/projects', {
                      method: 'POST',
                      credentials: 'include',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        name: newName.trim(),
                        description: newDesc.trim(),
                        sourceApp: 'canvas',
                      }),
                    });
                    const data = await res.json().catch(() => ({}));
                    setNewName('');
                    setNewDesc('');
                    setCreating(false);
                    await loadProjects();
                    if (data?.slug && onLoadProject) {
                      onLoadProject(data.slug);
                    }
                  } catch {
                    /* ignore */
                  }
                }}
                disabled={!newName.trim()}
                className="flex-1 h-8 bg-zinc-950 text-white dark:bg-white dark:text-black disabled:opacity-40 text-xs font-semibold rounded-lg"
              >
                Create
              </button>
              <button
                onClick={() => {
                  setCreating(false);
                  setNewName('');
                  setNewDesc('');
                }}
                className="px-3 h-8 bg-zinc-100 dark:bg-[#141418] text-zinc-600 dark:text-zinc-400 text-xs font-medium rounded-lg"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Project list */}
      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2.5 custom-scrollbar">
        {!isAuthenticated ? (
          <div className="text-center py-12 px-4 rounded-xl border border-dashed border-black/[0.1] dark:border-white/[0.1] bg-zinc-50 dark:bg-black">
            <div className="w-10 h-10 mx-auto rounded-xl bg-white dark:bg-[#0c0c0f] border border-black/[0.08] dark:border-white/[0.1] flex items-center justify-center text-zinc-700 dark:text-zinc-300 mb-3">
              <FolderCode className="w-5 h-5" />
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-4">
              Sign in to access your saved Cloudflare D1 projects.
            </p>
            <button
              onClick={() => openAuthModal('login')}
              className="h-9 px-4 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
            >
              Sign In
            </button>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-5 h-5 border-2 border-zinc-900 dark:border-white border-t-transparent rounded-full animate-spin" />
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-12 rounded-xl border border-dashed border-black/[0.1] dark:border-white/[0.1] bg-zinc-50 dark:bg-black">
            <p className="text-xs text-zinc-500">No saved projects yet</p>
          </div>
        ) : (
          projects.map((p: any) => {
            const isActive = currentProjectSlug === p.slug || selectedId === p.id;
            return (
              <div
                key={p.id}
                className={`p-3.5 rounded-xl border transition-all ${
                  isActive
                    ? 'bg-zinc-100/80 dark:bg-[#111115] border-zinc-950/30 dark:border-white/25'
                    : 'bg-zinc-50/70 dark:bg-black border-black/[0.08] dark:border-white/[0.09] hover:border-black/20 dark:hover:border-white/20'
                }`}
              >
                <button
                  onClick={() => selectProject(p)}
                  className="w-full text-left flex items-start gap-2.5"
                >
                  <FolderCode className="w-4 h-4 text-zinc-600 dark:text-zinc-400 mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">{p.name}</p>
                      {typeof p.fileCount === 'number' && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/[0.05] dark:bg-white/[0.07] text-zinc-600 dark:text-zinc-400 font-mono shrink-0">
                          {p.fileCount}f
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                      {p.description || p.language || 'No description'}
                    </p>
                    {p.deployedUrl && (
                      <a
                        href={p.deployedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-700 dark:text-emerald-400 hover:underline mt-1 truncate max-w-full"
                      >
                        <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">{p.deployedUrl}</span>
                      </a>
                    )}
                  </div>
                </button>

                <div className="flex items-center gap-1.5 mt-3 pt-2.5 border-t border-black/[0.07] dark:border-white/[0.08]">
                  {onLoadProject && (
                    <button
                      onClick={() => onLoadProject(p.slug)}
                      className="flex-1 h-7 rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-black hover:bg-zinc-800 dark:hover:bg-zinc-200 text-[11px] font-semibold transition-colors"
                    >
                      Load Editor
                    </button>
                  )}
                  <button
                    onClick={() => handleDuplicate(p.slug)}
                    className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-black/[0.09] dark:border-white/[0.1] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors"
                    title="Duplicate"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(p.slug, p.name)}
                    className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-black/[0.09] dark:border-white/[0.1] text-zinc-600 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-500/30 transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default ProjectPanel;
