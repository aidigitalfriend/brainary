import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import SiteLayout from '../components/SiteLayout';

const FEATURES = [
  {
    icon: '⚡',
    title: 'Real-Time AI App Generation',
    desc: 'Describe your web app in plain English and watch multi-file HTML, React, TypeScript, and CSS stream live into your workspace.',
  },
  {
    icon: '🖥️',
    title: 'Instant Sandpack Preview',
    desc: 'Test responsive Desktop, Tablet, and Mobile layouts immediately in the browser with hot reload and console inspection.',
  },
  {
    icon: '🧠',
    title: 'Multi-Provider AI Engine',
    desc: 'Powered by Google Gemini, Mistral, xAI Grok, and OpenAI through edge-accelerated Cloudflare Pages Functions.',
  },
  {
    icon: '💾',
    title: 'Cloudflare D1 Persistence',
    desc: 'Auto-save your workspace projects, code edits, preferences, and chat sessions directly to your Brainary cloud account.',
  },
  {
    icon: '🔐',
    title: 'Secure Auth & 2FA',
    desc: 'Protected by PBKDF2 password hashing, httpOnly session cookies, password reset flows, and authenticator app TOTP 2FA.',
  },
  {
    icon: '📦',
    title: 'Export Anywhere',
    desc: 'Download complete ZIP bundles, inspect every file in CodeMirror 6 with 21-language highlighting, or push to CodeSandbox.',
  },
];

const PROVIDERS = [
  { name: 'Google Gemini', tag: 'gemini-2.5-flash', accent: 'border-blue-500/30 text-blue-300 bg-blue-500/10' },
  { name: 'Mistral AI', tag: 'mistral-large', accent: 'border-violet-500/30 text-violet-300 bg-violet-500/10' },
  { name: 'xAI Grok', tag: 'grok-3-mini', accent: 'border-orange-500/30 text-orange-300 bg-orange-500/10' },
  { name: 'OpenAI', tag: 'gpt-4.1-mini', accent: 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10' },
];

export const HomePage: React.FC = () => {
  const { isAuthenticated } = useAuth();

  return (
    <SiteLayout>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-800/70">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(6,182,212,0.14),transparent_60%)]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.04] bg-[linear-gradient(rgba(34,211,238,0.4)_1px,transparent_1px),linear-gradient(90deg,rgba(34,211,238,0.4)_1px,transparent_1px)] bg-[length:44px_44px]" />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-20 pb-24 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 text-xs font-mono mb-6">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            brainary.io • AI App Builder on Cloudflare Edge
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-[1.08]">
            Build working web apps at{' '}
            <span className="bg-gradient-to-r from-cyan-400 via-emerald-400 to-cyan-300 bg-clip-text text-transparent">
              thought speed
            </span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed">
            Brainary Canvas combines streaming multi-provider AI generation, a full CodeMirror 6 IDE,
            live browser preview, and persistent cloud workspaces in one fast studio.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            {isAuthenticated ? (
              <>
                <Link
                  to="/app"
                  className="px-7 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-black font-bold text-sm hover:from-cyan-400 hover:to-emerald-400 transition-all shadow-xl shadow-cyan-500/25"
                >
                  Launch Canvas Studio →
                </Link>
                <Link
                  to="/dashboard"
                  className="px-6 py-3.5 rounded-xl border border-slate-700 bg-slate-900/70 text-slate-200 font-semibold text-sm hover:border-cyan-500/50 hover:text-white transition-all"
                >
                  Go to Dashboard
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/signup"
                  className="px-7 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-black font-bold text-sm hover:from-cyan-400 hover:to-emerald-400 transition-all shadow-xl shadow-cyan-500/25"
                >
                  Create Free Account →
                </Link>
                <Link
                  to="/login"
                  className="px-6 py-3.5 rounded-xl border border-slate-700 bg-slate-900/70 text-slate-200 font-semibold text-sm hover:border-cyan-500/50 hover:text-white transition-all"
                >
                  Sign In
                </Link>
                <Link
                  to="/pricing"
                  className="px-6 py-3.5 rounded-xl border border-cyan-500/30 bg-cyan-500/5 text-cyan-300 font-semibold text-sm hover:bg-cyan-500/15 transition-all"
                >
                  View Pricing
                </Link>
              </>
            )}
          </div>

          {/* Supported AI Providers Strip */}
          <div className="mt-14 pt-8 border-t border-slate-800/70">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-slate-500 mb-4">
              Multi-Provider AI Backbone
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {PROVIDERS.map((p) => (
                <div
                  key={p.name}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold ${p.accent}`}
                >
                  <span>{p.name}</span>
                  <span className="font-mono text-[10px] opacity-75">{p.tag}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-20 w-full">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Everything you need to prompt, preview, and iterate
          </h2>
          <p className="mt-3 text-sm text-slate-400">
            Engineered on Cloudflare Pages & D1 for instant startup, secure sessions, and real-time streaming.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-slate-800/90 bg-[#0e0e13] p-6 hover:border-cyan-500/40 transition-colors"
            >
              <div className="w-11 h-11 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-xl mb-4">
                {f.icon}
              </div>
              <h3 className="text-base font-bold text-white mb-2">{f.title}</h3>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-20 w-full">
        <div className="rounded-3xl border border-cyan-500/30 bg-gradient-to-br from-cyan-500/10 via-[#0e0e13] to-emerald-500/10 p-8 sm:p-12 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">
            Ready to build on Brainary?
          </h2>
          <p className="mt-3 text-sm text-slate-400 max-w-xl mx-auto">
            Sign up in seconds, enable optional 2FA security from your dashboard, and start generating working apps immediately.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={isAuthenticated ? '/app' : '/signup'}
              className="px-7 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-black font-bold text-sm hover:from-cyan-400 hover:to-emerald-400 transition-all shadow-lg shadow-cyan-500/20"
            >
              {isAuthenticated ? 'Open Canvas Studio' : 'Start Building Free'}
            </Link>
            <Link
              to="/dashboard"
              className="px-6 py-3.5 rounded-xl border border-slate-700 text-slate-200 font-semibold text-sm hover:border-cyan-500/40 hover:text-white transition-all"
            >
              View Dashboard
            </Link>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
};

export default HomePage;
