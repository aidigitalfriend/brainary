import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Cpu,
  Database,
  MonitorSmartphone,
  PackageOpen,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import SiteLayout from '../components/SiteLayout';

const FEATURES = [
  {
    icon: Zap,
    title: 'Real-Time AI Generation',
    description:
      'Describe your web application in plain English and watch clean React, TypeScript, HTML, and CSS stream directly into your workspace.',
  },
  {
    icon: MonitorSmartphone,
    title: 'Instant Sandpack Preview',
    description:
      'Switch effortlessly between desktop, tablet, and mobile viewports with instant hot reload and built-in console inspection.',
  },
  {
    icon: Cpu,
    title: 'Multi-Provider AI Engine',
    description:
      'Route prompts across Google Gemini, Mistral AI, xAI Grok, and OpenAI through low-latency Cloudflare Pages Functions.',
  },
  {
    icon: Database,
    title: 'Cloudflare D1 Persistence',
    description:
      'Automatically sync projects, file edits, studio preferences, and chat history to your personal Brainary cloud workspace.',
  },
  {
    icon: ShieldCheck,
    title: 'Enterprise-Grade Security',
    description:
      'Protected by PBKDF2-SHA256 password hashing, httpOnly session cookies, password recovery, and authenticator TOTP 2FA.',
  },
  {
    icon: PackageOpen,
    title: 'Export & Own Your Code',
    description:
      'Edit every file in CodeMirror 6 with 21-language syntax highlighting, download full ZIP bundles, or ship straight to production.',
  },
];

const PROVIDERS = [
  {
    name: 'Google Gemini',
    model: 'gemini-2.5-flash',
    dotClass: 'bg-sky-400',
  },
  {
    name: 'Mistral AI',
    model: 'mistral-large',
    dotClass: 'bg-amber-400',
  },
  {
    name: 'xAI Grok',
    model: 'grok-3-mini',
    dotClass: 'bg-zinc-200',
  },
  {
    name: 'OpenAI',
    model: 'gpt-4.1-mini',
    dotClass: 'bg-emerald-400',
  },
];

export const HomePage: React.FC = () => {
  const { isAuthenticated } = useAuth();

  return (
    <SiteLayout>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-white/10">
        {/* Subtle ambient radial glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[520px] rounded-full bg-gradient-to-b from-emerald-500/[0.12] via-cyan-500/[0.06] to-transparent blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,#000_60%,transparent_100%)]"
        />

        <div className="relative max-w-5xl mx-auto px-6 py-24 sm:py-32 flex flex-col items-center text-center gap-8">
          {/* Announcement Pill */}
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-white/10 bg-zinc-900/80 text-xs font-medium text-zinc-300 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Brainary Canvas Studio</span>
            <span className="text-zinc-600">•</span>
            <span className="text-emerald-300">Powered by Cloudflare Edge</span>
          </div>

          {/* Headline + Subheadline */}
          <div className="space-y-6 max-w-3xl">
            <h1 className="text-4xl sm:text-6xl lg:text-[64px] font-bold tracking-tight text-white leading-[1.08]">
              Build production web apps at{' '}
              <span className="bg-gradient-to-r from-emerald-300 via-cyan-300 to-sky-300 bg-clip-text text-transparent">
                thought speed
              </span>
            </h1>

            <p className="text-base sm:text-lg text-zinc-400 max-w-2xl mx-auto leading-relaxed font-normal">
              Brainary unites streaming multi-model AI generation, a full CodeMirror 6 IDE,
              live Sandpack browser previews, and Cloudflare D1 persistence in one cohesive workspace.
            </p>
          </div>

          {/* Primary & Secondary Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              to="/app"
              className="inline-flex items-center justify-center gap-2.5 h-12 px-7 rounded-xl bg-white text-zinc-950 font-semibold text-sm hover:bg-zinc-200 transition-all shadow-lg shadow-white/10"
            >
              <span>Open Canvas Studio</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              to="/pricing"
              className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-xl border border-white/15 bg-zinc-900/80 text-zinc-100 font-semibold text-sm hover:bg-zinc-800/80 hover:border-white/25 transition-all"
            >
              View Pricing
            </Link>

            {isAuthenticated && (
              <Link
                to="/dashboard"
                className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl border border-white/10 text-zinc-300 font-medium text-sm hover:text-white hover:bg-white/[0.05] transition-all"
              >
                Dashboard
              </Link>
            )}
          </div>

          {/* AI Providers Strip */}
          <div className="w-full max-w-4xl pt-12 mt-4 border-t border-white/10">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-zinc-500 mb-6">
              Multi-Provider AI Backbone
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {PROVIDERS.map((provider) => (
                <div
                  key={provider.name}
                  className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-white/10 bg-zinc-900/60 hover:border-white/20 hover:bg-zinc-900/90 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${provider.dotClass}`} />
                    <span className="text-sm font-medium text-zinc-100 truncate">
                      {provider.name}
                    </span>
                  </div>
                  <code className="text-[11px] font-mono text-zinc-400 bg-zinc-950/80 border border-white/10 px-2 py-0.5 rounded-md shrink-0">
                    {provider.model}
                  </code>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="max-w-6xl mx-auto px-6 py-24 w-full">
        <div className="text-center max-w-2xl mx-auto mb-16 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-400">
            Built for Modern Engineering
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Everything you need to prompt, preview, and ship
          </h2>
          <p className="text-base text-zinc-400 leading-relaxed">
            Engineered on Cloudflare Pages and D1 for zero-cold-start responsiveness, secure sessions, and seamless iteration.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="group relative rounded-2xl border border-white/10 bg-zinc-900/50 p-8 transition-all duration-200 hover:border-emerald-400/30 hover:bg-zinc-900/80 hover:shadow-2xl hover:shadow-emerald-500/[0.06]"
              >
                <div className="w-11 h-11 rounded-xl border border-white/10 bg-zinc-950/80 flex items-center justify-center text-emerald-400 mb-6 group-hover:border-emerald-400/30 group-hover:bg-emerald-400/10 transition-colors">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-semibold text-white tracking-tight mb-3">
                  {feature.title}
                </h3>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="max-w-6xl mx-auto px-6 pb-24 w-full">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-zinc-900/90 to-zinc-950 p-10 sm:p-16 text-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[540px] h-[260px] rounded-full bg-emerald-500/10 blur-3xl"
          />

          <div className="relative max-w-2xl mx-auto space-y-6">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center text-zinc-950 shadow-lg shadow-emerald-500/20">
              <Sparkles className="w-6 h-6" />
            </div>

            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Start building on Brainary today
            </h2>
            <p className="text-base text-zinc-400 leading-relaxed">
              Explore the Canvas Studio immediately—no sign-up required to browse. Create a free account when you&apos;re ready to generate, save, and deploy.
            </p>

            <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
              <Link
                to="/app"
                className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-xl bg-white text-zinc-950 font-semibold text-sm hover:bg-zinc-200 transition-all shadow-lg shadow-white/10"
              >
                <span>Open Canvas Studio</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to={isAuthenticated ? '/dashboard' : '/signup'}
                className="inline-flex items-center justify-center h-12 px-7 rounded-xl border border-white/15 bg-zinc-900/80 text-zinc-100 font-semibold text-sm hover:bg-zinc-800/80 hover:border-white/25 transition-all"
              >
                {isAuthenticated ? 'Go to Dashboard' : 'Create Free Account'}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
};

export default HomePage;
