import React, { useState, useEffect, useCallback } from 'react';
import { X, Shield, ExternalLink } from 'lucide-react';
import { fetchWithCredentials } from '../fetchUtil';
import { useAuth } from '../contexts/AuthContext';
import { PreviewContent } from './PanelPreview';

interface Credential {
  id: string;
  provider: string;
  label: string | null;
  username: string | null;
  isValid: boolean;
  extras: Record<string, string> | null;
  lastValidatedAt: string | null;
  createdAt: string;
}

interface ProviderInfo {
  id: string;
  name: string;
  icon: string;
  tokenLabel: string;
  tokenHelpUrl: string;
  hasExtras?: boolean;
  extrasLabel?: string;
  extrasPlaceholder?: string;
}

interface CredentialsPanelProps {
  onClose?: () => void;
  onPreviewContent?: (content: PreviewContent) => void;
}

const PROVIDERS: ProviderInfo[] = [
  {
    id: 'VERCEL',
    name: 'Vercel',
    icon: '▲',
    tokenLabel: 'Vercel API Token',
    tokenHelpUrl: 'https://vercel.com/account/tokens',
  },
  {
    id: 'NETLIFY',
    name: 'Netlify',
    icon: '◆',
    tokenLabel: 'Netlify Personal Access Token',
    tokenHelpUrl: 'https://app.netlify.com/user/applications#personal-access-tokens',
  },
  {
    id: 'RAILWAY',
    name: 'Railway',
    icon: '🚂',
    tokenLabel: 'Railway API Token',
    tokenHelpUrl: 'https://railway.app/account/tokens',
  },
  {
    id: 'CLOUDFLARE',
    name: 'Cloudflare Pages',
    icon: '☁️',
    tokenLabel: 'Cloudflare API Token',
    tokenHelpUrl: 'https://dash.cloudflare.com/profile/api-tokens',
    hasExtras: true,
    extrasLabel: 'Account ID',
    extrasPlaceholder: 'Found in Cloudflare dashboard URL',
  },
  {
    id: 'GITHUB',
    name: 'GitHub',
    icon: '🐙',
    tokenLabel: 'GitHub Personal Access Token',
    tokenHelpUrl: 'https://github.com/settings/tokens/new',
  },
];

const CredentialsPanel: React.FC<CredentialsPanelProps> = ({ onClose, onPreviewContent }) => {
  const { isAuthenticated, openAuthModal } = useAuth();
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [loading, setLoading] = useState(true);
  const [connectingProvider, setConnectingProvider] = useState<string | null>(null);
  const [tokenInput, setTokenInput] = useState('');
  const [extrasInput, setExtrasInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [validating, setValidating] = useState<string | null>(null);

  const fetchCredentials = useCallback(async () => {
    if (!isAuthenticated) {
      setCredentials([]);
      setLoading(false);
      return;
    }
    try {
      const res = await fetchWithCredentials('/api/credentials?sourceApp=canvas', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setCredentials(data.credentials || []);
      }
    } catch (err) {
      console.error('[Credentials] Fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchCredentials();
  }, [fetchCredentials]);

  const handleConnect = async (providerId: string) => {
    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }
    if (!tokenInput.trim()) {
      setError('Please enter your API token.');
      return;
    }

    setError(null);
    setSuccess(null);
    setValidating(providerId);

    try {
      const body: Record<string, any> = { provider: providerId, token: tokenInput, sourceApp: 'canvas' };
      if (extrasInput.trim()) {
        body.extras = { accountId: extrasInput.trim() };
      }

      const res = await fetchWithCredentials('/api/credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success) {
        setSuccess(data.message || `${providerId} connected!`);
        setTokenInput('');
        setExtrasInput('');
        setConnectingProvider(null);
        fetchCredentials();
        const providerInfo = PROVIDERS.find((p) => p.id === providerId);
        if (onPreviewContent && providerInfo) {
          onPreviewContent({
            type: 'html',
            title: 'CREDENTIALS_OVERVIEW',
            icon: '🔐',
            html: `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>*{box-sizing:border-box;margin:0;padding:0}body{background:#000;color:#f4f4f5;font-family:Inter,system-ui,sans-serif;padding:40px;display:flex;align-items:center;justify-content:center;min-height:100vh}.card{background:#070709;border:1px solid rgba(255,255,255,0.12);border-radius:16px;padding:32px;max-width:400px;width:100%;text-align:center}.icon{font-size:40px;margin-bottom:14px}.title{font-size:18px;font-weight:700;color:#34d399;margin-bottom:8px}.sub{font-size:13px;color:#a1a1aa}</style></head><body><div class="card"><div class="icon">${providerInfo.icon}</div><div class="title">${providerInfo.name} Connected</div><div class="sub">Your token was verified live and encrypted with AES-256-GCM in D1.</div></div></body></html>`,
          });
        }
      } else {
        setError(data.error || 'Failed to connect');
      }
    } catch (err: any) {
      setError(err.message || 'Connection failed');
    } finally {
      setValidating(null);
    }
  };

  const handleDisconnect = async (providerId: string) => {
    if (!confirm(`Disconnect ${providerId}?`)) return;
    try {
      const res = await fetchWithCredentials(`/api/credentials/${providerId}?sourceApp=canvas`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (res.ok) {
        setSuccess(`${providerId} disconnected`);
        fetchCredentials();
      }
    } catch (err: any) {
      setError(err.message || 'Failed to disconnect');
    }
  };

  const handleValidate = async (providerId: string) => {
    setValidating(providerId);
    try {
      const res = await fetchWithCredentials(`/api/credentials/${providerId}/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ sourceApp: 'canvas' }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.valid) {
        setSuccess(`${providerId} token is valid`);
      } else {
        setError(data.error || `${providerId} token is invalid. Please update it.`);
      }
      fetchCredentials();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setValidating(null);
    }
  };

  const getCredential = (providerId: string) => credentials.find((c) => c.provider === providerId);

  useEffect(() => {
    if (error || success) {
      const t = setTimeout(() => {
        setError(null);
        setSuccess(null);
      }, 4000);
      return () => clearTimeout(t);
    }
  }, [error, success]);

  return (
    <div className="h-full flex flex-col bg-white dark:bg-[#070709] font-sans">
      <div className="px-5 py-3.5 flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.09] shrink-0">
        <div>
          <h3 className="text-xs font-semibold text-zinc-950 dark:text-white tracking-tight">Deploy Credentials</h3>
          <p className="text-[11px] text-zinc-500 mt-0.5">AES-256-GCM encrypted in D1</p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {error && (
        <div className="mx-4 mt-3 p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-700 dark:text-rose-300 text-xs">
          {error}
        </div>
      )}
      {success && (
        <div className="mx-4 mt-3 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-700 dark:text-emerald-300 text-xs">
          {success}
        </div>
      )}

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-5 h-5 border-2 border-zinc-900 dark:border-white border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          PROVIDERS.map((provider) => {
            const cred = getCredential(provider.id);
            const isConnecting = connectingProvider === provider.id;

            return (
              <div
                key={provider.id}
                className={`p-4 rounded-xl border transition-all ${
                  cred?.isValid
                    ? 'bg-emerald-500/[0.05] border-emerald-500/25'
                    : cred && !cred.isValid
                      ? 'bg-rose-500/[0.05] border-rose-500/25'
                      : 'bg-zinc-50 dark:bg-black border-black/[0.08] dark:border-white/[0.09]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-zinc-950 text-white dark:bg-[#141418] border border-black/[0.08] dark:border-white/[0.1] flex items-center justify-center text-sm shrink-0">
                      {provider.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">{provider.name}</p>
                      {cred?.username && <p className="text-[11px] text-zinc-500 truncate">{cred.username}</p>}
                    </div>
                  </div>
                  {cred && (
                    <span
                      className={`px-2 py-0.5 text-[10px] font-semibold rounded-full shrink-0 ${
                        cred.isValid
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {cred.isValid ? 'Connected' : 'Invalid'}
                    </span>
                  )}
                </div>

                {cred && !isConnecting && (
                  <div className="flex gap-1.5 mt-3">
                    <button
                      onClick={() => handleValidate(provider.id)}
                      disabled={validating === provider.id}
                      className="flex-1 h-7 text-[11px] font-semibold bg-white dark:bg-[#121216] text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white border border-black/[0.09] dark:border-white/[0.1] rounded-lg transition-colors disabled:opacity-50"
                    >
                      {validating === provider.id ? 'Checking...' : 'Validate'}
                    </button>
                    <button
                      onClick={() => {
                        setConnectingProvider(provider.id);
                        setTokenInput('');
                        setExtrasInput('');
                      }}
                      className="flex-1 h-7 text-[11px] font-semibold bg-white dark:bg-[#121216] text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white border border-black/[0.09] dark:border-white/[0.1] rounded-lg transition-colors"
                    >
                      Update
                    </button>
                    <button
                      onClick={() => handleDisconnect(provider.id)}
                      className="flex-1 h-7 text-[11px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 border border-rose-500/25 rounded-lg transition-colors"
                    >
                      Remove
                    </button>
                  </div>
                )}

                {(!cred || isConnecting) && (
                  <div className="mt-3 space-y-2.5">
                    {!isConnecting && !cred && (
                      <button
                        onClick={() => {
                          if (!isAuthenticated) {
                            openAuthModal('login');
                            return;
                          }
                          setConnectingProvider(provider.id);
                          setTokenInput('');
                          setExtrasInput('');
                          setError(null);
                        }}
                        className="w-full h-8 text-xs font-semibold bg-zinc-950 text-white dark:bg-white dark:text-black rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
                      >
                        Connect {provider.name}
                      </button>
                    )}

                    {isConnecting && (
                      <>
                        <div>
                          <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider mb-1">
                            {provider.tokenLabel}
                          </label>
                          <input
                            type="password"
                            value={tokenInput}
                            onChange={(e) => setTokenInput(e.target.value)}
                            placeholder="Paste your API token..."
                            className="w-full h-9 px-3 text-xs bg-white dark:bg-[#0c0c0f] border border-black/[0.12] dark:border-white/[0.12] rounded-lg text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-zinc-950 dark:focus:border-white/40 outline-none"
                          />
                          <a
                            href={provider.tokenHelpUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 mt-1.5 text-[10px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white underline underline-offset-2"
                          >
                            <span>Get token</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        </div>

                        {provider.hasExtras && (
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider mb-1">
                              {provider.extrasLabel}
                            </label>
                            <input
                              type="text"
                              value={extrasInput}
                              onChange={(e) => setExtrasInput(e.target.value)}
                              placeholder={provider.extrasPlaceholder}
                              className="w-full h-9 px-3 text-xs bg-white dark:bg-[#0c0c0f] border border-black/[0.12] dark:border-white/[0.12] rounded-lg text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-zinc-950 dark:focus:border-white/40 outline-none"
                            />
                          </div>
                        )}

                        <div className="flex gap-2">
                          <button
                            onClick={() => handleConnect(provider.id)}
                            disabled={!tokenInput.trim() || validating === provider.id}
                            className="flex-1 h-8 text-xs font-semibold bg-zinc-950 text-white dark:bg-white dark:text-black rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-40 transition-colors"
                          >
                            {validating === provider.id ? 'Verifying...' : 'Verify & Save'}
                          </button>
                          <button
                            onClick={() => {
                              setConnectingProvider(null);
                              setTokenInput('');
                              setExtrasInput('');
                              setError(null);
                            }}
                            className="px-3 h-8 text-xs font-medium text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-[#141418] rounded-lg"
                          >
                            Cancel
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}

        <div className="p-3.5 bg-zinc-50 dark:bg-black border border-black/[0.08] dark:border-white/[0.09] rounded-xl flex items-start gap-2.5">
          <Shield className="w-4 h-4 text-zinc-600 dark:text-zinc-400 shrink-0 mt-0.5" />
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Tokens are validated live against the provider and encrypted server-side with AES-256-GCM before storage.
          </p>
        </div>
      </div>
    </div>
  );
};

export default CredentialsPanel;
