import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Lock, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { fetchWithCredentials } from '../fetchUtil';
import SiteLayout from '../components/SiteLayout';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError('Missing password reset token. Please request a new reset link.');
      return;
    }
    if (password.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetchWithCredentials('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setError(data?.error || 'This password reset link is invalid or has expired.');
        return;
      }
      setSuccess(true);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SiteLayout>
      <div className="min-h-[calc(100vh-72px)] flex items-center justify-center p-6 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[640px] h-[360px] rounded-full bg-emerald-500/[0.07] blur-3xl"
        />

        <div className="relative max-w-md w-full p-8 rounded-2xl bg-zinc-900/80 border border-white/10 shadow-2xl">
          <div className="text-center mb-8">
            <div className="w-11 h-11 mx-auto rounded-xl border border-white/10 bg-zinc-950/90 flex items-center justify-center text-emerald-400 mb-4">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Set a new password</h1>
            <p className="text-sm text-zinc-400 mt-1.5">
              Choose a strong password for your Brainary account.
            </p>
          </div>

          {error && (
            <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success ? (
            <div className="space-y-6">
              <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-4 text-sm text-emerald-300 leading-relaxed">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <span>
                  Your password has been updated successfully. You can now sign in with your new password.
                </span>
              </div>
              <Link
                to="/login"
                className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-white text-zinc-950 font-semibold text-sm hover:bg-zinc-200 transition-colors"
              >
                <span>Sign In Now</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : !token ? (
            <div className="space-y-6">
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-4 text-sm text-amber-300 leading-relaxed">
                No reset token was found in this URL. Please use the full link from your email or request a new password reset.
              </div>
              <Link
                to="/forgot-password"
                className="w-full h-11 inline-flex items-center justify-center rounded-xl bg-white text-zinc-950 font-semibold text-sm hover:bg-zinc-200 transition-colors"
              >
                Request New Reset Link
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="reset-password"
                  className="block text-sm font-medium text-zinc-300 mb-2"
                >
                  New password
                </label>
                <input
                  id="reset-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full h-11 px-4 rounded-xl border border-white/10 bg-zinc-950/80 text-sm text-white placeholder-zinc-500 outline-none transition-colors focus:border-emerald-400/70 focus:ring-2 focus:ring-emerald-400/20"
                />
              </div>

              <div>
                <label
                  htmlFor="reset-confirm"
                  className="block text-sm font-medium text-zinc-300 mb-2"
                >
                  Confirm new password
                </label>
                <input
                  id="reset-confirm"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="w-full h-11 px-4 rounded-xl border border-white/10 bg-zinc-950/80 text-sm text-white placeholder-zinc-500 outline-none transition-colors focus:border-emerald-400/70 focus:ring-2 focus:ring-emerald-400/20"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-white text-zinc-950 font-semibold text-sm hover:bg-zinc-200 transition-colors disabled:opacity-50"
              >
                <span>{loading ? 'Updating password...' : 'Update Password'}</span>
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          )}
        </div>
      </div>
    </SiteLayout>
  );
};

export default ResetPasswordPage;
