import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { ShieldCheck, ArrowLeft, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { fetchWithCredentials } from '../fetchUtil';
import SiteLayout from '../components/SiteLayout';

export const TwoFactorPage: React.FC = () => {
  const { user, isAuthenticated, isLoading, pending2FA, verify2FA, refreshAuth } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/app';
  const modeParam = searchParams.get('mode');

  const [verifyCode, setVerifyCode] = useState('');
  const [verifying, setVerifying] = useState(false);

  const [setupSecret, setSetupSecret] = useState<string | null>(null);
  const [otpauthUrl, setOtpauthUrl] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [enableCode, setEnableCode] = useState('');
  const [settingUp, setSettingUp] = useState(false);
  const [enabling, setEnabling] = useState(false);

  const [disableCode, setDisableCode] = useState('');
  const [disablePassword, setDisablePassword] = useState('');
  const [disabling, setDisabling] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!otpauthUrl) {
      setQrDataUrl(null);
      return;
    }
    QRCode.toDataURL(otpauthUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(null));
  }, [otpauthUrl]);

  const handleVerifyLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setVerifying(true);
    try {
      const res = await verify2FA(verifyCode.trim());
      if (!res.success) {
        setError(res.error || 'Invalid 6-digit code.');
        return;
      }
      navigate(redirectTo.startsWith('/') ? redirectTo : '/app', { replace: true });
    } catch {
      setError('Unable to verify 2FA code.');
    } finally {
      setVerifying(false);
    }
  };

  const handleStartSetup = async () => {
    setError(null);
    setStatusMsg(null);
    setSettingUp(true);
    try {
      const res = await fetchWithCredentials('/api/auth/2fa/setup', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Could not initialize 2FA setup.');
        return;
      }
      setSetupSecret(data.secret);
      setOtpauthUrl(data.otpauthUrl);
    } catch {
      setError('Network error while starting 2FA setup.');
    } finally {
      setSettingUp(false);
    }
  };

  const handleEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    setEnabling(true);
    try {
      const res = await fetchWithCredentials('/api/auth/2fa/enable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: enableCode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Invalid verification code.');
        return;
      }
      setSetupSecret(null);
      setOtpauthUrl(null);
      setEnableCode('');
      setStatusMsg('Two-factor authentication is now enabled on your account.');
      await refreshAuth();
    } catch {
      setError('Network error while enabling 2FA.');
    } finally {
      setEnabling(false);
    }
  };

  const handleDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    setDisabling(true);
    try {
      const res = await fetchWithCredentials('/api/auth/2fa/disable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: disableCode.trim() || undefined,
          password: disablePassword || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Could not disable 2FA. Check your code or password.');
        return;
      }
      setDisableCode('');
      setDisablePassword('');
      setStatusMsg('Two-factor authentication has been disabled.');
      await refreshAuth();
    } catch {
      setError('Network error while disabling 2FA.');
    } finally {
      setDisabling(false);
    }
  };

  if (isLoading) {
    return (
      <SiteLayout>
        <div className="min-h-[calc(100vh-72px)] flex items-center justify-center p-6">
          <div className="w-8 h-8 border-2 border-zinc-900 dark:border-white border-t-transparent rounded-full animate-spin" />
        </div>
      </SiteLayout>
    );
  }

  const isVerifyLoginFlow = !isAuthenticated && (pending2FA || modeParam === 'verify');

  if (isVerifyLoginFlow) {
    return (
      <SiteLayout>
        <div className="min-h-[calc(100vh-72px)] flex items-center justify-center p-6">
          <div className="relative max-w-md w-full p-8 rounded-2xl bg-white/90 dark:bg-[#070709]/95 backdrop-blur-xl border border-black/[0.1] dark:border-white/[0.12] shadow-2xl">
            <div className="text-center mb-8">
              <div className="w-11 h-11 mx-auto rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-zinc-50 dark:bg-black flex items-center justify-center text-zinc-900 dark:text-white mb-4">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">
                Two-Factor Verification
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1.5">
                Enter the 6-digit code from your authenticator app to finish signing in.
              </p>
            </div>

            {error && (
              <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleVerifyLogin} className="space-y-5">
              <div>
                <label
                  htmlFor="totp-verify"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                >
                  Authenticator code
                </label>
                <input
                  id="totp-verify"
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  autoFocus
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full h-14 px-4 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-zinc-50 dark:bg-black text-center font-mono text-2xl tracking-[0.4em] text-zinc-950 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-600 outline-none transition-all focus:border-zinc-950 dark:focus:border-white/50 focus:ring-2 focus:ring-zinc-950/10 dark:focus:ring-white/15"
                />
              </div>

              <button
                type="submit"
                disabled={verifying || verifyCode.length !== 6}
                className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black font-semibold text-sm hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors disabled:opacity-50"
              >
                <span>{verifying ? 'Verifying...' : 'Verify & Sign In'}</span>
                {!verifying && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            <div className="mt-7 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Sign In</span>
              </Link>
            </div>
          </div>
        </div>
      </SiteLayout>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <SiteLayout>
        <div className="min-h-[calc(100vh-72px)] flex items-center justify-center p-6">
          <div className="max-w-md w-full p-8 rounded-2xl bg-white/90 dark:bg-[#070709]/95 backdrop-blur-xl border border-black/[0.1] dark:border-white/[0.12] shadow-2xl text-center">
            <div className="w-11 h-11 mx-auto rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-zinc-50 dark:bg-black flex items-center justify-center text-zinc-900 dark:text-white mb-4">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white mb-2">
              Two-Factor Authentication
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-6 leading-relaxed">
              Sign in to configure or manage two-factor authentication for your Brainary account.
            </p>
            <Link
              to="/login?redirect=/2fa"
              className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black font-semibold text-sm hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
            >
              <span>Sign In to Manage 2FA</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </SiteLayout>
    );
  }

  return (
    <SiteLayout>
      <div className="max-w-2xl mx-auto px-6 py-16 w-full">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-400 mb-2">
              Account Security
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
              Two-Factor Authentication
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1.5">
              Protect <span className="text-zinc-950 dark:text-zinc-100 font-medium">{user.email}</span> with an authenticator app such as Google Authenticator, Authy, or 1Password.
            </p>
          </div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#070709] text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:border-black/25 dark:hover:border-white/25 hover:text-zinc-950 dark:hover:text-white transition-colors shrink-0 self-start"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Dashboard</span>
          </Link>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {statusMsg && (
          <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{statusMsg}</span>
          </div>
        )}

        <div className="rounded-2xl border border-black/[0.1] dark:border-white/[0.12] bg-white/90 dark:bg-[#070709]/95 backdrop-blur-xl p-8 shadow-xl shadow-black/[0.04] dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-black/[0.08] dark:border-white/[0.1]">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                Current Status
              </p>
              <div className="mt-2">
                <span
                  className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${
                    user.totpEnabled
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                      : 'bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 border-black/[0.08] dark:border-white/[0.1]'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      user.totpEnabled ? 'bg-emerald-500' : 'bg-zinc-400 dark:bg-zinc-500'
                    }`}
                  />
                  {user.totpEnabled ? 'Enabled' : 'Not Enabled'}
                </span>
              </div>
            </div>

            {!user.totpEnabled && !setupSecret && (
              <button
                type="button"
                onClick={handleStartSetup}
                disabled={settingUp}
                className="h-10 px-5 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black font-semibold text-sm hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors disabled:opacity-50"
              >
                {settingUp ? 'Generating...' : 'Set Up 2FA'}
              </button>
            )}
          </div>

          {!user.totpEnabled && setupSecret && (
            <div className="pt-8 space-y-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 items-center">
                <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-white border border-black/10">
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt="2FA QR Code" className="w-48 h-48" />
                  ) : (
                    <div className="w-48 h-48 flex items-center justify-center text-sm text-zinc-500">
                      Generating QR...
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <h2 className="text-base font-semibold text-zinc-950 dark:text-white">1. Scan QR code</h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Open your authenticator app and scan this QR code, or enter the setup key manually:
                  </p>
                  <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-50 dark:bg-black p-4">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 mb-1.5">
                      Manual Setup Key
                    </p>
                    <code className="text-xs font-mono text-emerald-700 dark:text-emerald-300 break-all select-all">
                      {setupSecret}
                    </code>
                  </div>
                </div>
              </div>

              <form onSubmit={handleEnable} className="pt-6 border-t border-black/[0.08] dark:border-white/[0.1] space-y-5">
                <div>
                  <label
                    htmlFor="totp-enable"
                    className="block text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-2"
                  >
                    2. Enter 6-digit verification code
                  </label>
                  <input
                    id="totp-enable"
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    value={enableCode}
                    onChange={(e) => setEnableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className="w-full sm:max-w-xs h-11 px-4 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-zinc-50 dark:bg-black font-mono text-lg tracking-[0.35em] text-zinc-950 dark:text-white outline-none transition-all focus:border-zinc-950 dark:focus:border-white/50 focus:ring-2 focus:ring-zinc-950/10 dark:focus:ring-white/15"
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={enabling || enableCode.length !== 6}
                    className="h-11 px-6 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black font-semibold text-sm hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors disabled:opacity-50"
                  >
                    {enabling ? 'Verifying...' : 'Confirm & Enable 2FA'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSetupSecret(null);
                      setOtpauthUrl(null);
                      setEnableCode('');
                    }}
                    className="h-11 px-5 rounded-xl border border-black/[0.1] dark:border-white/[0.12] text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {user.totpEnabled && (
            <form onSubmit={handleDisable} className="pt-8 space-y-5">
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                To disable two-factor authentication, enter either a current 6-digit authenticator code or your account password.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="totp-disable-code"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                  >
                    6-digit code
                  </label>
                  <input
                    id="totp-disable-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={disableCode}
                    onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full h-11 px-4 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-zinc-50 dark:bg-black font-mono text-sm tracking-[0.25em] text-zinc-950 dark:text-white outline-none transition-all focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="totp-disable-password"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                  >
                    Or account password
                  </label>
                  <input
                    id="totp-disable-password"
                    type="password"
                    value={disablePassword}
                    onChange={(e) => setDisablePassword(e.target.value)}
                    placeholder="Your password"
                    className="w-full h-11 px-4 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-zinc-50 dark:bg-black text-sm text-zinc-950 dark:text-white outline-none transition-all focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={disabling || (!disableCode && !disablePassword)}
                className="h-11 px-6 rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-semibold text-sm hover:bg-rose-500/20 transition-colors disabled:opacity-50"
              >
                {disabling ? 'Disabling...' : 'Disable Two-Factor Authentication'}
              </button>
            </form>
          )}
        </div>
      </div>
    </SiteLayout>
  );
};

export default TwoFactorPage;
