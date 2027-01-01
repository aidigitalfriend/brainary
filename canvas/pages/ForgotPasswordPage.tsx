import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { fetchWithCredentials } from '../fetchUtil';
import SiteLayout from '../components/SiteLayout';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetchWithCredentials('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Could not process password reset request.');
        return;
      }
      setMessage(
        data.message || 'If an account exists for that email, a password reset link has been sent.'
      );
      setSubmitted(true);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SiteLayout>
      <div className="min-h-[calc(100vh-72px)] flex items-center justify-center p-6">
        <div className="relative max-w-md w-full p-8 rounded-2xl bg-white/95 dark:bg-[#070709]/95 backdrop-blur-xl border border-black/[0.1] dark:border-white/[0.12] shadow-2xl shadow-black/[0.06] dark:shadow-black/60">
          <div className="text-center mb-8">
            <div className="w-11 h-11 mx-auto rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-zinc-50 dark:bg-black flex items-center justify-center text-zinc-900 dark:text-white mb-4">
              <KeyRound className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">Reset your password</h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1.5">
              Enter your email address and we&apos;ll send you a reset link.
            </p>
          </div>

          {error && (
            <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {submitted ? (
            <div className="space-y-6">
              <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-4 text-sm text-emerald-800 dark:text-emerald-300 leading-relaxed">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{message}</span>
              </div>
              <Link
                to="/login"
                className="w-full h-11 inline-flex items-center justify-center rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black font-semibold text-sm hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
              >
                Return to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="forgot-email"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                >
                  Email address
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full h-11 px-4 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-zinc-50 dark:bg-black text-sm text-zinc-950 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-600 outline-none transition-all focus:border-zinc-950 dark:focus:border-white/50 focus:ring-2 focus:ring-zinc-950/10 dark:focus:ring-white/15"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black font-semibold text-sm hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors disabled:opacity-50"
              >
                <span>{loading ? 'Sending reset link...' : 'Send Reset Link'}</span>
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          )}

          <p className="mt-7 text-center text-sm text-zinc-600 dark:text-zinc-400">
            Remembered your password?{' '}
            <Link
              to="/login"
              className="text-zinc-950 dark:text-white font-semibold hover:underline underline-offset-4 transition-colors"
            >
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </SiteLayout>
  );
};

export default ForgotPasswordPage;
