/**
 * AdminLogin — Dedicated Staff & Administrator Login Portal (/admin/login)
 *
 * Strictly isolated from the student login portal (/login):
 * - Authenticates role: 'admin' only
 * - Rejects student/non-admin accounts
 * - Redirects authenticated administrators directly to /admin
 */

import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock, Mail, Eye, EyeOff, Loader2, ShieldCheck, ArrowRight, LogOut, ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import logoWhite from '../assets/logo-white.png';

export default function AdminLogin() {
  const navigate = useNavigate();
  const { user, isAuthenticated, authLoading, login, logout } = useAuth();

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Self-service Forgot Password state for administrators
  const [showForgotForm, setShowForgotForm] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetError, setResetError] = useState('');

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
  };

  const handleSendResetLink = async (e) => {
    e.preventDefault();
    setResetError('');
    const cleanEmail = (resetEmail || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setResetError('Please enter your administrator email address.');
      return;
    }
    if (!isSupabaseConfigured) {
      setResetError('Password reset service is currently unavailable.');
      return;
    }

    setResetLoading(true);
    try {
      const { data: isSuperAdmin, error: checkErr } = await supabase.rpc('is_super_admin_email', {
        p_email: cleanEmail,
      });

      if (checkErr) {
        setResetError('Unable to verify Super Admin email right now. Please try again.');
        return;
      }

      if (!isSuperAdmin) {
        setResetError(
          'Password reset is restricted to the Super Admin email only. Sub-admins should contact the Super Admin to reset their password.'
        );
        return;
      }

      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/reset-password?portal=admin`,
      });
      if (error) {
        setResetError(error.message || 'Could not send reset email. Please try again.');
      } else {
        setResetSent(true);
      }
    } catch (err) {
      setResetError(err?.message || 'A network error occurred. Please try again.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setIsLoading(true);

    try {
      const res = await login(formData.email, formData.password, 'admin');
      if (res.success) {
        navigate('/admin');
      } else {
        setErrorMessage(res.error || 'Authentication failed. Please verify credentials.');
      }
    } catch (err) {
      setErrorMessage('A network error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-primary-950 flex flex-col justify-center items-center p-4 sm:p-6 text-white relative overflow-hidden">
      {/* Decorative ambient glows */}
      <div className="pointer-events-none absolute -top-32 -right-32 w-96 h-96 rounded-full bg-gold-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-primary-800/20 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md relative z-10 space-y-6"
      >
        {/* Top Brand Logo & Admin Badge (Stays strictly within Admin Portal) */}
        <div className="text-center space-y-2.5">
          <img src={logoWhite} alt="ilm essentials" className="h-9 w-auto mx-auto object-contain" />
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-gold-300 text-[11px] font-semibold tracking-wide">
            <ShieldCheck size={13} />
            <span>Administrator Portal</span>
          </div>
        </div>

        {/* Credentials Card */}
        <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md p-6 shadow-elevated space-y-5">
          {authLoading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-primary-200 text-xs">
              <Loader2 className="w-4 h-4 animate-spin text-gold-400" />
              <span>Verifying administrator session...</span>
            </div>
          ) : isAuthenticated && user?.role === 'admin' ? (
            <div className="space-y-4 text-center">
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">{user.name}</p>
                <p className="text-xs text-primary-200">{user.email}</p>
              </div>
              <Link
                to="/admin"
                className="w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 bg-gold-500 hover:bg-gold-400 text-primary-950 transition-all shadow-md"
              >
                <span>Continue to Admin Dashboard</span>
                <ArrowRight size={15} />
              </Link>
              <button
                type="button"
                onClick={logout}
                className="w-full py-2.5 px-4 rounded-xl font-semibold text-xs text-red-200 hover:bg-red-500/20 border border-red-400/30 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          ) : showForgotForm ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={closeForgotForm}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-200 hover:text-gold-300 transition-colors cursor-pointer"
              >
                <ArrowLeft size={14} />
                <span>Back to Admin Sign In</span>
              </button>

              {resetSent ? (
                <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-100 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-xs text-emerald-200">
                    <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                    <span>Password Reset Link Sent</span>
                  </div>
                  <p className="text-xs leading-relaxed text-emerald-100/90">
                    A secure one-time password reset link has been sent to the Super Admin inbox (<span className="font-semibold text-white">{resetEmail}</span>). Check your inbox and spam folder.
                  </p>
                  <button
                    type="button"
                    onClick={closeForgotForm}
                    className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-gold-300 underline hover:text-gold-200 cursor-pointer"
                  >
                    Return to Admin Sign In
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSendResetLink} className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="font-heading font-bold text-sm text-white">Reset Super Admin Password</h3>
                    <p className="text-xs text-primary-200/90 leading-relaxed">
                      Enter the Super Admin email address to receive a one-time reset link. Sub-admins should contact the Super Admin to reset their password.
                    </p>
                  </div>

                  {resetError && (
                    <div className="p-3 rounded-xl bg-red-500/20 border border-red-500/40 text-red-200 text-xs font-medium">
                      {resetError}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-primary-200 mb-1.5">
                      Administrator Email
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-primary-300" />
                      <input
                        type="email"
                        required
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder=""
                        className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-white/15 bg-white/10 text-white placeholder:text-primary-300/60 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-gold-400/40 focus:border-gold-400"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="w-full py-3 px-6 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 bg-gold-500 hover:bg-gold-400 text-primary-950 transition-all shadow-md cursor-pointer disabled:opacity-70"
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
          ) : (
            <>
              {isAuthenticated && user?.role !== 'admin' && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs flex items-center justify-between gap-2">
                  <span>Signed in as student ({user.email}). Sign in below with an admin account.</span>
                </div>
              )}

              {errorMessage && (
                <div className="p-3 rounded-xl bg-red-500/20 border border-red-500/40 text-red-200 text-xs font-medium">
                  {errorMessage}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-primary-200 mb-1.5">
                    Administrator Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-primary-300" />
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder=""
                      className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-white/15 bg-white/10 text-white placeholder:text-primary-300/60 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-gold-400/40 focus:border-gold-400"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-primary-200">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={openForgotForm}
                      className="text-xs text-gold-300 hover:text-gold-200 font-medium cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-primary-300" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-white/15 bg-white/10 text-white placeholder:text-primary-300/60 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-gold-400/40 focus:border-gold-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-primary-300 hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 px-6 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 bg-gold-500 hover:bg-gold-400 text-primary-950 transition-all shadow-md cursor-pointer disabled:opacity-70 mt-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    'Sign In to Admin Portal'
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
