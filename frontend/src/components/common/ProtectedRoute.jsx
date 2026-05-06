// src/components/common/ProtectedRoute.jsx
// ─────────────────────────────────────────────────────────────────
//  Route guard component.
//  – Redirects to /login if not authenticated.
//  – Redirects to /dashboard if authenticated but wrong role.
//  – Shows a full-screen spinner during the auth initialization check.
// ─────────────────────────────────────────────────────────────────

import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import LoadingSpinner from './LoadingSpinner'

const ProtectedRoute = ({
  children,
  allowedRoles = [],   // e.g. ['ADMIN', 'MANAGER']
  redirectTo = '/login',
}) => {
  const { isAuthenticated, isInitialized, user } = useAuth()
  const location = useLocation()

  // ── Wait for auth check to complete before rendering anything
  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <LoadingSpinner size="lg" text="Loading application..." />
      </div>
    )
  }

  // ── Not authenticated → redirect to login
  if (!isAuthenticated) {
    return (
      <Navigate
        to={redirectTo}
        state={{ from: location.pathname }}
        replace
      />
    )
  }

  // ── Role check → redirect to dashboard if insufficient role
  if (allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    return (
      <Navigate
        to="/dashboard"
        state={{ unauthorized: true }}
        replace
      />
    )
  }

  return children
}

export default ProtectedRoute