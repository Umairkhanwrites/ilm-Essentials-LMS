/**
 * Login — Dedicated Student Login Page (/login)
 *
 * Strictly isolated from the Administrator Login Portal (/admin/login).
 */

import React from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout';
import LoginForm from '../components/auth/LoginForm';
import { useAuth } from '../context/AuthContext';
import { LogOut, ArrowRight, Loader2 } from 'lucide-react';

export default function Login() {
  const { user, isAuthenticated, authLoading, logout } = useAuth();
  const isStudentSession = isAuthenticated && user?.role !== 'admin';

  return (
    <AuthLayout
      title={isStudentSession ? 'Welcome Back' : 'Student Sign In'}
      subtitle={
        isStudentSession
          ? 'You have an active student session in Ilm Essentials'
          : 'Access your enrolled classical Islamic sciences courses, lectures & e-Library'
      }
    >
      {authLoading ? (
        <div className="rounded-2xl border border-sand-200 bg-white p-8 shadow-xs flex items-center justify-center gap-2.5 text-primary-900 text-xs font-semibold">
          <Loader2 className="w-4 h-4 animate-spin text-primary-700" />
          <span>Verifying student session...</span>
        </div>
      ) : isStudentSession ? (
        <div className="rounded-2xl border border-sand-300 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-3.5 pb-4 border-b border-sand-200">
            <div className="h-12 w-12 rounded-full bg-primary-100 text-primary-900 flex items-center justify-center font-bold text-base ring-2 ring-primary-200 shrink-0">
              {user?.name?.[0] || 'S'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="font-heading font-bold text-base text-ink-900 truncate">
                  {user?.name}
                </p>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary-50 text-primary-800 border border-primary-200">
                  Student
                </span>
              </div>
              <p className="text-xs text-ink-500 truncate">{user?.email}</p>
            </div>
          </div>

          <p className="text-xs text-ink-600">
            You are currently signed in. You can proceed directly to your student learning dashboard or sign out to switch accounts.
          </p>

          <div className="space-y-2.5 pt-1">
            <Link
              to="/dashboard"
              className="w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 bg-primary-900 hover:bg-primary-800 text-white transition-all shadow-sm cursor-pointer"
            >
              <span>Go to Student Dashboard</span>
              <ArrowRight size={15} />
            </Link>

            <button
              type="button"
              onClick={logout}
              className="w-full py-2.5 px-4 rounded-xl font-semibold text-xs text-red-600 hover:bg-red-50 border border-red-200 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut size={14} />
              <span>Sign Out / Switch Account</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {isAuthenticated && user?.role === 'admin' && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between gap-2">
              <span>An administrator session is active. Sign in below with a student account to switch.</span>
              <button
                type="button"
                onClick={logout}
                className="text-[11px] font-bold underline text-amber-900 hover:text-amber-950 shrink-0 cursor-pointer"
              >
                Sign out
              </button>
            </div>
          )}
          <LoginForm />
        </div>
      )}
    </AuthLayout>
  );
}
