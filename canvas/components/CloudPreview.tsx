// Cloud Preview Component - AWS ECS Sandbox-based Preview
// Provides real server execution with npm build and dev server support

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { sandboxService, SandboxSession, SandboxFile, OutputCallback } from '../services/sandboxService';
import { ConsoleLine } from '../types';

interface ProjectFile {
  name: string;
  type: 'file' | 'folder';
  language?: string;
  content?: string;
  children?: ProjectFile[];
}

interface CloudPreviewProps {
  projectFiles?: ProjectFile[];
  onConsoleMessage?: (line: ConsoleLine) => void;
  onDeployComplete?: (url: string) => void;
}

// Flatten project files tree to flat array
const flattenProjectFiles = (files: ProjectFile[], basePath = ''): SandboxFile[] => {
  const result: SandboxFile[] = [];

  const process = (items: ProjectFile[], path: string) => {
    for (const item of items) {
      const itemPath = path ? `${path}/${item.name}` : item.name;
      if (item.type === 'folder' && item.children) {
        process(item.children, itemPath);
      } else if (item.type === 'file' && item.content !== undefined) {
        result.push({ path: itemPath, content: item.content });
      }
    }
  };

  process(files, basePath);
  return result;
};

type Status = 'idle' | 'starting' | 'syncing' | 'installing' | 'building' | 'running' | 'error' | 'deploying';

const CloudPreview: React.FC<CloudPreviewProps> = ({
  projectFiles,
  onConsoleMessage,
  onDeployComplete,
}) => {
  const [status, setStatus] = useState<Status>('idle');
  const [session, setSession] = useState<SandboxSession | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [consoleOutput, setConsoleOutput] = useState<ConsoleLine[]>([]);
  const [showConsole, setShowConsole] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deployedUrl, setDeployedUrl] = useState<string | null>(null);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const lastFilesHash = useRef<string>('');

  // Add console line helper
  const addConsole = useCallback((type: ConsoleLine['type'], text: string) => {
    const line: ConsoleLine = { type, text, timestamp: Date.now() };
    setConsoleOutput(prev => [...prev.slice(-500), line]);
    onConsoleMessage?.(line);
  }, [onConsoleMessage]);

  // Subscribe to sandbox output
  useEffect(() => {
    const unsubscribe = sandboxService.onOutput((type, data) => {
      addConsole(type === 'stderr' ? 'error' : type === 'system' ? 'info' : 'log', data);
    });
    return unsubscribe;
  }, [addConsole]);

  // Start sandbox session
  const startSession = async () => {
    setStatus('starting');
    setError(null);
    addConsole('info', '⏳ Starting cloud sandbox...');

    try {
      const newSession = await sandboxService.startSession();
      setSession(newSession);
      addConsole('info', `📦 Session ${newSession.sessionId} created, waiting for container...`);

      // Wait for container to be ready
      const readySession = await sandboxService.waitForReady();
      setSession(readySession);
      addConsole('info', '✅ Container ready!');

      // If we have project files, sync them
      if (projectFiles && projectFiles.length > 0) {
        await syncFiles();
      } else {
        setStatus('running');
      }
    } catch (err: any) {
      setError(err.message);
      setStatus('error');
      addConsole('error', `❌ Failed to start: ${err.message}`);
    }
  };

  // Sync project files to sandbox
  const syncFiles = async () => {
    if (!session || !projectFiles) return;

    setStatus('syncing');
    addConsole('info', '📁 Syncing project files...');

    try {
      const files = flattenProjectFiles(projectFiles);
      await sandboxService.initProject(files);
      addConsole('info', `✅ Synced ${files.length} files`);

      // Update hash
      lastFilesHash.current = JSON.stringify(files.map(f => f.path + f.content.length));

      // Install dependencies
      await installDeps();
    } catch (err: any) {
      setError(err.message);
      setStatus('error');
      addConsole('error', `❌ Sync failed: ${err.message}`);
    }
  };

  // Install npm dependencies
  const installDeps = async () => {
    setStatus('installing');
    addConsole('info', '📦 Installing dependencies...');

    try {
      const result = await sandboxService.installPackages();
      if (result.exitCode !== 0) {
        throw new Error(result.stderr || 'npm install failed');
      }
      addConsole('info', '✅ Dependencies installed');

      // Start dev server
      await startDevServer();
    } catch (err: any) {
      setError(err.message);
      setStatus('error');
      addConsole('error', `❌ Install failed: ${err.message}`);
    }
  };

  // Start development server
  const startDevServer = async () => {
    setStatus('building');
    addConsole('info', '🚀 Starting dev server...');

    try {
      const result = await sandboxService.startDevServer();
      if (result.started) {
        setPreviewUrl(result.url);
        setStatus('running');
        addConsole('info', `✅ Dev server running at ${result.url}`);
      } else {
        throw new Error('Dev server failed to start');
      }
    } catch (err: any) {
      setError(err.message);
      setStatus('error');
      addConsole('error', `❌ Dev server failed: ${err.message}`);
    }
  };

  // Stop session
  const stopSession = async () => {
    addConsole('info', '⏹️ Stopping sandbox...');
    await sandboxService.stopSession();
    setSession(null);
    setPreviewUrl(null);
    setStatus('idle');
    addConsole('info', '✅ Sandbox stopped');
  };

  // Deploy to static hosting
  const deployProject = async () => {
    if (!session) return;

    setStatus('deploying');
    addConsole('info', '🚀 Deploying to production...');

    try {
      // First build
      const buildResult = await sandboxService.build();
      if (!buildResult.success) {
        throw new Error('Build failed');
      }
      addConsole('info', '✅ Build complete');

      // Deploy
      const deployResult = await sandboxService.deploy();
      setDeployedUrl(deployResult.url);
      setStatus('running');
      addConsole('info', `🎉 Deployed to ${deployResult.url}`);
      onDeployComplete?.(deployResult.url);
    } catch (err: any) {
      setError(err.message);
      setStatus('running'); // Go back to running, not error
      addConsole('error', `❌ Deploy failed: ${err.message}`);
    }
  };

  // Refresh iframe
  const refreshPreview = () => {
    if (iframeRef.current && previewUrl) {
      iframeRef.current.src = previewUrl;
    }
  };

  // Re-sync files if project files change significantly
  useEffect(() => {
    if (!session || status !== 'running' || !projectFiles) return;

    const files = flattenProjectFiles(projectFiles);
    const newHash = JSON.stringify(files.map(f => f.path + f.content.length));

    if (newHash !== lastFilesHash.current) {
      // Files changed - sync them
      syncFiles();
    }
  }, [projectFiles, session, status]);

  // Render idle state
  if (status === 'idle') {
    return (
      <div className="flex flex-col items-center justify-center h-full text-zinc-600 dark:text-zinc-400 bg-zinc-50/70 dark:bg-[#070709] border border-dashed border-black/[0.12] dark:border-white/[0.12] rounded-2xl m-4">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-14 w-14 mb-4 opacity-50 text-zinc-500 dark:text-zinc-400"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01" />
        </svg>
        <p className="text-xs font-semibold text-zinc-900 dark:text-white uppercase tracking-[0.14em] mb-2">Cloud Sandbox</p>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-6 max-w-xs text-center leading-relaxed">
          Run your project in a real cloud container with npm, build tools, and full backend support.
        </p>
        <button
          onClick={startSession}
          className="px-5 py-2.5 bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 shadow-sm"
        >
          Start Cloud Sandbox
        </button>
      </div>
    );
  }

  // Render loading/starting state
  if (status === 'starting' || status === 'syncing' || status === 'installing' || status === 'building') {
    const messages: Record<Status, string> = {
      starting: 'Starting cloud container...',
      syncing: 'Syncing project files...',
      installing: 'Installing npm packages...',
      building: 'Starting dev server...',
      idle: '',
      running: '',
      error: '',
      deploying: '',
    };

    return (
      <div className="flex flex-col items-center justify-center h-full text-zinc-600 dark:text-zinc-400 bg-white dark:bg-black">
        <div className="animate-spin rounded-full h-10 w-10 border-2 border-zinc-900 dark:border-white border-t-transparent mb-4"></div>
        <p className="text-xs font-semibold text-zinc-900 dark:text-white uppercase tracking-widest">{messages[status]}</p>
        <div className="mt-6 max-w-md w-full px-8">
          <div className="bg-zinc-50 dark:bg-[#070709] rounded-xl border border-black/[0.08] dark:border-white/[0.09] p-3 max-h-40 overflow-y-auto font-mono text-[11px]">
            {consoleOutput.slice(-10).map((line, i) => (
              <div key={i} className={`${line.type === 'error' ? 'text-rose-600 dark:text-rose-400' :
                line.type === 'info' ? 'text-sky-700 dark:text-sky-400' : 'text-zinc-600 dark:text-zinc-400'
                }`}>
                {line.text}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Render error state
  if (status === 'error') {
    return (
      <div className="flex flex-col items-center justify-center h-full text-zinc-600 dark:text-zinc-400 bg-white dark:bg-black p-6">
        <div className="text-3xl mb-3">❌</div>
        <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-widest mb-2">Sandbox Error</p>
        <p className="text-xs text-rose-700/80 dark:text-rose-400/80 mb-6 max-w-sm text-center">{error}</p>
        <div className="flex gap-2.5">
          <button
            onClick={startSession}
            className="px-4 py-2 bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 rounded-xl font-semibold transition-all text-xs"
          >
            Try Again
          </button>
          <button
            onClick={() => setStatus('idle')}
            className="px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] dark:text-zinc-200 rounded-xl font-semibold transition-all text-xs"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  // Render running state with preview
  return (
    <div className="w-full h-full bg-white dark:bg-black flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-zinc-50/90 dark:bg-[#070709] border-b border-black/[0.08] dark:border-white/[0.09] flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-rose-500/80"></div>
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500/80"></div>
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80"></div>
          </div>
          <span className="text-[11px] text-zinc-700 dark:text-zinc-300 font-semibold font-mono">
            Cloud Sandbox
          </span>
          {status === 'running' && (
            <span className="flex items-center gap-1.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Running
            </span>
          )}
          {status === 'deploying' && (
            <span className="flex items-center gap-1 text-[10px] text-amber-700 dark:text-amber-400">
              Deploying...
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={refreshPreview}
            className="px-2 py-1 text-[11px] rounded-lg bg-white dark:bg-black border border-black/[0.08] dark:border-white/[0.1] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-all"
            title="Refresh Preview"
          >
            Refresh
          </button>
          <button
            onClick={() => setShowConsole(!showConsole)}
            className={`px-2.5 py-1 text-[11px] rounded-lg font-medium transition-all ${showConsole ? 'bg-zinc-900 text-white dark:bg-white dark:text-black' : 'bg-white dark:bg-black border border-black/[0.08] dark:border-white/[0.1] text-zinc-600 dark:text-zinc-400'
              }`}
          >
            Console
          </button>
          <button
            onClick={deployProject}
            disabled={status === 'deploying'}
            className="px-3 py-1 text-[11px] rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-all font-semibold disabled:opacity-50"
          >
            Deploy
          </button>
          <button
            onClick={stopSession}
            className="px-2.5 py-1 text-[11px] rounded-lg bg-rose-600/90 hover:bg-rose-500 text-white transition-all font-medium"
            title="Stop Sandbox"
          >
            Stop
          </button>
        </div>
      </div>

      {/* Deployed URL Banner */}
      {deployedUrl && (
        <div className="px-4 py-2 bg-emerald-500/[0.08] border-b border-emerald-500/25 flex items-center justify-between">
          <span className="text-xs text-emerald-700 dark:text-emerald-400">
            Deployed: <a href={deployedUrl} target="_blank" rel="noopener noreferrer" className="underline hover:opacity-80">{deployedUrl}</a>
          </span>
          <button
            onClick={() => navigator.clipboard.writeText(deployedUrl)}
            className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            Copy
          </button>
        </div>
      )}

      {/* Preview/Console Split */}
      <div className="flex-1 flex" style={{ minHeight: 0 }}>
        {/* Preview iframe */}
        <div className={`${showConsole ? 'w-2/3' : 'w-full'} h-full bg-white`}>
          {previewUrl ? (
            <iframe
              ref={iframeRef}
              src={previewUrl}
              className="w-full h-full border-none"
              sandbox="allow-scripts allow-forms allow-popups allow-modals"
              title="Cloud Preview"
            />
          ) : (
            <div className="flex items-center justify-center h-full text-zinc-500">
              <p className="text-sm">Waiting for dev server...</p>
            </div>
          )}
        </div>

        {/* Console Panel */}
        {showConsole && (
          <div className="w-1/3 h-full bg-zinc-50 dark:bg-black border-l border-black/[0.08] dark:border-white/[0.09] flex flex-col">
            <div className="px-3 py-2 border-b border-black/[0.08] dark:border-white/[0.09] flex items-center justify-between">
              <span className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">Console Output</span>
              <button
                onClick={() => setConsoleOutput([])}
                className="text-[10px] text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
              >
                Clear
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 font-mono text-[11px] space-y-0.5 custom-scrollbar">
              {consoleOutput.map((line, i) => (
                <div
                  key={i}
                  className={`${line.type === 'error' ? 'text-rose-600 dark:text-rose-400' :
                    line.type === 'warn' ? 'text-amber-700 dark:text-amber-400' :
                      line.type === 'info' ? 'text-sky-700 dark:text-sky-400' :
                        'text-zinc-700 dark:text-zinc-300'
                    }`}
                >
                  <span className="text-zinc-400 dark:text-zinc-600 mr-2">{new Date(line.timestamp).toLocaleTimeString()}</span>
                  {line.text}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CloudPreview;
