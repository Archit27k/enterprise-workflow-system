// src/routes/authRoutes.js
// ─────────────────────────────────────────────────────────────────
//  Authentication Routes
//
//  POST   /api/auth/register   → Register new user
//  POST   /api/auth/login      → Login + receive JWT tokens
//  GET    /api/auth/me         → Get current user (protected)
//  POST   /api/auth/refresh    → Refresh access token
//  POST   /api/auth/logout     → Logout (protected, logs action)
// ─────────────────────────────────────────────────────────────────

// src/routes/authRoutes.js
const express = require('express')
const router  = express.Router()
const {
  register, login, getMe,
  refreshToken, logout, debugRole,
} = require('../controllers/authController')
const { protect } = require('../middleware/authMiddleware')

// Public
router.post('/register', register)
router.post('/login',    login)
router.post('/refresh',  refreshToken)

// Protected
router.get('/me',     protect, getMe)
router.post('/logout', protect, logout)

// Dev-only debug — visit http://localhost:5000/api/auth/debug-role
// to see ALL users and their exact roles from the DB
router.get('/debug-role', debugRole)

module.exports = router