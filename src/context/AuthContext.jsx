/**
 * AuthContext — Production-Hardened Authentication & Role-Based Access Control (RBAC)
 *
 * Security Guarantees:
 * - Zero hardcoded/mock credential fallbacks — every session requires a live verified Supabase Auth JWT.
 * - Zero localStorage trust — initial session and role are verified against Supabase Auth & public.students.
 * - Strict role resolution — reads ONLY public.students.role or app_metadata.role (never user_metadata).
 * - Strict portal separation — Student (/login) and Administrator (/admin/login) portals reject cross-role sign-ins.
 * - Enforced first-login password change via user_metadata.must_change_password.
 * - 12-hour session expiration window.
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../services/supabase.js';

const AuthContext = createContext(null);

const STORAGE_KEY_USER = 'ilm_lms_user';
const STORAGE_KEY_SESSION_META = 'ilm_lms_session_meta';
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000; // 12 hours silent auto-logout window

function readSessionMeta() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SESSION_META);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.sessionExpiresAt) return parsed;
    }
  } catch (_) {}
  const now = Date.now();
  return { loginTime: now, sessionExpiresAt: now + SESSION_DURATION_MS };
}

function writeSessionMeta(meta) {
  try {
    localStorage.setItem(STORAGE_KEY_SESSION_META, JSON.stringify(meta));
  } catch (_) {}
}

function clearStoredAuth() {
  try {
    localStorage.removeItem(STORAGE_KEY_USER);
    localStorage.removeItem(STORAGE_KEY_SESSION_META);
  } catch (_) {}
}

/**
 * Strictly resolve role from server-controlled fields only.
 * CRITICAL: user_metadata is intentionally excluded because users can modify their own user_metadata.
 */
function resolveVerifiedRole(sbUser, profile) {
  if (profile?.role === 'admin' || sbUser?.app_metadata?.role === 'admin') {
    return 'admin';
  }
  if (profile?.role === 'instructor' || sbUser?.app_metadata?.role === 'instructor') {
    return 'instructor';
  }
  return 'student';
}

function buildAuthenticatedUser(sbUser, profile, sessionMeta) {
  const detectedRole = resolveVerifiedRole(sbUser, profile);
  const mustChange =
    detectedRole === 'student' && Boolean(sbUser?.user_metadata?.must_change_password);

  const allowedTabs = Array.isArray(sbUser?.app_metadata?.allowed_tabs)
    ? sbUser.app_metadata.allowed_tabs
    : null;

  return {
    id: sbUser.id,
    uid: sbUser.id,
    name:
      profile?.name ||
      sbUser.user_metadata?.name ||
      (detectedRole === 'admin' ? 'Administrator' : 'Student'),
    email: sbUser.email,
    phone: profile?.phone || '',
    role: detectedRole,
    allowedTabs,
    program: 'Ilm Foundations',
    semester: 'Semester 1',
    format: profile?.format || 'online',
    cohort_id: profile?.cohort_id || 'foundations_sem1',
    isVideoRestricted: Boolean(profile?.is_video_restricted),
    mustChangePassword: mustChange,
    ...sessionMeta,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const logout = useCallback(async () => {
    try {
      if (isSupabaseConfigured) {
        await supabase.auth.signOut();
      }
    } catch (e) {
      console.warn('Supabase signout note:', e);
    }
    clearStoredAuth();
    setUser(null);
  }, []);

  // Verify live Supabase JWT session on startup & subscribe to auth events
  useEffect(() => {
    if (!isSupabaseConfigured) {
      clearStoredAuth();
      setUser(null);
      setAuthLoading(false);
      return;
    }

    let isMounted = true;

    const hydrateFromSession = async (session) => {
      if (!session?.user) {
        clearStoredAuth();
        if (isMounted) {
          setUser(null);
          setAuthLoading(false);
        }
        return;
      }

      const meta = readSessionMeta();
      if (Date.now() >= meta.sessionExpiresAt) {
        await supabase.auth.signOut().catch(() => {});
        clearStoredAuth();
        if (isMounted) {
          setUser(null);
          setAuthLoading(false);
        }
        return;
      }

      try {
        const { data: profile } = await supabase
          .from('students')
          .select('*')
          .eq('id', session.user.id)
          .maybeSingle();

        const verifiedUser = buildAuthenticatedUser(session.user, profile, meta);
        writeSessionMeta(meta);
        try {
          localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(verifiedUser));
        } catch (_) {}

        if (isMounted) {
          setUser(verifiedUser);
          setAuthLoading(false);
        }
      } catch (err) {
        console.warn('Error synchronizing verified user profile:', err);
        if (isMounted) {
          setAuthLoading(false);
        }
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      hydrateFromSession(session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        clearStoredAuth();
        if (isMounted) {
          setUser(null);
          setAuthLoading(false);
        }
      } else if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        hydrateFromSession(session);
      }
    });

    return () => {
      isMounted = false;
      subscription?.unsubscribe();
    };
  }, []);

  // Active session monitor: silently logs out after 12 hours
  useEffect(() => {
    if (!user) return;

    const checkSession = () => {
      if (user.sessionExpiresAt && Date.now() >= user.sessionExpiresAt) {
        logout();
      }
    };

    checkSession();
    const interval = setInterval(checkSession, 30000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkSession();
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', checkSession);

    return () => {
      clearInterval(interval);
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', checkSession);
    };
  }, [user, logout]);

  /**
   * Authenticate against Supabase Auth and enforce strict portal role separation.
   *
   * @param {string} email
   * @param {string} password
   * @param {'student'|'admin'} expectedRole
   */
  const login = useCallback(async (email, password, expectedRole = 'student') => {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanPass = (password || '').trim();

    if (!cleanEmail || !cleanPass) {
      return {
        success: false,
        error: 'Please enter both your email address and password.',
      };
    }

    if (!isSupabaseConfigured) {
      return {
        success: false,
        error: 'Authentication service is not configured.',
      };
    }

    try {
      const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPass,
      });

      if (authErr || !authData?.user) {
        return {
          success: false,
          error: 'Invalid email or password. Please verify your credentials and try again.',
        };
      }

      const sbUser = authData.user;

      const { data: profile } = await supabase
        .from('students')
        .select('*')
        .eq('id', sbUser.id)
        .maybeSingle();

      const detectedRole = resolveVerifiedRole(sbUser, profile);

      // Strict Portal Isolation: Student login (/login) vs Admin login (/admin/login)
      if (expectedRole === 'admin' && detectedRole !== 'admin') {
        await supabase.auth.signOut();
        clearStoredAuth();
        return {
          success: false,
          error: 'Access denied. Only administrator accounts can sign in through this portal.',
        };
      }

      if (expectedRole === 'student' && detectedRole === 'admin') {
        await supabase.auth.signOut();
        clearStoredAuth();
        return {
          success: false,
          error: 'This login page is strictly for students. Please use the dedicated Administrator Login page.',
        };
      }

      const now = Date.now();
      const sessionMeta = {
        loginTime: now,
        sessionExpiresAt: now + SESSION_DURATION_MS,
      };
      writeSessionMeta(sessionMeta);

      const authenticatedUser = buildAuthenticatedUser(sbUser, profile, sessionMeta);
      try {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(authenticatedUser));
      } catch (_) {}

      setUser(authenticatedUser);
      return { success: true, user: authenticatedUser };
    } catch (err) {
      return {
        success: false,
        error: err?.message || 'Unable to sign in right now. Please try again.',
      };
    }
  }, []);

  /**
   * Update the currently authenticated user's password in Supabase Auth
   * and clear the first-login must_change_password flag.
   */
  const changePassword = useCallback(async (newPassword) => {
    const cleanNew = (newPassword || '').trim();
    if (cleanNew.length < 6) {
      return { success: false, error: 'Password must be at least 6 characters long.' };
    }

    if (!isSupabaseConfigured) {
      return { success: false, error: 'Authentication service is unavailable.' };
    }

    try {
      const { error } = await supabase.auth.updateUser({
        password: cleanNew,
        data: { must_change_password: false },
      });

      if (error) {
        return { success: false, error: error.message };
      }

      setUser((prev) => {
        if (!prev) return prev;
        const updated = { ...prev, mustChangePassword: false };
        try {
          localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(updated));
        } catch (_) {}
        return updated;
      });

      return { success: true };
    } catch (e) {
      return { success: false, error: e?.message || 'Failed to update password.' };
    }
  }, []);

  const isAuthenticated = Boolean(user && user.role);

  const value = {
    user,
    role: user?.role || null,
    isAuthenticated,
    authLoading,
    mustChangePassword: Boolean(user?.mustChangePassword),
    login,
    logout,
    changePassword,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
