import React, { useState } from 'react';
import { Link } from 'react-router-dom';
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
      <div className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0e0e13] p-7 sm:p-8 shadow-2xl shadow-black/50">
          <div className="text-center mb-6">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-2xl mb-3">
              🔑
            </div>
            <h1 className="text-2xl font-bold text-white">Reset your password</h1>
            <p className="text-xs text-slate-400 mt-1">
              Enter your email address and we&apos;ll send a reset link.
            </p>
          </div>

          {error && (
            <div className="mb-5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-300">
              {error}
            </div>
          )}

          {submitted ? (
            <div className="space-y-5">
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-4 text-xs text-emerald-300 leading-relaxed">
                {message}
              </div>
              <Link
                to="/login"
                className="block w-full text-center py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm transition-colors"
              >
                Return to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@brainary.io"
                  className="w-full rounded-xl border border-slate-800 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-500/60"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-black font-bold text-sm hover:from-cyan-400 hover:to-emerald-400 transition-all disabled:opacity-50"
              >
                {loading ? 'Sending reset link...' : 'Send Reset Link'}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-xs text-slate-400">
            Remembered your password?{' '}
            <Link to="/login" className="text-cyan-400 font-semibold hover:text-cyan-300">
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </SiteLayout>
  );
};

export default ForgotPasswordPage;
