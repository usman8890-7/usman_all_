'use client';

/**
 * AuthContext — Global authentication state.
 * Stores JWT in memory (NOT localStorage) for security.
 * Refresh token lives in httpOnly cookie (set by backend).
 */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { setApiAuthToken, setActiveProfileForApi, setImpersonateUserId, getApiBaseUrl } from '@/lib/api';

const API_BASE = getApiBaseUrl();

export type UserRole = 'FOUNDER' | 'CO_FOUNDER' | 'CEO' | 'ADMIN' | 'MANAGER' | 'VISITOR' | 'USER';

export interface UserPermissions {
  can_view_dashboard: boolean;
  can_run_backtest: boolean;
  can_spot_backtest: boolean;
  can_access_admin: boolean;
  can_manage_bots: boolean;
  can_modify_settings: boolean;
  can_manage_users: boolean;
  can_configure_permissions: boolean;
}

export interface AuthUser {
  id: number;
  email: string;
  username: string;
  role: UserRole;
  permissions?: UserPermissions;
  avatar?: string;
  avatar_x?: number;
  avatar_y?: number;
  avatar_zoom?: number;
  avatar_rotate?: number;
  avatar_brightness?: number;
  avatar_contrast?: number;
  avatar_grayscale?: number;
  avatar_radius?: number;
  avatar_size?: number;
  profile_name_scale?: number;
}

export interface ImpersonatedUser {
  id: number;
  email: string;
  username: string;
  role: UserRole;
  permissions?: UserPermissions;
  avatar?: string;
  avatar_x?: number;
  avatar_y?: number;
  avatar_zoom?: number;
  avatar_rotate?: number;
  avatar_brightness?: number;
  avatar_contrast?: number;
  avatar_grayscale?: number;
  avatar_radius?: number;
  avatar_size?: number;
  profile_name_scale?: number;
}

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  impersonatedUser: ImpersonatedUser | null;
  isImpersonating: boolean;
  isServerOffline: boolean;
  startImpersonating: (targetUser: ImpersonatedUser) => void;
  stopImpersonating: () => void;
  login: (email: string, password: string) => Promise<any>;
  signup: (email: string | null, phone: string | null, username: string, password: string, inviteCode?: string) => Promise<any>;
  oauthLogin: (provider: string, token: string) => Promise<void>;
  oauthSimulateLogin: (email: string, username: string, provider: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshToken: () => Promise<string | null>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const getErrorMessage = (err: any, fallback: string): string => {
  if (!err) return fallback;
  const detail = err.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail.map((e: any) => e.msg ? e.msg.replace('Value error, ', '') : JSON.stringify(e)).join(', ');
  }
  if (detail && typeof detail === 'object') {
    return (detail as any).message || JSON.stringify(detail);
  }
  return err.message || fallback;
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('ss_user');
        return stored ? JSON.parse(stored) : null;
      } catch {
        return null;
      }
    }
    return null;
  });
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isServerOffline, setIsServerOffline] = useState(false);
  const [impersonatedUser, setImpersonatedUser] = useState<ImpersonatedUser | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshTokenFnRef = useRef<(() => Promise<string | null>) | null>(null);

  // Sync token and profile to API interceptors dynamically
  useEffect(() => {
    setApiAuthToken(accessToken);
    // If impersonating, use impersonated user's profile ID; else use real user
    if (impersonatedUser) {
      setActiveProfileForApi(`u_${impersonatedUser.id}`);
      setImpersonateUserId(impersonatedUser.id);
    } else {
      setActiveProfileForApi(user ? `u_${user.id}` : 'default');
      setImpersonateUserId(null);
    }
  }, [accessToken, user, impersonatedUser]);

  // Sync user state to localStorage to persist sessions across crashes/reloads
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        if (user) {
          localStorage.setItem('ss_user', JSON.stringify(user));
          localStorage.setItem('ss_logged_in', 'true');
          localStorage.setItem('ss_user_role', (user.role || 'VIEWER').toUpperCase());
        } else {
          localStorage.removeItem('ss_user');
          localStorage.removeItem('ss_logged_in');
          localStorage.removeItem('ss_user_role');
        }
      } catch { /* ignore */ }
    }
  }, [user]);

  // Schedule token refresh 1 minute before expiry (default 15min access token)
  const scheduleRefresh = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(async () => {
      if (refreshTokenFnRef.current) {
        await refreshTokenFnRef.current();
      }
    }, (15 - 1) * 60 * 1000); // Refresh after 14 minutes
  }, []);

  const recoveryLogin = useCallback(async (email: string, username: string): Promise<string | null> => {
    try {
      console.log('[AuthContext] Initiating silent session recovery...');
      const provider_id = Math.random().toString(36).substring(2, 15);
      const res = await fetch(`${API_BASE}/api/v1/auth/oauth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, username, provider: 'recovery_auto_login', provider_id }),
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        setAccessToken(data.access_token);
        setIsServerOffline(false);
        
        try {
          const meRes = await fetch(`${API_BASE}/api/v1/auth/me`, {
            headers: { Authorization: `Bearer ${data.access_token}` },
          });
          if (meRes.ok) {
            const meData = await meRes.json();
            setUser({
              id: meData.id,
              email: meData.email,
              username: meData.username,
              role: meData.role,
              permissions: meData.permissions,
              avatar: meData.avatar,
              avatar_x: meData.avatar_x,
              avatar_y: meData.avatar_y,
              avatar_zoom: meData.avatar_zoom,
              avatar_rotate: meData.avatar_rotate,
              avatar_brightness: meData.avatar_brightness,
              avatar_contrast: meData.avatar_contrast,
              avatar_grayscale: meData.avatar_grayscale,
              avatar_radius: meData.avatar_radius,
              avatar_size: meData.avatar_size,
              profile_name_scale: meData.profile_name_scale,
            });
          } else {
            setUser({ id: data.user_id, email: data.email, username: data.username, role: data.role });
          }
        } catch {
          setUser({ id: data.user_id, email: data.email, username: data.username, role: data.role });
        }
        
        scheduleRefresh();
        console.log('[AuthContext] Silent session recovery successful!');
        return data.access_token;
      }
    } catch (err) {
      console.warn('[AuthContext] recoveryLogin failed:', err);
    }
    return null;
  }, [scheduleRefresh]);

  const refreshTokenFn = useCallback(async (): Promise<string | null> => {
    const controller = new AbortController();
    // 3-second timeout for refresh (backend responds in ms, so 3s is generous)
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
        method: 'POST',
        credentials: 'include', // Send httpOnly cookie
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (!res.ok) {
        // Only clear authentication state if the server explicitly tells us the token is invalid/expired
        if (res.status === 401 || res.status === 403) {
          // Silent session recovery: check if we have ss_user in localStorage
          if (typeof window !== 'undefined') {
            try {
              const storedUserStr = localStorage.getItem('ss_user');
              const loggedInFlag = localStorage.getItem('ss_logged_in') === 'true';
              if (loggedInFlag && storedUserStr) {
                const storedUser = JSON.parse(storedUserStr);
                if (storedUser && storedUser.email && storedUser.username) {
                  console.log('[AuthContext] Refresh failed, attempting silent session recovery for:', storedUser.email);
                  const recoveryToken = await recoveryLogin(storedUser.email, storedUser.username);
                  if (recoveryToken) {
                    return recoveryToken;
                  }
                }
              }
            } catch (recoveryErr) {
              console.warn('[AuthContext] Silent session recovery check failed:', recoveryErr);
            }
          }

          setUser(null);
          setAccessToken(null);
          setIsServerOffline(false);
        } else {
          // Keep current user info, but set offline reconnect state
          setIsServerOffline(true);
        }
        return null;
      }
      const data = await res.json();
      setAccessToken(data.access_token);
      setIsServerOffline(false);
      scheduleRefresh();
      return data.access_token;
    } catch (err) {
      clearTimeout(timeoutId);
      // Connection failure, timeout abort, or CORS error -> server offline, DO NOT clear user state!
      console.warn('[AuthContext] Refresh request failed (server offline/timeout):', err);
      setIsServerOffline(true);
      return null;
    }
  }, [scheduleRefresh, recoveryLogin]);

  useEffect(() => {
    refreshTokenFnRef.current = refreshTokenFn;
  }, [refreshTokenFn]);

  // Reconnect polling when offline
  useEffect(() => {
    if (!isServerOffline) return;

    const interval = setInterval(async () => {
      console.log('[AuthContext] Attempting to reconnect...');
      const token = await refreshTokenFn();
      if (token) {
        // Try to fetch current user info to ensure we have full sync
        try {
          const meController = new AbortController();
          const meTimeoutId = setTimeout(() => meController.abort(), 3000);
          const meRes = await fetch(`${API_BASE}/api/v1/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: meController.signal,
          });
          clearTimeout(meTimeoutId);
          if (meRes.ok) {
            const meData = await meRes.json();
            setUser({
              id: meData.id,
              email: meData.email,
              username: meData.username,
              role: meData.role,
              permissions: meData.permissions,
              avatar: meData.avatar,
              avatar_x: meData.avatar_x,
              avatar_y: meData.avatar_y,
              avatar_zoom: meData.avatar_zoom,
              avatar_rotate: meData.avatar_rotate,
              avatar_brightness: meData.avatar_brightness,
              avatar_contrast: meData.avatar_contrast,
              avatar_grayscale: meData.avatar_grayscale,
              avatar_radius: meData.avatar_radius,
              avatar_size: meData.avatar_size,
              profile_name_scale: meData.profile_name_scale,
            });
            setIsServerOffline(false);
            console.log('[AuthContext] Reconnect successful!');
          }
        } catch { /* ignore */ }
      }
    }, 5000); // Poll every 5 seconds

    return () => clearInterval(interval);
  }, [isServerOffline, refreshTokenFn]);

  // On mount: try to refresh token (restores session after page reload)
  useEffect(() => {
    let resolved = false;

    // 4-second safety timeout fallback for connection hangs / browser queuing
    const fallbackTimer = setTimeout(() => {
      if (!resolved) {
        console.warn('[AuthContext] initAuth timed out. Forcing isLoading = false');
        setIsLoading(false);
        resolved = true;
      }
    }, 4000);

    const initAuth = async () => {
      // Fast-path: if no prior session existed, skip refresh entirely
      const hadSession = typeof window !== 'undefined' && localStorage.getItem('ss_logged_in') === 'true';
      if (!hadSession) {
        setUser(null);
        setAccessToken(null);
        setIsLoading(false);
        resolved = true;
        clearTimeout(fallbackTimer);
        return;
      }
      try {
        const token = await refreshTokenFn();
        if (token) {
          // Get current user info using the resolved token
          try {
            const meController = new AbortController();
            const meTimeoutId = setTimeout(() => meController.abort(), 3000);
            const meRes = await fetch(`${API_BASE}/api/v1/auth/me`, {
              headers: { Authorization: `Bearer ${token}` },
              signal: meController.signal,
            });
            clearTimeout(meTimeoutId);
            if (meRes.ok) {
              const meData = await meRes.json();
              setUser({
                id: meData.id,
                email: meData.email,
                username: meData.username,
                role: meData.role,
                permissions: meData.permissions,
                avatar: meData.avatar,
                avatar_x: meData.avatar_x,
                avatar_y: meData.avatar_y,
                avatar_zoom: meData.avatar_zoom,
                avatar_rotate: meData.avatar_rotate,
                avatar_brightness: meData.avatar_brightness,
                avatar_contrast: meData.avatar_contrast,
                avatar_grayscale: meData.avatar_grayscale,
                avatar_radius: meData.avatar_radius,
                avatar_size: meData.avatar_size,
                profile_name_scale: meData.profile_name_scale,
              });
              setIsServerOffline(false);
            } else if (meRes.status === 401 || meRes.status === 403) {
              setUser(null);
              setAccessToken(null);
            } else {
              setIsServerOffline(true);
            }
          } catch (meErr) {
            console.warn('[AuthContext] initAuth /me failed:', meErr);
            setIsServerOffline(true);
          }
        } else {
          // If no token was resolved, check if we were previously logged in
          const loggedInFlag = typeof window !== 'undefined' && localStorage.getItem('ss_logged_in') === 'true';
          if (loggedInFlag) {
            setIsServerOffline(true);
          } else {
            setUser(null);
            setAccessToken(null);
          }
        }
      } catch (err) {
        console.warn('[AuthContext] initAuth failed:', err);
        const loggedInFlag = typeof window !== 'undefined' && localStorage.getItem('ss_logged_in') === 'true';
        if (loggedInFlag) {
          setIsServerOffline(true);
        }
      } finally {
        if (!resolved) {
          clearTimeout(fallbackTimer);
          setIsLoading(false);
          resolved = true;
        }
      }
    };
    initAuth();
    return () => {
      clearTimeout(fallbackTimer);
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, [refreshTokenFn]);

  const refreshUser = useCallback(async () => {
    const token = accessToken;
    if (!token) return;
    try {
      const meRes = await fetch(`${API_BASE}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (meRes.ok) {
        const meData = await meRes.json();
        setUser({
          id: meData.id,
          email: meData.email,
          username: meData.username,
          role: meData.role,
          permissions: meData.permissions,
          avatar: meData.avatar,
          avatar_x: meData.avatar_x,
          avatar_y: meData.avatar_y,
          avatar_zoom: meData.avatar_zoom,
          avatar_rotate: meData.avatar_rotate,
          avatar_brightness: meData.avatar_brightness,
          avatar_contrast: meData.avatar_contrast,
          avatar_grayscale: meData.avatar_grayscale,
          avatar_radius: meData.avatar_radius,
          avatar_size: meData.avatar_size,
          profile_name_scale: meData.profile_name_scale,
        });
      }
    } catch (err) {
      console.warn('Failed to refresh user profile settings:', err);
    }
  }, [accessToken]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await fetch(`${API_BASE}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Login failed' }));
      throw new Error(getErrorMessage(err, 'Login failed'));
    }
    const data = await res.json();
    setAccessToken(data.access_token);
    setIsServerOffline(false);
    
    try {
      const meRes = await fetch(`${API_BASE}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${data.access_token}` },
      });
      if (meRes.ok) {
        const meData = await meRes.json();
        setUser({
          id: meData.id,
          email: meData.email,
          username: meData.username,
          role: meData.role,
          permissions: meData.permissions,
          avatar: meData.avatar,
          avatar_x: meData.avatar_x,
          avatar_y: meData.avatar_y,
          avatar_zoom: meData.avatar_zoom,
          avatar_rotate: meData.avatar_rotate,
          avatar_brightness: meData.avatar_brightness,
          avatar_contrast: meData.avatar_contrast,
          avatar_grayscale: meData.avatar_grayscale,
          avatar_radius: meData.avatar_radius,
          avatar_size: meData.avatar_size,
          profile_name_scale: meData.profile_name_scale,
        });
      } else {
        setUser({ id: data.user_id, email: data.email, username: data.username, role: data.role });
      }
    } catch {
      setUser({ id: data.user_id, email: data.email, username: data.username, role: data.role });
    }

    scheduleRefresh();
    return data;
  }, [scheduleRefresh]);

  const signup = useCallback(async (email: string | null, phone: string | null, username: string, password: string, inviteCode?: string) => {
    const res = await fetch(`${API_BASE}/api/v1/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, phone, username, password, invite_code: inviteCode }),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Signup failed' }));
      throw new Error(getErrorMessage(err, 'Signup failed'));
    }
    const data = await res.json();
    if (data.status === 'pending_verification' || data.status === 'pending_approval') {
      setAccessToken(null);
      setUser(null);
      return data;
    }
    setAccessToken(data.access_token);
    setIsServerOffline(false);
    
    try {
      const meRes = await fetch(`${API_BASE}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${data.access_token}` },
      });
      if (meRes.ok) {
        const meData = await meRes.json();
        setUser({
          id: meData.id,
          email: meData.email,
          username: meData.username,
          role: meData.role,
          permissions: meData.permissions,
          avatar: meData.avatar,
          avatar_x: meData.avatar_x,
          avatar_y: meData.avatar_y,
          avatar_zoom: meData.avatar_zoom,
          avatar_rotate: meData.avatar_rotate,
          avatar_brightness: meData.avatar_brightness,
          avatar_contrast: meData.avatar_contrast,
          avatar_grayscale: meData.avatar_grayscale,
          avatar_radius: meData.avatar_radius,
          avatar_size: meData.avatar_size,
          profile_name_scale: meData.profile_name_scale,
        });
      } else {
        setUser({ id: data.user_id, email: data.email, username: data.username, role: data.role });
      }
    } catch {
      setUser({ id: data.user_id, email: data.email, username: data.username, role: data.role });
    }

    scheduleRefresh();
    return data;
  }, [scheduleRefresh]);

  const oauthLogin = useCallback(async (provider: string, token: string) => {
    const endpoint = provider === 'google' ? '/api/v1/auth/google' : '/api/v1/auth/facebook';
    const payload = provider === 'google' ? { id_token: token } : { access_token: token };

    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'OAuth login failed' }));
      throw new Error(getErrorMessage(err, 'OAuth login failed'));
    }
    const data = await res.json();
    setAccessToken(data.access_token);
    setIsServerOffline(false);
    
    try {
      const meRes = await fetch(`${API_BASE}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${data.access_token}` },
      });
      if (meRes.ok) {
        const meData = await meRes.json();
        setUser({
          id: meData.id,
          email: meData.email,
          username: meData.username,
          role: meData.role,
          permissions: meData.permissions,
          avatar: meData.avatar,
          avatar_x: meData.avatar_x,
          avatar_y: meData.avatar_y,
          avatar_zoom: meData.avatar_zoom,
          avatar_rotate: meData.avatar_rotate,
          avatar_brightness: meData.avatar_brightness,
          avatar_contrast: meData.avatar_contrast,
          avatar_grayscale: meData.avatar_grayscale,
          avatar_radius: meData.avatar_radius,
          avatar_size: meData.avatar_size,
          profile_name_scale: meData.profile_name_scale,
        });
      } else {
        setUser({ id: data.user_id, email: data.email, username: data.username, role: data.role });
      }
    } catch {
      setUser({ id: data.user_id, email: data.email, username: data.username, role: data.role });
    }

    scheduleRefresh();
  }, [scheduleRefresh]);

  const oauthSimulateLogin = useCallback(async (email: string, username: string, provider: string) => {
    const provider_id = Math.random().toString(36).substring(2, 15);
    const res = await fetch(`${API_BASE}/api/v1/auth/oauth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, username, provider, provider_id }),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'OAuth simulation failed' }));
      throw new Error(getErrorMessage(err, 'OAuth simulation failed'));
    }
    const data = await res.json();
    setAccessToken(data.access_token);
    setIsServerOffline(false);
    
    try {
      const meRes = await fetch(`${API_BASE}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${data.access_token}` },
      });
      if (meRes.ok) {
        const meData = await meRes.json();
        setUser({
          id: meData.id,
          email: meData.email,
          username: meData.username,
          role: meData.role,
          permissions: meData.permissions,
          avatar: meData.avatar,
          avatar_x: meData.avatar_x,
          avatar_y: meData.avatar_y,
          avatar_zoom: meData.avatar_zoom,
          avatar_rotate: meData.avatar_rotate,
          avatar_brightness: meData.avatar_brightness,
          avatar_contrast: meData.avatar_contrast,
          avatar_grayscale: meData.avatar_grayscale,
          avatar_radius: meData.avatar_radius,
          avatar_size: meData.avatar_size,
          profile_name_scale: meData.profile_name_scale,
        });
      } else {
        setUser({ id: data.user_id, email: data.email, username: data.username, role: data.role });
      }
    } catch {
      setUser({ id: data.user_id, email: data.email, username: data.username, role: data.role });
    }

    scheduleRefresh();
  }, [scheduleRefresh]);

  const logout = useCallback(async () => {
    if (accessToken) {
      try {
        await fetch(`${API_BASE}/api/v1/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}` },
          credentials: 'include',
        });
      } catch { /* ignore */ }
    }
    setUser(null);
    setAccessToken(null);
    setIsServerOffline(false);
    if (typeof window !== 'undefined') {
      try {
        const theme = localStorage.getItem('ss_theme');
        localStorage.clear();
        if (theme) {
          localStorage.setItem('ss_theme', theme);
        }
        sessionStorage.clear();
      } catch { /* ignore */ }
    }
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
  }, [accessToken]);

  const startImpersonating = useCallback((targetUser: ImpersonatedUser) => {
    setImpersonatedUser(targetUser);
  }, []);

  const stopImpersonating = useCallback(() => {
    setImpersonatedUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      accessToken,
      isLoading,
      isAuthenticated: !!user && !!accessToken,
      impersonatedUser,
      isImpersonating: impersonatedUser !== null,
      isServerOffline,
      startImpersonating,
      stopImpersonating,
      login,
      signup,
      oauthLogin,
      oauthSimulateLogin,
      logout,
      refreshToken: refreshTokenFn,
      refreshUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export function useAuthOptional(): AuthContextValue | null {
  return useContext(AuthContext);
}
