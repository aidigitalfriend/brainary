import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Sparkles, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import SiteLayout from '../components/SiteLayout';

export const SignupPage: React.FC = () => {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/dashboard';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTo.startsWith('/') ? redirectTo : '/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate, redirectTo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await register(email.trim(), password, name.trim() || undefined);
      if (!res.success) {
        setError(res.error || 'Could not create account.');
        return;
      }
      navigate(redirectTo.startsWith('/') ? redirectTo : '/dashboard', { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Unable to register right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SiteLayout>
      <div className="min-h-[calc(100vh-72px)] flex items-center justify-center p-6">
        <div className="relative max-w-md w-full p-8 rounded-2xl bg-white/95 dark:bg-[#070709]/95 backdrop-blur-xl border border-black/[0.1] dark:border-white/[0.12] shadow-2xl shadow-black/[0.06] dark:shadow-black/60">
          <div className="text-center mb-8">
            <div className="w-11 h-11 mx-auto rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black flex items-center justify-center mb-4 shadow-sm">
              <Sparkles className="w-5 h-5 stroke-[2.2]" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">Create your account</h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1.5">Start building AI apps on brainary.io</p>
          </div>

          {error && (
            <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="signup-name"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
              >
                Full name
              </label>
              <input
                id="signup-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                className="w-full h-11 px-4 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-zinc-50 dark:bg-black text-sm text-zinc-950 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-600 outline-none transition-all focus:border-zinc-950 dark:focus:border-white/50 focus:ring-2 focus:ring-zinc-950/10 dark:focus:ring-white/15"
              />
            </div>

            <div>
              <label
                htmlFor="signup-email"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
              >
                Email address
              </label>
              <input
                id="signup-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full h-11 px-4 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-zinc-50 dark:bg-black text-sm text-zinc-950 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-600 outline-none transition-all focus:border-zinc-950 dark:focus:border-white/50 focus:ring-2 focus:ring-zinc-950/10 dark:focus:ring-white/15"
              />
            </div>

            <div>
              <label
                htmlFor="signup-password"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
              >
                Password
              </label>
              <input
                id="signup-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full h-11 px-4 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-zinc-50 dark:bg-black text-sm text-zinc-950 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-600 outline-none transition-all focus:border-zinc-950 dark:focus:border-white/50 focus:ring-2 focus:ring-zinc-950/10 dark:focus:ring-white/15"
              />
            </div>

            <div>
              <label
                htmlFor="signup-confirm"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
              >
                Confirm password
              </label>
              <input
                id="signup-confirm"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="w-full h-11 px-4 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-zinc-50 dark:bg-black text-sm text-zinc-950 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-600 outline-none transition-all focus:border-zinc-950 dark:focus:border-white/50 focus:ring-2 focus:ring-zinc-950/10 dark:focus:ring-white/15"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black font-semibold text-sm hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-zinc-500 leading-relaxed">
            By signing up, you agree to Brainary&apos;s{' '}
            <Link to="/terms" className="text-zinc-800 dark:text-zinc-300 underline underline-offset-4 hover:text-zinc-950 dark:hover:text-white">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link to="/privacy" className="text-zinc-800 dark:text-zinc-300 underline underline-offset-4 hover:text-zinc-950 dark:hover:text-white">
              Privacy Policy
            </Link>
            .
          </p>

          <p className="mt-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
            Already have an account?{' '}
            <Link
              to="/login"
              className="text-zinc-950 dark:text-white font-semibold hover:underline underline-offset-4 transition-colors"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </SiteLayout>
  );
};

export default SignupPage;
