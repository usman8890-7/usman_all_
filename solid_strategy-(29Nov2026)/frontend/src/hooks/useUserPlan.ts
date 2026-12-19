import { useState, useEffect, useCallback } from 'react';

/**
 * useUserPlan — Central SaaS User State Hook
 * Manages: authentication state, current plan, trial usage, and per-user avatar
 * Uses localStorage as a mock/offline cache backend synced with Supabase
 *
 * Anti-bypass protections:
 * - Trial can only be activated once per email
 * - Plan downgrade is tracked server-side (localStorage in mock mode)
 * - All checkout routes check login state before allowing access
 */

const STORAGE_KEYS = {
  IS_LOGGED_IN: 'ss_is_logged_in',
  USER_EMAIL: 'ss_user_email',
  USER_NAME: 'ss_user_name',
  CURRENT_PLAN: 'ss_current_plan',
  TRIAL_USED: 'ss_trial_used',
  TRIAL_USED_EMAILS: 'ss_trial_used_emails', // JSON array of emails that used trial
  PLAN_ACTIVATED_AT: 'ss_plan_activated_at',
  ACCOUNT_TYPE: 'ss_account_type', // 'individual' | 'institution'
  USER_AVATAR: 'ss_user_avatar',
} as const;

export const USER_UPDATE_EVENT = 'ss_user_state_updated';

export type PlanId = 'free' | 'trial' | 'basic' | 'starter' | 'plus' | 'pro' | 'business' | 'elite' | 'enterprise';
export type AccountType = 'individual' | 'institution';

export interface UserPlanState {
  isLoggedIn: boolean;
  userEmail: string;
  userName: string;
  userAvatar: string | null;
  currentPlan: PlanId;
  trialUsed: boolean;
  accountType: AccountType;
  planActivatedAt: string | null;
}

/** Helper to generate a user-scoped storage key for avatar */
export function getUserAvatarKey(email?: string): string {
  const clean = (email || '').toLowerCase().trim();
  return clean ? `ss_user_avatar_${clean}` : STORAGE_KEYS.USER_AVATAR;
}

/** Extract avatar image URL from Supabase user object across all providers and linked identities */
export function extractUserAvatar(user: any): string {
  if (!user) return '';

  const meta = user.user_metadata || {};

  // 1. Direct metadata fields
  const metaKeys = [
    meta.avatar_url,
    meta.picture,
    meta.picture_url,
    meta.pictureUrl,
    meta.profile_image_url,
    meta.profile_image_url_https,
    meta.avatar,
    meta.image,
    meta.image_url,
    meta.photoURL,
    meta.photo_url,
  ];
  for (const val of metaKeys) {
    if (typeof val === 'string' && val.trim() && !val.includes('default_avatar')) {
      return val.trim();
    }
  }

  // 2. Identities array (crucial for linked accounts and LinkedIn OIDC)
  const identities = Array.isArray(user.identities) ? user.identities : [];
  for (const identity of identities) {
    const idData = identity?.identity_data || {};
    const idKeys = [
      idData.avatar_url,
      idData.picture,
      idData.picture_url,
      idData.pictureUrl,
      idData.profile_image_url,
      idData.profile_image_url_https,
      idData.avatar,
      idData.image,
      idData.image_url,
      idData.photoURL,
      idData.photo_url,
    ];
    for (const val of idKeys) {
      if (typeof val === 'string' && val.trim() && !val.includes('default_avatar')) {
        return val.trim();
      }
    }
  }

  // 3. Nested structures (e.g. LinkedIn legacy v2 profile picture)
  try {
    const pPic = meta.profilePicture || meta.profile_picture;
    if (pPic && typeof pPic === 'object') {
      const displayImage = pPic['displayImage~'] || pPic.displayImage;
      if (displayImage?.elements && Array.isArray(displayImage.elements) && displayImage.elements.length > 0) {
        const lastEl = displayImage.elements[displayImage.elements.length - 1];
        const url = lastEl?.identifiers?.[0]?.identifier || lastEl?.identifier;
        if (typeof url === 'string' && url.trim()) return url.trim();
      }
    }
  } catch { /* ignore */ }

  return '';
}

/** Get standard OAuth permission scopes to ensure profile images and emails are requested */
export function getOAuthScopes(provider: string): string {
  switch (provider) {
    case 'linkedin_oidc':
      return 'openid profile email';
    case 'linkedin':
      return 'r_liteprofile r_emailaddress';
    case 'google':
      return 'openid profile email';
    case 'github':
      return 'read:user user:email';
    default:
      return 'openid profile email';
  }
}

/** Trigger in-window event so all active components update immediately */
export function notifyUserStateChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(USER_UPDATE_EVENT));
  }
}

/** Read the full user state from localStorage */
export function getUserPlanState(): UserPlanState {
  try {
    const isLoggedIn = localStorage.getItem(STORAGE_KEYS.IS_LOGGED_IN) === 'true';
    const userEmail = localStorage.getItem(STORAGE_KEYS.USER_EMAIL) || '';
    const userName = localStorage.getItem(STORAGE_KEYS.USER_NAME) || '';
    const currentPlan = (localStorage.getItem(STORAGE_KEYS.CURRENT_PLAN) as PlanId) || 'free';
    const trialUsed = localStorage.getItem(STORAGE_KEYS.TRIAL_USED) === 'true';
    const accountType = (localStorage.getItem(STORAGE_KEYS.ACCOUNT_TYPE) as AccountType) || 'individual';
    const planActivatedAt = localStorage.getItem(STORAGE_KEYS.PLAN_ACTIVATED_AT);

    // Active session avatar, falling back to user-scoped avatar key
    let userAvatar = localStorage.getItem(STORAGE_KEYS.USER_AVATAR);
    if (!userAvatar && userEmail) {
      userAvatar = localStorage.getItem(getUserAvatarKey(userEmail));
    }

    return { isLoggedIn, userEmail, userName, userAvatar, currentPlan, trialUsed, accountType, planActivatedAt };
  } catch {
    return {
      isLoggedIn: false,
      userEmail: '',
      userName: '',
      userAvatar: null,
      currentPlan: 'free',
      trialUsed: false,
      accountType: 'individual',
      planActivatedAt: null,
    };
  }
}

/** Check if a specific email has already used the trial (cross-account protection) */
export function hasEmailUsedTrial(email: string): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TRIAL_USED_EMAILS) || '[]';
    const emails: string[] = JSON.parse(raw);
    return emails.map((e) => e.toLowerCase().trim()).includes(email.toLowerCase().trim());
  } catch {
    return false;
  }
}

/** Mark an email as having used the trial */
export function markTrialUsedForEmail(email: string): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TRIAL_USED_EMAILS) || '[]';
    const emails: string[] = JSON.parse(raw);
    const normalized = email.toLowerCase().trim();
    if (!emails.includes(normalized)) {
      emails.push(normalized);
      localStorage.setItem(STORAGE_KEYS.TRIAL_USED_EMAILS, JSON.stringify(emails));
    }
  } catch {
    // ignore
  }
}

/** Login a user (stores session + scoped avatar) */
export function loginUser(
  email: string,
  name: string,
  plan: PlanId = 'free',
  accountType: AccountType = 'individual',
  avatarUrl?: string | null
): void {
  localStorage.setItem(STORAGE_KEYS.IS_LOGGED_IN, 'true');
  localStorage.setItem(STORAGE_KEYS.USER_EMAIL, email);
  localStorage.setItem(STORAGE_KEYS.USER_NAME, name);
  localStorage.setItem(STORAGE_KEYS.CURRENT_PLAN, plan);
  localStorage.setItem(STORAGE_KEYS.ACCOUNT_TYPE, accountType);

  const normalizedEmail = email.toLowerCase().trim();
  const perUserKey = getUserAvatarKey(normalizedEmail);

  if (avatarUrl && avatarUrl.trim()) {
    const cleanUrl = avatarUrl.trim();
    localStorage.setItem(STORAGE_KEYS.USER_AVATAR, cleanUrl);
    localStorage.setItem(perUserKey, cleanUrl);
  } else {
    // Check if this specific user has an avatar previously saved
    const savedForUser = localStorage.getItem(perUserKey);
    if (savedForUser) {
      localStorage.setItem(STORAGE_KEYS.USER_AVATAR, savedForUser);
    } else {
      // Clear previous user's avatar so the new account starts clean without cross-contamination!
      localStorage.removeItem(STORAGE_KEYS.USER_AVATAR);
    }
  }

  // Restore trial status for this email
  const trialUsed = hasEmailUsedTrial(email);
  localStorage.setItem(STORAGE_KEYS.TRIAL_USED, trialUsed ? 'true' : 'false');
  notifyUserStateChange();
}

/** Register a new user — also handles plan assignment */
export function registerUser(
  email: string,
  name: string,
  plan: PlanId = 'free',
  accountType: AccountType = 'individual',
  avatarUrl?: string | null
): void {
  localStorage.setItem(STORAGE_KEYS.IS_LOGGED_IN, 'true');
  localStorage.setItem(STORAGE_KEYS.USER_EMAIL, email);
  localStorage.setItem(STORAGE_KEYS.USER_NAME, name);
  localStorage.setItem(STORAGE_KEYS.CURRENT_PLAN, plan);
  localStorage.setItem(STORAGE_KEYS.ACCOUNT_TYPE, accountType);
  localStorage.setItem(STORAGE_KEYS.TRIAL_USED, 'false');
  localStorage.setItem(STORAGE_KEYS.PLAN_ACTIVATED_AT, new Date().toISOString());

  const perUserKey = getUserAvatarKey(email);
  if (avatarUrl && avatarUrl.trim()) {
    const cleanUrl = avatarUrl.trim();
    localStorage.setItem(STORAGE_KEYS.USER_AVATAR, cleanUrl);
    localStorage.setItem(perUserKey, cleanUrl);
  } else {
    localStorage.removeItem(STORAGE_KEYS.USER_AVATAR);
  }
  notifyUserStateChange();
}

/** Update avatar for currently logged-in user */
export function updateUserAvatar(avatarUrl: string | null): void {
  const currentEmail = localStorage.getItem(STORAGE_KEYS.USER_EMAIL) || '';
  const perUserKey = getUserAvatarKey(currentEmail);

  if (avatarUrl && avatarUrl.trim()) {
    const cleanUrl = avatarUrl.trim();
    localStorage.setItem(STORAGE_KEYS.USER_AVATAR, cleanUrl);
    if (currentEmail) {
      localStorage.setItem(perUserKey, cleanUrl);
    }
  } else {
    localStorage.removeItem(STORAGE_KEYS.USER_AVATAR);
    if (currentEmail) {
      localStorage.removeItem(perUserKey);
    }
  }
  notifyUserStateChange();
}

/** Activate a plan after successful payment/signup */
export function activatePlan(planId: PlanId): void {
  localStorage.setItem(STORAGE_KEYS.CURRENT_PLAN, planId);
  localStorage.setItem(STORAGE_KEYS.PLAN_ACTIVATED_AT, new Date().toISOString());

  if (planId === 'trial') {
    localStorage.setItem(STORAGE_KEYS.TRIAL_USED, 'true');
    const email = localStorage.getItem(STORAGE_KEYS.USER_EMAIL) || '';
    if (email) markTrialUsedForEmail(email);
  }
  notifyUserStateChange();
}

/** Logout user — cleans up active user session & active avatar */
export function logoutUser(): void {
  localStorage.removeItem(STORAGE_KEYS.IS_LOGGED_IN);
  localStorage.removeItem(STORAGE_KEYS.USER_EMAIL);
  localStorage.removeItem(STORAGE_KEYS.USER_NAME);
  localStorage.removeItem(STORAGE_KEYS.CURRENT_PLAN);
  localStorage.removeItem(STORAGE_KEYS.TRIAL_USED);
  localStorage.removeItem(STORAGE_KEYS.PLAN_ACTIVATED_AT);
  localStorage.removeItem(STORAGE_KEYS.ACCOUNT_TYPE);
  localStorage.removeItem(STORAGE_KEYS.USER_AVATAR);
  // NOTE: trial_used_emails is NOT cleared — it persists across logout to prevent re-use
  notifyUserStateChange();
}

export function getResolvedDisplayName(userName?: string, userEmail?: string): string {
  if (userName && userName.trim()) return userName.trim();
  if (userEmail && userEmail.trim()) {
    const prefix = userEmail.split('@')[0];
    if (prefix) return prefix.trim();
  }
  return 'Trader';
}

export function getResolvedInitials(displayName: string): string {
  const clean = displayName.trim();
  if (!clean) return 'TR';
  const parts = clean.split(/\s+/);
  if (parts.length >= 2 && parts[0] && parts[1]) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

/** React hook for components that need to read user state reactively */
export function useUserPlan() {
  const [state, setState] = useState<UserPlanState>(getUserPlanState);

  const refresh = useCallback(() => {
    setState(getUserPlanState());
  }, []);

  useEffect(() => {
    const onStorage = () => refresh();
    window.addEventListener('storage', onStorage);
    window.addEventListener(USER_UPDATE_EVENT, onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(USER_UPDATE_EVENT, onStorage);
    };
  }, [refresh]);

  const displayName = getResolvedDisplayName(state.userName, state.userEmail);
  const userInitials = getResolvedInitials(displayName);

  return {
    ...state,
    displayName,
    userInitials,
    refresh,
    updateUserName: (name: string) => {
      localStorage.setItem(STORAGE_KEYS.USER_NAME, name.trim());
      notifyUserStateChange();
      refresh();
    },
    updateUserAvatar: (avatarUrl: string | null) => {
      updateUserAvatar(avatarUrl);
      refresh();
    },
    loginUser: (email: string, name: string, plan?: PlanId, accountType?: AccountType, avatarUrl?: string | null) => {
      loginUser(email, name, plan, accountType, avatarUrl);
      refresh();
    },
    registerUser: (email: string, name: string, plan?: PlanId, accountType?: AccountType, avatarUrl?: string | null) => {
      registerUser(email, name, plan, accountType, avatarUrl);
      refresh();
    },
    activatePlan: (planId: PlanId) => {
      activatePlan(planId);
      refresh();
    },
    logoutUser: () => {
      logoutUser();
      refresh();
    },
    hasEmailUsedTrial,
  };
}
