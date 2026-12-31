import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

interface SiteLayoutProps {
  children: React.ReactNode;
}

export const SiteLayout: React.FC<SiteLayoutProps> = ({ children }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#08080b] text-slate-200 selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#08080b]/85 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-emerald-500 flex items-center justify-center text-black font-black text-lg shadow-lg shadow-cyan-500/20 group-hover:scale-105 transition-transform">
              B
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold tracking-tight text-white leading-none">
                Brainary
              </span>
              <span className="text-[10px] font-mono text-cyan-400/80 tracking-widest uppercase">
                brainary.io
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-400">
            <Link to="/home" className="hover:text-white transition-colors">
              Home
            </Link>
            <Link to="/pricing" className="hover:text-cyan-300 transition-colors">
              Pricing
            </Link>
            <Link to="/app" className="hover:text-cyan-300 transition-colors">
              Canvas Studio
            </Link>
            {isAuthenticated && (
              <Link to="/dashboard" className="hover:text-white transition-colors">
                Dashboard
              </Link>
            )}
            <Link to="/terms" className="hover:text-white transition-colors">
              Terms
            </Link>
            <Link to="/privacy" className="hover:text-white transition-colors">
              Privacy
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated && user ? (
              <>
                <Link
                  to="/dashboard"
                  className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-white transition-colors"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span className="max-w-[140px] truncate">{user.name || user.email}</span>
                </Link>
                <Link
                  to="/app"
                  className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-emerald-500 text-black font-bold text-xs hover:from-cyan-400 hover:to-emerald-400 transition-all shadow-lg shadow-cyan-500/20"
                >
                  Open Studio
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="px-3 py-2 rounded-lg border border-slate-800 text-xs text-slate-400 hover:text-red-300 hover:border-red-500/40 transition-colors"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/5 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  className="px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-emerald-500 text-black font-bold text-xs hover:from-cyan-400 hover:to-emerald-400 transition-all shadow-lg shadow-cyan-500/20"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">{children}</main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-[#060608] py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-300">Brainary</span>
            <span>•</span>
            <span>brainary.io</span>
            <span>•</span>
            <span>© {new Date().getFullYear()} All rights reserved.</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/home" className="hover:text-slate-300 transition-colors">
              Home
            </Link>
            <Link to="/pricing" className="hover:text-slate-300 transition-colors">
              Pricing
            </Link>
            <Link to="/app" className="hover:text-slate-300 transition-colors">
              Studio
            </Link>
            <Link to="/dashboard" className="hover:text-slate-300 transition-colors">
              Dashboard
            </Link>
            <Link to="/terms" className="hover:text-slate-300 transition-colors">
              Terms of Service
            </Link>
            <Link to="/privacy" className="hover:text-slate-300 transition-colors">
              Privacy Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default SiteLayout;
