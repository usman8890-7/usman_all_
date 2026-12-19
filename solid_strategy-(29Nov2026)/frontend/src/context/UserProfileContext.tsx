'use client';

/**
 * UserProfileContext — Now integrated with Auth system.
 *
 * When a user is logged in (via AuthContext), the active profile is
 * automatically bound to their auth user ID (u_{userId}).
 * The old "Default User / Profile 1" concept is removed.
 * Legacy localStorage multi-profile switching is kept only for
 * unauthenticated (legacy/demo) mode.
 */
import {
  createContext, useContext, useCallback, useEffect, useState, useRef, ReactNode, useMemo,
} from 'react';
import { setActiveProfileForApi, profileApi } from '@/lib/api';
import { useAuthOptional } from '@/context/AuthContext';

// ── Types ──────────────────────────────────────────────────────────────────────

export interface UserProfile {
  id: string;
  name: string;
  pin: string;        // empty string = no PIN
  avatar: string;     // single letter or emoji
  createdAt: number;
  lastActive: number;
}

interface ProfileContextValue {
  profiles: UserProfile[];
  activeProfile: UserProfile;
  createProfile: (name: string, pin?: string) => UserProfile;
  switchProfile: (id: string, pin?: string) => boolean;
  deleteProfile: (id: string) => void;
  updateProfile: (id: string, updates: Partial<UserProfile>) => void;
  getStorageKey: (key: string) => string;
  getEnvValue: (key: string, defaultValue?: any) => any;
  setEnvValue: (key: string, value: any) => void;
  isEnvLoading: boolean;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

const LS_PROFILES_KEY = 'ss_profiles';
const LS_ACTIVE_KEY   = 'ss_active_profile';

function loadProfiles(): UserProfile[] {
  try {
    const raw = localStorage.getItem(LS_PROFILES_KEY);
    if (raw) return JSON.parse(raw) as UserProfile[];
  } catch { /* ignore */ }
  return [];
}

function saveProfiles(profiles: UserProfile[]) {
  try { localStorage.setItem(LS_PROFILES_KEY, JSON.stringify(profiles)); } catch { /* ignore */ }
}

function loadActiveId(): string {
  try {
    const id = localStorage.getItem(LS_ACTIVE_KEY);
    return id ?? 'legacy';
  } catch { return 'legacy'; }
}

function saveActiveId(id: string) {
  try { localStorage.setItem(LS_ACTIVE_KEY, id); } catch { /* ignore */ }
}

function generateId(): string {
  return `u_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function getAvatarLetter(name: string): string {
  return name.trim().charAt(0).toUpperCase() || 'U';
}

function buildAuthProfile(id: number, username: string, email: string): UserProfile {
  return {
    id: `u_${id}`,
    name: username,
    pin: '',
    avatar: username.substring(0, 2).toUpperCase(),
    createdAt: 0,
    lastActive: 0,
  };
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

// ── Provider ───────────────────────────────────────────────────────────────────

export function UserProfileProvider({ children }: { children: ReactNode }) {
  const auth = useAuthOptional();
  const authUser = auth?.user ?? null;
  const impersonatedUser = auth?.impersonatedUser ?? null;

  // The "effective" auth user — impersonated or real
  const effectiveAuthUser = impersonatedUser ?? authUser;

  // Legacy (unauthenticated) profiles stored in localStorage
  const [legacyProfiles, setLegacyProfiles] = useState<UserProfile[]>([]);
  const [legacyActiveId, setLegacyActiveId] = useState<string>('legacy');

  // Consolidated server-side environment state
  const [envState, setEnvState] = useState<Record<string, any>>({});
  const [isEnvLoading, setIsEnvLoading] = useState(true);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore legacy profiles from localStorage after hydration
  useEffect(() => {
    const saved = loadProfiles();
    const activeSaved = loadActiveId();
    setLegacyProfiles(saved);
    setLegacyActiveId(activeSaved);
  }, []);

  // Compute the active profile:
  // — If authenticated: use auth user (or impersonated user) as the profile
  // — If not: use legacy localStorage profiles
  const activeProfile = useMemo<UserProfile>(() => {
    return effectiveAuthUser
      ? buildAuthProfile(effectiveAuthUser.id, effectiveAuthUser.username, effectiveAuthUser.email)
      : (legacyProfiles.find(p => p.id === legacyActiveId) ?? {
          id: 'legacy',
          name: 'Guest',
          pin: '',
          avatar: 'G',
          createdAt: 0,
          lastActive: 0,
        });
  }, [effectiveAuthUser, legacyProfiles, legacyActiveId]);

  const profiles = useMemo<UserProfile[]>(() => {
    return effectiveAuthUser
      ? [activeProfile]  // Authenticated: only show current user's profile
      : legacyProfiles;
  }, [effectiveAuthUser, activeProfile, legacyProfiles]);

  // Sync API profile ID whenever active profile changes
  useEffect(() => {
    if (!effectiveAuthUser) {
      setActiveProfileForApi(activeProfile.id);
    }
  }, [activeProfile.id, effectiveAuthUser]);

  // ── Deep Environment Restore from Backend ──
  useEffect(() => {
    if (!effectiveAuthUser) {
      setIsEnvLoading(false);
      return;
    }
    const fetchEnvState = async () => {
      setIsEnvLoading(true);
      try {
        const { data } = await profileApi.getState();
        if (data && data.state) {
          setEnvState(data.state);
          // Sync to localStorage as a local cache fallback
          Object.keys(data.state).forEach((key) => {
            try {
              localStorage.setItem(`p_${activeProfile.id}_${key}`, JSON.stringify(data.state[key]));
            } catch {}
          });
        }
      } catch (err) {
        console.warn('[UserProfile] Failed to fetch consolidated state:', err);
      } finally {
        setIsEnvLoading(false);
      }
    };

    fetchEnvState();
  }, [activeProfile.id, effectiveAuthUser]);

  // ── Unified getEnvValue and setEnvValue ──
  const getEnvValue = useCallback((key: string, defaultValue?: any) => {
    // Treat memory/server state as primary
    if (envState[key] !== undefined) {
      return envState[key];
    }
    // Fallback to localstorage cache if needed
    try {
      const cached = localStorage.getItem(`p_${activeProfile.id}_${key}`);
      if (cached !== null) {
        return JSON.parse(cached);
      }
    } catch {}
    return defaultValue;
  }, [envState, activeProfile.id]);

  const setEnvValue = useCallback((key: string, value: any) => {
    setEnvState((prev) => {
      const next = { ...prev, [key]: value };
      
      // 1. Save in localStorage as temporary performance cache
      try {
        localStorage.setItem(`p_${activeProfile.id}_${key}`, JSON.stringify(value));
      } catch {}

      // 2. Debounced save to server database (< 1 second delay)
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(async () => {
        try {
          await profileApi.saveState(next);
        } catch (err) {
          console.warn('[UserProfile] Debounced autosave failed:', err);
        }
      }, 800); // 800ms debounce ensures rapid responsiveness and low latency

      return next;
    });
  }, [activeProfile.id]);

  // ── Legacy profile operations (only matter for unauthenticated mode) ─────────

  const createProfile = useCallback((name: string, pin = ''): UserProfile => {
    const newProfile: UserProfile = {
      id: generateId(),
      name: name.trim() || 'New User',
      pin,
      avatar: getAvatarLetter(name),
      createdAt: Date.now(),
      lastActive: Date.now(),
    };
    setLegacyProfiles(prev => {
      const updated = [...prev, newProfile];
      saveProfiles(updated);
      return updated;
    });
    return newProfile;
  }, []);

  const switchProfile = useCallback((id: string, pin?: string): boolean => {
    if (effectiveAuthUser) return false;
    const target = legacyProfiles.find(p => p.id === id);
    if (!target) return false;
    if (target.pin && pin !== target.pin) return false;
    setLegacyActiveId(id);
    saveActiveId(id);
    setActiveProfileForApi(id);
    setLegacyProfiles(prev => {
      const updated = prev.map(p =>
        p.id === id ? { ...p, lastActive: Date.now() } : p
      );
      saveProfiles(updated);
      return updated;
    });
    return true;
  }, [legacyProfiles, effectiveAuthUser]);

  const deleteProfile = useCallback((id: string) => {
    if (effectiveAuthUser) return;
    setLegacyProfiles(prev => {
      const updated = prev.filter(p => p.id !== id);
      saveProfiles(updated);
      if (legacyActiveId === id) {
        setLegacyActiveId('legacy');
        saveActiveId('legacy');
      }
      return updated;
    });
  }, [legacyActiveId, effectiveAuthUser]);

  const updateProfile = useCallback((id: string, updates: Partial<UserProfile>) => {
    setLegacyProfiles(prev => {
      const updated = prev.map(p => p.id === id ? { ...p, ...updates } : p);
      saveProfiles(updated);
      return updated;
    });
  }, []);

  /** Returns a namespaced localStorage key for the active profile */
  const getStorageKey = useCallback((key: string): string => {
    return `p_${activeProfile.id}_${key}`;
  }, [activeProfile.id]);

  return (
    <ProfileContext.Provider value={{
      profiles,
      activeProfile,
      createProfile,
      switchProfile,
      deleteProfile,
      updateProfile,
      getStorageKey,
      getEnvValue,
      setEnvValue,
      isEnvLoading,
    }}>
      {children}
    </ProfileContext.Provider>
  );
}

// ── Hooks ──────────────────────────────────────────────────────────────────────

export function useUserProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useUserProfile must be used inside UserProfileProvider');
  return ctx;
}

export function useUserProfileOptional(): ProfileContextValue | null {
  return useContext(ProfileContext);
}
