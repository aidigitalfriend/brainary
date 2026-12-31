import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
  active: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  trialing: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  past_due: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  canceled: 'bg-red-500/15 text-red-300 border-red-500/30',
  none: 'bg-slate-800 text-slate-400 border-slate-700',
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

  // Refresh auth/subscription state when returning from Stripe Checkout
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
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 w-full space-y-8">
        {billingStatusParam === 'success' && (
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-5 py-4 text-xs sm:text-sm text-emerald-200 flex flex-wrap items-center justify-between gap-3">
            <span>
              🎉 Subscription checkout complete! Your Brainary plan is being activated and synced.
            </span>
            <button
              type="button"
              onClick={() => refreshAuth()}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-100 text-xs font-bold hover:bg-emerald-500/30"
            >
              Refresh Status
            </button>
          </div>
        )}

        {/* Top Profile & Quick Launch Header */}
        <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-[#0e0e13] via-[#0e0e13] to-cyan-950/20 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500 to-emerald-500 flex items-center justify-center text-black font-black text-2xl shadow-lg shadow-cyan-500/20 shrink-0">
              {(user?.name || user?.email || 'B').charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-white">
                  {user?.name || 'Brainary User'}
                </h1>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${statusBadgeClass}`}>
                  {sub?.isActive ? sub.planName || 'Active Plan' : subStatus === 'none' ? 'Free Account' : subStatus}
                </span>
                {user?.totpEnabled && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    2FA Active
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1">{user?.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/app"
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-black font-bold text-xs hover:from-cyan-400 hover:to-emerald-400 transition-all shadow-lg shadow-cyan-500/20"
            >
              🚀 Launch Canvas Studio
            </Link>
            <Link
              to="/pricing"
              className="px-4 py-2.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-300 font-semibold text-xs hover:bg-cyan-500/20 transition-all"
            >
              💎 Plans &amp; Pricing
            </Link>
            <Link
              to="/2fa"
              className="px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-900/70 text-slate-200 font-semibold text-xs hover:border-cyan-500/40 hover:text-white transition-all"
            >
              🛡️ Security &amp; 2FA
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2.5 rounded-xl border border-slate-800 text-slate-400 hover:text-red-300 hover:border-red-500/40 text-xs font-semibold transition-all"
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* Main Grid: Saved Projects + Billing & Security */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Saved Projects (2 cols) */}
          <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-[#0e0e13] p-6">
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="text-base font-bold text-white">Your Saved Projects</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Projects persisted in Cloudflare D1 — click any project to open it in Canvas Studio.
                </p>
              </div>
              <Link
                to="/app"
                className="px-3.5 py-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 text-xs font-bold hover:bg-cyan-500/20 transition-colors shrink-0"
              >
                + New Project
              </Link>
            </div>

            {loadingProjects ? (
              <div className="py-12 flex items-center justify-center">
                <div className="w-7 h-7 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : projects.length === 0 ? (
              <div className="py-12 text-center rounded-xl border border-dashed border-slate-800 bg-black/30 px-4">
                <div className="text-3xl mb-3">🎨</div>
                <p className="text-sm font-semibold text-slate-200">No saved projects yet</p>
                <p className="text-xs text-slate-500 mt-1 mb-5">
                  Launch Canvas Studio and generate your first AI web application.
                </p>
                <Link
                  to="/app"
                  className="inline-block px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-black font-bold text-xs"
                >
                  Open Canvas Studio
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {projects.map((p) => (
                  <div
                    key={p.id || p.slug}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-slate-800/90 bg-black/40 hover:border-cyan-500/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/app?project=${encodeURIComponent(p.slug)}`}
                          className="text-sm font-bold text-white hover:text-cyan-300 truncate transition-colors"
                        >
                          {p.name || 'Untitled Project'}
                        </Link>
                        {p.language && (
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-mono uppercase text-cyan-300">
                            {p.language}
                          </span>
                        )}
                      </div>
                      {p.description && (
                        <p className="text-xs text-slate-400 truncate mt-1">{p.description}</p>
                      )}
                      <p className="text-[11px] text-slate-500 mt-1 font-mono">
                        Updated {p.updatedAt ? new Date(p.updatedAt).toLocaleString() : 'recently'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to={`/app?project=${encodeURIComponent(p.slug)}`}
                        className="px-3.5 py-2 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold hover:bg-cyan-500/25 transition-colors"
                      >
                        Open →
                      </Link>
                      <button
                        type="button"
                        disabled={deletingSlug === p.slug}
                        onClick={() => handleDeleteProject(p.slug, p.name)}
                        className="px-3 py-2 rounded-lg border border-slate-800 text-slate-500 hover:text-red-400 hover:border-red-500/30 text-xs transition-colors disabled:opacity-50"
                      >
                        {deletingSlug === p.slug ? '...' : 'Delete'}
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
            <div className="rounded-2xl border border-slate-800 bg-[#0e0e13] p-6">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-base font-bold text-white">Subscription &amp; Billing</h2>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${statusBadgeClass}`}>
                  {subStatus}
                </span>
              </div>
              <p className="text-xs text-slate-400 mb-4">
                Manage your Brainary plan, invoices, and payment method via Stripe.
              </p>

              {billingError && (
                <div className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-[11px] text-red-300">
                  {billingError}
                </div>
              )}

              <dl className="space-y-2.5 text-xs rounded-xl border border-slate-800 bg-black/40 p-4 mb-4">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Current Plan</dt>
                  <dd className="text-white font-semibold text-right">
                    {sub?.planName || 'No Active Plan'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Interval</dt>
                  <dd className="text-slate-300 capitalize">
                    {sub?.billingInterval ? `Every ${sub.billingInterval}` : '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Renews / Ends</dt>
                  <dd className="text-slate-300 font-mono">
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
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-black text-xs font-bold hover:from-cyan-400 hover:to-emerald-400 transition-all disabled:opacity-50"
                  >
                    {portalLoading ? 'Opening Billing Portal...' : 'Manage Billing'}
                  </button>
                ) : (
                  <Link
                    to="/pricing"
                    className="block w-full text-center py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-black text-xs font-bold hover:from-cyan-400 hover:to-emerald-400 transition-all"
                  >
                    Subscribe to a Plan
                  </Link>
                )}

                <Link
                  to="/pricing"
                  className="block w-full text-center py-2.5 rounded-xl border border-slate-800 hover:border-cyan-500/40 text-slate-300 hover:text-white text-xs font-semibold transition-colors"
                >
                  View All Plans
                </Link>
              </div>
            </div>

            {/* Security & 2FA Card */}
            <div className="rounded-2xl border border-slate-800 bg-[#0e0e13] p-6">
              <h2 className="text-base font-bold text-white mb-1">Security &amp; 2FA</h2>
              <p className="text-xs text-slate-400 mb-4">
                Protect your account with TOTP two-factor authentication.
              </p>

              <div className="rounded-xl border border-slate-800 bg-black/40 p-4 mb-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">Authenticator 2FA</span>
                  <span
                    className={`text-[11px] font-bold ${
                      user?.totpEnabled ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {user?.totpEnabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  {user?.totpEnabled
                    ? 'A 6-digit authenticator code is required each time you sign in.'
                    : 'Add an extra layer of protection with Google Authenticator or Authy.'}
                </p>
              </div>

              <div className="space-y-2.5">
                <Link
                  to="/2fa"
                  className="block w-full text-center py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-colors"
                >
                  {user?.totpEnabled ? 'Manage / Disable 2FA' : 'Enable 2FA Now'}
                </Link>
                <Link
                  to="/forgot-password"
                  className="block w-full text-center py-2.5 rounded-xl border border-slate-800 hover:border-cyan-500/40 text-slate-300 hover:text-white text-xs font-semibold transition-colors"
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
