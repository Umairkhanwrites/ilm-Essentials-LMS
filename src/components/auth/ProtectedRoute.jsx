/**
 * ProtectedRoute — Route Guard for Role-Based Access Control (RBAC)
 *
 * Waits for live Supabase JWT session verification before rendering protected views.
 * Directs unauthenticated admin requests strictly to /admin/login
 * and unauthenticated student requests strictly to /login.
 */

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ children, requiredRole, allowAdmin = false }) {
  const { user, isAuthenticated, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-sand-50 flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-primary-900 text-xs font-semibold">
          <Loader2 className="w-4 h-4 animate-spin text-primary-700" />
          <span>Verifying secure session...</span>
        </div>
      </div>
    );
  }

  // 1. Admin Route Protection: if not authenticated or not an admin, send strictly to /admin/login
  if (requiredRole === 'admin') {
    if (!isAuthenticated || user?.role !== 'admin') {
      return <Navigate to="/admin/login" state={{ from: location }} replace />;
    }
    return children;
  }

  // 2. Unauthenticated Check for student routes: send strictly to /login
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 3. Admin attempting to view student routes -> allow only if preview explicitly enabled
  if (requiredRole === 'student' && user?.role === 'admin') {
    if (allowAdmin) {
      return children;
    }
    return <Navigate to="/admin" replace />;
  }

  return children;
}
