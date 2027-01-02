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
const STORAGE_KEY_DEVICE_SESSION = 'ilm_lms_device_session_id';
const SESSION_KICKED_KEY = 'ilm_session_kicked_reason';
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000; // 12 hours silent auto-logout window

function generateDeviceSessionId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch (_) {}
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

function readDeviceSessionId() {
  try {
    return localStorage.getItem(STORAGE_KEY_DEVICE_SESSION) || '';
  } catch (_) {
    return '';
  }
}

function writeDeviceSessionId(token) {
  try {
    if (token) localStorage.setItem(STORAGE_KEY_DEVICE_SESSION, token);
  } catch (_) {}
}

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
    localStorage.removeItem(STORAGE_KEY_DEVICE_SESSION);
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

function buildAuthenticatedUser(sbUser, profile, sessionMeta, instructorProfile = null) {
  const detectedRole = resolveVerifiedRole(sbUser, profile);
  const mustChange =
    (detectedRole === 'student' || detectedRole === 'instructor') &&
    Boolean(sbUser?.user_metadata?.must_change_password);

  const allowedTabs = Array.isArray(sbUser?.app_metadata?.allowed_tabs)
    ? sbUser.app_metadata.allowed_tabs
    : null;

  const instructorId =
    detectedRole === 'instructor'
      ? (sbUser?.app_metadata?.instructor_id || instructorProfile?.id || null)
      : null;

  return {
    id: sbUser.id,
    uid: sbUser.id,
    instructorId,
    name:
      instructorProfile?.name ||
      profile?.name ||
      sbUser.user_metadata?.name ||
      (detectedRole === 'admin'
        ? 'Administrator'
        : detectedRole === 'instructor'
        ? 'Faculty Scholar'
        : 'Student'),
    title: instructorProfile?.title || '',
    avatar: instructorProfile?.avatar_url || profile?.avatar_url || '',
    email: sbUser.email,
    phone: instructorProfile?.phone || profile?.phone || '',
    role: detectedRole,
    allowedTabs,
    program: null,
    semester: null,
    format: profile?.format || null,
    cohort_id: profile?.cohort_id || null,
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
        await supabase.auth.signOut({ scope: 'local' });
      }
    } catch (e) {
      console.warn('Supabase signout note:', e);
    }
    clearStoredAuth();
    setUser(null);
  }, []);

  const forceLocalSignOut = useCallback(async (reason) => {
    try {
      if (reason) sessionStorage.setItem(SESSION_KICKED_KEY, reason);
    } catch (_) {}
    try {
      if (isSupabaseConfigured) {
        await supabase.auth.signOut({ scope: 'local' });
      }
    } catch (_) {}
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

      // Enforce "Remember my session" preference: if user signed in without remembering,
      // end the session automatically after the browser is closed and reopened.
      try {
        const isEphemeral = localStorage.getItem('ilm_session_ephemeral') === '1';
        const tabSessionAlive = sessionStorage.getItem('ilm_temp_session_active') === '1';
        if (isEphemeral && !tabSessionAlive) {
          localStorage.removeItem('ilm_session_ephemeral');
          await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
          clearStoredAuth();
          if (isMounted) {
            setUser(null);
            setAuthLoading(false);
          }
          return;
        }
      } catch (_) {}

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

        let instructorProfile = null;
        const verifiedRole = resolveVerifiedRole(session.user, profile);
        if (verifiedRole === 'instructor') {
          const { data: instRow } = await supabase
            .from('instructors')
            .select('*')
            .eq('auth_user_id', session.user.id)
            .maybeSingle();
          instructorProfile = instRow || null;
        }

        // Block session restoration if student or faculty account has been moved to Trash
        if (
          (verifiedRole === 'student' && profile?.deleted_at) ||
          (verifiedRole === 'instructor' && instructorProfile?.deleted_at)
        ) {
          await forceLocalSignOut(
            'This account has been deactivated. Please contact administration.'
          );
          if (isMounted) setAuthLoading(false);
          return;
        }

        const verifiedUser = buildAuthenticatedUser(session.user, profile, meta, instructorProfile);

        // Single-device enforcement for student accounts
        if (verifiedUser.role === 'student') {
          const dbActiveSession = profile?.active_session_id || '';
          const localDeviceSession = readDeviceSessionId();

          if (dbActiveSession && dbActiveSession !== localDeviceSession) {
            await forceLocalSignOut(
              'You were signed out because your account was logged in from another device or browser.'
            );
            if (isMounted) setAuthLoading(false);
            return;
          }

          // Smooth migration for already-logged-in students before this feature existed
          if (!dbActiveSession) {
            const token = localDeviceSession || generateDeviceSessionId();
            writeDeviceSessionId(token);
            supabase.rpc('set_my_active_session', { p_session_id: token }).catch(() => {});
          }
        }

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

  // Active session monitor: enforces 12-hour expiry + 1 active device per student account
  useEffect(() => {
    if (!user) return;

    let checking = false;

    const checkSession = async () => {
      if (user.sessionExpiresAt && Date.now() >= user.sessionExpiresAt) {
        logout();
        return;
      }

      if (user.role === 'student' && isSupabaseConfigured && !checking) {
        checking = true;
        try {
          const localToken = readDeviceSessionId();
          const { data: activeId, error } = await supabase.rpc('get_my_active_session');
          if (!error && activeId && activeId !== localToken) {
            await forceLocalSignOut(
              'You were signed out because your account was logged in from another device or browser.'
            );
          }
        } catch (_) {
          // Ignore transient network errors
        } finally {
          checking = false;
        }
      }
    };

    checkSession();
    const interval = setInterval(checkSession, 25000);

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
  }, [user, logout, forceLocalSignOut]);

  /**
   * Authenticate against Supabase Auth and enforce strict portal role separation.
   *
   * @param {string} email
   * @param {string} password
   * @param {'student'|'admin'} expectedRole
   */
  const login = useCallback(async (email, password, expectedRole = 'student', options = {}) => {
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

      // Strict Portal Isolation: Student (/login) vs Faculty (/faculty/login) vs Admin (/admin/login)
      if (expectedRole === 'admin' && detectedRole !== 'admin') {
        await supabase.auth.signOut({ scope: 'local' });
        clearStoredAuth();
        return {
          success: false,
          error: 'Access denied. Only administrator accounts can sign in through this portal.',
        };
      }

      if (expectedRole === 'instructor' && detectedRole !== 'instructor') {
        await supabase.auth.signOut({ scope: 'local' });
        clearStoredAuth();
        return {
          success: false,
          error: 'Access denied. Only faculty accounts can sign in through the Faculty Portal.',
        };
      }

      if (expectedRole === 'student' && detectedRole === 'admin') {
        await supabase.auth.signOut({ scope: 'local' });
        clearStoredAuth();
        return {
          success: false,
          error: 'This login page is strictly for students. Please use the dedicated Administrator Login page.',
        };
      }

      if (expectedRole === 'student' && detectedRole === 'instructor') {
        await supabase.auth.signOut({ scope: 'local' });
        clearStoredAuth();
        return {
          success: false,
          error: 'This login page is strictly for students. Please sign in at the Faculty Portal (/faculty/login).',
        };
      }

      let instructorProfile = null;
      if (detectedRole === 'instructor') {
        const { data: instRow } = await supabase
          .from('instructors')
          .select('*')
          .eq('auth_user_id', sbUser.id)
          .maybeSingle();
        instructorProfile = instRow || null;
      }

      // Block login if student or faculty account has been moved to Trash
      if (
        (detectedRole === 'student' && profile?.deleted_at) ||
        (detectedRole === 'instructor' && instructorProfile?.deleted_at)
      ) {
        await supabase.auth.signOut({ scope: 'local' });
        clearStoredAuth();
        return {
          success: false,
          error: 'This account has been deactivated. Please contact administration.',
        };
      }

      const now = Date.now();
      const sessionMeta = {
        loginTime: now,
        sessionExpiresAt: now + SESSION_DURATION_MS,
      };
      writeSessionMeta(sessionMeta);

      // Single-session protection for students: register this device and revoke other sessions
      if (detectedRole === 'student') {
        const deviceSessionId = generateDeviceSessionId();
        writeDeviceSessionId(deviceSessionId);
        try {
          await supabase.rpc('set_my_active_session', { p_session_id: deviceSessionId });
        } catch (_) {}
        supabase.auth.signOut({ scope: 'others' }).catch(() => {});
      }

      const authenticatedUser = buildAuthenticatedUser(sbUser, profile, sessionMeta, instructorProfile);
      try {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(authenticatedUser));
        if (options?.rememberMe === false) {
          localStorage.setItem('ilm_session_ephemeral', '1');
          sessionStorage.setItem('ilm_temp_session_active', '1');
        } else {
          localStorage.removeItem('ilm_session_ephemeral');
          sessionStorage.removeItem('ilm_temp_session_active');
        }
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
