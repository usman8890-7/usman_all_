'use client';

import * as React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { AuthService } from '../services/auth.service';
import { User } from '../types';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  register: (name: string, email: string, companyName: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextType | undefined>(undefined);

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null);
  const [loading, setLoading] = React.useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const isAuthRoute = pathname.startsWith('/auth');
  const isDashboardRoute = pathname.startsWith('/dashboard');

  const refreshUser = React.useCallback(async () => {
    try {
      const activeUser = await AuthService.getCurrentUser();
      setUser(activeUser);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  React.useEffect(() => {
    if (loading) return;

    if (isDashboardRoute && !user) {
      router.replace('/auth/login');
    } else if ((isAuthRoute || pathname === '/') && user) {
      router.replace('/dashboard');
    }
  }, [user, loading, isAuthRoute, isDashboardRoute, pathname, router]);

  const login = React.useCallback(async (email: string, password: string, rememberMe: boolean) => {
    setLoading(true);
    try {
      const res = await AuthService.login(email, password, rememberMe);
      setUser(res.user);
      setLoading(false);
      router.push('/dashboard');
    } catch (err) {
      setLoading(false);
      throw err;
    }
  }, [router]);

  const register = React.useCallback(async (name: string, email: string, companyName: string, password: string) => {
    setLoading(true);
    try {
      await AuthService.register(name, email, companyName, password);
      // Automatically log in
      await login(email, password, false);
    } catch (err) {
      setLoading(false);
      throw err;
    }
  }, [login]);

  const logout = React.useCallback(async () => {
    setLoading(true);
    try {
      await AuthService.logout();
      setUser(null);
      setLoading(false);
      router.push('/auth/login');
    } catch (err) {
      setLoading(false);
      throw err;
    }
  }, [router]);

  const value = React.useMemo(() => ({
    user,
    loading,
    login,
    register,
    logout,
    refreshUser
  }), [user, loading, login, register, logout, refreshUser]);

  // Prevent guarded dashboard routes from mounting before auth is verified.
  if (isDashboardRoute && (loading || !user)) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-950 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
          <p className="text-sm font-medium text-slate-400">
            {loading ? 'Verifying session...' : 'Redirecting to sign in...'}
          </p>
        </div>
      </div>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const context = React.useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
