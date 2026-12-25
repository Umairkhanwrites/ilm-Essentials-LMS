/**
 * LoginForm — Dedicated Student Authentication Form
 *
 * Dedicated strictly to students accessing:
 * - /dashboard
 * - /courses
 * - /course/:id
 * - /library
 */

import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, LogIn, Loader2, CheckCircle2, ArrowLeft, ShieldAlert, KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { supabase, isSupabaseConfigured } from '../../services/supabase';

export default function LoginForm() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { login } = useAuth();

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: true,
  });

  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [sessionNotice, setSessionNotice] = useState('');

  // Self-service Forgot Password state
  const [showForgotForm, setShowForgotForm] = useState(() => searchParams.get('forgot') === '1');
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetError, setResetError] = useState('');

  useEffect(() => {
    try {
      const kickedReason = sessionStorage.getItem('ilm_session_kicked_reason');
      if (kickedReason) {
        setSessionNotice(kickedReason);
        sessionStorage.removeItem('ilm_session_kicked_reason');
      }
    } catch (_) {}
  }, []);

  const openForgotForm = () => {
    setResetEmail(formData.email || '');
    setResetSent(false);
    setResetError('');
    setShowForgotForm(true);
  };

  const closeForgotForm = () => {
    setShowForgotForm(false);
    setResetSent(false);
    setResetError('');
    if (searchParams.get('forgot')) {
      searchParams.delete('forgot');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const handleSendResetLink = async (e) => {
    e.preventDefault();
    setResetError('');
    const cleanEmail = (resetEmail || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setResetError('Please enter your registered student email address.');
      return;
    }
    if (!isSupabaseConfigured) {
      setResetError('Password reset service is currently unavailable.');
      return;
    }

    setResetLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        setResetError(error.message || 'Could not send reset email. Please try again in a moment.');
      } else {
        setResetSent(true);
      }
    } catch (err) {
      setResetError(err?.message || 'An unexpected error occurred. Please try again.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setIsLoading(true);

    try {
      const res = await login(formData.email, formData.password, 'student');
      if (res.success) {
        navigate('/dashboard');
      } else {
        setErrorMessage(res.error || 'Failed to sign in.');
      }
    } catch (err) {
      setErrorMessage('An unexpected error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  if (showForgotForm) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={closeForgotForm}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-primary-800 transition-colors cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Back to Sign In</span>
        </button>

        {resetSent ? (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
            <div className="flex items-center gap-2 font-bold text-xs">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>Password Reset Link Sent</span>
            </div>
            <p className="text-xs leading-relaxed text-emerald-800">
              If an account exists for <span className="font-semibold">{resetEmail}</span>, we have emailed a secure one-time link from{' '}
              <span className="font-semibold">admin@ilmessentials.pk</span>. Please check your inbox and spam folder.
            </p>
            <button
              type="button"
              onClick={closeForgotForm}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-primary-900 underline hover:text-primary-700 cursor-pointer"
            >
              Return to Sign In
            </button>
          </div>
        ) : (
          <form onSubmit={handleSendResetLink} className="space-y-4" noValidate>
            <div className="space-y-1">
              <h3 className="font-heading font-bold text-sm text-ink-900">Reset Your Password</h3>
              <p className="text-xs text-ink-500 leading-relaxed">
                Enter your registered student email and we will send you a secure one-time link to set a new password.
              </p>
            </div>

            {resetError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {resetError}
              </div>
            )}

            <div>
              <label htmlFor="reset-email" className="block text-xs font-semibold text-ink-700 mb-1.5">
                Student Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder=""
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-sand-200 bg-white text-ink-900 placeholder:text-ink-400 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={resetLoading}
              className="w-full py-3 px-6 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 bg-primary-900 hover:bg-primary-800 active:bg-primary-950 text-white transition-all shadow-sm cursor-pointer disabled:opacity-70"
            >
              {resetLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Sending reset link...
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  Send Password Reset Link
                </>
              )}
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* ── Single-Device Kick Notice ── */}
      {sessionNotice && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="leading-snug">{sessionNotice}</p>
        </div>
      )}

      {/* ── Error Banner ── */}
      {errorMessage && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {errorMessage}
        </div>
      )}

      {/* ── Login Form ── */}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="student-email" className="block text-xs font-semibold text-ink-700 mb-1.5">
            Student Email
          </label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
            <input
              id="student-email"
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder=""
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-sand-200 bg-white text-ink-900 placeholder:text-ink-400 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="student-pass" className="block text-xs font-semibold text-ink-700">
              Password
            </label>
            <button
              type="button"
              onClick={openForgotForm}
              className="text-xs text-primary-700 hover:text-primary-900 font-medium cursor-pointer"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
            <input
              id="student-pass"
              type={showPassword ? 'text' : 'password'}
              required
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="••••••••"
              className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-sand-200 bg-white text-ink-900 placeholder:text-ink-400 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 cursor-pointer group">
            <input
              type="checkbox"
              checked={formData.rememberMe}
              onChange={(e) => setFormData({ ...formData, rememberMe: e.target.checked })}
              className="w-4 h-4 rounded border-sand-300 text-primary-700 focus:ring-primary-500"
            />
            <span className="text-xs text-ink-600 group-hover:text-ink-800">
              Remember my session
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3 px-6 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 bg-primary-900 hover:bg-primary-800 active:bg-primary-950 text-white transition-all shadow-sm cursor-pointer disabled:opacity-70"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              <LogIn className="w-4 h-4" />
              Sign In to Student Dashboard
            </>
          )}
        </button>
      </form>
    </div>
  );
}
