import React, { useState, useEffect } from 'react';
import { BarChart3, Zap, Sparkles, LogOut, X, Rocket, Pencil, MessageSquare, Layers, Globe, Cpu } from 'lucide-react';
import { fetchWithCredentials } from '../fetchUtil';
import { useAuth } from '../contexts/AuthContext';

interface UsageRecord {
  id: string;
  type: 'generation' | 'edit' | 'api_call' | 'chat';
  model: string;
  provider: string;
  credits: number;
  timestamp: number;
  description: string;
}

interface DashboardProps {
  isDarkMode: boolean;
  onClose: () => void;
}

const PROVIDER_COLORS: Record<string, { label: string; color: string }> = {
  openai: { label: 'OpenAI', color: '#10b981' },
  gemini: { label: 'Gemini', color: '#0ea5e9' },
  mistral: { label: 'Mistral', color: '#8b5cf6' },
  xai: { label: 'xAI', color: '#f97316' },
};

const TYPE_COLORS: Record<string, string> = {
  generation: '#0ea5e9',
  edit: '#8b5cf6',
  chat: '#10b981',
  api_call: '#f59e0b',
};

type DashboardTab = 'overview' | 'usage' | 'subscription';

const TABS: { id: DashboardTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'usage', label: 'Usage', icon: Zap },
  { id: 'subscription', label: 'Plan', icon: Sparkles },
];

const Dashboard: React.FC<DashboardProps> = ({ onClose }) => {
  const { user, isAuthenticated, isLoading: authLoading, openAuthModal, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [usageHistory, setUsageHistory] = useState<UsageRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (isAuthenticated) {
      fetchUsage();
    } else if (!authLoading) {
      setIsLoading(false);
    }
  }, [isAuthenticated, authLoading]);

  const fetchUsage = async () => {
    setIsLoading(true);
    try {
      const res = await fetchWithCredentials('/api/billing/usage');
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.usage) setUsageHistory(data.usage);
      }
    } catch { /* noop */ }
    setIsLoading(false);
  };

  const totalRequests = usageHistory.length;
  const todayRequests = usageHistory.filter(u => Date.now() - u.timestamp < 86400000).length;
  const weekRequests = usageHistory.filter(u => Date.now() - u.timestamp < 7 * 86400000).length;
  const generationCount = usageHistory.filter(u => u.type === 'generation').length;
  const editCount = usageHistory.filter(u => u.type === 'edit').length;
  const chatCount = usageHistory.filter(u => u.type === 'chat').length;
  const apiCallCount = usageHistory.filter(u => u.type === 'api_call').length;
  const pct = (v: number, t: number) => (t > 0 ? (v / t) * 100 : 0);

  const providerCounts = usageHistory.reduce<Record<string, number>>((acc, u) => {
    const key = (u.provider || 'unknown').toLowerCase();
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const providerBreakdown = (Object.entries(providerCounts) as Array<[string, number]>)
    .map(([provider, requests]) => ({
      provider,
      requests,
      ...(PROVIDER_COLORS[provider] || { label: provider, color: '#71717a' }),
    }))
    .sort((a, b) => b.requests - a.requests);

  const modelCounts = usageHistory.reduce<Record<string, { requests: number; provider: string }>>((acc, u) => {
    if (!acc[u.model]) acc[u.model] = { requests: 0, provider: u.provider };
    acc[u.model].requests++;
    return acc;
  }, {});
  const modelBreakdown = (Object.entries(modelCounts) as Array<[string, { requests: number; provider: string }]>)
    .map(([model, data]) => ({
      model,
      provider: data.provider,
      requests: data.requests,
      color: PROVIDER_COLORS[(data.provider || '').toLowerCase()]?.color || '#71717a',
    }))
    .sort((a, b) => b.requests - a.requests);

  const renderTypeIcon = (type: string) => {
    if (type === 'generation') return <Rocket className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />;
    if (type === 'edit') return <Pencil className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />;
    if (type === 'chat') return <MessageSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />;
    return <Zap className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />;
  };

  const fmtTime = (ts: number) => {
    const h = Math.floor((Date.now() - ts) / 3600000);
    const d = Math.floor((Date.now() - ts) / 86400000);
    if (h < 1) return 'Just now';
    if (h < 24) return `${h}h ago`;
    if (d < 7) return `${d}d ago`;
    return new Date(ts).toLocaleDateString();
  };

  if (isLoading || authLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-white dark:bg-black">
        <div className="w-8 h-8 border-2 border-zinc-900 dark:border-white border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs text-zinc-500">Loading account...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-white dark:bg-black p-6 text-center">
        <div className="w-12 h-12 rounded-2xl bg-zinc-900 text-white dark:bg-white dark:text-black flex items-center justify-center mb-4 shadow-sm">
          <BarChart3 className="w-5 h-5" />
        </div>
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-white mb-1.5">Brainary Account</h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-6 max-w-xs leading-relaxed">
          Sign in to sync projects, track AI usage, and deploy sites to brainary.io.
        </p>
        <div className="flex flex-col gap-2 w-full max-w-[210px]">
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="w-full py-2.5 text-xs font-semibold rounded-xl bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('register')}
            className="w-full py-2.5 text-xs font-semibold rounded-xl border border-black/[0.12] dark:border-white/[0.14] text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.06] transition-colors"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden bg-white dark:bg-black text-zinc-900 dark:text-zinc-100">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/80 dark:bg-[#070709] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-zinc-900 text-white dark:bg-white dark:text-black flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-zinc-900 dark:text-white">Account & Usage</h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              {user?.email || 'Brainary Studio'}
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.05] dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/[0.08] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="border-b border-black/[0.08] dark:border-white/[0.09] shrink-0 px-3 py-2 bg-white dark:bg-black">
        <div className="flex gap-1">
          {TABS.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg whitespace-nowrap transition-all text-xs font-medium ${activeTab === tab.id
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-black shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900 hover:bg-black/[0.04] dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/[0.06]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto custom-scrollbar min-h-0">
        <div className="p-4 space-y-4 pb-8">
          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <>
              <div className="p-4 rounded-xl border border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/70 dark:bg-[#070709]">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Workspace Plan</span>
                  <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/25">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase">Active</span>
                  </div>
                </div>
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-3xl font-bold text-zinc-900 dark:text-white">{totalRequests}</span>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">total requests</span>
                </div>
                <p className="text-[11px] text-zinc-500">Included with your Brainary plan</p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { label: 'Today', value: todayRequests },
                  { label: 'This Week', value: weekRequests },
                  { label: 'Generations', value: generationCount },
                  { label: 'AI Chats', value: chatCount + apiCallCount },
                ].map(s => (
                  <div key={s.label} className="p-3 rounded-xl border border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/70 dark:bg-[#070709]">
                    <div className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">{s.label}</div>
                    <div className="text-lg font-bold text-zinc-900 dark:text-white">{s.value}</div>
                  </div>
                ))}
              </div>

              {usageHistory.length > 0 ? (
                <div>
                  <h4 className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-2">Recent Activity</h4>
                  <div className="space-y-2">
                    {usageHistory.slice(0, 5).map(r => (
                      <div key={r.id} className="p-3 rounded-xl border border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/70 dark:bg-[#070709] flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-white dark:bg-black border border-black/[0.08] dark:border-white/[0.09] flex items-center justify-center shrink-0">
                          {renderTypeIcon(r.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-medium text-zinc-900 dark:text-white truncate">{r.description}</div>
                          <div className="text-[10px] text-zinc-500 font-mono">{r.model} · {fmtTime(r.timestamp)}</div>
                        </div>
                        <span className="text-[9px] px-1.5 py-0.5 rounded-md font-semibold uppercase" style={{
                          color: TYPE_COLORS[r.type] || '#71717a',
                          backgroundColor: (TYPE_COLORS[r.type] || '#71717a') + '1a',
                        }}>{r.type.replace('_', ' ')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-6 rounded-xl border border-dashed border-black/[0.1] dark:border-white/[0.1] text-center">
                  <p className="text-xs text-zinc-500">No activity yet — start building in the Studio!</p>
                </div>
              )}
            </>
          )}

          {/* USAGE TAB */}
          {activeTab === 'usage' && (
            <>
              <div>
                <h4 className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-2">By Type</h4>
                <div className="space-y-2">
                  {[
                    { type: 'generation', label: 'Generations', count: generationCount },
                    { type: 'edit', label: 'Edits', count: editCount },
                    { type: 'chat', label: 'Chats', count: chatCount },
                    { type: 'api_call', label: 'API Calls', count: apiCallCount },
                  ].filter(t => t.count > 0).map(t => (
                    <div key={t.type} className="p-3 rounded-xl border border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/70 dark:bg-[#070709]">
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          {renderTypeIcon(t.type)}
                          <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">{t.label}</span>
                        </div>
                        <span className="text-xs font-semibold text-zinc-900 dark:text-white">{t.count}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{ width: `${pct(t.count, totalRequests)}%`, backgroundColor: TYPE_COLORS[t.type] }} />
                      </div>
                      <div className="text-[10px] mt-1 text-zinc-500">{pct(t.count, totalRequests).toFixed(0)}% of total</div>
                    </div>
                  ))}
                  {totalRequests === 0 && (
                    <div className="p-4 text-center text-zinc-500 text-xs">No usage data yet</div>
                  )}
                </div>
              </div>

              {providerBreakdown.length > 0 && (
                <div>
                  <h4 className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-2">By Provider</h4>
                  <div className="space-y-2">
                    {providerBreakdown.map(p => (
                      <div key={p.provider} className="p-3 rounded-xl border border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/70 dark:bg-[#070709]">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 capitalize">{p.label}</span>
                          <span className="text-[11px] text-zinc-500 font-mono">{p.requests} ({pct(p.requests, totalRequests).toFixed(0)}%)</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                          <div className="h-full rounded-full transition-all" style={{ width: `${pct(p.requests, totalRequests)}%`, backgroundColor: p.color }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {modelBreakdown.length > 0 && (
                <div>
                  <h4 className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-2">By Model</h4>
                  <div className="space-y-2">
                    {modelBreakdown.slice(0, 6).map(m => (
                      <div key={m.model} className="p-3 rounded-xl border border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/70 dark:bg-[#070709]">
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: m.color }} />
                            <span className="text-xs font-mono text-zinc-800 dark:text-zinc-200 truncate">{m.model}</span>
                          </div>
                          <span className="text-[11px] text-zinc-500 font-mono shrink-0">{m.requests}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                          <div className="h-full rounded-full transition-all" style={{ width: `${pct(m.requests, totalRequests)}%`, backgroundColor: m.color }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* SUBSCRIPTION TAB */}
          {activeTab === 'subscription' && (
            <>
              <div className="p-4 rounded-xl border border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/70 dark:bg-[#070709]">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-zinc-900 dark:text-white" />
                    <span className="text-xs font-semibold text-zinc-900 dark:text-white">Brainary Studio</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-2 py-0.5 bg-emerald-500/15 border border-emerald-500/25 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase">Active</span>
                  </div>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Included with your Brainary plan</p>
                <div className="grid grid-cols-3 gap-2 mt-3">
                  {[{ l: 'Models', v: '7+' }, { l: 'Builds', v: '∞' }, { l: 'Projects', v: '∞' }].map(c => (
                    <div key={c.l} className="p-2.5 rounded-lg text-center bg-white dark:bg-black border border-black/[0.08] dark:border-white/[0.09]">
                      <div className="text-base font-bold text-zinc-900 dark:text-white">{c.v}</div>
                      <div className="text-[9px] text-zinc-500 uppercase tracking-wider">{c.l}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-2">Included Capabilities</h4>
                <div className="space-y-1.5">
                  {[
                    { icon: Rocket, text: 'Multi-File AI App Generation' },
                    { icon: Pencil, text: 'In-Place Iterative Edits' },
                    { icon: Layers, text: 'Live Sandpack & HTML Preview' },
                    { icon: Globe, text: 'One-Click Edge Hosting on brainary.io' },
                    { icon: Cpu, text: 'Gemini, Mistral, xAI & OpenAI Models' },
                  ].map(f => {
                    const Icon = f.icon;
                    return (
                      <div key={f.text} className="flex items-center gap-2.5 p-2.5 rounded-lg bg-zinc-50/70 dark:bg-[#070709] border border-black/[0.06] dark:border-white/[0.07]">
                        <Icon className="w-3.5 h-3.5 text-zinc-700 dark:text-zinc-300 shrink-0" />
                        <span className="text-xs text-zinc-700 dark:text-zinc-300">{f.text}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => logout()}
                className="w-full flex items-center gap-3 p-3 rounded-xl border border-rose-500/25 hover:border-rose-500/50 bg-rose-500/[0.06] hover:bg-rose-500/10 transition-all text-left"
              >
                <LogOut className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-rose-700 dark:text-rose-400">Sign Out</div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">End your session on brainary.io</div>
                </div>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
