import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { useAuth } from '../contexts/AuthContext';
import { fetchWithCredentials } from '../fetchUtil';
import SiteLayout from '../components/SiteLayout';

export const TwoFactorPage: React.FC = () => {
  const { user, isAuthenticated, isLoading, pending2FA, verify2FA, refreshAuth } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/app';
  const modeParam = searchParams.get('mode');

  // Login verification state
  const [verifyCode, setVerifyCode] = useState('');
  const [verifying, setVerifying] = useState(false);

  // Setup / Enable state
  const [setupSecret, setSetupSecret] = useState<string | null>(null);
  const [otpauthUrl, setOtpauthUrl] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [enableCode, setEnableCode] = useState('');
  const [settingUp, setSettingUp] = useState(false);
  const [enabling, setEnabling] = useState(false);

  // Disable state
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
      color: { dark: '#0f172a', light: '#ffffff' },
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
        <div className="flex-1 flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </SiteLayout>
    );
  }

  const isVerifyLoginFlow = !isAuthenticated && (pending2FA || modeParam === 'verify');

  // Case 1: Completing Login with 2FA code
  if (isVerifyLoginFlow) {
    return (
      <SiteLayout>
        <div className="flex-1 flex items-center justify-center px-4 py-16">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0e0e13] p-7 sm:p-8 shadow-2xl">
            <div className="text-center mb-6">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-2xl mb-3">
                🛡️
              </div>
              <h1 className="text-2xl font-bold text-white">Two-Factor Verification</h1>
              <p className="text-xs text-slate-400 mt-1">
                Enter the 6-digit code from your authenticator app to finish signing in.
              </p>
            </div>

            {error && (
              <div className="mb-5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={handleVerifyLogin} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Authenticator Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  autoFocus
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full rounded-xl border border-slate-800 bg-black/60 px-4 py-3 text-center font-mono text-2xl tracking-[0.4em] text-white placeholder-slate-600 outline-none focus:border-cyan-500/60"
                />
              </div>

              <button
                type="submit"
                disabled={verifying || verifyCode.length !== 6}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-black font-bold text-sm hover:from-cyan-400 hover:to-emerald-400 transition-all disabled:opacity-50"
              >
                {verifying ? 'Verifying...' : 'Verify & Sign In'}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-slate-400">
              <Link to="/login" className="text-cyan-400 hover:text-cyan-300">
                ← Back to Sign In
              </Link>
            </p>
          </div>
        </div>
      </SiteLayout>
    );
  }

  // Case 2: Unauthenticated without pending 2FA
  if (!isAuthenticated || !user) {
    return (
      <SiteLayout>
        <div className="flex-1 flex items-center justify-center px-4 py-16">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0e0e13] p-8 text-center">
            <div className="text-3xl mb-3">🛡️</div>
            <h1 className="text-xl font-bold text-white mb-2">Two-Factor Authentication</h1>
            <p className="text-xs text-slate-400 mb-6">
              Sign in to configure or manage two-factor authentication for your Brainary account.
            </p>
            <Link
              to="/login?redirect=/2fa"
              className="inline-block w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-black font-bold text-sm"
            >
              Sign In to Manage 2FA
            </Link>
          </div>
        </div>
      </SiteLayout>
    );
  }

  // Case 3: Authenticated user configuring or disabling 2FA
  return (
    <SiteLayout>
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 w-full">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Two-Factor Authentication (2FA)</h1>
            <p className="text-xs text-slate-400 mt-1">
              Protect <span className="text-slate-200">{user.email}</span> with an authenticator app (Google Authenticator, Authy, 1Password).
            </p>
          </div>
          <Link
            to="/dashboard"
            className="px-3.5 py-2 rounded-lg border border-slate-800 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-white transition-colors shrink-0"
          >
            ← Dashboard
          </Link>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-300">
            {error}
          </div>
        )}
        {statusMsg && (
          <div className="mb-5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
            {statusMsg}
          </div>
        )}

        <div className="rounded-2xl border border-slate-800 bg-[#0e0e13] p-6 sm:p-7">
          <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-800">
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
                Current Status
              </p>
              <div className="mt-1 flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                    user.totpEnabled
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      user.totpEnabled ? 'bg-emerald-400' : 'bg-slate-500'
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
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-black font-bold text-xs hover:from-cyan-400 hover:to-emerald-400 transition-all disabled:opacity-50"
              >
                {settingUp ? 'Generating...' : 'Set Up 2FA'}
              </button>
            )}
          </div>

          {/* Setup Flow */}
          {!user.totpEnabled && setupSecret && (
            <div className="pt-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
                <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-white">
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt="2FA QR Code" className="w-48 h-48" />
                  ) : (
                    <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-500">
                      Generating QR...
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <h2 className="text-sm font-bold text-white">1. Scan QR Code</h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Open your authenticator app and scan this QR code, or enter the setup key manually:
                  </p>
                  <div className="rounded-xl border border-slate-800 bg-black/70 p-3">
                    <p className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">
                      Manual Setup Key
                    </p>
                    <code className="text-xs font-mono text-cyan-300 break-all select-all">
                      {setupSecret}
                    </code>
                  </div>
                </div>
              </div>

              <form onSubmit={handleEnable} className="pt-4 border-t border-slate-800 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-white mb-1.5">
                    2. Enter 6-Digit Verification Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    value={enableCode}
                    onChange={(e) => setEnableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className="w-full sm:max-w-xs rounded-xl border border-slate-800 bg-black/60 px-4 py-2.5 font-mono text-lg tracking-[0.35em] text-white outline-none focus:border-cyan-500/60"
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={enabling || enableCode.length !== 6}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-black font-bold text-xs disabled:opacity-50"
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
                    className="px-4 py-2.5 rounded-xl border border-slate-800 text-xs text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Disable Flow */}
          {user.totpEnabled && (
            <form onSubmit={handleDisable} className="pt-6 space-y-4">
              <p className="text-xs text-slate-400 leading-relaxed">
                To disable two-factor authentication, enter either a current 6-digit authenticator code or your account password.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    6-Digit Authenticator Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={disableCode}
                    onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full rounded-xl border border-slate-800 bg-black/60 px-3.5 py-2.5 font-mono text-sm tracking-[0.25em] text-white outline-none focus:border-red-500/60"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Or Account Password
                  </label>
                  <input
                    type="password"
                    value={disablePassword}
                    onChange={(e) => setDisablePassword(e.target.value)}
                    placeholder="Your password"
                    className="w-full rounded-xl border border-slate-800 bg-black/60 px-3.5 py-2.5 text-sm text-white outline-none focus:border-red-500/60"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={disabling || (!disableCode && !disablePassword)}
                className="px-5 py-2.5 rounded-xl border border-red-500/40 bg-red-500/10 text-red-300 font-bold text-xs hover:bg-red-500/20 transition-all disabled:opacity-50"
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
