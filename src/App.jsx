/**
 * App — Root Application with Centralized AuthProvider and Role Guards (RBAC)
 *
 * Dedicated Account Isolation:
 * - Student Access: /dashboard, /courses, /course/:id, /library
 * - Administrator Access: /admin
 * - Student Login: /login
 * - Staff/Admin Login: /admin/login
 */

import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import DevToolsGuard from './components/security/DevToolsGuard';

import Dashboard from './pages/Dashboard';
import CourseView from './pages/CourseView';
import MyCourses from './pages/MyCourses';
import ELibrary from './pages/ELibrary';
import AcademicSchedule from './pages/AcademicSchedule';
import StudentAccounts from './pages/StudentAccounts';
import AdminDashboard from './pages/AdminDashboard';
import CreateCourse from './pages/CreateCourse';
import Login from './pages/Login';
import AdminLogin from './pages/AdminLogin';
import FacultyLogin from './pages/FacultyLogin';
import FacultyDashboard from './pages/FacultyDashboard';
import ResetPassword from './pages/ResetPassword';
import Signup from './pages/Signup';
import NotFound from './pages/NotFound';
import { SHOW_STUDENT_ACCOUNTS } from './config/featureFlags';

/** Root route router — directs guests to /login, students to /dashboard, admins to /admin */
function RootRoute() {
  const { user, isAuthenticated, authLoading } = useAuth();
  if (authLoading) {
    return null;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (user?.role === 'admin') {
    return <Navigate to="/admin" replace />;
  }
  if (user?.role === 'instructor') {
    return <Navigate to="/faculty" replace />;
  }
  return <Navigate to="/dashboard" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <DevToolsGuard />
      <BrowserRouter>
        <Routes>
          {/* Default entry point: direct to /login if unauthenticated */}
          <Route path="/" element={<RootRoute />} />

          {/* Dedicated Login & Admissions Endpoints */}
          <Route path="/login" element={<Login />} />
          <Route path="/student/login" element={<Login />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/faculty/login" element={<FacultyLogin />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/apply" element={<Signup />} />
          <Route path="/forgot-password" element={<Navigate to="/login?forgot=1" replace />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* Protected Student Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute requiredRole="student">
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/course/:id"
            element={
              <ProtectedRoute requiredRole="student" allowAdmin>
                <CourseView />
              </ProtectedRoute>
            }
          />
          <Route
            path="/courses"
            element={
              <ProtectedRoute requiredRole="student">
                <MyCourses />
              </ProtectedRoute>
            }
          />
          <Route
            path="/library"
            element={
              <ProtectedRoute>
                <ELibrary />
              </ProtectedRoute>
            }
          />
          <Route
            path="/schedule"
            element={
              <ProtectedRoute requiredRole="student">
                <AcademicSchedule />
              </ProtectedRoute>
            }
          />
          <Route
            path="/accounts"
            element={
              SHOW_STUDENT_ACCOUNTS ? (
                <ProtectedRoute requiredRole="student">
                  <StudentAccounts />
                </ProtectedRoute>
              ) : (
                <Navigate to="/dashboard" replace />
              )
            }
          />

          {/* Protected Faculty Routes */}
          <Route
            path="/faculty"
            element={
              <ProtectedRoute requiredRole="instructor">
                <FacultyDashboard />
              </ProtectedRoute>
            }
          />

          {/* Protected Administrator Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute requiredRole="admin">
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/courses/new"
            element={
              <ProtectedRoute requiredRole="admin">
                <CreateCourse />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/courses/edit/:id"
            element={
              <ProtectedRoute requiredRole="admin">
                <CreateCourse />
              </ProtectedRoute>
            }
          />

          {/* 404 Not Found Catch-All */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
