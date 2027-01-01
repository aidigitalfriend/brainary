import React, { useState } from 'react';
import { X, Play, RotateCcw } from 'lucide-react';
import { fetchWithCredentials } from '../fetchUtil';
import { PreviewContent } from './PanelPreview';

interface BuildLog {
  timestamp: string;
  type: 'info' | 'error' | 'success' | 'warning';
  message: string;
}

interface BuildFileStat {
  path: string;
  rawBytes: number;
  outputBytes: number;
  type: string;
}

interface BuildStats {
  fileCount: number;
  htmlPages: string[];
  totalBytes: number;
  outputBytes: number;
  savingsBytes: number;
  savingsPercent: number;
  errorCount: number;
  warningCount: number;
  files: BuildFileStat[];
}

interface BuildPanelProps {
  files?: Record<string, string>;
  onClose?: () => void;
  onPreviewContent?: (content: PreviewContent) => void;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const BuildPanel: React.FC<BuildPanelProps> = ({ files = {}, onClose, onPreviewContent }) => {
  const [status, setStatus] = useState<'idle' | 'building' | 'success' | 'failed'>('idle');
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState<BuildLog[]>([]);
  const [stats, setStats] = useState<BuildStats | null>(null);
  const [minify, setMinify] = useState(true);
  const [sourceMaps, setSourceMaps] = useState(true);
  const [analyzeBundle, setAnalyzeBundle] = useState(true);

  const pushPreview = (
    currentLogs: BuildLog[],
    currentStatus: string,
    currentProgress: number,
    currentStats: BuildStats | null
  ) => {
    if (!onPreviewContent) return;
    const statusColor =
      currentStatus === 'success'
        ? '#10b981'
        : currentStatus === 'failed'
          ? '#f43f5e'
          : currentStatus === 'building'
            ? '#f59e0b'
            : '#71717a';

    const filesTable = currentStats?.files?.length
      ? `<div class="section-title">Bundle Breakdown (${currentStats.fileCount} files · ${(currentStats.outputBytes / 1024).toFixed(2)} KB)</div>
         <table class="tbl"><thead><tr><th>File</th><th>Raw</th><th>Built</th></tr></thead><tbody>
         ${currentStats.files
           .map(
             (f) =>
               `<tr><td>${escapeHtml(f.path)}</td><td>${(f.rawBytes / 1024).toFixed(2)} KB</td><td>${(f.outputBytes / 1024).toFixed(2)} KB</td></tr>`
           )
           .join('')}
         </tbody></table>`
      : '';

    const html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{background:#000000;color:#e4e4e7;font-family:'JetBrains Mono',monospace;padding:24px}
.header{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px}
h2{font-size:13px;font-weight:700;color:#ffffff;text-transform:uppercase;letter-spacing:.08em}
.badge{font-size:10px;font-weight:700;padding:3px 10px;border-radius:20px;color:${statusColor};border:1px solid ${statusColor}40;background:${statusColor}15}
.pw{height:5px;background:#18181b;border-radius:4px;overflow:hidden;margin:0 0 16px}
.pb{height:100%;width:${currentProgress}%;background:${statusColor};border-radius:4px;transition:width .2s}
.log-box{background:#070709;border:1px solid rgba(255,255,255,0.1);border-radius:12px;padding:16px;margin-bottom:16px}
.line{font-size:11px;line-height:1.75}
.s{color:#34d399}.e{color:#fb7185}.w{color:#fbbf24}.i{color:#a1a1aa}.ts{color:#52525b}
.section-title{font-size:11px;font-weight:700;color:#a1a1aa;text-transform:uppercase;letter-spacing:.08em;margin:16px 0 8px}
.tbl{width:100%;border-collapse:collapse;background:#070709;border:1px solid rgba(255,255,255,0.1);border-radius:12px;overflow:hidden;font-size:11px}
.tbl th,.tbl td{padding:9px 12px;text-align:left;border-bottom:1px solid rgba(255,255,255,0.06)}
.tbl th{color:#71717a;font-weight:600;text-transform:uppercase;font-size:10px}
</style>
</head><body>
<div class="header"><h2>Build &amp; Validation Report</h2><span class="badge">${currentStatus.toUpperCase()}${currentProgress > 0 ? ' · ' + currentProgress + '%' : ''}</span></div>
${currentProgress > 0 ? '<div class="pw"><div class="pb"></div></div>' : ''}
<div class="log-box">
${
  currentLogs.length === 0
    ? '<div class="line i">Click Run Build to validate and bundle your workspace files.</div>'
    : currentLogs
        .map((l) => {
          const cls = l.type === 'success' ? 's' : l.type === 'error' ? 'e' : l.type === 'warning' ? 'w' : 'i';
          const icon = l.type === 'success' ? '✓' : l.type === 'error' ? '✕' : l.type === 'warning' ? '!' : '·';
          return `<div class="line ${cls}"><span class="ts">[${l.timestamp}]</span> ${icon} ${escapeHtml(l.message)}</div>`;
        })
        .join('')
}
</div>
${filesTable}
</body></html>`;
    onPreviewContent({ type: 'html', title: 'BUILD_OUTPUT', icon: '🔨', html });
  };

  const startBuild = async () => {
    const fileCount = Object.keys(files).length;
    const now = () => new Date().toLocaleTimeString();

    if (fileCount === 0) {
      const errLogs: BuildLog[] = [
        { timestamp: now(), type: 'error', message: 'No workspace files found. Generate or open a project first.' },
      ];
      setStatus('failed');
      setProgress(0);
      setLogs(errLogs);
      setStats(null);
      pushPreview(errLogs, 'failed', 0, null);
      return;
    }

    setStatus('building');
    setProgress(25);
    setStats(null);
    const startLogs: BuildLog[] = [
      { timestamp: now(), type: 'info', message: `Submitting ${fileCount} workspace file(s) to Brainary Edge Builder...` },
    ];
    setLogs(startLogs);
    pushPreview(startLogs, 'building', 25, null);

    try {
      const res = await fetchWithCredentials('/api/canvas/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ files, minify, sourceMaps, analyzeBundle }),
      });

      const data = await res.json().catch(() => ({}));
      const serverLogs: BuildLog[] = Array.isArray(data.logs)
        ? data.logs.map((l: any) => ({
            timestamp: now(),
            type: l.type || 'info',
            message: String(l.message || ''),
          }))
        : [
            {
              timestamp: now(),
              type: res.ok && data.success ? 'success' : 'error',
              message: data.error || (res.ok ? 'Build completed.' : `Build failed (HTTP ${res.status}).`),
            },
          ];

      const mergedLogs = [...startLogs, ...serverLogs];
      const nextStatus = res.ok && data.success ? 'success' : 'failed';
      const nextStats: BuildStats | null = data.stats || null;

      setLogs(mergedLogs);
      setStats(nextStats);
      setProgress(100);
      setStatus(nextStatus);
      pushPreview(mergedLogs, nextStatus, 100, nextStats);
    } catch (err: any) {
      const errLogs: BuildLog[] = [
        ...startLogs,
        { timestamp: now(), type: 'error', message: `Network error: ${err?.message || 'Build request failed'}` },
      ];
      setLogs(errLogs);
      setProgress(100);
      setStatus('failed');
      pushPreview(errLogs, 'failed', 100, null);
    }
  };

  const getLogColor = (type: BuildLog['type']) => {
    switch (type) {
      case 'error':
        return 'text-rose-600 dark:text-rose-400';
      case 'success':
        return 'text-emerald-700 dark:text-emerald-400';
      case 'warning':
        return 'text-amber-700 dark:text-amber-400';
      default:
        return 'text-zinc-600 dark:text-zinc-400';
    }
  };

  const workspaceCount = Object.keys(files).length;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-white dark:bg-[#070709] font-sans">
      <div className="px-5 py-3.5 border-b border-black/[0.08] dark:border-white/[0.09] flex items-center justify-between shrink-0">
        <div>
          <h3 className="text-xs font-semibold text-zinc-950 dark:text-white tracking-tight">Build &amp; Validation</h3>
          <p className="text-[11px] text-zinc-500 mt-0.5">{workspaceCount} workspace file(s) ready</p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
        <div className="p-4 bg-zinc-50 dark:bg-black border border-black/[0.08] dark:border-white/[0.1] rounded-xl">
          <div className="flex justify-between items-center mb-2.5">
            <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">Status</p>
            <span
              className={`text-[10px] font-semibold uppercase tracking-wider ${
                status === 'building'
                  ? 'text-amber-600 dark:text-amber-400'
                  : status === 'success'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : status === 'failed'
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-zinc-500'
              }`}
            >
              {status}
            </span>
          </div>
          <div className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-900 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 rounded-full ${
                status === 'success'
                  ? 'bg-emerald-500'
                  : status === 'failed'
                    ? 'bg-rose-500'
                    : 'bg-zinc-950 dark:bg-white'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
          {stats && (
            <div className="grid grid-cols-3 gap-2 mt-3.5 pt-3.5 border-t border-black/[0.07] dark:border-white/[0.08] text-center">
              <div>
                <p className="text-[10px] text-zinc-500">Files</p>
                <p className="text-xs font-semibold text-zinc-950 dark:text-white mt-0.5">{stats.fileCount}</p>
              </div>
              <div>
                <p className="text-[10px] text-zinc-500">Built Size</p>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                  {(stats.outputBytes / 1024).toFixed(1)} KB
                </p>
              </div>
              <div>
                <p className="text-[10px] text-zinc-500">Warnings</p>
                <p className={`text-xs font-semibold mt-0.5 ${stats.warningCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-500'}`}>
                  {stats.warningCount}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={startBuild}
            disabled={status === 'building'}
            className="h-10 inline-flex items-center justify-center gap-1.5 bg-zinc-950 text-white dark:bg-white dark:text-black hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-50 text-xs font-semibold rounded-xl transition-colors shadow-sm"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{status === 'building' ? 'Building...' : 'Run Build'}</span>
          </button>
          <button
            onClick={() => {
              setLogs([]);
              setStats(null);
              setProgress(0);
              setStatus('idle');
              if (onPreviewContent) onPreviewContent({ type: 'empty' });
            }}
            className="h-10 inline-flex items-center justify-center gap-1.5 bg-zinc-100 dark:bg-[#121216] border border-black/[0.08] dark:border-white/[0.1] text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white text-xs font-semibold rounded-xl transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>

        <div className="p-4 bg-zinc-50 dark:bg-black border border-black/[0.08] dark:border-white/[0.1] rounded-xl">
          <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-3">Build Options</p>
          <div className="space-y-3">
            {[
              { label: 'Minify HTML / CSS / JS', checked: minify, toggle: () => setMinify((v) => !v) },
              { label: 'Validate Links & Syntax', checked: sourceMaps, toggle: () => setSourceMaps((v) => !v) },
              { label: 'Bundle Size Analysis', checked: analyzeBundle, toggle: () => setAnalyzeBundle((v) => !v) },
            ].map((opt) => (
              <div key={opt.label} className="flex items-center justify-between">
                <span className="text-xs text-zinc-700 dark:text-zinc-300">{opt.label}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={opt.checked}
                  onClick={opt.toggle}
                  className={`w-9 h-5 rounded-full transition-colors flex items-center p-0.5 ${
                    opt.checked ? 'bg-zinc-950 dark:bg-white' : 'bg-zinc-300 dark:bg-zinc-800'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full transition-transform ${
                      opt.checked
                        ? 'translate-x-4 bg-white dark:bg-black'
                        : 'translate-x-0 bg-white dark:bg-zinc-400'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 bg-zinc-50 dark:bg-black border border-black/[0.08] dark:border-white/[0.1] rounded-xl">
          <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-2.5">Build Logs</p>
          <div className="bg-white dark:bg-[#070709] border border-black/[0.07] dark:border-white/[0.08] rounded-lg p-3 min-h-[96px] max-h-[190px] overflow-auto font-mono custom-scrollbar">
            {logs.length === 0 ? (
              <p className="text-[11px] text-zinc-500">Click Run Build to validate your workspace files.</p>
            ) : (
              <div className="space-y-1">
                {logs.map((log, i) => (
                  <div key={i} className={`text-[10px] leading-relaxed ${getLogColor(log.type)}`}>
                    <span className="text-zinc-400 dark:text-zinc-600">[{log.timestamp}]</span> {log.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BuildPanel;
