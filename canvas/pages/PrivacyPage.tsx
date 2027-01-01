import React from 'react';
import SiteLayout from '../components/SiteLayout';

export const PrivacyPage: React.FC = () => {
  return (
    <SiteLayout>
      <article className="max-w-3xl mx-auto px-6 py-16 sm:py-20 w-full">
        {/* Document Header */}
        <header className="pb-10 border-b border-black/[0.08] dark:border-white/[0.1] space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-400">
            Legal Documentation
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-white">
            Privacy Policy
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-sm text-zinc-500">
            <span>Brainary (brainary.io)</span>
            <span className="text-zinc-300 dark:text-zinc-700">•</span>
            <span>Last updated: January 2027</span>
          </div>
        </header>

        {/* Document Body */}
        <div className="mt-10 space-y-8 divide-y divide-black/[0.08] dark:divide-white/[0.09]">
          <section>
            <h2 className="text-lg font-semibold text-zinc-950 dark:text-white tracking-tight mb-3">
              1. Information We Collect
            </h2>
            <p className="text-[15px] text-zinc-700 dark:text-zinc-300 leading-relaxed">
              When you register and use Brainary (&ldquo;brainary.io&rdquo;), we collect only the information
              necessary to provide the service: your email address, display name, securely hashed
              password (PBKDF2-SHA256), optional two-factor authentication secret, workspace
              projects, editor preferences, subscription billing references, and chat session history.
            </p>
          </section>

          <section className="pt-8">
            <h2 className="text-lg font-semibold text-zinc-950 dark:text-white tracking-tight mb-3">
              2. Authentication &amp; Cookies
            </h2>
            <p className="text-[15px] text-zinc-700 dark:text-zinc-300 leading-relaxed">
              We use strictly necessary{' '}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-[#0c0c0f] border border-black/[0.08] dark:border-white/[0.1] text-emerald-700 dark:text-emerald-300">
                httpOnly
              </code>
              ,{' '}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-[#0c0c0f] border border-black/[0.08] dark:border-white/[0.1] text-emerald-700 dark:text-emerald-300">
                Secure
              </code>
              ,{' '}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-[#0c0c0f] border border-black/[0.08] dark:border-white/[0.1] text-emerald-700 dark:text-emerald-300">
                SameSite=Lax
              </code>{' '}
              session cookies to keep you signed in and to verify two-factor authentication
              challenges. We do not use third-party advertising trackers or behavioral ad networks.
            </p>
          </section>

          <section className="pt-8">
            <h2 className="text-lg font-semibold text-zinc-950 dark:text-white tracking-tight mb-3">
              3. How We Store &amp; Protect Data
            </h2>
            <p className="text-[15px] text-zinc-700 dark:text-zinc-300 leading-relaxed">
              Account records, hashed session tokens, hashed password reset tokens, AES-256-GCM encrypted
              deployment tokens, and workspace projects are stored in Cloudflare D1. Passwords are never
              stored in plaintext, and session and reset tokens are stored exclusively as cryptographic SHA-256 hashes.
            </p>
          </section>

          <section className="pt-8">
            <h2 className="text-lg font-semibold text-zinc-950 dark:text-white tracking-tight mb-3">
              4. AI Model Processing
            </h2>
            <p className="text-[15px] text-zinc-700 dark:text-zinc-300 leading-relaxed">
              When you submit prompts in Brainary Canvas, your prompt and relevant workspace files
              are sent server-side to the configured AI provider (Google Gemini, Mistral AI, xAI Grok,
              or OpenAI) solely to generate your requested response. Please avoid including sensitive
              personal credentials or production secrets inside AI prompts.
            </p>
          </section>

          <section className="pt-8">
            <h2 className="text-lg font-semibold text-zinc-950 dark:text-white tracking-tight mb-3">
              5. Payment Processing
            </h2>
            <p className="text-[15px] text-zinc-700 dark:text-zinc-300 leading-relaxed">
              All payment card details and billing transactions are processed directly by Stripe.
              Brainary does not store full credit card numbers or security codes on our servers.
            </p>
          </section>

          <section className="pt-8">
            <h2 className="text-lg font-semibold text-zinc-950 dark:text-white tracking-tight mb-3">
              6. Data Deletion &amp; Your Rights
            </h2>
            <p className="text-[15px] text-zinc-700 dark:text-zinc-300 leading-relaxed">
              You may delete saved projects and hosted sites at any time from your Dashboard or Canvas Studio, and
              you may disable 2FA or sign out of your sessions at any time. To request full account
              deletion or a data export, contact{' '}
              <a
                href="mailto:privacy@brainary.io"
                className="text-zinc-950 dark:text-white font-medium underline underline-offset-4 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors"
              >
                privacy@brainary.io
              </a>
              .
            </p>
          </section>
        </div>
      </article>
    </SiteLayout>
  );
};

export default PrivacyPage;
