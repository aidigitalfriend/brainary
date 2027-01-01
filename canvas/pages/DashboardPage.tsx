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
  createdAt?: string;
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
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [billingError, setBillingError] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    setLoadingProjects(true);
    try {
      const res = await fetchWithCredentials('/api/workspace/projects?limit=50&sourceApp=canvas');
      if (res.ok) {
        const data = await res.json();
        setProjects(Array.isArray(data?.projects) ? data.projects : []);
      }
    } catch {
      setProjects([]);
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (billingStatusParam === 'success') {
      refreshAuth();
    }
  }, [billingStatusParam, refreshAuth]);

  const handleDeleteProject = async (slug: string, name: string) => {
    if (!confirm(`Delete project "${name}"? This cannot be undone.`)) return;
    setDeletingSlug(slug);
    try {
      const res = await fetchWithCredentials(`/api/workspace/projects/${encodeURIComponent(slug)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setProjects((prev) => prev.filter((p) => p.slug !== slug));
      }
    } finally {
      setDeletingSlug(null);
    }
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

        {/* Main Grid: Saved Projects + Billing & Security */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Saved Projects (2 cols) */}
          <div className="lg:col-span-2 rounded-2xl border border-white/10 bg-zinc-900/60 p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-lg font-semibold text-white tracking-tight">
                  Saved Projects
                </h2>
                <p className="text-sm text-zinc-400 mt-1">
                  Projects persisted in Cloudflare D1 — click any project to open it in Canvas Studio.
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
                  Launch Canvas Studio and generate your first AI web application.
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
                {projects.map((p) => (
                  <div
                    key={p.id || p.slug}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-white/10 bg-zinc-950/60 hover:border-white/20 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5">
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
                      </div>
                      {p.description && (
                        <p className="text-xs text-zinc-400 truncate mt-1">{p.description}</p>
                      )}
                      <p className="text-xs text-zinc-500 mt-1.5">
                        Updated {p.updatedAt ? new Date(p.updatedAt).toLocaleString() : 'recently'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to={`/app?project=${encodeURIComponent(p.slug)}`}
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-white/[0.08] border border-white/10 text-white text-xs font-semibold hover:bg-white/[0.15] transition-colors"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        disabled={deletingSlug === p.slug}
                        onClick={() => handleDeleteProject(p.slug, p.name)}
                        title="Delete project"
                        className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-white/10 text-zinc-400 hover:text-rose-400 hover:border-rose-500/30 hover:bg-rose-500/10 transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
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
