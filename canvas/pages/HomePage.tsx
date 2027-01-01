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
    title: 'Instant Multi-Page Preview',
    description:
      'Switch effortlessly between pages and desktop, tablet, or mobile viewports with instant hot reload and built-in console inspection.',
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
      'Automatically sync projects, file edits, hosted sites, studio preferences, and chat history to your personal Brainary cloud workspace.',
  },
  {
    icon: ShieldCheck,
    title: 'Enterprise-Grade Security',
    description:
      'Protected by PBKDF2-SHA256 password hashing, httpOnly session cookies, AES-256-GCM credential encryption, and authenticator TOTP 2FA.',
  },
  {
    icon: PackageOpen,
    title: 'One-Click Edge Hosting',
    description:
      'Publish complete multi-page websites directly to live brainary.io URLs, export full ZIP bundles, or deploy to Vercel and Netlify.',
  },
];

const PROVIDERS = [
  {
    name: 'Google Gemini',
    model: 'gemini-2.5-flash',
    dotClass: 'bg-sky-500 dark:bg-sky-400',
  },
  {
    name: 'Mistral AI',
    model: 'mistral-large',
    dotClass: 'bg-amber-500 dark:bg-amber-400',
  },
  {
    name: 'xAI Grok',
    model: 'grok-3-mini',
    dotClass: 'bg-zinc-900 dark:bg-zinc-200',
  },
  {
    name: 'OpenAI',
    model: 'gpt-4.1-mini',
    dotClass: 'bg-emerald-500 dark:bg-emerald-400',
  },
];

export const HomePage: React.FC = () => {
  const { isAuthenticated } = useAuth();

  return (
    <SiteLayout>
      {/* Hero Section */}
      <section className="relative border-b border-black/[0.08] dark:border-white/[0.09]">
        <div className="relative max-w-5xl mx-auto px-6 py-24 sm:py-32 flex flex-col items-center text-center gap-8">
          {/* Announcement Pill */}
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-black/[0.1] dark:border-white/[0.12] bg-white/80 dark:bg-[#070709]/85 backdrop-blur-md text-xs font-medium text-zinc-700 dark:text-zinc-300 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Brainary Canvas Studio</span>
            <span className="text-zinc-300 dark:text-zinc-700">•</span>
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
              Powered by Cloudflare Edge
            </span>
          </div>

          {/* Headline + Subheadline */}
          <div className="space-y-6 max-w-3xl">
            <h1 className="text-4xl sm:text-6xl lg:text-[64px] font-bold tracking-tight text-zinc-950 dark:text-white leading-[1.06]">
              Build production web apps at{' '}
              <span className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 dark:from-emerald-300 dark:via-cyan-300 dark:to-sky-300 bg-clip-text text-transparent">
                thought speed
              </span>
            </h1>

            <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-400 max-w-2xl mx-auto leading-relaxed font-normal">
              Brainary unites streaming multi-model AI generation, a full CodeMirror 6 IDE,
              live multi-page previews, and instant Cloudflare edge hosting in one handcrafted studio.
            </p>
          </div>

          {/* Primary & Secondary Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              to="/app"
              className="inline-flex items-center justify-center gap-2.5 h-12 px-7 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black font-semibold text-sm hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-all shadow-lg shadow-black/10 dark:shadow-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 dark:focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-black"
            >
              <span>Open Canvas Studio</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              to="/pricing"
              className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-xl border border-black/[0.12] dark:border-white/[0.14] bg-white/85 dark:bg-[#070709]/85 backdrop-blur-md text-zinc-900 dark:text-zinc-100 font-semibold text-sm hover:bg-zinc-50 dark:hover:bg-[#101014] hover:border-black/25 dark:hover:border-white/25 transition-all"
            >
              View Pricing
            </Link>

            {isAuthenticated && (
              <Link
                to="/dashboard"
                className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl border border-black/[0.1] dark:border-white/[0.1] text-zinc-700 dark:text-zinc-300 font-medium text-sm hover:text-zinc-950 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-all"
              >
                Dashboard
              </Link>
            )}
          </div>

          {/* AI Providers Strip */}
          <div className="w-full max-w-5xl pt-12 mt-4 border-t border-black/[0.08] dark:border-white/[0.09]">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500 dark:text-zinc-500 mb-6">
              Multi-Provider AI Backbone
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {PROVIDERS.map((provider) => (
                <div
                  key={provider.name}
                  className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl border border-black/[0.09] dark:border-white/[0.1] bg-white/85 dark:bg-[#070709]/85 backdrop-blur-md hover:border-black/20 dark:hover:border-white/25 transition-colors whitespace-nowrap shadow-sm shadow-black/[0.02] dark:shadow-none"
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${provider.dotClass}`} />
                  <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {provider.name}
                  </span>
                  <code className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-black border border-black/[0.07] dark:border-white/[0.1] px-2 py-0.5 rounded-md">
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
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-400">
            Built for Modern Engineering
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-white">
            Everything you need to prompt, preview, and ship
          </h2>
          <p className="text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Engineered on Cloudflare Pages and D1 for zero-cold-start responsiveness, secure sessions, and seamless iteration.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="group relative rounded-2xl border border-black/[0.09] dark:border-white/[0.1] bg-white/85 dark:bg-[#070709]/85 backdrop-blur-md p-8 transition-all duration-200 hover:border-black/25 dark:hover:border-white/25 hover:bg-white dark:hover:bg-[#0c0c0f] shadow-sm shadow-black/[0.03] dark:shadow-none"
              >
                <div className="w-11 h-11 rounded-xl border border-black/[0.09] dark:border-white/[0.1] bg-zinc-50 dark:bg-black flex items-center justify-center text-zinc-900 dark:text-white mb-6 group-hover:bg-zinc-950 group-hover:text-white dark:group-hover:bg-white dark:group-hover:text-black transition-colors">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-semibold text-zinc-950 dark:text-white tracking-tight mb-3">
                  {feature.title}
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="max-w-6xl mx-auto px-6 pb-24 w-full">
        <div className="relative overflow-hidden rounded-3xl border border-black/[0.1] dark:border-white/[0.12] bg-zinc-50/90 dark:bg-[#070709]/90 backdrop-blur-md p-10 sm:p-16 text-center shadow-sm">
          <div className="relative max-w-2xl mx-auto space-y-6">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-black flex items-center justify-center shadow-md">
              <Sparkles className="w-6 h-6 stroke-[2]" />
            </div>

            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-white">
              Start building on Brainary today
            </h2>
            <p className="text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Explore the Canvas Studio immediately—no sign-up required to browse. Create a free account when you&apos;re ready to generate, save, and deploy.
            </p>

            <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
              <Link
                to="/app"
                className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black font-semibold text-sm hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-all shadow-md"
              >
                <span>Open Canvas Studio</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to={isAuthenticated ? '/dashboard' : '/signup'}
                className="inline-flex items-center justify-center h-12 px-7 rounded-xl border border-black/[0.12] dark:border-white/[0.14] bg-white dark:bg-black text-zinc-900 dark:text-zinc-100 font-semibold text-sm hover:bg-zinc-100 dark:hover:bg-[#101014] hover:border-black/25 dark:hover:border-white/25 transition-all"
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
