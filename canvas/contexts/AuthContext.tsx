/**
 * Brainary Canvas Auth Context
 *
 * Provides centralised authentication state backed by Cloudflare D1
 * and httpOnly session cookies on brainary.io.
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import { fetchWithCredentials } from '../fetchUtil';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  role?: string;
}

export interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export type AuthModalMode = 'login' | 'register';

interface AuthActionResult {
  success: boolean;
  error?: string;
}

interface AuthContextValue extends AuthState {
  isAuthModalOpen: boolean;
  authModalMode: AuthModalMode;
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
  login: (email: string, password: string) => Promise<AuthActionResult>;
  register: (email: string, password: string, name?: string) => Promise<AuthActionResult>;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeUser(raw: any): AuthUser | null {
  if (!raw?.id) return null;
  return {
    id: raw.id,
    email: raw.email,
    name: raw.name || raw.email?.split('@')[0] || 'User',
    avatar: raw.avatar,
    role: raw.role,
  };
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');

  const openAuthModal = useCallback((mode: AuthModalMode = 'login') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  const checkSession = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetchWithCredentials('/api/auth/session', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const parsed = data?.success ? normalizeUser(data.user) : null;
        if (parsed) {
          setUser(parsed);
          setIsAuthenticated(true);
          return;
        }
      }
      setUser(null);
      setIsAuthenticated(false);
    } catch {
      setUser(null);
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<AuthActionResult> => {
    const res = await fetchWithCredentials('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return { success: false, error: data?.error || 'Invalid email or password.' };
    }
    const parsed = normalizeUser(data.user);
    if (parsed) {
      setUser(parsed);
      setIsAuthenticated(true);
      setIsAuthModalOpen(false);
    }
    return { success: true };
  }, []);

  const register = useCallback(
    async (email: string, password: string, name?: string): Promise<AuthActionResult> => {
      const res = await fetchWithCredentials('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        return { success: false, error: data?.error || 'Could not create account.' };
      }
      const parsed = normalizeUser(data.user);
      if (parsed) {
        setUser(parsed);
        setIsAuthenticated(true);
        setIsAuthModalOpen(false);
      }
      return { success: true };
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await fetchWithCredentials('/api/auth/logout', { method: 'POST' });
    } catch {
      /* best-effort */
    }
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const value: AuthContextValue = {
    user,
    isAuthenticated,
    isLoading,
    isAuthModalOpen,
    authModalMode,
    openAuthModal,
    closeAuthModal,
    login,
    register,
    refreshAuth: checkSession,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an <AuthProvider>');
  }
  return ctx;
}

export default AuthContext;
