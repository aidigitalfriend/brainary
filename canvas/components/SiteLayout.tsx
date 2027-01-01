import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, Sparkles, LogOut, ArrowUpRight, Sun, Moon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import SpiderwebBackground from './SpiderwebBackground';

interface SiteLayoutProps {
  children: React.ReactNode;
}

export const SiteLayout: React.FC<SiteLayoutProps> = ({ children }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const { isDarkMode, toggleTheme } = useTheme();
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
    <div className="relative min-h-screen flex flex-col bg-white text-zinc-950 dark:bg-black dark:text-zinc-100 font-sans antialiased selection:bg-zinc-900/15 selection:text-zinc-950 dark:selection:bg-white/20 dark:selection:text-white transition-colors duration-200">
      {/* Subtle Organic Spiderweb Shimmer */}
      <SpiderwebBackground />

      {/* Top Navbar */}
      <header className="sticky top-0 z-40 h-[72px] border-b border-black/[0.08] dark:border-white/[0.09] bg-white/80 dark:bg-black/80 backdrop-blur-xl transition-colors duration-200">
        <div className="max-w-6xl mx-auto h-full px-6 flex items-center justify-between gap-6">
          {/* Brand */}
          <Link
            to="/"
            className="flex items-center gap-3 shrink-0 group focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-white rounded-xl"
          >
            <div className="w-9 h-9 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black flex items-center justify-center shadow-sm transition-transform group-hover:scale-105">
              <Sparkles className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-semibold tracking-tight text-zinc-950 dark:text-white">
                Brainary
              </span>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/[0.07] border border-black/[0.08] dark:border-white/[0.1] text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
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
                      ? 'text-zinc-950 dark:text-white'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            {/* Daylight / Dark Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDarkMode ? 'Switch to Daylight mode' : 'Switch to Dark mode'}
              title={isDarkMode ? 'Switch to Daylight mode' : 'Switch to Dark mode'}
              className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-black/[0.1] dark:border-white/[0.12] bg-zinc-50 dark:bg-[#0c0c0f] text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:border-black/20 dark:hover:border-white/25 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-white"
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {isAuthenticated && user ? (
              <>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-black/[0.1] dark:border-white/[0.1] bg-zinc-50 dark:bg-[#0c0c0f] text-sm text-zinc-700 dark:text-zinc-300 hover:border-black/25 dark:hover:border-white/25 hover:text-zinc-950 dark:hover:text-white transition-colors"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  <span className="max-w-[140px] truncate font-medium">
                    {user.name || user.email}
                  </span>
                </Link>
                <Link
                  to="/app"
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-black font-semibold text-sm hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors shadow-sm"
                >
                  <span>Open Studio</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Sign Out"
                  className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-black/[0.1] dark:border-white/[0.1] text-zinc-600 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-500/30 hover:bg-rose-500/10 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center h-9 px-4 rounded-lg text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.07] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-black font-semibold text-sm hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors shadow-sm"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          {/* Mobile Controls */}
          <div className="md:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDarkMode ? 'Switch to Daylight mode' : 'Switch to Dark mode'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-black/[0.1] dark:border-white/[0.12] bg-zinc-50 dark:bg-[#0c0c0f] text-zinc-700 dark:text-zinc-300"
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-black/[0.1] dark:border-white/[0.12] text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-black/[0.08] dark:border-white/[0.1] bg-white/95 dark:bg-black/95 backdrop-blur-xl px-6 py-5 space-y-4">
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
                        ? 'bg-zinc-100 dark:bg-white/[0.09] text-zinc-950 dark:text-white'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-50 dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="pt-4 border-t border-black/[0.08] dark:border-white/[0.1] flex flex-col gap-2.5">
              {isAuthenticated && user ? (
                <>
                  <Link
                    to="/app"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black font-semibold text-sm"
                  >
                    Open Canvas Studio
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-xl border border-black/[0.1] dark:border-white/[0.12] text-zinc-700 dark:text-zinc-300 font-medium text-sm hover:text-rose-600 dark:hover:text-rose-400"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full h-10 inline-flex items-center justify-center rounded-xl border border-black/[0.1] dark:border-white/[0.12] text-zinc-800 dark:text-zinc-200 font-medium text-sm"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full h-10 inline-flex items-center justify-center rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black font-semibold text-sm"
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
      <main className="relative z-10 flex-1 flex flex-col">{children}</main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-black/[0.08] dark:border-white/[0.09] bg-white/85 dark:bg-black/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3 text-sm text-zinc-500 dark:text-zinc-500">
            <div className="w-6 h-6 rounded-md bg-zinc-950 text-white dark:bg-white dark:text-black flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5 stroke-[2.4]" />
            </div>
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">Brainary</span>
            <span className="text-zinc-300 dark:text-zinc-700">/</span>
            <span>brainary.io</span>
            <span className="text-zinc-300 dark:text-zinc-700">·</span>
            <span>© {new Date().getFullYear()}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-zinc-600 dark:text-zinc-400">
            <Link to="/" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              Home
            </Link>
            <Link to="/pricing" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              Pricing
            </Link>
            <Link to="/app" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              Canvas Studio
            </Link>
            <Link to="/dashboard" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              Dashboard
            </Link>
            <Link to="/terms" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              Terms
            </Link>
            <Link to="/privacy" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default SiteLayout;
