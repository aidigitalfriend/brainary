import React, { useState, useEffect, useCallback } from 'react';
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
  body { background: #09090b; color: #e4e4e7; font-family: Inter, system-ui, sans-serif; padding: 32px; }
  .card { background: #18181b; border: 1px solid rgba(255,255,255,0.1); border-radius: 16px; padding: 28px; max-width: 580px; margin: 0 auto; }
  h1 { font-size: 20px; font-weight: 700; color: #fff; margin-bottom: 6px; }
  .desc { font-size: 13px; color: #a1a1aa; margin-bottom: 20px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px; }
  .stat { background: #09090b; border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; padding: 14px; }
  .stat-label { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: #71717a; margin-bottom: 6px; }
  .stat-value { font-size: 14px; font-weight: 600; color: #f4f4f5; }
  .url-box { background: #09090b; border: 1px solid rgba(52,211,153,0.3); border-radius: 10px; padding: 12px 14px; margin-bottom: 16px; font-size: 12px; color: #34d399; font-family: monospace; word-break: break-all; }
  .url-box a { color: #34d399; text-decoration: none; }
</style>
</head>
<body>
<div class="card">
  <h1>${String(p.name || 'Untitled Project').replace(/</g, '&lt;')}</h1>
  <div class="desc">${String(p.description || 'Saved Brainary D1 workspace project').replace(/</g, '&lt;')}</div>
  ${deployedUrl ? `<div class="url-box">🌐 Live Site: <a href="${deployedUrl}" target="_blank">${deployedUrl}</a></div>` : ''}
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
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-white dark:bg-[#111]/95">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800/50 flex items-center justify-between shrink-0">
        <div>
          <h3 className="text-xs font-bold text-teal-400/80 uppercase tracking-widest">Saved Projects</h3>
          <p className="text-[10px] text-gray-500 mt-0.5">Cloudflare D1 workspace persistence</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={loadProjects}
            className="p-1.5 rounded text-gray-600 hover:text-teal-400 transition-colors"
            title="Refresh"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
          {onClose && (
            <button onClick={onClose} className="p-1.5 rounded text-gray-600 hover:text-slate-900 dark:hover:text-white transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* New project toggle */}
      <div className="px-4 pt-3 pb-2 shrink-0">
        {!creating ? (
          <button
            onClick={() => {
              if (!isAuthenticated) {
                openAuthModal('login');
                return;
              }
              setCreating(true);
            }}
            className="w-full py-2 bg-teal-600/20 border border-teal-500/30 text-teal-400 hover:bg-teal-600/30 text-[10px] font-bold rounded-lg uppercase tracking-widest transition-all"
          >
            + New Cloud Project
          </button>
        ) : (
          <div className="space-y-2 p-3 bg-black/30 border border-teal-500/30 rounded-lg">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Project name"
              className="w-full bg-slate-400 dark:bg-black/50 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs rounded-lg px-3 py-2 focus:border-teal-500/50 focus:outline-none"
              autoFocus
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Description (optional)"
              className="w-full bg-slate-400 dark:bg-black/50 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs rounded-lg px-3 py-2 focus:border-teal-500/50 focus:outline-none"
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
                className="flex-1 py-1.5 bg-teal-600 disabled:opacity-40 text-white text-[10px] font-bold rounded uppercase tracking-wider"
              >
                Create
              </button>
              <button
                onClick={() => {
                  setCreating(false);
                  setNewName('');
                  setNewDesc('');
                }}
                className="px-3 py-1.5 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[10px] font-bold rounded uppercase tracking-wider"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Project list */}
      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2">
        {!isAuthenticated ? (
          <div className="text-center py-10 px-3">
            <p className="text-2xl mb-2">🔐</p>
            <p className="text-xs text-slate-400 mb-3">Sign in to access your saved Cloudflare D1 projects.</p>
            <button
              onClick={() => openAuthModal('login')}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-bold"
            >
              Sign In
            </button>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center py-10">
            <div className="w-5 h-5 border-2 border-teal-400 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-10">
            <p className="text-2xl mb-2">📁</p>
            <p className="text-[10px] text-gray-500 uppercase tracking-widest">No saved projects yet</p>
          </div>
        ) : (
          projects.map((p: any) => {
            const isActive = currentProjectSlug === p.slug || selectedId === p.id;
            return (
              <div
                key={p.id}
                className={`p-3 rounded-lg border transition-all ${
                  isActive
                    ? 'bg-teal-500/10 border-teal-500/40'
                    : 'bg-black/30 border-slate-200 dark:border-slate-800 hover:border-gray-600'
                }`}
              >
                <button
                  onClick={() => selectProject(p)}
                  className="w-full text-left flex items-start gap-2"
                >
                  <span className="text-base mt-0.5">📁</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{p.name}</p>
                      {typeof p.fileCount === 'number' && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono shrink-0">
                          {p.fileCount}f
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-gray-500 mt-0.5 truncate">
                      {p.description || p.language || 'No description'}
                    </p>
                    {p.deployedUrl && (
                      <a
                        href={p.deployedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-block text-[10px] text-emerald-400 hover:underline mt-0.5 truncate max-w-full"
                      >
                        🌐 {p.deployedUrl}
                      </a>
                    )}
                  </div>
                </button>

                <div className="flex items-center gap-1.5 mt-2.5 pt-2 border-t border-slate-800/60">
                  {onLoadProject && (
                    <button
                      onClick={() => onLoadProject(p.slug)}
                      className="flex-1 py-1 rounded bg-teal-600/20 hover:bg-teal-600/30 border border-teal-500/30 text-teal-300 text-[10px] font-bold"
                    >
                      Load Editor
                    </button>
                  )}
                  <button
                    onClick={() => handleDuplicate(p.slug)}
                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold"
                    title="Duplicate"
                  >
                    Copy
                  </button>
                  <button
                    onClick={() => handleDelete(p.slug, p.name)}
                    className="px-2 py-1 rounded bg-red-500/10 hover:bg-red-500/20 text-red-400 text-[10px] font-semibold"
                    title="Delete"
                  >
                    Del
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
