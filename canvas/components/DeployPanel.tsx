import React, { useState, useEffect, useCallback } from 'react';
import { PreviewContent } from './PanelPreview';
import {
  Rocket,
  Globe,
  ExternalLink,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  ChevronLeft,
  Settings,
  Link2,
  Shield,
  Clock,
  Eye,
  Trash2,
  RefreshCw,
  CheckCircle,
  XCircle,
  Key,
  HelpCircle,
  X,
  Zap,
} from 'lucide-react';
import {
  deployProject,
  DeployRequest,
  DeployResponse,
} from '@shared/api';
import { fetchWithCredentials } from '../fetchUtil';
import { useAuth } from '../contexts/AuthContext';

// ============================================================================
// CLOUD PROVIDER TYPES AND CONFIG
// ============================================================================

export type CloudProvider =
  | 'brainary'
  | 'vercel'
  | 'netlify'
  | 'railway'
  | 'render'
  | 'cloudflare';

interface ProviderConfig {
  id: CloudProvider;
  name: string;
  icon: string;
  color: string;
  category: 'builtin' | 'frontend' | 'fullstack' | 'cloud';
  description: string;
  features: string[];
}

const cloudProviders: ProviderConfig[] = [
  {
    id: 'brainary',
    name: 'Brainary Hosting',
    icon: '⚡',
    color: 'bg-zinc-900 dark:bg-white text-white dark:text-black',
    category: 'builtin',
    description: 'Instant edge hosting on brainary.io — zero config',
    features: ['Free Hosting', 'HTTPS', 'Instant URL', 'Live Views'],
  },
  {
    id: 'vercel',
    name: 'Vercel',
    icon: '▲',
    color: 'bg-black text-white border border-white/15',
    category: 'frontend',
    description: 'Best for React & Next.js apps',
    features: ['Edge Functions', 'Analytics', 'Preview URLs'],
  },
  {
    id: 'netlify',
    name: 'Netlify',
    icon: '◆',
    color: 'bg-teal-600 text-white',
    category: 'frontend',
    description: 'Static sites & serverless functions',
    features: ['Forms', 'Functions', 'Split Testing'],
  },
  {
    id: 'railway',
    name: 'Railway',
    icon: '🚂',
    color: 'bg-zinc-800 text-white',
    category: 'fullstack',
    description: 'Full-stack apps with databases',
    features: ['Databases', 'Environment Variables', 'Preview Environments'],
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare Pages',
    icon: '☁️',
    color: 'bg-amber-600 text-white',
    category: 'cloud',
    description: 'Fast global CDN deployment',
    features: ['Edge Network', 'Workers', 'Web Analytics'],
  },
  {
    id: 'render',
    name: 'Render',
    icon: '🚀',
    color: 'bg-emerald-600 text-white',
    category: 'fullstack',
    description: 'Modern cloud for web apps',
    features: ['Auto Deploy', 'Managed DB', 'Private Network'],
  },
];

// ============================================================================
// SERVER-SIDE CREDENTIAL TYPES
// ============================================================================

interface ServerCredential {
  id: string;
  provider: string;
  username: string | null;
  isValid: boolean;
  lastValidatedAt: string | null;
}

// Map cloudDeploy provider IDs → server credential provider IDs
const PROVIDER_MAP: Record<string, string> = {
  brainary: 'BRAINARY',
  vercel: 'VERCEL',
  netlify: 'NETLIFY',
  railway: 'RAILWAY',
  cloudflare: 'CLOUDFLARE',
  render: 'RENDER',
};
const REVERSE_PROVIDER_MAP: Record<string, CloudProvider> = Object.fromEntries(
  Object.entries(PROVIDER_MAP).map(([k, v]) => [v, k as CloudProvider])
);

// ============================================================================
// TYPES
// ============================================================================

export interface DeployedApp {
  id: string;
  slug: string;
  name: string;
  url: string;
  previewUrl?: string;
  customDomain?: string;
  status: 'ACTIVE' | 'PAUSED' | 'BUILDING' | 'FAILED';
  language: string;
  framework?: string;
  viewCount: number;
  lastDeployedAt?: string;
  createdAt: string;
  sslEnabled: boolean;
}

interface DeploymentResult {
  success: boolean;
  url?: string;
  previewUrl?: string;
  deploymentId?: string;
  error?: string;
  logs?: string[];
}

interface DeployPanelProps {
  code: string;
  language: string;
  appName: string;
  files?: Record<string, string>;
  projectSlug?: string | null;
  originalPrompt?: string;
  onDeploySuccess?: (app: DeployedApp) => void;
  onClose?: () => void;
  onPreviewContent?: (content: PreviewContent) => void;
}

type DeployTab = 'deploy' | 'history' | 'logs' | 'env' | 'tasks';

// ============================================================================
// DEPLOY PANEL COMPONENT
// ============================================================================

const DeployPanel: React.FC<DeployPanelProps> = ({
  code,
  language,
  appName,
  files,
  projectSlug,
  originalPrompt,
  onDeploySuccess,
  onClose,
  onPreviewContent,
}) => {
  const { isAuthenticated, openAuthModal } = useAuth();
  // Provider selection (default to Brainary Built-in Hosting for 1-click live URLs)
  const [selectedProvider, setSelectedProvider] = useState<CloudProvider | null>('brainary');
  const [taskRunning, setTaskRunning] = useState<string | null>(null);
  const [providerCategory, setProviderCategory] = useState<'all' | 'builtin' | 'frontend' | 'fullstack' | 'cloud'>('all');

  // Server-side credential status (replaces client-side tokens)
  const [serverCredentials, setServerCredentials] = useState<Record<string, ServerCredential>>({});
  const [loadingCredentials, setLoadingCredentials] = useState(true);

  // Deploy state
  const [activeTab, setActiveTab] = useState<DeployTab>('deploy');
  const [isDeploying, setIsDeploying] = useState(false);
  const [deployResult, setDeployResult] = useState<DeploymentResult | null>(null);
  const [deployLogs, setDeployLogs] = useState<string[]>([]);

  // Project settings
  const [projectName, setProjectName] = useState(appName?.toLowerCase().replace(/[^a-z0-9-]/g, '-') || 'my-project');
  const [buildCommand, setBuildCommand] = useState('npm run build');
  const [outputDir, setOutputDir] = useState('dist');
  const [branch, setBranch] = useState('main');
  const [installCommand, setInstallCommand] = useState('npm install');

  // Environment variables
  const [envVars, setEnvVars] = useState<{ key: string; value: string; isSecret: boolean }[]>([]);
  const [newEnvKey, setNewEnvKey] = useState('');
  const [newEnvValue, setNewEnvValue] = useState('');

  // My apps
  const [myApps, setMyApps] = useState<DeployedApp[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);

  // Clipboard
  const [copied, setCopied] = useState(false);

  // Fetch server-side credentials on mount
  const fetchCredentials = useCallback(async () => {
    try {
      const res = await fetchWithCredentials('/api/credentials?sourceApp=canvas', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        const credMap: Record<string, ServerCredential> = {};
        (data.credentials || []).forEach((c: ServerCredential) => {
          credMap[c.provider] = c;
        });
        setServerCredentials(credMap);
      }
    } catch (err) {
      console.error('[DeployPanel] Credential fetch error:', err);
    } finally {
      setLoadingCredentials(false);
    }
  }, []);

  const fetchMyApps = useCallback(async () => {
    if (!isAuthenticated) {
      setMyApps([]);
      return;
    }
    setLoadingApps(true);
    try {
      const res = await fetchWithCredentials('/api/hosting/my-apps?sourceApp=canvas', {
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        setMyApps(Array.isArray(data.apps) ? data.apps : []);
      }
    } catch (err) {
      console.error('[DeployPanel] Hosting history fetch error:', err);
    } finally {
      setLoadingApps(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchCredentials();
    fetchMyApps();
  }, [fetchCredentials, fetchMyApps]);

  const handleDeleteApp = async (slug: string) => {
    if (!confirm(`Unpublish and delete live site "${slug}"?`)) return;
    const res = await fetchWithCredentials(`/api/hosting/apps/${encodeURIComponent(slug)}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (res.ok) {
      setMyApps((prev) => prev.filter((a) => a.slug !== slug));
    }
  };

  const runDeployTask = async (taskId: 'build' | 'test' | 'lint') => {
    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }
    const deployFiles: Record<string, string> =
      files && Object.keys(files).length > 0
        ? files
        : code.trim()
          ? { [language === 'react' ? 'App.tsx' : 'index.html']: code }
          : {};

    if (Object.keys(deployFiles).length === 0) {
      addLog('❌ No workspace files to run task against.');
      setActiveTab('logs');
      return;
    }

    setTaskRunning(taskId);
    setActiveTab('logs');
    addLog(`⚡ Running task: ${taskId}...`);
    try {
      if (taskId === 'build') {
        const res = await fetchWithCredentials('/api/canvas/build', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ files: deployFiles, minify: true, analyzeBundle: true }),
        });
        const data = await res.json();
        (data.logs || []).forEach((l: any) => addLog(l.message));
      } else if (taskId === 'test') {
        const entryCode = deployFiles['index.html'] || deployFiles['App.tsx'] || Object.values(deployFiles)[0];
        const res = await fetchWithCredentials('/api/ai/generate-tests', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ code: entryCode.slice(0, 12000), language }),
        });
        const data = await res.json();
        if (res.ok && data.tests) {
          addLog(`✅ Generated test suite (${data.tests.length} chars) via ${data.provider}/${data.model}`);
          onPreviewContent?.({
            type: 'html',
            title: 'GENERATED_TESTS',
            icon: '🧪',
            html: `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>body{background:#09090b;color:#e4e4e7;font-family:monospace;padding:24px;white-space:pre-wrap;font-size:12px;line-height:1.6}</style></head><body>${data.tests.replace(/</g, '&lt;')}</body></html>`,
          });
        } else {
          addLog(`❌ ${data.error || 'Test generation failed'}`);
        }
      } else {
        const entryCode = deployFiles['index.html'] || deployFiles['App.tsx'] || Object.values(deployFiles)[0];
        const res = await fetchWithCredentials('/api/ai/analyze-refactoring', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ code: entryCode.slice(0, 12000) }),
        });
        const data = await res.json();
        if (res.ok) {
          const suggestions: string[] = Array.isArray(data.suggestions) ? data.suggestions : [];
          addLog(`✅ Code audit complete (${suggestions.length} suggestion(s))`);
          suggestions.forEach((s) => addLog(`• ${s}`));
        } else {
          addLog(`❌ ${data.error || 'Code audit failed'}`);
        }
      }
    } catch (err: any) {
      addLog(`❌ Task failed: ${err?.message}`);
    } finally {
      setTaskRunning(null);
    }
  };

  // Check if a cloud provider has a valid credential
  const hasCredential = (provider: CloudProvider): boolean => {
    if (provider === 'brainary') return true;
    const serverKey = PROVIDER_MAP[provider];
    return !!(serverKey && serverCredentials[serverKey]?.isValid);
  };

  const getCredentialUser = (provider: CloudProvider): string | null => {
    const serverKey = PROVIDER_MAP[provider];
    return serverKey ? serverCredentials[serverKey]?.username || null : null;
  };

  const addLog = (message: string) => {
    setDeployLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${message}`]);
  };

  const handleDeploy = async () => {
    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }
    if (!selectedProvider) return;
    if (!code.trim()) {
      setDeployResult({ success: false, error: 'No code to deploy' });
      return;
    }

    setIsDeploying(true);
    setDeployResult(null);
    setDeployLogs([]);
    setActiveTab('logs');

    const providerInfo = cloudProviders.find(p => p.id === selectedProvider);
    addLog(`🚀 Starting deployment to ${providerInfo?.name}...`);
    addLog(`📦 Project: ${projectName}`);
    addLog(`🔤 Language: ${language}`);
    onPreviewContent?.({
      type: 'html', title: 'DEPLOY_PROGRESS', icon: '🚀',
      html: '<!DOCTYPE html><html><head><meta charset="UTF-8"><style>*{box-sizing:border-box;margin:0;padding:0}body{background:#0a0a0a;color:#e5e7eb;font-family:system-ui;min-height:100vh;display:flex;align-items:center;justify-content:center}.card{text-align:center;max-width:400px;padding:32px}.spinner{width:48px;height:48px;border:3px solid #1f2937;border-top-color:#22c55e;border-radius:50%;animation:spin 1s linear infinite;margin:0 auto 20px}@keyframes spin{to{transform:rotate(360deg)}}.title{font-size:16px;font-weight:700;color:#22c55e;margin-bottom:8px}.sub{font-size:12px;color:#6b7280}.badge{background:#1f2937;border:1px solid #374151;border-radius:20px;padding:4px 16px;font-size:10px;color:#6b7280;font-weight:700;text-transform:uppercase;letter-spacing:.1em;margin-top:16px;display:inline-block}</style></head><body><div class="card"><div class="spinner"></div><div class="title">Deploying to ' + (providerInfo?.name || selectedProvider) + '...</div><div class="sub">Project: ' + projectName + '</div><div class="badge">🚀 In Progress</div></div></body></html>',
    });

    try {
      const envVarsObj = envVars.reduce((acc, { key, value }) => {
        acc[key] = value;
        return acc;
      }, {} as Record<string, string>);

      // For Brainary built-in hosting (real Cloudflare D1 edge hosting at /sites/<slug>/)
      if (selectedProvider === 'brainary') {
        const deployFiles: Record<string, string> = {};
        if (files && Object.keys(files).length > 0) {
          Object.entries(files).forEach(([path, content]) => {
            deployFiles[path.replace(/^\//, '')] = String(content ?? '');
          });
        } else if (code.trim()) {
          const isHtml = code.includes('<!DOCTYPE') || code.includes('<html');
          deployFiles[isHtml ? 'index.html' : 'App.tsx'] = code;
        }

        addLog(`📦 Packaging ${Object.keys(deployFiles).length} file(s) for Brainary Edge Hosting...`);

        const res = await fetchWithCredentials('/api/hosting/deploy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            name: projectName || appName || 'Brainary Site',
            slug: projectName || undefined,
            projectSlug: projectSlug || undefined,
            code,
            files: deployFiles,
            language,
            originalPrompt,
            envVars: envVarsObj,
            sourceApp: 'canvas',
          }),
        });

        const result = await res.json().catch(() => ({}));
        if (Array.isArray(result.logs)) result.logs.forEach((log: string) => addLog(log));

        if (res.ok && result.success && result.url) {
          addLog(`✅ Deployment successful!`);
          addLog(`🌐 Live URL: ${result.url}`);
          setDeployResult({ success: true, url: result.url, previewUrl: result.url, deploymentId: result.deploymentId });
          fetchMyApps();
          if (onPreviewContent) {
            onPreviewContent({ type: 'url', src: result.url, title: 'Live Hosted Site', icon: '🚀' });
          }
          if (onDeploySuccess) {
            onDeploySuccess(
              result.app || {
                id: result.deploymentId || Date.now().toString(),
                slug: result.slug || projectName,
                name: projectName,
                url: result.url,
                previewUrl: result.url,
                status: 'ACTIVE',
                language,
                viewCount: 0,
                createdAt: new Date().toISOString(),
                sslEnabled: true,
              }
            );
          }
        } else {
          const errMsg = result.error || `Deployment failed (HTTP ${res.status})`;
          addLog(`❌ Deployment failed: ${errMsg}`);
          setDeployResult({ success: false, error: errMsg });
        }
      } else {
        // Use server-side credentials for external providers
        const serverProviderKey = PROVIDER_MAP[selectedProvider];
        if (!serverProviderKey) {
          throw new Error(`Provider ${selectedProvider} not supported for server-side deploy`);
        }

        addLog('🔐 Using server-encrypted credentials...');

        // Build files map
        const deployFiles: Record<string, string> = {};
        if (files && Object.keys(files).length > 0) {
          Object.entries(files).forEach(([path, content]) => {
            deployFiles[path.replace(/^\//, '')] = String(content ?? '');
          });
        } else {
          const isHtml = code.includes('<!DOCTYPE') || code.includes('<html');
          const filename = isHtml ? 'index.html' : 'index.tsx';
          deployFiles[filename] = code;
          if (!isHtml) {
            deployFiles['package.json'] = JSON.stringify({
              name: projectName || 'canvas-app',
              version: '1.0.0',
              private: true,
              scripts: { dev: 'vite', build: 'vite build', preview: 'vite preview' },
              dependencies: { react: '^18.2.0', 'react-dom': '^18.2.0' },
              devDependencies: {
                '@types/react': '^18.2.0', '@types/react-dom': '^18.2.0',
                '@vitejs/plugin-react': '^4.0.0', typescript: '^5.0.0', vite: '^5.0.0',
              },
            }, null, 2);
            deployFiles['vite.config.ts'] = `import { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\nexport default defineConfig({ plugins: [react()] });`;
            deployFiles['index.html'] = `<!DOCTYPE html>\n<html lang="en">\n<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${projectName}</title></head>\n<body><div id="root"></div><script type="module" src="/index.tsx"></script></body>\n</html>`;
          }
        }

        addLog(`📦 Preparing ${Object.keys(deployFiles).length} files...`);

        const res = await fetchWithCredentials('/api/credentials/deploy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            provider: serverProviderKey,
            projectName,
            files: deployFiles,
            buildCommand,
            outputDir,
            envVars: envVarsObj,
            sourceApp: 'canvas',
          }),
        });

        const data = await res.json();

        if (data.success) {
          addLog('✅ Deployment successful!');
          if (data.url) addLog(`🌐 URL: ${data.url}`);
          if (data.message) addLog(`💬 ${data.message}`);
          setDeployResult({ success: true, url: data.url, deploymentId: data.deploymentId, logs: deployLogs });
          if (onPreviewContent && data.url) {
            onPreviewContent({ type: 'url', src: data.url, title: 'Deployed App', icon: '🚀' });
          }
          if (onDeploySuccess && data.url) {
            onDeploySuccess({
              id: data.deploymentId || Date.now().toString(),
              slug: projectName,
              name: projectName,
              url: data.url,
              status: 'ACTIVE',
              language,
              viewCount: 0,
              createdAt: new Date().toISOString(),
              sslEnabled: true,
            });
          }
        } else {
          addLog(`❌ Deployment failed: ${data.error}`);
          setDeployResult({ success: false, error: data.error });
        }
      }
    } catch (error: any) {
      addLog(`❌ Error: ${error.message}`);
      setDeployResult({ success: false, error: error.message });
    } finally {
      setIsDeploying(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const addEnvVar = () => {
    if (newEnvKey.trim()) {
      setEnvVars(prev => [...prev, { key: newEnvKey, value: newEnvValue, isSecret: false }]);
      setNewEnvKey('');
      setNewEnvValue('');
    }
  };

  const removeEnvVar = (index: number) => {
    setEnvVars(prev => prev.filter((_, i) => i !== index));
  };

  const filteredProviders = providerCategory === 'all'
    ? cloudProviders
    : cloudProviders.filter(p => p.category === providerCategory);

  const provider = selectedProvider ? cloudProviders.find(p => p.id === selectedProvider) : null;

  // ============================================================================
  // PROVIDER SELECTION VIEW
  // ============================================================================
  if (!selectedProvider) {
    return (
      <div className="h-full flex flex-col bg-white dark:bg-black text-zinc-900 dark:text-zinc-100">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/80 dark:bg-[#070709] flex items-center justify-between">
          <div>
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-white flex items-center gap-2 tracking-wide">
              <Rocket className="w-3.5 h-3.5 text-zinc-700 dark:text-zinc-300" />
              Deploy Your App
            </h2>
            <p className="text-[11px] mt-0.5 text-zinc-500 dark:text-zinc-400">
              Choose a hosting provider
            </p>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.05] dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/[0.08] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Category Filter */}
        <div className="px-4 py-2.5 border-b border-black/[0.08] dark:border-white/[0.09] bg-white dark:bg-black">
          <div className="flex gap-1.5 flex-wrap">
            {(['all', 'builtin', 'frontend', 'fullstack', 'cloud'] as const).map(cat => (
              <button
                key={cat}
                onClick={() => setProviderCategory(cat)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-all ${providerCategory === cat
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-black shadow-sm'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900 dark:bg-[#0c0c0f] dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white border border-black/[0.06] dark:border-white/[0.08]'
                  }`}
              >
                {cat === 'all' ? 'All' : cat === 'builtin' ? 'Built-in' : cat.charAt(0).toUpperCase() + cat.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Provider Grid */}
        <div className="flex-1 overflow-auto p-4 custom-scrollbar">
          <div className="grid grid-cols-1 gap-2.5">
            {filteredProviders.map(p => (
              <button
                key={p.id}
                onClick={() => {
                  setSelectedProvider(p.id);
                  setActiveTab('deploy');
                }}
                className={`flex items-start gap-3.5 p-3.5 rounded-xl border transition-all text-left group ${p.id === 'brainary'
                  ? 'bg-zinc-50 border-zinc-900/20 hover:border-zinc-900/40 dark:bg-[#0a0a0d] dark:border-white/20 dark:hover:border-white/40'
                  : 'bg-white border-black/[0.08] hover:border-black/20 hover:bg-zinc-50/70 dark:bg-[#070709] dark:border-white/[0.09] dark:hover:border-white/25 dark:hover:bg-[#0c0c0f]'
                  }`}
              >
                {/* Icon */}
                <div className={`w-10 h-10 ${p.color} flex items-center justify-center text-base font-bold rounded-xl shadow-sm flex-shrink-0`}>
                  {p.icon}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-semibold text-zinc-900 dark:text-white transition-colors">
                      {p.name}
                    </h3>
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-md ${p.category === 'builtin'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25'
                      : 'bg-zinc-100 text-zinc-600 dark:bg-white/[0.06] dark:text-zinc-400'
                      }`}>
                      {p.category === 'builtin' ? 'FREE' : p.category}
                    </span>
                    {hasCredential(p.id) && p.id !== 'brainary' && (
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">{p.description}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {p.features.slice(0, 3).map(feature => (
                      <span key={feature} className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-600 dark:bg-white/[0.05] dark:text-zinc-400">
                        {feature}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Arrow */}
                <div className="text-zinc-400 group-hover:text-zinc-900 dark:text-zinc-600 dark:group-hover:text-white transition-colors text-xs mt-1">
                  →
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // PROVIDER DEPLOY VIEW
  // ============================================================================
  return (
    <div className="h-full flex flex-col bg-white dark:bg-black text-zinc-900 dark:text-zinc-100">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/80 dark:bg-[#070709]">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setSelectedProvider(null)}
            className="flex items-center gap-1.5 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors text-xs font-medium"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            All providers
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.05] dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/[0.08] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-3 mt-3">
          <div className={`w-9 h-9 ${provider?.color} flex items-center justify-center text-base font-bold rounded-xl shadow-sm`}>
            {provider?.icon}
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-white truncate">{provider?.name}</h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">{provider?.description}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 px-3 py-2 border-b border-black/[0.08] dark:border-white/[0.09] bg-white dark:bg-black overflow-x-auto">
        {([
          { id: 'deploy', icon: Rocket, label: 'Deploy' },
          { id: 'history', icon: Clock, label: 'Sites' },
          { id: 'logs', icon: Eye, label: 'Logs' },
          { id: 'env', icon: Key, label: 'Env' },
          { id: 'tasks', icon: Zap, label: 'Tasks' },
        ] as const).map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-lg whitespace-nowrap transition-all ${activeTab === tab.id
              ? 'bg-zinc-900 text-white dark:bg-white dark:text-black shadow-sm'
              : 'text-zinc-600 hover:text-zinc-900 hover:bg-black/[0.04] dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/[0.06]'
              }`}
          >
            <tab.icon className="w-3 h-3" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4 custom-scrollbar">
        {/* Deploy Tab */}
        {activeTab === 'deploy' && (
          <div className="space-y-4">
            {/* Credential Status (for external providers) */}
            {provider && provider.id !== 'brainary' && (
              <div className={`p-3.5 rounded-xl border ${hasCredential(selectedProvider)
                ? 'border-emerald-500/30 bg-emerald-500/[0.06]'
                : 'border-amber-500/30 bg-amber-500/[0.06]'
                }`}>
                {hasCredential(selectedProvider) ? (
                  <div className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        Connected{getCredentialUser(selectedProvider) ? ` as ${getCredentialUser(selectedProvider)}` : ''}
                      </p>
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Token encrypted on server · Ready to deploy
                      </p>
                    </div>
                    <button
                      onClick={() => fetchCredentials()}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.05] dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/[0.08] transition-colors"
                      title="Refresh status"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                        No token configured for {provider.name}
                      </p>
                    </div>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                      Open the Credentials panel in the sidebar to securely save your {provider.name} token.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Project Settings */}
            <div className="p-4 rounded-xl border border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/70 dark:bg-[#070709]">
              <h3 className="text-xs font-semibold text-zinc-900 dark:text-white mb-3">Project Settings</h3>

              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">Project Slug / Name</label>
                  <input
                    type="text"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                    maxLength={64}
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-black border border-black/[0.12] dark:border-white/[0.12] text-zinc-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-white/25 transition-all"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">Branch</label>
                    <select
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-black border border-black/[0.12] dark:border-white/[0.12] text-zinc-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-white/25"
                    >
                      <option value="main">main</option>
                      <option value="master">master</option>
                      <option value="develop">develop</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">Output Dir</label>
                    <input
                      type="text"
                      value={outputDir}
                      onChange={(e) => setOutputDir(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-black border border-black/[0.12] dark:border-white/[0.12] text-zinc-800 dark:text-zinc-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-white/25"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">Build Command</label>
                  <input
                    type="text"
                    value={buildCommand}
                    onChange={(e) => setBuildCommand(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-black border border-black/[0.12] dark:border-white/[0.12] text-zinc-800 dark:text-zinc-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-white/25"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">Install Command</label>
                  <input
                    type="text"
                    value={installCommand}
                    onChange={(e) => setInstallCommand(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-black border border-black/[0.12] dark:border-white/[0.12] text-zinc-800 dark:text-zinc-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-white/25"
                  />
                </div>
              </div>
            </div>

            {/* Deploy Result */}
            {deployResult && (
              <div className={`p-3.5 rounded-xl border ${deployResult.success
                ? 'border-emerald-500/30 bg-emerald-500/[0.06]'
                : 'border-rose-500/30 bg-rose-500/[0.06]'
                }`}>
                {deployResult.success ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                      <CheckCircle className="w-4 h-4" />
                      <span className="text-xs font-semibold">Deployment Successful</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={deployResult.url}
                        readOnly
                        className="flex-1 px-3 py-1.5 rounded-lg bg-white dark:bg-black border border-emerald-500/30 text-zinc-900 dark:text-white text-xs font-mono"
                      />
                      <button
                        onClick={() => copyToClipboard(deployResult.url!)}
                        className="p-2 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/25 transition-colors"
                        title="Copy URL"
                      >
                        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <a
                        href={deployResult.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/25 transition-colors"
                        title="Open live URL"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2 text-rose-700 dark:text-rose-400">
                    <XCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <span className="text-xs">{deployResult.error}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Logs Tab */}
        {activeTab === 'logs' && (
          <div className="h-full">
            <div className="bg-zinc-50 dark:bg-[#070709] rounded-xl border border-black/[0.08] dark:border-white/[0.09] p-3.5 h-full overflow-auto font-mono text-[11px] custom-scrollbar">
              {deployLogs.length === 0 ? (
                <p className="text-zinc-500 dark:text-zinc-500">No deployment logs yet. Start a deployment to see live output.</p>
              ) : (
                <div className="space-y-1.5">
                  {deployLogs.map((log, index) => (
                    <div key={index} className={`${log.includes('❌') ? 'text-rose-600 dark:text-rose-400' :
                      log.includes('✅') ? 'text-emerald-700 dark:text-emerald-400' :
                        log.includes('🌐') ? 'text-sky-700 dark:text-sky-400' :
                          'text-zinc-700 dark:text-zinc-300'
                      }`}>
                      {log}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Environment Variables Tab */}
        {activeTab === 'env' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/70 dark:bg-[#070709]">
              <h3 className="text-xs font-semibold text-zinc-900 dark:text-white mb-3">Environment Variables</h3>

              {/* Add new env var */}
              <div className="flex gap-2 mb-4">
                <input
                  type="text"
                  value={newEnvKey}
                  onChange={(e) => setNewEnvKey(e.target.value.toUpperCase())}
                  placeholder="KEY"
                  className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-white dark:bg-black border border-black/[0.12] dark:border-white/[0.12] text-zinc-900 dark:text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-white/25"
                />
                <input
                  type="text"
                  value={newEnvValue}
                  onChange={(e) => setNewEnvValue(e.target.value)}
                  placeholder="value"
                  className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-white dark:bg-black border border-black/[0.12] dark:border-white/[0.12] text-zinc-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-white/25"
                />
                <button
                  onClick={addEnvVar}
                  disabled={!newEnvKey.trim()}
                  className="px-3 py-2 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Add
                </button>
              </div>

              {/* Env vars list */}
              {envVars.length === 0 ? (
                <p className="text-xs text-zinc-500 dark:text-zinc-500">No environment variables added yet.</p>
              ) : (
                <div className="space-y-2">
                  {envVars.map((env, index) => (
                    <div key={index} className="flex items-center gap-2 p-2.5 rounded-lg bg-white dark:bg-black border border-black/[0.08] dark:border-white/[0.09]">
                      <span className="text-zinc-900 dark:text-white text-xs font-mono font-semibold">{env.key}</span>
                      <span className="text-zinc-400">=</span>
                      <span className="flex-1 text-zinc-600 dark:text-zinc-400 text-xs font-mono truncate">
                        {env.isSecret ? '••••••••' : env.value}
                      </span>
                      <button
                        onClick={() => removeEnvVar(index)}
                        className="p-1 rounded-md text-zinc-400 hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* History Tab — Real D1 Hosted Sites */}
        {activeTab === 'history' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Live Deployed Sites ({myApps.length})
              </span>
              <button
                onClick={fetchMyApps}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.05] dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/[0.08] transition-colors"
                title="Refresh"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            {loadingApps ? (
              <div className="py-10 flex justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-zinc-500 dark:text-zinc-400" />
              </div>
            ) : myApps.length === 0 ? (
              <div className="p-4 rounded-xl border border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/70 dark:bg-[#070709]">
                <p className="text-xs text-zinc-500 dark:text-zinc-400 text-center py-6">
                  No live sites deployed yet. Click Deploy to publish your project to a live brainary.io URL.
                </p>
              </div>
            ) : (
              myApps.map((app) => (
                <div
                  key={app.id || app.slug}
                  className="p-3.5 rounded-xl border border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/70 dark:bg-[#070709] space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-white truncate">{app.name}</p>
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-500 font-mono truncate">{app.slug}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 shrink-0">
                      LIVE · {app.viewCount || 0} views
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={app.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 text-[11px] font-mono text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white hover:underline truncate"
                    >
                      {app.url}
                    </a>
                    <button
                      onClick={() => copyToClipboard(app.url)}
                      className="p-1.5 rounded-lg bg-white dark:bg-black border border-black/[0.08] dark:border-white/[0.09] text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors"
                      title="Copy URL"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <a
                      href={app.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg bg-white dark:bg-black border border-black/[0.08] dark:border-white/[0.09] text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 transition-colors"
                      title="Open live site"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      onClick={() => handleDeleteApp(app.slug)}
                      className="p-1.5 rounded-lg bg-white dark:bg-black border border-black/[0.08] dark:border-white/[0.09] text-zinc-500 hover:bg-rose-500/15 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 transition-colors"
                      title="Delete deployment"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tasks Tab — Real Backend Tasks */}
        {activeTab === 'tasks' && (
          <div className="space-y-2.5">
            {[
              { id: 'build' as const, label: 'Validate & Minify Build', command: 'POST /api/canvas/build', icon: '🔨' },
              { id: 'test' as const, label: 'Generate Unit Tests (AI)', command: 'POST /api/ai/generate-tests', icon: '🧪' },
              { id: 'lint' as const, label: 'Run Code Audit (AI)', command: 'POST /api/ai/analyze-refactoring', icon: '📋' },
            ].map((task) => (
              <button
                key={task.id}
                disabled={taskRunning !== null}
                onClick={() => runDeployTask(task.id)}
                className="w-full flex items-center gap-3 p-3.5 rounded-xl border border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/70 dark:bg-[#070709] hover:border-black/20 dark:hover:border-white/25 disabled:opacity-50 transition-all text-left group"
              >
                <span className="text-lg">{task.icon}</span>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-semibold text-zinc-900 dark:text-white transition-colors">
                    {taskRunning === task.id ? `Running ${task.label}...` : task.label}
                  </h4>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-500 font-mono truncate">{task.command}</p>
                </div>
                {taskRunning === task.id ? (
                  <Loader2 className="w-4 h-4 animate-spin text-zinc-500 dark:text-zinc-400" />
                ) : (
                  <Zap className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-900 dark:text-zinc-500 dark:group-hover:text-white transition-colors" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Deploy Button */}
      {activeTab === 'deploy' && (
        <div className="p-4 border-t border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/80 dark:bg-[#070709]">
          <button
            onClick={handleDeploy}
            disabled={isDeploying || !hasCredential(selectedProvider)}
            className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs transition-all shadow-sm ${isDeploying || !hasCredential(selectedProvider)
              ? 'bg-zinc-200 text-zinc-500 dark:bg-white/[0.08] dark:text-zinc-500 cursor-not-allowed'
              : 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200'
              }`}
          >
            {isDeploying ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Deploying...
              </>
            ) : (
              <>
                <Rocket className="w-4 h-4" />
                Deploy to {provider?.name}
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};

export default DeployPanel;
