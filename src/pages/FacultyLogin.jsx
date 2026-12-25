/**
 * FacultyLogin — Dedicated Faculty & Scholar Login Portal (/faculty/login)
 *
 * Strictly isolated from Student (/login) and Administrator (/admin/login) portals:
 * - Authenticates role: 'instructor' only
 * - Supports self-service Forgot Password via admin@ilmessentials.pk
 */

import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  Loader2,
  GraduationCap,
  ArrowRight,
  LogOut,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import logoWhite from '../assets/logo-white.png';

export default function FacultyLogin() {
  const navigate = useNavigate();
  const { user, isAuthenticated, authLoading, login, logout } = useAuth();

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Forgot password state
  const [showForgotForm, setShowForgotForm] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetError, setResetError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setIsLoading(true);
    try {
      const res = await login(formData.email, formData.password, 'instructor');
      if (res.success) {
        navigate('/faculty');
      } else {
        setErrorMessage(res.error || 'Authentication failed. Please verify your credentials.');
      }
    } catch (_) {
      setErrorMessage('A network error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendResetLink = async (e) => {
    e.preventDefault();
    setResetError('');
    const cleanEmail = (resetEmail || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setResetError('Please enter your registered faculty email address.');
      return;
    }
    if (!isSupabaseConfigured) {
      setResetError('Password reset service is currently unavailable.');
      return;
    }
    setResetLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/reset-password?portal=faculty`,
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

  return (
    <div className="min-h-screen bg-primary-950 flex flex-col justify-center items-center p-4 sm:p-6 text-white relative overflow-hidden">
      <div className="pointer-events-none absolute -top-32 -right-32 w-96 h-96 rounded-full bg-gold-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-emerald-500/10 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md relative z-10 space-y-6"
      >
        <div className="text-center space-y-2.5">
          <img src={logoWhite} alt="ilm essentials" className="h-9 w-auto mx-auto object-contain" />
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-emerald-200 text-[11px] font-semibold tracking-wide">
            <GraduationCap size={14} />
            <span>Faculty Portal</span>
          </div>
          <p className="text-xs text-primary-200/80">
            Manage quizzes, reading materials &amp; downloadable resources for your assigned courses
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md p-6 shadow-elevated space-y-5">
          {authLoading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-primary-200 text-xs">
              <Loader2 className="w-4 h-4 animate-spin text-gold-400" />
              <span>Verifying faculty session...</span>
            </div>
          ) : isAuthenticated && user?.role === 'instructor' ? (
            <div className="space-y-4 text-center">
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">{user.name}</p>
                <p className="text-xs text-primary-200">{user.email}</p>
              </div>
              <Link
                to="/faculty"
                className="w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 bg-gold-500 hover:bg-gold-400 text-primary-950 transition-all shadow-md"
              >
                <span>Open Faculty Portal</span>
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
                onClick={() => {
                  setShowForgotForm(false);
                  setResetSent(false);
                  setResetError('');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-200 hover:text-gold-300 transition-colors cursor-pointer"
              >
                <ArrowLeft size={14} />
                <span>Back to Faculty Sign In</span>
              </button>

              {resetSent ? (
                <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-100 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-xs text-emerald-200">
                    <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                    <span>Password Reset Link Sent</span>
                  </div>
                  <p className="text-xs leading-relaxed text-emerald-100/90">
                    If a faculty account exists for <span className="font-semibold text-white">{resetEmail}</span>, a secure reset link has been sent from{' '}
                    <span className="font-semibold text-white">admin@ilmessentials.pk</span>.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSendResetLink} className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="font-heading font-bold text-sm text-white">Reset Faculty Password</h3>
                    <p className="text-xs text-primary-200/90 leading-relaxed">
                      Enter your registered faculty email address to receive a one-time password reset link.
                    </p>
                  </div>

                  {resetError && (
                    <div className="p-3 rounded-xl bg-red-500/20 border border-red-500/40 text-red-200 text-xs font-medium">
                      {resetError}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-primary-200 mb-1.5">
                      Faculty Email
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-primary-300" />
                      <input
                        type="email"
                        required
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-white/15 bg-white/10 text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-gold-400/40 focus:border-gold-400"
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
              {isAuthenticated && user?.role !== 'instructor' && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs">
                  Currently signed in as {user.role} ({user.email}). Sign in below with a faculty account.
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
                    Faculty Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-primary-300" />
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-white/15 bg-white/10 text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-gold-400/40 focus:border-gold-400"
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
                      onClick={() => {
                        setResetEmail(formData.email || '');
                        setShowForgotForm(true);
                      }}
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
                    'Sign In to Faculty Portal'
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
