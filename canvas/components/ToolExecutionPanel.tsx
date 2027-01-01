/**
 * ToolExecutionPanel — Production-grade reusable tool panel
 * 
 * Every tool category uses this component. It provides:
 * - Tool selector list with search
 * - Dynamic form fields per tool
 * - Direct execution against /api/agent/run-tool
 * - Real-time output preview (HTML, JSON, markdown, table, logs)
 * - Execution history with re-run, delete, download, share
 * - Copy, download, export actions on results
 */
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { fetchWithCredentials } from '../fetchUtil';
import { useAuth } from '../contexts/AuthContext';

// ============================================================================
// TYPES
// ============================================================================

export interface ToolField {
  key: string;
  type: 'text' | 'textarea' | 'select' | 'number' | 'checkbox' | 'file' | 'json' | 'color' | 'range';
  label: string;
  placeholder?: string;
  options?: string[];
  default?: any;
  rows?: number;
  min?: number;
  max?: number;
  step?: number;
  required?: boolean;
  helperText?: string;
}

export interface ToolDefinition {
  id: string;
  icon: string;
  label: string;
  desc: string;
  color: string;
  fields: ToolField[];
  /** Build the API input from form values */
  buildInput: (values: Record<string, any>) => Record<string, any>;
  /** Optional: custom output renderer */
  renderOutput?: (result: any) => React.ReactNode;
  /** Mark as dangerous — shows confirmation before executing */
  dangerous?: boolean;
}

export interface ExecutionRecord {
  id: string;
  tool: string;
  toolLabel: string;
  toolIcon: string;
  input: Record<string, any>;
  result: any;
  sideEffects: any;
  success: boolean;
  executionMs: number;
  timestamp: number;
}

export interface ToolExecutionPanelProps {
  categoryTitle: string;
  categorySubtitle: string;
  categoryColor: string;
  tools: ToolDefinition[];
  onClose?: () => void;
  /** Called when a result should be previewed in the main preview pane */
  onPreviewContent?: (content: any) => void;
  /** Fallback: send prompt to AI chat agent */
  onRunTool?: (message: string) => void;
}

// ============================================================================
// COLOR SYSTEM
// ============================================================================

const COLOR: Record<string, string> = {
  amber:    'text-amber-700 dark:text-amber-400 border-amber-500/25 bg-amber-500/10',
  green:    'text-emerald-700 dark:text-emerald-400 border-emerald-500/25 bg-emerald-500/10',
  purple:   'text-purple-700 dark:text-purple-400 border-purple-500/25 bg-purple-500/10',
  cyan:     'text-cyan-700 dark:text-cyan-400 border-cyan-500/25 bg-cyan-500/10',
  orange:   'text-orange-700 dark:text-orange-400 border-orange-500/25 bg-orange-500/10',
  red:      'text-rose-700 dark:text-rose-400 border-rose-500/25 bg-rose-500/10',
  blue:     'text-sky-700 dark:text-sky-400 border-sky-500/25 bg-sky-500/10',
  pink:     'text-pink-700 dark:text-pink-400 border-pink-500/25 bg-pink-500/10',
  teal:     'text-teal-700 dark:text-teal-400 border-teal-500/25 bg-teal-500/10',
  violet:   'text-purple-700 dark:text-purple-400 border-purple-500/25 bg-purple-500/10',
  indigo:   'text-sky-700 dark:text-sky-400 border-sky-500/25 bg-sky-500/10',
  emerald:  'text-emerald-700 dark:text-emerald-400 border-emerald-500/25 bg-emerald-500/10',
  lime:     'text-lime-700 dark:text-lime-400 border-lime-500/25 bg-lime-500/10',
  rose:     'text-rose-700 dark:text-rose-400 border-rose-500/25 bg-rose-500/10',
  sky:      'text-sky-700 dark:text-sky-400 border-sky-500/25 bg-sky-500/10',
};

const SOLID_BG: Record<string, string> = {
  amber: 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black',
  green: 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black',
  purple: 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black',
  cyan: 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black',
  orange: 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black',
  red: 'bg-rose-600 hover:bg-rose-500 text-white',
  blue: 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black',
  pink: 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black',
  teal: 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black',
  violet: 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black',
  indigo: 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black',
  emerald: 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black',
  lime: 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black',
  rose: 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black',
  sky: 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black',
};

const TITLE_COLOR: Record<string, string> = {
  amber: 'text-amber-700 dark:text-amber-400', green: 'text-emerald-700 dark:text-emerald-400', purple: 'text-purple-700 dark:text-purple-400',
  cyan: 'text-cyan-700 dark:text-cyan-400', orange: 'text-orange-700 dark:text-orange-400', red: 'text-rose-700 dark:text-rose-400',
  blue: 'text-sky-700 dark:text-sky-400', pink: 'text-pink-700 dark:text-pink-400', teal: 'text-teal-700 dark:text-teal-400',
  violet: 'text-purple-700 dark:text-purple-400', indigo: 'text-sky-700 dark:text-sky-400', emerald: 'text-emerald-700 dark:text-emerald-400',
  lime: 'text-lime-700 dark:text-lime-400', rose: 'text-rose-700 dark:text-rose-400', sky: 'text-sky-700 dark:text-sky-400',
};

// ============================================================================
// COMPONENT
// ============================================================================

type PanelView = 'tools' | 'form' | 'output' | 'history';

const ToolExecutionPanel: React.FC<ToolExecutionPanelProps> = ({
  categoryTitle,
  categorySubtitle,
  categoryColor,
  tools,
  onClose,
  onPreviewContent,
  onRunTool,
}) => {
  const { isAuthenticated, openAuthModal } = useAuth();
  // State
  const [view, setView] = useState<PanelView>('tools');
  const [activeToolId, setActiveToolId] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, any>>({});
  const [isExecuting, setIsExecuting] = useState(false);
  const [currentResult, setCurrentResult] = useState<ExecutionRecord | null>(null);
  const [history, setHistory] = useState<ExecutionRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);

  const activeTool = tools.find(t => t.id === activeToolId);
  const titleColor = TITLE_COLOR[categoryColor] || 'text-cyan-500/80';
  const solidBg = SOLID_BG[categoryColor] || SOLID_BG.cyan;

  // Load history from server on mount
  useEffect(() => {
    fetchWithCredentials('/api/agent/tool-history?limit=100')
      .then(r => r.json())
      .then(data => {
        if (data.success && data.items) {
          // Filter to tools in this category
          const toolIds = new Set(tools.map(t => t.id));
          const filtered = data.items.filter((h: any) => toolIds.has(h.tool)).map((h: any) => ({
            ...h,
            toolLabel: tools.find(t => t.id === h.tool)?.label || h.tool,
            toolIcon: tools.find(t => t.id === h.tool)?.icon || '🔧',
          }));
          setHistory(filtered);
        }
      })
      .catch(() => {});
  }, []);

  // Search filter
  const filteredTools = searchQuery
    ? tools.filter(t =>
        t.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.desc.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.id.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : tools;

  // Select a tool
  const selectTool = useCallback((toolId: string) => {
    const tool = tools.find(t => t.id === toolId);
    if (!tool) return;
    setActiveToolId(toolId);
    const defaults: Record<string, any> = {};
    tool.fields.forEach(f => {
      if (f.default !== undefined) defaults[f.key] = f.default;
      else if (f.type === 'checkbox') defaults[f.key] = false;
      else defaults[f.key] = '';
    });
    setValues(defaults);
    setCurrentResult(null);
    setView('form');
  }, [tools]);

  // Execute tool
  const executeTool = useCallback(async (confirmed = false) => {
    if (!activeTool || isExecuting) return;
    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }

    // Client-side confirmation gate for dangerous tools
    if (activeTool.dangerous && !confirmed && !showConfirm) {
      setShowConfirm(true);
      return;
    }
    setShowConfirm(false);
    setIsExecuting(true);

    try {
      const input = activeTool.buildInput(values);
      const res = await fetchWithCredentials('/api/agent/run-tool', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tool: activeTool.id, input, confirmed: confirmed || !activeTool.dangerous }),
      });

      const data = await res.json();

      // Backend may also gate with requiresConfirmation
      if (data.requiresConfirmation && !confirmed) {
        setShowConfirm(true);
        setIsExecuting(false);
        return;
      }

      const record: ExecutionRecord = {
        id: data.id || `local_${Date.now()}`,
        tool: activeTool.id,
        toolLabel: activeTool.label,
        toolIcon: activeTool.icon,
        input: values,
        result: data.result,
        sideEffects: data.sideEffects,
        success: data.success !== false,
        executionMs: data.executionMs || 0,
        timestamp: data.timestamp || Date.now(),
      };

      setCurrentResult(record);
      setHistory(prev => [record, ...prev]);
      setView('output');

      // Push to preview pane
      if (onPreviewContent) {
        const previewHtml = buildPreviewHtml(activeTool, record);
        onPreviewContent({
          type: 'html',
          title: activeTool.label,
          icon: activeTool.icon,
          subtitle: record.success ? `Completed in ${record.executionMs}ms` : 'Execution failed',
          html: previewHtml,
        });
      }
    } catch (err: any) {
      const record: ExecutionRecord = {
        id: `err_${Date.now()}`,
        tool: activeTool.id,
        toolLabel: activeTool.label,
        toolIcon: activeTool.icon,
        input: values,
        result: { error: err.message || 'Network error' },
        sideEffects: null,
        success: false,
        executionMs: 0,
        timestamp: Date.now(),
      };
      setCurrentResult(record);
      setHistory(prev => [record, ...prev]);
      setView('output');
    } finally {
      setIsExecuting(false);
    }
  }, [activeTool, values, isExecuting, showConfirm, onPreviewContent]);

  // Re-run from history
  const rerunFromHistory = useCallback((record: ExecutionRecord) => {
    const tool = tools.find(t => t.id === record.tool);
    if (!tool) return;
    setActiveToolId(record.tool);
    setValues(record.input);
    setCurrentResult(null);
    setView('form');
  }, [tools]);

  // Delete history entry
  const deleteHistoryEntry = useCallback(async (id: string) => {
    await fetchWithCredentials(`/api/agent/tool-history/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    setHistory(prev => prev.filter(h => h.id !== id));
  }, []);

  // Clear all history
  const clearHistory = useCallback(async () => {
    await fetchWithCredentials('/api/agent/tool-history', { method: 'DELETE' }).catch(() => {});
    setHistory([]);
  }, []);

  // Copy result to clipboard
  const copyResult = useCallback((data: any) => {
    const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
    navigator.clipboard.writeText(text).then(() => {
      setCopyFeedback('Copied!');
      setTimeout(() => setCopyFeedback(null), 2000);
    });
  }, []);

  // Download result as file
  const downloadResult = useCallback((data: any, filename: string) => {
    const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  // Share result (Web Share API)
  const shareResult = useCallback(async (record: ExecutionRecord) => {
    const text = typeof record.result === 'string' ? record.result : JSON.stringify(record.result, null, 2);
    if (navigator.share) {
      await navigator.share({
        title: `${record.toolLabel} Result`,
        text: text.slice(0, 2000),
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(text);
      setCopyFeedback('Link copied!');
      setTimeout(() => setCopyFeedback(null), 2000);
    }
  }, []);

  // ========================================================================
  // RENDER
  // ========================================================================

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-white dark:bg-black text-zinc-900 dark:text-zinc-100 relative">
      {/* Header */}
      <div className="px-4 py-3 flex items-center justify-between shrink-0 border-b border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/80 dark:bg-[#070709] gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="min-w-0">
            <h3 className={`text-xs font-semibold ${titleColor} uppercase tracking-wider truncate`}>
              {categoryTitle}
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">{categorySubtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Tab navigation */}
          <div className="flex gap-0.5 bg-zinc-200/70 dark:bg-black rounded-lg p-0.5 border border-black/[0.08] dark:border-white/[0.09]">
            <button
              onClick={() => { setView('tools'); setCurrentResult(null); }}
              className={`px-2 py-1 text-[10px] font-semibold rounded-md transition-all ${
                view === 'tools' ? 'bg-white text-zinc-900 shadow-sm dark:bg-white dark:text-black' : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >Tools</button>
            {activeTool && (
              <button
                onClick={() => setView('form')}
                className={`px-2 py-1 text-[10px] font-semibold rounded-md transition-all ${
                  view === 'form' ? 'bg-white text-zinc-900 shadow-sm dark:bg-white dark:text-black' : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >Input</button>
            )}
            {currentResult && (
              <button
                onClick={() => setView('output')}
                className={`px-2 py-1 text-[10px] font-semibold rounded-md transition-all ${
                  view === 'output' ? 'bg-white text-zinc-900 shadow-sm dark:bg-white dark:text-black' : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >Output</button>
            )}
            <button
              onClick={() => setView('history')}
              className={`px-2 py-1 text-[10px] font-semibold rounded-md transition-all relative ${
                view === 'history' ? 'bg-white text-zinc-900 shadow-sm dark:bg-white dark:text-black' : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              Log
              {history.length > 0 && (
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-zinc-900 text-white dark:bg-white dark:text-black text-[8px] font-bold rounded-full flex items-center justify-center">
                  {history.length > 99 ? '99+' : history.length}
                </span>
              )}
            </button>
          </div>
          {onClose && (
            <button onClick={onClose} className="text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.05] dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/[0.08] rounded-lg transition-colors p-1.5" title="Close">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Copy feedback toast */}
      {copyFeedback && (
        <div className="absolute top-14 right-4 z-50 bg-emerald-600 text-white text-[11px] font-semibold px-3 py-1.5 rounded-lg shadow-lg">
          {copyFeedback}
        </div>
      )}

      {/* Content area */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {/* ═══ TOOLS LIST VIEW ═══ */}
        {view === 'tools' && (
          <div className="px-4 pb-6 pt-3">
            {/* Search */}
            <div className="relative mb-3">
              <svg xmlns="http://www.w3.org/2000/svg" className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Search tools..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-zinc-50 dark:bg-[#070709] border border-black/[0.1] dark:border-white/[0.1] text-zinc-900 dark:text-white text-xs rounded-xl pl-9 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-white/25 placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
              />
            </div>

            <div className="space-y-2">
              {filteredTools.map(tool => (
                <button
                  key={tool.id}
                  onClick={() => selectTool(tool.id)}
                  className="w-full text-left p-3.5 bg-zinc-50/70 hover:bg-zinc-100/80 dark:bg-[#070709] dark:hover:bg-[#0c0c0f] border border-black/[0.08] hover:border-black/20 dark:border-white/[0.09] dark:hover:border-white/25 rounded-xl transition-all group"
                >
                  <div className="flex items-start gap-3">
                    <span className="text-lg mt-0.5 shrink-0">{tool.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-zinc-900 dark:text-white">{tool.label}</span>
                        <span className={`text-[9px] font-mono font-medium px-1.5 py-0.5 rounded-md border ${COLOR[tool.color] || COLOR.cyan}`}>
                          {tool.id}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed">{tool.desc}</p>
                    </div>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-zinc-400 group-hover:text-zinc-900 dark:text-zinc-600 dark:group-hover:text-white shrink-0 mt-1 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </button>
              ))}
              {filteredTools.length === 0 && (
                <div className="text-center py-8 text-zinc-500 text-xs">No tools matching "{searchQuery}"</div>
              )}
            </div>
          </div>
        )}

        {/* ═══ INPUT FORM VIEW ═══ */}
        {view === 'form' && activeTool && (
          <div className="px-4 pb-6 pt-3 space-y-4">
            {/* Tool header */}
            <div className="p-3.5 bg-zinc-50/70 dark:bg-[#070709] border border-black/[0.08] dark:border-white/[0.09] rounded-xl">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="text-lg">{activeTool.icon}</span>
                <span className="text-xs font-semibold text-zinc-900 dark:text-white">{activeTool.label}</span>
                <span className={`text-[9px] font-mono font-medium px-1.5 py-0.5 rounded-md border ${COLOR[activeTool.color] || COLOR.cyan}`}>
                  {activeTool.id}
                </span>
              </div>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">{activeTool.desc}</p>
            </div>

            {/* Dynamic form fields */}
            {activeTool.fields.map(field => (
              <div key={field.key}>
                <label className="block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {field.label}
                  {field.required && <span className="text-rose-500 ml-1">*</span>}
                </label>
                {field.helperText && (
                  <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mb-1.5">{field.helperText}</p>
                )}

                {field.type === 'select' && (
                  <select
                    value={values[field.key] ?? ''}
                    onChange={e => setValues(p => ({ ...p, [field.key]: e.target.value }))}
                    className="w-full bg-white dark:bg-[#070709] border border-black/[0.12] dark:border-white/[0.12] text-zinc-900 dark:text-white text-xs rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-white/25"
                  >
                    {field.options?.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                )}

                {field.type === 'text' && (
                  <input
                    type="text"
                    placeholder={field.placeholder || ''}
                    value={values[field.key] ?? ''}
                    onChange={e => setValues(p => ({ ...p, [field.key]: e.target.value }))}
                    className="w-full bg-white dark:bg-[#070709] border border-black/[0.12] dark:border-white/[0.12] text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 text-xs rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-white/25"
                  />
                )}

                {field.type === 'textarea' && (
                  <textarea
                    rows={field.rows || 4}
                    placeholder={field.placeholder || ''}
                    value={values[field.key] ?? ''}
                    onChange={e => setValues(p => ({ ...p, [field.key]: e.target.value }))}
                    className="w-full bg-white dark:bg-[#070709] border border-black/[0.12] dark:border-white/[0.12] text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 text-xs font-mono rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-white/25 resize-y"
                    style={{ minHeight: '80px' }}
                  />
                )}

                {field.type === 'json' && (
                  <textarea
                    rows={field.rows || 6}
                    placeholder={field.placeholder || '{\n  "key": "value"\n}'}
                    value={values[field.key] ?? ''}
                    onChange={e => setValues(p => ({ ...p, [field.key]: e.target.value }))}
                    className="w-full bg-white dark:bg-[#070709] border border-black/[0.12] dark:border-white/[0.12] text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 text-xs font-mono rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-white/25 resize-y"
                    style={{ minHeight: '100px' }}
                  />
                )}

                {field.type === 'number' && (
                  <input
                    type="number"
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    placeholder={field.placeholder || ''}
                    value={values[field.key] ?? ''}
                    onChange={e => setValues(p => ({ ...p, [field.key]: e.target.value === '' ? '' : Number(e.target.value) }))}
                    className="w-full bg-white dark:bg-[#070709] border border-black/[0.12] dark:border-white/[0.12] text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 text-xs rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-white/25"
                  />
                )}

                {field.type === 'checkbox' && (
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!values[field.key]}
                      onChange={e => setValues(p => ({ ...p, [field.key]: e.target.checked }))}
                      className="w-4 h-4 rounded border-black/20 dark:border-white/20 bg-white dark:bg-black text-zinc-900 dark:text-white focus:ring-0"
                    />
                    <span className="text-xs text-zinc-600 dark:text-zinc-400">{field.placeholder || 'Enable'}</span>
                  </label>
                )}

                {field.type === 'range' && (
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={field.min || 0}
                      max={field.max || 100}
                      step={field.step || 1}
                      value={values[field.key] ?? field.default ?? 50}
                      onChange={e => setValues(p => ({ ...p, [field.key]: Number(e.target.value) }))}
                      className="flex-1 h-1.5 bg-zinc-200 dark:bg-white/15 rounded-lg appearance-none cursor-pointer accent-zinc-900 dark:accent-white"
                    />
                    <span className="text-xs text-zinc-700 dark:text-zinc-300 font-mono w-12 text-right">{values[field.key] ?? field.default ?? 50}</span>
                  </div>
                )}
              </div>
            ))}

            {/* Confirmation dialog for dangerous tools */}
            {showConfirm && (
              <div className="border border-rose-500/35 bg-rose-500/[0.06] rounded-xl p-3.5 space-y-2.5">
                <p className="text-xs text-rose-700 dark:text-rose-400 font-semibold">Confirm Execution</p>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  <span className="text-rose-700 dark:text-rose-300 font-semibold">{activeTool.label}</span> is a destructive/sensitive operation. Are you sure?
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => executeTool(true)}
                    className="flex-1 py-2 bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold rounded-lg"
                  >
                    Confirm & Execute
                  </button>
                  <button
                    onClick={() => setShowConfirm(false)}
                    className="flex-1 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] dark:text-zinc-200 text-[11px] font-semibold rounded-lg"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Execute button */}
            <button
              onClick={() => executeTool()}
              disabled={isExecuting}
              className={`w-full py-2.5 ${solidBg} disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2`}
            >
              {isExecuting ? (
                <>
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Executing...
                </>
              ) : (
                <>▶ Execute {activeTool.label}</>
              )}
            </button>

            {/* Additional context for AI agent */}
            <div className="border-t border-black/[0.08] dark:border-white/[0.09] pt-3">
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mb-1.5 uppercase tracking-wider font-semibold">Additional Context (Optional)</p>
              <textarea
                rows={2}
                placeholder="Add extra instructions for the AI agent..."
                value={values._additionalContext ?? ''}
                onChange={e => setValues(p => ({ ...p, _additionalContext: e.target.value }))}
                className="w-full bg-zinc-50 dark:bg-[#070709] border border-black/[0.1] dark:border-white/[0.1] text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 text-xs rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-white/25 resize-none"
              />
            </div>
          </div>
        )}

        {/* ═══ OUTPUT VIEW ═══ */}
        {view === 'output' && currentResult && (
          <div className="px-4 pb-6 pt-3 space-y-3" ref={outputRef}>
            {/* Status bar */}
            <div className={`flex items-center justify-between p-3 rounded-xl border ${
              currentResult.success
                ? 'bg-emerald-500/[0.06] border-emerald-500/30'
                : 'bg-rose-500/[0.06] border-rose-500/30'
            }`}>
              <div className="flex items-center gap-2">
                <span className="text-lg">{currentResult.toolIcon}</span>
                <div>
                  <span className={`text-xs font-semibold ${currentResult.success ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                    {currentResult.success ? 'Completed' : 'Failed'}
                  </span>
                  <span className="text-[10px] text-zinc-500 dark:text-zinc-400 ml-2 font-mono">
                    {currentResult.executionMs}ms
                  </span>
                </div>
              </div>
              <span className="text-[10px] text-zinc-500 dark:text-zinc-500 font-mono">
                {new Date(currentResult.timestamp).toLocaleTimeString()}
              </span>
            </div>

            {/* Action buttons */}
            <div className="flex gap-1.5 flex-wrap">
              {[
                { label: 'Copy', onClick: () => copyResult(currentResult.result) },
                { label: 'Download', onClick: () => downloadResult(currentResult.result, `${currentResult.tool}-${Date.now()}.json`) },
                { label: 'Share', onClick: () => shareResult(currentResult) },
                { label: 'Re-run', onClick: () => rerunFromHistory(currentResult) },
              ].map(btn => (
                <button
                  key={btn.label}
                  onClick={btn.onClick}
                  className="px-2.5 py-1.5 bg-zinc-50 dark:bg-[#070709] border border-black/[0.1] dark:border-white/[0.1] hover:border-black/25 dark:hover:border-white/25 text-[11px] text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white rounded-lg transition-all font-medium"
                >
                  {btn.label}
                </button>
              ))}
              {typeof currentResult.result === 'string' && currentResult.result.includes('<') && (
                <button
                  onClick={() => downloadResult(currentResult.result, `${currentResult.tool}-${Date.now()}.html`)}
                  className="px-2.5 py-1.5 bg-zinc-50 dark:bg-[#070709] border border-black/[0.1] dark:border-white/[0.1] hover:border-black/25 dark:hover:border-white/25 text-[11px] text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white rounded-lg transition-all font-medium"
                >
                  Export HTML
                </button>
              )}
            </div>

            {/* Input summary */}
            <details className="group">
              <summary className="text-[11px] text-zinc-600 dark:text-zinc-400 font-semibold cursor-pointer hover:text-zinc-900 dark:hover:text-white transition-colors flex items-center gap-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 transition-transform group-open:rotate-90" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                Input Parameters
              </summary>
              <div className="mt-2 p-3 bg-zinc-50 dark:bg-[#070709] border border-black/[0.08] dark:border-white/[0.09] rounded-xl">
                <pre className="text-[11px] text-zinc-700 dark:text-zinc-300 font-mono whitespace-pre-wrap break-all">
                  {JSON.stringify(currentResult.input, null, 2)}
                </pre>
              </div>
            </details>

            {/* Result output */}
            <div className="border border-black/[0.08] dark:border-white/[0.09] rounded-xl overflow-hidden bg-white dark:bg-[#070709]">
              <div className="bg-zinc-50 dark:bg-black px-3 py-2 border-b border-black/[0.08] dark:border-white/[0.09] flex items-center justify-between">
                <span className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">Output</span>
                <span className="text-[10px] text-zinc-500 font-mono">
                  {typeof currentResult.result === 'string' ? `${currentResult.result.length} chars` : 'JSON'}
                </span>
              </div>
              <div className="p-3 max-h-[400px] overflow-y-auto custom-scrollbar">
                {activeTool?.renderOutput ? (
                  activeTool.renderOutput(currentResult.result)
                ) : (
                  <ResultRenderer result={currentResult.result} />
                )}
              </div>
            </div>

            {/* Side effects */}
            {currentResult.sideEffects && (
              <div className="p-3 bg-sky-500/[0.06] border border-sky-500/25 rounded-xl">
                <span className="text-[10px] font-semibold text-sky-700 dark:text-sky-400 uppercase tracking-wider">Side Effects</span>
                <pre className="text-[11px] text-zinc-700 dark:text-zinc-300 font-mono mt-1 whitespace-pre-wrap">
                  {JSON.stringify(currentResult.sideEffects, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* ═══ HISTORY VIEW ═══ */}
        {view === 'history' && (
          <div className="px-4 pb-6 pt-3">
            {history.length > 0 && (
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-semibold">
                  {history.length} execution{history.length !== 1 ? 's' : ''}
                </span>
                <button
                  onClick={clearHistory}
                  className="text-[11px] text-rose-600 dark:text-rose-400 hover:underline font-medium transition-colors"
                >
                  Clear All
                </button>
              </div>
            )}

            <div className="space-y-2">
              {history.map(record => (
                <div key={record.id} className="p-3 bg-zinc-50/70 dark:bg-[#070709] border border-black/[0.08] dark:border-white/[0.09] rounded-xl hover:border-black/20 dark:hover:border-white/25 transition-all group">
                  <div className="flex items-start gap-2.5">
                    <span className="text-base shrink-0">{record.toolIcon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-semibold text-zinc-900 dark:text-white truncate">{record.toolLabel}</span>
                        <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-md ${
                          record.success ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
                        }`}>
                          {record.success ? 'OK' : 'FAIL'}
                        </span>
                        <span className="text-[10px] text-zinc-500 font-mono">{record.executionMs}ms</span>
                      </div>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                        {typeof record.result === 'string'
                          ? record.result.slice(0, 120)
                          : JSON.stringify(record.result).slice(0, 120)
                        }
                      </p>
                      <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono mt-1 block">
                        {new Date(record.timestamp).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Action row */}
                  <div className="flex gap-2 mt-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.07] opacity-80 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => { setCurrentResult(record); setActiveToolId(record.tool); setView('output'); }}
                      className="text-[10px] text-zinc-900 dark:text-white hover:underline font-semibold"
                    >View</button>
                    <button
                      onClick={() => rerunFromHistory(record)}
                      className="text-[10px] text-amber-700 dark:text-amber-400 hover:underline font-semibold"
                    >Re-run</button>
                    <button
                      onClick={() => copyResult(record.result)}
                      className="text-[10px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
                    >Copy</button>
                    <button
                      onClick={() => downloadResult(record.result, `${record.tool}-${record.id}.json`)}
                      className="text-[10px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
                    >Download</button>
                    <button
                      onClick={() => deleteHistoryEntry(record.id)}
                      className="text-[10px] text-rose-600 dark:text-rose-400 hover:underline font-medium ml-auto"
                    >Delete</button>
                  </div>
                </div>
              ))}

              {history.length === 0 && (
                <div className="text-center py-12">
                  <div className="text-3xl mb-3 opacity-30">📋</div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">No execution history yet</p>
                  <p className="text-[11px] text-zinc-500 mt-1">Run a tool to see results here</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// RESULT RENDERER
// ============================================================================

const ResultRenderer: React.FC<{ result: any }> = ({ result }) => {
  if (result === null || result === undefined) {
    return <div className="text-[10px] text-gray-600 italic">No output</div>;
  }

  // String result
  if (typeof result === 'string') {
    // Check if HTML
    if (result.trim().startsWith('<') && (result.includes('</') || result.includes('/>'))) {
      return (
        <div className="space-y-2">
          <div
            className="prose prose-invert prose-xs max-w-none text-slate-700 dark:text-slate-300 text-xs"
            dangerouslySetInnerHTML={{ __html: result }}
          />
          <div className="border-t border-slate-200 dark:border-slate-800 pt-2">
            <details>
              <summary className="text-[9px] text-gray-600 cursor-pointer hover:text-slate-500 dark:text-slate-400">View source</summary>
              <pre className="text-[10px] text-gray-500 font-mono mt-1 whitespace-pre-wrap break-all">{result}</pre>
            </details>
          </div>
        </div>
      );
    }
    // Markdown-ish
    if (result.includes('```') || result.includes('# ') || result.includes('**')) {
      return <pre className="text-[11px] text-slate-700 dark:text-slate-300 font-mono whitespace-pre-wrap break-words leading-relaxed">{result}</pre>;
    }
    // Plain text
    return <pre className="text-[11px] text-slate-700 dark:text-slate-300 font-mono whitespace-pre-wrap break-words leading-relaxed">{result}</pre>;
  }

  // Object/Array JSON
  if (typeof result === 'object') {
    // Error object
    if (result.status === 'error' || result.error) {
      return (
        <div className="space-y-2">
          <div className="text-xs text-red-400 font-bold">Error</div>
          <pre className="text-[10px] text-red-300/70 font-mono whitespace-pre-wrap">{result.error || result.message || JSON.stringify(result, null, 2)}</pre>
        </div>
      );
    }

    // Table-like array
    if (Array.isArray(result) && result.length > 0 && typeof result[0] === 'object') {
      const keys = Object.keys(result[0]);
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-[10px]">
            <thead>
              <tr className="border-b border-slate-300 dark:border-slate-700">
                {keys.map(k => (
                  <th key={k} className="text-left py-1.5 px-2 text-gray-500 font-bold uppercase tracking-wider">{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.map((row: any, i: number) => (
                <tr key={i} className="border-b border-slate-200 dark:border-slate-800/50 hover:bg-slate-100 dark:hover:bg-white/5">
                  {keys.map(k => (
                    <td key={k} className="py-1.5 px-2 text-slate-500 dark:text-slate-400 font-mono">
                      {typeof row[k] === 'object' ? JSON.stringify(row[k]) : String(row[k] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    // Generic JSON
    return (
      <pre className="text-[10px] text-slate-700 dark:text-slate-300 font-mono whitespace-pre-wrap break-all">
        {JSON.stringify(result, null, 2)}
      </pre>
    );
  }

  return <pre className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">{String(result)}</pre>;
};

// ============================================================================
// PREVIEW HTML BUILDER
// ============================================================================

function buildPreviewHtml(tool: ToolDefinition, record: ExecutionRecord): string {
  const resultStr = typeof record.result === 'string'
    ? record.result
    : JSON.stringify(record.result, null, 2);

  const isHtml = typeof record.result === 'string' && record.result.trim().startsWith('<');
  const isError = !record.success;

  // Error bridge: captures runtime errors and sends to parent
  const errorBridgeScript = `<script>
    window.onerror = function(msg, src, line, col, err) {
      window.parent.postMessage({ type: 'preview-error', error: { message: String(msg), source: src, line: line, col: col, stack: err && err.stack } }, '*');
    };
    window.addEventListener('unhandledrejection', function(e) {
      window.parent.postMessage({ type: 'preview-error', error: { message: 'Unhandled Promise: ' + (e.reason && e.reason.message || String(e.reason)) } }, '*');
    });
  </script>`;

  // For HTML results, render directly
  if (isHtml && record.success) {
    return `<!DOCTYPE html><html><head><meta charset="UTF-8">${errorBridgeScript}<style>
      body { background: #0a0a0a; color: #e5e7eb; font-family: system-ui, -apple-system, sans-serif; padding: 24px; margin: 0; }
      * { box-sizing: border-box; }
      .header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; padding-bottom: 16px; border-bottom: 1px solid rgba(255,255,255,0.08); }
      .header .icon { font-size: 24px; }
      .header .title { font-size: 14px; font-weight: 700; color: #22d3ee; }
      .header .meta { font-size: 10px; color: #6b7280; margin-top: 2px; }
      .content { line-height: 1.6; }
      pre { background: #111; padding: 12px; border-radius: 8px; overflow-x: auto; font-size: 12px; }
      code { font-family: 'JetBrains Mono', 'Fira Code', monospace; }
      table { width: 100%; border-collapse: collapse; margin: 12px 0; }
      th, td { padding: 8px; border: 1px solid #333; text-align: left; font-size: 12px; }
      th { background: #1a1a1a; color: #9ca3af; font-weight: 600; }
    </style></head><body>
      <div class="header">
        <span class="icon">${tool.icon}</span>
        <div>
          <div class="title">${tool.label}</div>
          <div class="meta">Completed in ${record.executionMs}ms · ${new Date(record.timestamp).toLocaleString()}</div>
        </div>
      </div>
      <div class="content">${record.result}</div>
    </body></html>`;
  }

  // For JSON/text results
  const escapedResult = resultStr.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const statusColor = isError ? '#ef4444' : '#10b981';
  const statusText = isError ? 'FAILED' : 'COMPLETED';

  return `<!DOCTYPE html><html><head><meta charset="UTF-8">${errorBridgeScript}<style>
    body { background: #0a0a0a; color: #e5e7eb; font-family: system-ui, -apple-system, sans-serif; padding: 24px; margin: 0; }
    .header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; padding: 16px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; }
    .header .icon { font-size: 28px; }
    .header .info { flex: 1; }
    .header .title { font-size: 14px; font-weight: 700; color: #f3f4f6; }
    .header .meta { font-size: 10px; color: #6b7280; margin-top: 2px; }
    .status { display: inline-block; font-size: 9px; font-weight: 700; letter-spacing: 0.1em; padding: 3px 8px; border-radius: 6px; background: ${statusColor}22; color: ${statusColor}; }
    .output { background: #111; border: 1px solid rgba(255,255,255,0.06); border-radius: 12px; padding: 16px; margin-top: 16px; overflow-x: auto; }
    .output-label { font-size: 10px; color: #6b7280; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 8px; }
    pre { margin: 0; font-family: 'JetBrains Mono', 'Fira Code', monospace; font-size: 11px; color: #d1d5db; white-space: pre-wrap; word-break: break-all; line-height: 1.6; }
  </style></head><body>
    <div class="header">
      <span class="icon">${tool.icon}</span>
      <div class="info">
        <div class="title">${tool.label}</div>
        <div class="meta">${record.executionMs}ms · ${new Date(record.timestamp).toLocaleString()}</div>
      </div>
      <span class="status">${statusText}</span>
    </div>
    <div class="output">
      <div class="output-label">Output</div>
      <pre>${escapedResult}</pre>
    </div>
  </body></html>`;
}

export default ToolExecutionPanel;
export { ResultRenderer, buildPreviewHtml };
