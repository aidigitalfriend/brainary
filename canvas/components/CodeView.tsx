import React, { useEffect, useRef } from 'react';
import { EditorView, basicSetup } from 'codemirror';
import { EditorState } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { html } from '@codemirror/lang-html';
import { javascript } from '@codemirror/lang-javascript';
import { css } from '@codemirror/lang-css';
import { python } from '@codemirror/lang-python';
import { java } from '@codemirror/lang-java';
import { php } from '@codemirror/lang-php';
import { go } from '@codemirror/lang-go';
import { rust } from '@codemirror/lang-rust';
import { cpp } from '@codemirror/lang-cpp';
import { sql } from '@codemirror/lang-sql';
import { markdown } from '@codemirror/lang-markdown';
import { StreamLanguage } from '@codemirror/language';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import { swift } from '@codemirror/legacy-modes/mode/swift';
import { ruby } from '@codemirror/legacy-modes/mode/ruby';
import { csharp, kotlin } from '@codemirror/legacy-modes/mode/clike';
import { Code2 } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

interface CodeViewProps {
  code: string;
  files?: Map<string, string>;
  activeFile?: string;
  fileList?: string[];
  onFileSelect?: (path: string) => void;
  onCodeChange?: (code: string) => void;
}

const EXT_COLORS: Record<string, string> = {
  html: 'bg-orange-500', htm: 'bg-orange-500',
  css: 'bg-blue-500', scss: 'bg-pink-500',
  js: 'bg-amber-500', jsx: 'bg-amber-400', mjs: 'bg-amber-500',
  ts: 'bg-sky-500', tsx: 'bg-sky-400',
  json: 'bg-emerald-500',
  py: 'bg-emerald-500',
  java: 'bg-red-500', kt: 'bg-purple-400', kts: 'bg-purple-400',
  c: 'bg-zinc-400', h: 'bg-zinc-400',
  cpp: 'bg-rose-500', cc: 'bg-rose-500', cxx: 'bg-rose-500', hpp: 'bg-rose-400',
  cs: 'bg-violet-500',
  go: 'bg-cyan-400',
  rs: 'bg-orange-600',
  php: 'bg-indigo-400',
  rb: 'bg-red-400',
  swift: 'bg-orange-400',
  sql: 'bg-amber-400',
  sh: 'bg-lime-500', bash: 'bg-lime-500', zsh: 'bg-lime-500',
  md: 'bg-zinc-400', txt: 'bg-zinc-500',
  yml: 'bg-pink-400', yaml: 'bg-pink-400', toml: 'bg-zinc-400',
  env: 'bg-zinc-600',
  dockerfile: 'bg-sky-500',
};

const getLangExtension = (filename: string) => {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const base = filename.split('/').pop()?.toLowerCase() || '';
  if (base === 'makefile' || base === 'dockerfile') return StreamLanguage.define(shell);

  switch (ext) {
    case 'html': case 'htm': return html();
    case 'css': case 'scss': return css();
    case 'js': case 'jsx': case 'mjs': return javascript({ jsx: true });
    case 'ts': case 'tsx': return javascript({ jsx: true, typescript: true });
    case 'json': return javascript();
    case 'py': return python();
    case 'php': return php();
    case 'go': return go();
    case 'java': return java();
    case 'c': case 'h': case 'cpp': case 'cc': case 'cxx': case 'hpp': return cpp();
    case 'cs': return StreamLanguage.define(csharp);
    case 'kt': case 'kts': return StreamLanguage.define(kotlin);
    case 'rs': return rust();
    case 'sql': return sql();
    case 'sh': case 'bash': case 'zsh': return StreamLanguage.define(shell);
    case 'rb': return StreamLanguage.define(ruby);
    case 'swift': return StreamLanguage.define(swift);
    case 'md': case 'mdx': return markdown();
    case 'yml': case 'yaml': case 'toml': case 'env': return StreamLanguage.define(shell);
    default: return javascript();
  }
};

const CodeView: React.FC<CodeViewProps> = ({ code, files, activeFile, fileList = [], onFileSelect, onCodeChange }) => {
  const { isDarkMode } = useTheme();
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);

  const currentFile = activeFile || fileList[0] || 'index.html';
  const currentCode = files?.get(currentFile) ?? code;

  useEffect(() => {
    if (!editorRef.current) return;
    if (viewRef.current) {
      viewRef.current.destroy();
      viewRef.current = null;
    }

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged && onCodeChange) {
        onCodeChange(update.state.doc.toString());
      }
    });

    const obsidianDarkTheme = EditorView.theme(
      {
        '&': { height: '100%', fontSize: '13px', backgroundColor: '#000000', color: '#e4e4e7' },
        '.cm-scroller': { fontFamily: '"JetBrains Mono", ui-monospace, monospace', overflow: 'auto' },
        '.cm-content': { caretColor: '#ffffff' },
        '.cm-gutters': { backgroundColor: '#050507', color: '#52525b', borderRight: '1px solid rgba(255,255,255,0.08)' },
        '.cm-activeLine': { backgroundColor: 'rgba(255,255,255,0.04)' },
        '.cm-activeLineGutter': { backgroundColor: 'rgba(255,255,255,0.06)', color: '#d4d4d8' },
      },
      { dark: true }
    );

    const daylightTheme = EditorView.theme(
      {
        '&': { height: '100%', fontSize: '13px', backgroundColor: '#ffffff', color: '#18181b' },
        '.cm-scroller': { fontFamily: '"JetBrains Mono", ui-monospace, monospace', overflow: 'auto' },
        '.cm-content': { caretColor: '#09090b' },
        '.cm-gutters': { backgroundColor: '#fafafa', color: '#a1a1aa', borderRight: '1px solid rgba(0,0,0,0.08)' },
        '.cm-activeLine': { backgroundColor: 'rgba(0,0,0,0.03)' },
        '.cm-activeLineGutter': { backgroundColor: 'rgba(0,0,0,0.05)', color: '#18181b' },
      },
      { dark: false }
    );

    const extensions = isDarkMode
      ? [basicSetup, oneDark, obsidianDarkTheme, getLangExtension(currentFile), updateListener]
      : [basicSetup, daylightTheme, getLangExtension(currentFile), updateListener];

    const state = EditorState.create({
      doc: currentCode || '',
      extensions,
    });

    viewRef.current = new EditorView({ state, parent: editorRef.current });
    return () => {
      viewRef.current?.destroy();
      viewRef.current = null;
    };
  }, [currentFile, isDarkMode]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== currentCode) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: currentCode || '' } });
    }
  }, [currentCode]);

  if (!code && fileList.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-zinc-500 bg-zinc-50/80 dark:bg-[#050507] border border-dashed border-black/[0.1] dark:border-white/[0.1] rounded-xl m-4">
        <div className="w-12 h-12 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-black flex items-center justify-center text-zinc-600 dark:text-zinc-400 mb-3">
          <Code2 className="w-6 h-6" />
        </div>
        <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 uppercase tracking-widest">No File Open</p>
        <p className="text-xs text-zinc-500 mt-1">Prompt the AI Agent or choose a template to start coding.</p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full bg-white dark:bg-black flex flex-col">
      {/* File tabs */}
      {fileList.length > 0 && (
        <div
          className="flex items-center gap-1 px-2.5 py-1.5 bg-zinc-50 dark:bg-[#070709] border-b border-black/[0.08] dark:border-white/[0.09] overflow-x-auto shrink-0"
          style={{ scrollbarWidth: 'none' }}
        >
          {fileList.map((file) => {
            const ext = file.split('.').pop()?.toLowerCase() || '';
            const dotColor = EXT_COLORS[ext] || 'bg-zinc-500';
            const isActive = file === currentFile;
            return (
              <button
                key={file}
                onClick={() => onFileSelect?.(file)}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono rounded-lg whitespace-nowrap transition-all border ${
                  isActive
                    ? 'bg-white dark:bg-[#121216] text-zinc-950 dark:text-white border-black/[0.12] dark:border-white/[0.15] font-semibold shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 border-transparent hover:text-zinc-950 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${dotColor}`} />
                {file}
              </button>
            );
          })}
        </div>
      )}
      <div ref={editorRef} className="flex-1 min-h-0 overflow-hidden" />
    </div>
  );
};

export default CodeView;
