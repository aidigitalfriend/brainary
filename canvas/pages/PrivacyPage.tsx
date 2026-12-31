import React from 'react';
import SiteLayout from '../components/SiteLayout';

export const PrivacyPage: React.FC = () => {
  return (
    <SiteLayout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 w-full">
        <div className="mb-8 border-b border-slate-800 pb-6">
          <p className="text-xs font-mono uppercase tracking-widest text-cyan-400 mb-2">
            brainary.io Legal
          </p>
          <h1 className="text-3xl font-bold text-white">Privacy Policy</h1>
          <p className="text-xs text-slate-500 mt-2">Last updated: January 2027</p>
        </div>

        <div className="space-y-7 text-sm text-slate-300 leading-relaxed">
          <section>
            <h2 className="text-lg font-bold text-white mb-2">1. Information We Collect</h2>
            <p>
              When you register and use Brainary (&ldquo;brainary.io&rdquo;), we collect only the information
              necessary to provide the service: your email address, display name, securely hashed
              password (PBKDF2-SHA256), optional two-factor authentication secret, workspace
              projects, editor preferences, and chat session history.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-2">2. Authentication &amp; Cookies</h2>
            <p>
              We use strictly necessary <code className="text-cyan-300">httpOnly</code>,{' '}
              <code className="text-cyan-300">Secure</code>, <code className="text-cyan-300">SameSite=Lax</code>{' '}
              session cookies to keep you signed in and to verify two-factor authentication
              challenges. We do not use third-party advertising trackers or Google Tag Manager.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-2">3. How We Store &amp; Protect Data</h2>
            <p>
              Account records, hashed session tokens, password reset tokens (hashed), and workspace
              projects are stored in Cloudflare D1. Passwords are never stored in plaintext, and
              session/reset tokens are stored exclusively as cryptographic SHA-256 hashes.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-2">4. AI Model Processing</h2>
            <p>
              When you submit prompts in Brainary Canvas, your prompt and relevant workspace files
              are sent server-side to the configured AI provider (Google Gemini, Mistral, xAI, or
              OpenAI) solely to generate your requested response. Avoid including sensitive personal
              credentials or secrets inside AI prompts.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-2">5. Data Deletion &amp; Your Rights</h2>
            <p>
              You may delete saved projects at any time from your Dashboard or Canvas Studio, and
              you may disable 2FA or sign out of your sessions at any time. To request full account
              deletion or data export, contact{' '}
              <span className="text-cyan-400">privacy@brainary.io</span>.
            </p>
          </section>
        </div>
      </div>
    </SiteLayout>
  );
};

export default PrivacyPage;
