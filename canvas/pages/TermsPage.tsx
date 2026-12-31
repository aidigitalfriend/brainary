import React from 'react';
import SiteLayout from '../components/SiteLayout';

export const TermsPage: React.FC = () => {
  return (
    <SiteLayout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 w-full">
        <div className="mb-8 border-b border-slate-800 pb-6">
          <p className="text-xs font-mono uppercase tracking-widest text-cyan-400 mb-2">
            brainary.io Legal
          </p>
          <h1 className="text-3xl font-bold text-white">Terms of Service</h1>
          <p className="text-xs text-slate-500 mt-2">Last updated: January 2027</p>
        </div>

        <div className="space-y-7 text-sm text-slate-300 leading-relaxed">
          <section>
            <h2 className="text-lg font-bold text-white mb-2">1. Acceptance of Terms</h2>
            <p>
              By accessing or using Brainary (&ldquo;brainary.io&rdquo;, the &ldquo;Service&rdquo;), you agree to be
              bound by these Terms of Service. If you do not agree with any part of these terms, you
              may not access or use the Service.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-2">2. Accounts &amp; Security</h2>
            <p>
              You are responsible for maintaining the confidentiality of your account credentials,
              including your password and any two-factor authentication (2FA) device. You must
              provide accurate registration information and notify us promptly if you suspect
              unauthorized access to your account.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-2">3. Acceptable Use</h2>
            <p>
              You agree not to use Brainary to generate malicious software, launch cyberattacks,
              violate applicable laws, infringe intellectual property rights, or attempt to bypass
              security boundaries or rate limits. We reserve the right to suspend accounts that
              violate these rules.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-2">4. User Content &amp; AI Output</h2>
            <p>
              You retain ownership of the prompts, code, and projects you create using Brainary. AI
              outputs are generated automatically via third-party AI providers (Google Gemini,
              Mistral, xAI, and OpenAI) and should be reviewed and tested by you before deploying to
              production environments.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-2">5. Service Availability &amp; Disclaimers</h2>
            <p>
              Brainary is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis without warranties of
              any kind, express or implied. We may update, modify, or discontinue features at any
              time to improve reliability and security.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-2">6. Limitation of Liability</h2>
            <p>
              To the maximum extent permitted by law, Brainary shall not be liable for any indirect,
              incidental, special, consequential, or punitive damages resulting from your use of or
              inability to use the Service.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-2">7. Contact</h2>
            <p>
              Questions regarding these Terms of Service may be directed to{' '}
              <span className="text-cyan-400">legal@brainary.io</span>.
            </p>
          </section>
        </div>
      </div>
    </SiteLayout>
  );
};

export default TermsPage;
