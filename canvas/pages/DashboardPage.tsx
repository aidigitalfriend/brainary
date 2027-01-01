import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  CreditCard,
  FolderCode,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Copy,
  Pencil,
  Globe,
  Rocket,
  Check,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { fetchWithCredentials } from '../fetchUtil';
import SiteLayout from '../components/SiteLayout';

interface SavedProject {
  id: string;
  slug: string;
  name: string;
  description?: string;
  language?: string;
  fileCount?: number;
  deployedUrl?: string | null;
  deployedSlug?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

interface HostedSite {
  id: string;
  slug: string;
  name: string;
  url: string;
  language?: string;
  fileCount?: number;
  viewCount?: number;
  updatedAt?: string;
}

const STATUS_STYLE: Record<string, string> = {
  active: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  trialing: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30',
  past_due: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  canceled: 'bg-rose-500/10 text-rose-300 border-rose-500/30',
  none: 'bg-white/[0.06] text-zinc-400 border-white/10',
};

export const DashboardPage: React.FC = () => {
  const { user, logout, refreshAuth } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const billingStatusParam = searchParams.get('billing');

  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [hostedSites, setHostedSites] = useState<HostedSite[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [renamingSlug, setRenamingSlug] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [billingError, setBillingError] = useState<string | null>(null);

  const loadWorkspaceData = useCallback(async () => {
    setLoadingProjects(true);
    try {
      const [projRes, sitesRes] = await Promise.all([
        fetchWithCredentials('/api/workspace/projects?limit=50&sourceApp=canvas'),
        fetchWithCredentials('/api/hosting/my-apps?sourceApp=canvas'),
      ]);
      if (projRes.ok) {
        const data = await projRes.json();
        setProjects(Array.isArray(data?.projects) ? data.projects : []);
      }
      if (sitesRes.ok) {
        const sData = await sitesRes.json();
        setHostedSites(Array.isArray(sData?.apps) ? sData.apps : []);
      }
    } catch {
      setProjects([]);
      setHostedSites([]);
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (billingStatusParam === 'success') {
      refreshAuth();
    }
  }, [billingStatusParam, refreshAuth]);

  const flashNotice = (type: 'success' | 'error', text: string) => {
    setActionNotice({ type, text });
    setTimeout(() => setActionNotice(null), 4000);
  };

  const handleRenameSubmit = async (slug: string) => {
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    setBusySlug(slug);
    try {
      const res = await fetchWithCredentials(`/api/workspace/projects/${encodeURIComponent(slug)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      });
      if (res.ok) {
        setProjects((prev) => prev.map((p) => (p.slug === slug ? { ...p, name: trimmed } : p)));
        setRenamingSlug(null);
        flashNotice('success', `Renamed project to "${trimmed}".`);
      } else {
        flashNotice('error', 'Failed to rename project.');
      }
    } finally {
      setBusySlug(null);
    }
  };

  const handleDuplicateProject = async (slug: string) => {
    setBusySlug(slug);
    try {
      const res = await fetchWithCredentials(
        `/api/workspace/projects/${encodeURIComponent(slug)}/duplicate`,
        { method: 'POST' }
      );
      if (res.ok) {
        await loadWorkspaceData();
        flashNotice('success', 'Project duplicated cleanly.');
      } else {
        flashNotice('error', 'Could not duplicate project.');
      }
    } finally {
      setBusySlug(null);
    }
  };

  const handleDeployProject = async (project: SavedProject) => {
    setBusySlug(project.slug);
    try {
      const res = await fetchWithCredentials('/api/hosting/deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectSlug: project.slug,
          name: project.name,
          language: project.language || 'html',
          sourceApp: 'canvas',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.url) {
        await loadWorkspaceData();
        flashNotice('success', `Deployed live to ${data.url}`);
      } else {
        flashNotice('error', data.error || 'Could not deploy project. Make sure it contains files.');
      }
    } finally {
      setBusySlug(null);
    }
  };

  const handleDeleteProject = async (slug: string, name: string) => {
    if (!confirm(`Delete project "${name}"? This cannot be undone.`)) return;
    setBusySlug(slug);
    try {
      const res = await fetchWithCredentials(`/api/workspace/projects/${encodeURIComponent(slug)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setProjects((prev) => prev.filter((p) => p.slug !== slug));
        flashNotice('success', `Deleted "${name}".`);
      }
    } finally {
      setBusySlug(null);
    }
  };

  const handleDeleteHostedSite = async (slug: string) => {
    if (!confirm(`Unpublish live site "${slug}"?`)) return;
    setBusySlug(slug);
    try {
      const res = await fetchWithCredentials(`/api/hosting/apps/${encodeURIComponent(slug)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        await loadWorkspaceData();
        flashNotice('success', `Unpublished /sites/${slug}/`);
      }
    } finally {
      setBusySlug(null);
    }
  };

  const handleCopyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2000);
  };

  const handleManageBilling = async () => {
    setBillingError(null);
    setPortalLoading(true);
    try {
      const res = await fetchWithCredentials('/api/stripe/portal', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) {
        setBillingError(data?.error || 'Could not open Stripe Billing Portal.');
        return;
      }
      window.location.href = data.url;
    } catch {
      setBillingError('Network error while opening Billing Portal.');
    } finally {
      setPortalLoading(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  const sub = user?.subscription;
  const subStatus = (sub?.status || 'none').toLowerCase();
  const statusBadgeClass = STATUS_STYLE[subStatus] || STATUS_STYLE.none;

  return (
    <SiteLayout>
      <div className="max-w-6xl mx-auto px-6 py-12 w-full space-y-8">
        {billingStatusParam === 'success' && (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-6 py-4 text-sm text-emerald-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>
                Subscription checkout complete. Your Brainary plan is being activated and synced.
              </span>
            </div>
            <button
              type="button"
              onClick={() => refreshAuth()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-emerald-100 text-xs font-semibold hover:bg-emerald-500/30 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Status</span>
            </button>
          </div>
        )}

        {actionNotice && (
          <div
            className={`rounded-2xl border px-5 py-3.5 text-sm flex items-center gap-2.5 ${
              actionNotice.type === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
            }`}
          >
            {actionNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            )}
            <span className="break-all">{actionNotice.text}</span>
          </div>
        )}

        {/* Top Profile & Quick Launch Header */}
        <div className="rounded-2xl border border-white/10 bg-zinc-900/70 p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center text-zinc-950 font-bold text-xl shadow-lg shadow-emerald-500/15 shrink-0">
              {(user?.name || user?.email || 'B').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-white truncate">
                  {user?.name || 'Brainary User'}
                </h1>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusBadgeClass}`}
                >
                  {sub?.isActive
                    ? sub.planName || 'Active Plan'
                    : subStatus === 'none'
                      ? 'Free Account'
                      : subStatus}
                </span>
                {user?.totpEnabled && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                    <ShieldCheck className="w-3 h-3" />
                    2FA Active
                  </span>
                )}
              </div>
              <p className="text-sm text-zinc-400 mt-1 truncate">{user?.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/app"
              className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-white text-zinc-950 font-semibold text-sm hover:bg-zinc-200 transition-colors shadow-sm"
            >
              <span>Open Studio</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
            <Link
              to="/pricing"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-white/10 bg-zinc-950/60 text-zinc-200 font-medium text-sm hover:border-white/20 hover:text-white transition-colors"
            >
              <CreditCard className="w-4 h-4 text-zinc-400" />
              <span>Plans</span>
            </Link>
            <Link
              to="/2fa"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-white/10 bg-zinc-950/60 text-zinc-200 font-medium text-sm hover:border-white/20 hover:text-white transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-zinc-400" />
              <span>Security</span>
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-white/10 text-zinc-400 hover:text-rose-300 hover:border-rose-500/30 hover:bg-rose-500/10 text-sm font-medium transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Main Grid: Saved Projects + Hosted Sites | Billing & Security */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Saved Projects */}
            <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-lg font-semibold text-white tracking-tight">
                    Saved Projects ({projects.length})
                  </h2>
                  <p className="text-sm text-zinc-400 mt-1">
                    Full workspaces persisted in Cloudflare D1 — open, deploy live, rename, duplicate, or delete.
                  </p>
                </div>
                <Link
                  to="/app"
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-white/[0.08] border border-white/10 text-white text-sm font-medium hover:bg-white/[0.14] transition-colors shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Project</span>
                </Link>
              </div>

              {loadingProjects ? (
                <div className="py-16 flex items-center justify-center">
                  <div className="w-7 h-7 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : projects.length === 0 ? (
                <div className="py-14 text-center rounded-2xl border border-dashed border-white/10 bg-zinc-950/50 px-6">
                  <div className="w-12 h-12 mx-auto rounded-xl border border-white/10 bg-zinc-900 flex items-center justify-center text-zinc-400 mb-4">
                    <FolderCode className="w-6 h-6" />
                  </div>
                  <p className="text-base font-semibold text-white">No saved projects yet</p>
                  <p className="text-sm text-zinc-400 mt-1.5 mb-6 max-w-sm mx-auto">
                    Launch Canvas Studio and prompt the AI to build a multi-file website — it saves here automatically.
                  </p>
                  <Link
                    to="/app"
                    className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-white text-zinc-950 font-semibold text-sm hover:bg-zinc-200 transition-colors"
                  >
                    <span>Open Canvas Studio</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {projects.map((p) => {
                    const isBusy = busySlug === p.slug;
                    const isRenaming = renamingSlug === p.slug;

                    return (
                      <div
                        key={p.id || p.slug}
                        className="p-4 rounded-xl border border-white/10 bg-zinc-950/60 hover:border-white/20 transition-colors space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            {isRenaming ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  handleRenameSubmit(p.slug);
                                }}
                                className="flex items-center gap-2"
                              >
                                <input
                                  type="text"
                                  value={renameValue}
                                  onChange={(e) => setRenameValue(e.target.value)}
                                  autoFocus
                                  className="flex-1 h-9 px-3 rounded-lg border border-emerald-400/50 bg-zinc-900 text-sm text-white outline-none"
                                />
                                <button
                                  type="submit"
                                  disabled={isBusy}
                                  className="inline-flex items-center justify-center h-9 w-9 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30"
                                  title="Save name"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRenamingSlug(null)}
                                  className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-white/10 text-zinc-400 hover:text-white"
                                  title="Cancel"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </form>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2">
                                <Link
                                  to={`/app?project=${encodeURIComponent(p.slug)}`}
                                  className="text-sm font-semibold text-white hover:text-emerald-300 truncate transition-colors"
                                >
                                  {p.name || 'Untitled Project'}
                                </Link>
                                {p.language && (
                                  <code className="px-2 py-0.5 rounded-md bg-zinc-900 border border-white/10 text-[11px] font-mono uppercase text-zinc-300 shrink-0">
                                    {p.language}
                                  </code>
                                )}
                                {typeof p.fileCount === 'number' && (
                                  <span className="px-2 py-0.5 rounded-md bg-white/[0.05] text-[11px] text-zinc-400 shrink-0">
                                    {p.fileCount} {p.fileCount === 1 ? 'file' : 'files'}
                                  </span>
                                )}
                              </div>
                            )}

                            {p.description && (
                              <p className="text-xs text-zinc-400 truncate mt-1">{p.description}</p>
                            )}
                            <p className="text-xs text-zinc-500 mt-1">
                              Updated {p.updatedAt ? new Date(p.updatedAt).toLocaleString() : 'recently'}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <Link
                              to={`/app?project=${encodeURIComponent(p.slug)}`}
                              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 transition-colors"
                            >
                              <span>Open Studio</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </Link>

                            {p.deployedUrl ? (
                              <a
                                href={p.deployedUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/25 transition-colors"
                              >
                                <Globe className="w-3.5 h-3.5" />
                                <span>Live Site</span>
                              </a>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeployProject(p)}
                                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-white/[0.07] border border-white/10 text-zinc-200 text-xs font-semibold hover:bg-white/[0.14] transition-colors disabled:opacity-50"
                                title="Deploy live to brainary.io/sites/"
                              >
                                <Rocket className="w-3.5 h-3.5" />
                                <span>Deploy</span>
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRenamingSlug(p.slug);
                                setRenameValue(p.name || '');
                              }}
                              title="Rename project"
                              className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-white/10 text-zinc-400 hover:text-white hover:border-white/20 transition-colors disabled:opacity-50"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDuplicateProject(p.slug)}
                              title="Duplicate project"
                              className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-white/10 text-zinc-400 hover:text-white hover:border-white/20 transition-colors disabled:opacity-50"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteProject(p.slug, p.name)}
                              title="Delete project"
                              className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-white/10 text-zinc-400 hover:text-rose-400 hover:border-rose-500/30 hover:bg-rose-500/10 transition-colors disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Live Hosted Sites */}
            <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-8">
              <div className="flex items-center justify-between gap-4 mb-5">
                <div>
                  <h2 className="text-lg font-semibold text-white tracking-tight">
                    Live Hosted Sites ({hostedSites.length})
                  </h2>
                  <p className="text-sm text-zinc-400 mt-1">
                    Websites published directly from Brainary Canvas and served live on the Cloudflare edge.
                  </p>
                </div>
              </div>

              {hostedSites.length === 0 ? (
                <div className="py-10 text-center rounded-xl border border-dashed border-white/10 bg-zinc-950/40 px-4">
                  <p className="text-sm text-zinc-400">
                    No live deployments yet. Click <strong className="text-zinc-200">Deploy</strong> on any project above or inside Canvas Studio.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {hostedSites.map((site) => (
                    <div
                      key={site.id || site.slug}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-white/10 bg-zinc-950/60"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-white truncate">{site.name}</span>
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            Live
                          </span>
                          <span className="text-xs text-zinc-500">
                            {site.viewCount || 0} views · {site.fileCount || 1} file(s)
                          </span>
                        </div>
                        <a
                          href={site.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block text-xs font-mono text-emerald-400 hover:underline truncate mt-1"
                        >
                          {site.url}
                        </a>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(site.url)}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-white/10 text-xs font-medium text-zinc-300 hover:text-white hover:border-white/20 transition-colors"
                        >
                          {copiedUrl === site.url ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedUrl === site.url ? 'Copied' : 'Copy'}</span>
                        </button>
                        <a
                          href={site.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-white/[0.08] border border-white/10 text-white text-xs font-semibold hover:bg-white/[0.15] transition-colors"
                        >
                          <span>Visit</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          disabled={busySlug === site.slug}
                          onClick={() => handleDeleteHostedSite(site.slug)}
                          title="Unpublish site"
                          className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-white/10 text-zinc-400 hover:text-rose-400 hover:border-rose-500/30 hover:bg-rose-500/10 transition-colors disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Billing + Security */}
          <div className="space-y-6">
            {/* Subscription & Billing Card */}
            <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-8">
              <div className="flex items-center justify-between gap-2 mb-2">
                <h2 className="text-lg font-semibold text-white tracking-tight">
                  Subscription
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase border ${statusBadgeClass}`}
                >
                  {subStatus}
                </span>
              </div>
              <p className="text-sm text-zinc-400 mb-5">
                Manage your plan, invoices, and payment method via Stripe.
              </p>

              {billingError && (
                <div className="mb-5 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{billingError}</span>
                </div>
              )}

              <dl className="space-y-3 text-sm rounded-xl border border-white/10 bg-zinc-950/60 p-4 mb-6">
                <div className="flex justify-between gap-2">
                  <dt className="text-zinc-500">Plan</dt>
                  <dd className="text-white font-medium text-right">
                    {sub?.planName || 'No Active Plan'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-zinc-500">Interval</dt>
                  <dd className="text-zinc-300 capitalize">
                    {sub?.billingInterval ? `Every ${sub.billingInterval}` : '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-zinc-500">Renews / Ends</dt>
                  <dd className="text-zinc-300">
                    {sub?.currentPeriodEnd
                      ? new Date(sub.currentPeriodEnd).toLocaleDateString()
                      : '—'}
                  </dd>
                </div>
              </dl>

              <div className="space-y-2.5">
                {sub?.hasCustomer ? (
                  <button
                    type="button"
                    disabled={portalLoading}
                    onClick={handleManageBilling}
                    className="w-full h-10 rounded-xl bg-white text-zinc-950 text-sm font-semibold hover:bg-zinc-200 transition-colors disabled:opacity-50"
                  >
                    {portalLoading ? 'Opening Portal...' : 'Manage Billing'}
                  </button>
                ) : (
                  <Link
                    to="/pricing"
                    className="w-full h-10 inline-flex items-center justify-center rounded-xl bg-white text-zinc-950 text-sm font-semibold hover:bg-zinc-200 transition-colors"
                  >
                    Subscribe to a Plan
                  </Link>
                )}

                <Link
                  to="/pricing"
                  className="w-full h-10 inline-flex items-center justify-center rounded-xl border border-white/10 hover:border-white/20 text-zinc-300 hover:text-white text-sm font-medium transition-colors"
                >
                  View All Plans
                </Link>
              </div>
            </div>

            {/* Security & 2FA Card */}
            <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-8">
              <h2 className="text-lg font-semibold text-white tracking-tight mb-2">
                Security &amp; 2FA
              </h2>
              <p className="text-sm text-zinc-400 mb-5">
                Protect your account with TOTP two-factor authentication.
              </p>

              <div className="rounded-xl border border-white/10 bg-zinc-950/60 p-4 mb-6">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-zinc-200">Authenticator 2FA</span>
                  <span
                    className={`text-xs font-semibold ${
                      user?.totpEnabled ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {user?.totpEnabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-1.5 leading-relaxed">
                  {user?.totpEnabled
                    ? 'A 6-digit authenticator code is required each time you sign in.'
                    : 'Add an extra layer of protection with Google Authenticator or Authy.'}
                </p>
              </div>

              <div className="space-y-2.5">
                <Link
                  to="/2fa"
                  className="w-full h-10 inline-flex items-center justify-center rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-white text-sm font-semibold transition-colors"
                >
                  {user?.totpEnabled ? 'Manage / Disable 2FA' : 'Enable 2FA Now'}
                </Link>
                <Link
                  to="/forgot-password"
                  className="w-full h-10 inline-flex items-center justify-center rounded-xl border border-white/10 hover:border-white/20 text-zinc-300 hover:text-white text-sm font-medium transition-colors"
                >
                  Reset Password
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </SiteLayout>
  );
};

export default DashboardPage;
