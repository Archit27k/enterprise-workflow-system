// src/hooks/useAuth.js
// ─────────────────────────────────────────────────────────────────
//  useAuth — convenience re-export of the AuthContext hook.
//  Components can import from either:
//    import { useAuth } from '../context/AuthContext'
//    import { useAuth } from '../hooks/useAuth'        ← this file
//  Both are identical. This file exists for hook-folder convention.
// ─────────────────────────────────────────────────────────────────

export { useAuth, default as AuthContext } from '../context/AuthContext'

// ── Convenience role-check hook for components that only need
//    a quick boolean without destructuring the full context.
import { useAuth as _useAuth } from '../context/AuthContext'

/**
 * useRole()
 * Returns { isAdmin, isManager, isEmployee, hasRole, role }
 */
export const useRole = () => {
  const { user, isAdmin, isManager, isEmployee, hasRole } = _useAuth()
  return {
    role:       user?.role  || null,
    isAdmin,
    isManager,  // true for MANAGER _and_ ADMIN
    isEmployee,
    hasRole,    // hasRole('ADMIN','MANAGER') → boolean
    // Strict role checks (exact match only)
    isStrictManager:  user?.role === 'MANAGER',
    isStrictAdmin:    user?.role === 'ADMIN',
  }
}

export default _useAuth