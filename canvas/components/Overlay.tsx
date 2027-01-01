import React from 'react';
import { Sparkles, ArrowRight, MessageSquare, Layers, FolderCode, Home } from 'lucide-react';
import { Link } from 'react-router-dom';
import SpiderwebBackground from './SpiderwebBackground';

interface OverlayProps {
  active: boolean;
  onActivate: () => void;
}

const Overlay: React.FC<OverlayProps> = ({ active, onActivate }) => {
  return (
    <div
      className={`fixed inset-0 bg-white dark:bg-black z-[200] flex flex-col items-center justify-center px-6 transition-transform duration-[900ms] will-change-transform ease-[cubic-bezier(0.7,0,0.3,1)] ${
        active ? 'translate-y-0' : '-translate-y-full pointer-events-none'
      }`}
    >
      {/* Subtle organic spiderweb shimmer */}
      <SpiderwebBackground />

      {/* Crisp bottom hairline edge */}
      <div className="absolute bottom-0 left-0 right-0 h-px bg-black/[0.08] dark:bg-white/[0.12]" />

      <div className="max-w-2xl w-full flex flex-col items-center relative z-10 text-center">
        {/* Brand Badge */}
        <div className="w-16 h-16 rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-black flex items-center justify-center shadow-2xl shadow-black/15 dark:shadow-white/10 mb-7">
          <Sparkles className="w-8 h-8 stroke-[2]" />
        </div>

        {/* Eyebrow */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-black/[0.1] dark:border-white/[0.12] bg-zinc-50/90 dark:bg-[#070709]/90 text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>brainary.io</span>
          <span className="text-zinc-300 dark:text-zinc-700">·</span>
          <span>AI Website Builder &amp; IDE</span>
        </div>

        {/* Main Title */}
        <h1 className="text-5xl sm:text-6xl md:text-7xl font-bold tracking-tight leading-none text-zinc-950 dark:text-white">
          Brainary{' '}
          <span className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 dark:from-emerald-300 dark:via-cyan-300 dark:to-sky-300 bg-clip-text text-transparent">
            Canvas
          </span>
        </h1>

        <p className="text-zinc-600 dark:text-zinc-400 mt-4 text-sm sm:text-base max-w-md leading-relaxed">
          Multi-file AI generation, live multi-page Sandpack previews, CodeMirror 6 IDE, and one-click edge hosting.
        </p>

        {/* Primary CTA */}
        <div className="mt-9">
          <button
            type="button"
            onClick={onActivate}
            className="group inline-flex items-center gap-3 h-13 px-9 py-3.5 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black font-semibold text-sm sm:text-base hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-all shadow-xl shadow-black/15 dark:shadow-white/10 active:scale-[0.98]"
          >
            <span>Open Studio</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>

        {/* Quick Navigation Pills */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
          {[
            { label: 'AI Agent', icon: MessageSquare },
            { label: 'Live Preview', icon: Layers },
            { label: 'Cloud Projects', icon: FolderCode },
          ].map((nav) => {
            const Icon = nav.icon;
            return (
              <button
                key={nav.label}
                type="button"
                onClick={onActivate}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/85 dark:bg-[#070709]/85 border border-black/[0.1] dark:border-white/[0.12] text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:border-black/25 dark:hover:border-white/25 transition-all"
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{nav.label}</span>
              </button>
            );
          })}
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/85 dark:bg-[#070709]/85 border border-black/[0.1] dark:border-white/[0.12] text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:border-black/25 dark:hover:border-white/25 transition-all"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>
        </div>

        {/* Crisp Status Row */}
        <div className="mt-12 grid grid-cols-3 gap-10 text-[11px] font-mono uppercase tracking-widest text-zinc-500">
          <div className="text-center">
            <div className="text-zinc-400 dark:text-zinc-600 mb-1">AI_ENGINE</div>
            <div className="font-semibold text-zinc-800 dark:text-zinc-200">READY</div>
          </div>
          <div className="text-center">
            <div className="text-zinc-400 dark:text-zinc-600 mb-1">D1_STORAGE</div>
            <div className="font-semibold text-zinc-800 dark:text-zinc-200">ONLINE</div>
          </div>
          <div className="text-center">
            <div className="text-zinc-400 dark:text-zinc-600 mb-1">EDGE_HOST</div>
            <div className="font-semibold text-emerald-600 dark:text-emerald-400">ACTIVE</div>
          </div>
        </div>
      </div>

      {/* Subtle footer mark */}
      <div className="absolute bottom-4 text-[10px] text-zinc-400 dark:text-zinc-700 font-mono uppercase tracking-[0.35em]">
        Brainary Studio · v2.0
      </div>
    </div>
  );
};

export default Overlay;
