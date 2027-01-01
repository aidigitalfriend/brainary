import React from 'react';
import SiteLayout from '../components/SiteLayout';

const SECTIONS = [
  {
    title: '1. Acceptance of Terms',
    body: 'By accessing or using Brainary ("brainary.io", the "Service"), you agree to be bound by these Terms of Service. If you do not agree with any part of these terms, you may not access or use the Service.',
  },
  {
    title: '2. Accounts & Security',
    body: 'You are responsible for maintaining the confidentiality of your account credentials, including your password and any two-factor authentication (2FA) device. You must provide accurate registration information and notify us promptly if you suspect unauthorized access to your account.',
  },
  {
    title: '3. Acceptable Use',
    body: 'You agree not to use Brainary to generate malicious software, launch cyberattacks, violate applicable laws, infringe intellectual property rights, or attempt to bypass security boundaries or rate limits. We reserve the right to suspend accounts that violate these rules.',
  },
  {
    title: '4. User Content & AI Output',
    body: 'You retain ownership of the prompts, code, and projects you create using Brainary. AI outputs are generated automatically via third-party AI providers (Google Gemini, Mistral AI, xAI Grok, and OpenAI) and should be reviewed and tested by you before deploying to production environments.',
  },
  {
    title: '5. Billing & Subscriptions',
    body: 'Paid plans are billed securely through Stripe according to the interval you select (Daily, Weekly, Monthly, or Yearly). You may manage, change, or cancel your subscription at any time from your Dashboard via the Stripe Billing Portal.',
  },
  {
    title: '6. Service Availability & Disclaimers',
    body: 'Brainary is provided on an "as is" and "as available" basis without warranties of any kind, express or implied. We may update, modify, or discontinue features at any time to improve reliability, performance, and security.',
  },
  {
    title: '7. Limitation of Liability',
    body: 'To the maximum extent permitted by law, Brainary shall not be liable for any indirect, incidental, special, consequential, or punitive damages resulting from your use of or inability to use the Service.',
  },
];

export const TermsPage: React.FC = () => {
  return (
    <SiteLayout>
      <article className="max-w-3xl mx-auto px-6 py-16 sm:py-20 w-full">
        {/* Document Header */}
        <header className="pb-10 border-b border-black/[0.08] dark:border-white/[0.1] space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-400">
            Legal Documentation
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-white">
            Terms of Service
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-sm text-zinc-500">
            <span>Brainary (brainary.io)</span>
            <span className="text-zinc-300 dark:text-zinc-700">•</span>
            <span>Last updated: January 2027</span>
          </div>
        </header>

        {/* Document Body */}
        <div className="mt-10 space-y-8 divide-y divide-black/[0.08] dark:divide-white/[0.09]">
          {SECTIONS.map((section, idx) => (
            <section key={section.title} className={idx === 0 ? '' : 'pt-8'}>
              <h2 className="text-lg font-semibold text-zinc-950 dark:text-white tracking-tight mb-3">
                {section.title}
              </h2>
              <p className="text-[15px] text-zinc-700 dark:text-zinc-300 leading-relaxed">
                {section.body}
              </p>
            </section>
          ))}

          <section className="pt-8">
            <h2 className="text-lg font-semibold text-zinc-950 dark:text-white tracking-tight mb-3">
              8. Contact
            </h2>
            <p className="text-[15px] text-zinc-700 dark:text-zinc-300 leading-relaxed">
              Questions regarding these Terms of Service may be directed to{' '}
              <a
                href="mailto:legal@brainary.io"
                className="text-zinc-950 dark:text-white font-medium underline underline-offset-4 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors"
              >
                legal@brainary.io
              </a>
              .
            </p>
          </section>
        </div>
      </article>
    </SiteLayout>
  );
};

export default TermsPage;
