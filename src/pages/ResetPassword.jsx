/**
 * ResetPassword — Dedicated Self-Service Password Reset Page (/reset-password)
 *
 * Reached via the one-time recovery link sent from admin@ilmessentials.pk
 * when a student uses "Forgot password?" on /login.
 */

import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, Loader2, ArrowRight, KeyRound } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import { supabase, isSupabaseConfigured } from '../services/supabase';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const portal = searchParams.get('portal');
  const isAdminPortal = portal === 'admin';
  const isFacultyPortal = portal === 'faculty';
  const loginPath = isAdminPortal ? '/admin/login' : isFacultyPortal ? '/faculty/login' : '/login';
  const portalLabel = isAdminPortal ? 'Admin Portal' : isFacultyPortal ? 'Faculty Portal' : 'Student Portal';
  const [checkingLink, setCheckingLink] = useState(true);
  const [hasRecoverySession, setHasRecoverySession] = useState(false);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setCheckingLink(false);
      return;
    }

    let isMounted = true;
    let fallbackTimer = null;

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session?.user)) {
        setHasRecoverySession(true);
        setCheckingLink(false);
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!isMounted) return;
      if (session?.user) {
        setHasRecoverySession(true);
        setCheckingLink(false);
      } else {
        // Give Supabase a moment to finish exchanging URL hash / PKCE code if present
        fallbackTimer = setTimeout(async () => {
          const { data: { session: retrySession } } = await supabase.auth.getSession();
          if (!isMounted) return;
          setHasRecoverySession(Boolean(retrySession?.user));
          setCheckingLink(false);
        }, 1200);
      }
    });

    return () => {
      isMounted = false;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      subscription?.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanPass = password.trim();
    const cleanConfirm = confirmPassword.trim();

    if (cleanPass.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }
    if (cleanPass !== cleanConfirm) {
      setErrorMessage('Passwords do not match. Please re-enter both fields.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: cleanPass,
        data: { must_change_password: false },
      });

      if (error) {
        setErrorMessage(error.message || 'Unable to update your password. The link may have expired.');
        return;
      }

      // Sign out cleanly so the user starts a fresh single-device session on /login
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      setCompleted(true);
    } catch (err) {
      setErrorMessage(err?.message || 'An unexpected error occurred. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title={completed ? 'Password Updated' : 'Set a New Password'}
      subtitle={
        completed
          ? 'Your new password is active and ready to use'
          : 'Choose a strong private password for your Ilm Essentials account'
      }
    >
      {checkingLink ? (
        <div className="rounded-2xl border border-sand-200 bg-white p-8 shadow-xs flex items-center justify-center gap-2.5 text-primary-900 text-xs font-semibold">
          <Loader2 className="w-4 h-4 animate-spin text-primary-700" />
          <span>Verifying your password reset link...</span>
        </div>
      ) : completed ? (
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-xs space-y-4 text-center">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center mx-auto">
            <CheckCircle2 size={24} />
          </div>
          <div className="space-y-1">
            <h2 className="font-heading font-bold text-base text-ink-900">
              Password Changed Successfully
            </h2>
            <p className="text-xs text-ink-600 leading-relaxed">
              You can now sign in to the {portalLabel} using your email and new password.
            </p>
          </div>
          <Link
            to={loginPath}
            className="w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 bg-primary-900 hover:bg-primary-800 text-white transition-all shadow-sm"
          >
            <span>Sign In to {portalLabel}</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      ) : !hasRecoverySession ? (
        <div className="rounded-2xl border border-amber-200 bg-white p-6 shadow-xs space-y-4 text-center">
          <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto">
            <AlertCircle size={24} />
          </div>
          <div className="space-y-1">
            <h2 className="font-heading font-bold text-base text-ink-900">
              Reset Link Invalid or Expired
            </h2>
            <p className="text-xs text-ink-600 leading-relaxed">
              Password reset links expire for your security or can only be used once. Request a fresh reset link below.
            </p>
          </div>
          <Link
            to={isAdminPortal ? '/admin/login' : isFacultyPortal ? '/faculty/login' : '/login?forgot=1'}
            className="w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 bg-primary-900 hover:bg-primary-800 text-white transition-all shadow-sm"
          >
            <KeyRound size={15} />
            <span>Request New Reset Link</span>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {errorMessage}
            </div>
          )}

          <div>
            <label htmlFor="new-pass" className="block text-xs font-semibold text-ink-700 mb-1.5">
              New Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
              <input
                id="new-pass"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-sand-200 bg-white text-ink-900 placeholder:text-ink-400 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600 cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <p className="text-[11px] text-ink-400 mt-1">Minimum 6 characters.</p>
          </div>

          <div>
            <label htmlFor="confirm-pass" className="block text-xs font-semibold text-ink-700 mb-1.5">
              Confirm New Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
              <input
                id="confirm-pass"
                type={showConfirm ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-sand-200 bg-white text-ink-900 placeholder:text-ink-400 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600 cursor-pointer"
                aria-label={showConfirm ? 'Hide password' : 'Show password'}
              >
                {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-6 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 bg-primary-900 hover:bg-primary-800 active:bg-primary-950 text-white transition-all shadow-sm cursor-pointer disabled:opacity-70"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Updating password...
              </>
            ) : (
              <>
                <KeyRound className="w-4 h-4" />
                Save New Password
              </>
            )}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
