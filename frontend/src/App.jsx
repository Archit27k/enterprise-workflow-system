// src/App.jsx
// ─────────────────────────────────────────────────────────────────
//  Root Application Component
//  – Sets up React Router with all routes
//  – Wraps the tree with AuthProvider + KanbanProvider
//  – Implements role-based route protection
//  – Provides global toast notifications
// ─────────────────────────────────────────────────────────────────

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'

import { AuthProvider, useAuth }  from './context/AuthContext'
import { KanbanProvider }         from './context/KanbanContext'
import ProtectedRoute             from './components/common/ProtectedRoute'
import LoadingSpinner             from './components/common/LoadingSpinner'

// ── Pages (lazy-loadable in a future optimisation)
import LoginPage     from './pages/LoginPage'
import RegisterPage  from './pages/RegisterPage'
import DashboardPage from './pages/DashboardPage'
import KanbanPage    from './pages/KanbanPage'
import ProjectsPage  from './pages/ProjectsPage'
import UsersPage     from './pages/UsersPage'

// ── Layout wrapper
import AppLayout from './components/common/AppLayout'

// ─────────────────────────────────────────
//  Root redirect: sends / → /dashboard or /login
// ─────────────────────────────────────────
const RootRedirect = () => {
  const { isAuthenticated, isInitialized } = useAuth()

  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <LoadingSpinner size="lg" text="Starting up..." />
      </div>
    )
  }

  return isAuthenticated
    ? <Navigate to="/dashboard" replace />
    : <Navigate to="/login"     replace />
}

// ─────────────────────────────────────────
//  App Router
// ─────────────────────────────────────────
const AppRouter = () => {
  return (
    <Routes>
      {/* ── Root */}
      <Route path="/" element={<RootRedirect />} />

      {/* ── Public routes (redirect to dashboard if already logged in) */}
      <Route path="/login"    element={<LoginPage />}    />
      <Route path="/register" element={<RegisterPage />} />

      {/* ── Protected routes (require authentication) */}
      <Route
        element={
          <ProtectedRoute>
            <KanbanProvider>
              <AppLayout />
            </KanbanProvider>
          </ProtectedRoute>
        }
      >
        {/* All authenticated users */}
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/kanban"    element={<KanbanPage />}    />
        <Route path="/projects"  element={<ProjectsPage />}  />

        {/* Admin only */}
        <Route
          path="/users"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <UsersPage />
            </ProtectedRoute>
          }
        />

        {/* Fallback for unknown protected routes */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>

      {/* Global 404 fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

// ─────────────────────────────────────────
//  AppLayout (Sidebar + Main content area)
//  Defined here to avoid circular deps
// ─────────────────────────────────────────

// ─────────────────────────────────────────
//  Root App
// ─────────────────────────────────────────
const App = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRouter />

        {/* Global toast notifications */}
        <Toaster
          position="top-right"
          gutter={8}
          toastOptions={{
            duration: 4000,
            style: {
              background: '#fff',
              color:       '#111827',
              border:      '1px solid #e5e7eb',
              borderRadius:'0.75rem',
              boxShadow:   '0 10px 15px -3px rgba(0,0,0,0.1)',
              fontSize:    '0.875rem',
              padding:     '12px 16px',
            },
            success: {
              iconTheme: { primary: '#10b981', secondary: '#fff' },
            },
            error: {
              iconTheme:    { primary: '#ef4444', secondary: '#fff' },
              duration:      5000,
            },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App