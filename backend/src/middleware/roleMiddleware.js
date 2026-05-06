// src/middleware/roleMiddleware.js
// ─────────────────────────────────────────────────────────────────
//  Role-Based Access Control (RBAC) Middleware
//
//  Usage:  router.get('/admin-only', protect, authorize('ADMIN'), handler)
//          router.get('/mgr-or-admin', protect, authorize('ADMIN','MANAGER'), handler)
//
//  Role Hierarchy:
//    ADMIN    → Full system access (user management, all projects, all tasks)
//    MANAGER  → Project management (create projects, assign tasks, view dashboards)
//    EMPLOYEE → Task-level access (view & update their own assigned tasks)
// ─────────────────────────────────────────────────────────────────

/**
 * authorize(...roles)
 * Returns a middleware function that checks if req.user.role
 * is included in the allowed roles list.
 * MUST be used AFTER the `protect` middleware.
 *
 * @param  {...string} roles - One or more allowed Role enum values
 * @returns Express middleware
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    // protect() must have run first and set req.user
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required before authorization check.',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access forbidden. Required role(s): ${roles.join(
          ' or '
        )}. Your role: ${req.user.role}.`,
        code: 'INSUFFICIENT_PERMISSIONS',
      });
    }

    next();
  };
};

/**
 * isSelfOrAdmin
 * Allows the request if the authenticated user is accessing
 * their own resource OR if they are an ADMIN.
 * Expects the target user id in req.params.id
 */
const isSelfOrAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.',
    });
  }

  const isAdmin = req.user.role === 'ADMIN';
  const isSelf = req.user.id === req.params.id;

  if (!isAdmin && !isSelf) {
    return res.status(403).json({
      success: false,
      message: 'Access forbidden. You can only modify your own profile.',
    });
  }

  next();
};

module.exports = { authorize, isSelfOrAdmin };