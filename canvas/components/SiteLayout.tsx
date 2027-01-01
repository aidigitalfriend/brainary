import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, Sparkles, LogOut, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface SiteLayoutProps {
  children: React.ReactNode;
}

export const SiteLayout: React.FC<SiteLayoutProps> = ({ children }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSignOut = async () => {
    await logout();
    setMobileMenuOpen(false);
    navigate('/');
  };

  const navLinks = [
    { to: '/', label: 'Home', match: (p: string) => p === '/' || p === '/home' },
    { to: '/pricing', label: 'Pricing', match: (p: string) => p === '/pricing' },
    { to: '/app', label: 'Canvas Studio', match: (p: string) => p.startsWith('/app') },
    ...(isAuthenticated
      ? [{ to: '/dashboard', label: 'Dashboard', match: (p: string) => p === '/dashboard' }]
      : []),
    { to: '/terms', label: 'Terms', match: (p: string) => p === '/terms' },
    { to: '/privacy', label: 'Privacy', match: (p: string) => p === '/privacy' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#09090b] text-zinc-100 font-sans antialiased selection:bg-emerald-400/20 selection:text-emerald-200">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 h-[72px] border-b border-white/10 bg-[#09090b]/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto h-full px-6 flex items-center justify-between gap-6">
          {/* Brand */}
          <Link
            to="/"
            className="flex items-center gap-3 shrink-0 group focus:outline-none"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center text-zinc-950 shadow-lg shadow-emerald-500/15 transition-transform group-hover:scale-105">
              <Sparkles className="w-4 h-4 stroke-[2.4]" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-semibold tracking-tight text-white">
                Brainary
              </span>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[11px] font-medium text-zinc-400">
                Studio
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-7">
            {navLinks.map((item) => {
              const active = item.match(location.pathname);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`text-sm font-medium transition-colors ${
                    active
                      ? 'text-white'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            {isAuthenticated && user ? (
              <>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-white/10 bg-zinc-900/70 text-sm text-zinc-300 hover:border-white/20 hover:text-white transition-colors"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                  <span className="max-w-[140px] truncate font-medium">
                    {user.name || user.email}
                  </span>
                </Link>
                <Link
                  to="/app"
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-white text-zinc-950 font-semibold text-sm hover:bg-zinc-200 transition-colors"
                >
                  <span>Open Studio</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Sign Out"
                  className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-white/10 text-zinc-400 hover:text-rose-300 hover:border-rose-500/30 hover:bg-rose-500/10 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center h-9 px-4 rounded-lg text-sm font-medium text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-white text-zinc-950 font-semibold text-sm hover:bg-zinc-200 transition-colors shadow-sm"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-white/10 text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-white/10 bg-[#09090b]/95 backdrop-blur-xl px-6 py-5 space-y-4">
            <nav className="flex flex-col space-y-1">
              {navLinks.map((item) => {
                const active = item.match(location.pathname);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-white/[0.08] text-white'
                        : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="pt-4 border-t border-white/10 flex flex-col gap-2.5">
              {isAuthenticated && user ? (
                <>
                  <Link
                    to="/app"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-white text-zinc-950 font-semibold text-sm"
                  >
                    Open Canvas Studio
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 text-zinc-300 font-medium text-sm hover:text-rose-300"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full h-10 inline-flex items-center justify-center rounded-xl border border-white/10 text-zinc-200 font-medium text-sm"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full h-10 inline-flex items-center justify-center rounded-xl bg-white text-zinc-950 font-semibold text-sm"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">{children}</main>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#09090b]">
        <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3 text-sm text-zinc-500">
            <div className="w-6 h-6 rounded-md bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center text-zinc-950">
              <Sparkles className="w-3.5 h-3.5 stroke-[2.5]" />
            </div>
            <span className="font-semibold text-zinc-200">Brainary</span>
            <span className="text-zinc-700">/</span>
            <span>brainary.io</span>
            <span className="text-zinc-700">·</span>
            <span>© {new Date().getFullYear()}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-zinc-400">
            <Link to="/" className="hover:text-white transition-colors">
              Home
            </Link>
            <Link to="/pricing" className="hover:text-white transition-colors">
              Pricing
            </Link>
            <Link to="/app" className="hover:text-white transition-colors">
              Canvas Studio
            </Link>
            <Link to="/dashboard" className="hover:text-white transition-colors">
              Dashboard
            </Link>
            <Link to="/terms" className="hover:text-white transition-colors">
              Terms
            </Link>
            <Link to="/privacy" className="hover:text-white transition-colors">
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default SiteLayout;
