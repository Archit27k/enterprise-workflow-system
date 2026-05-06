// src/routes/userRoutes.js
// ─────────────────────────────────────────────────────────────────
//  User Routes
//
//  GET    /api/users          → Get all users (ADMIN, MANAGER)
//  GET    /api/users/:id      → Get user by ID (ADMIN, MANAGER, Self)
//  PATCH  /api/users/:id      → Update user (ADMIN, or Self for limited fields)
//  DELETE /api/users/:id      → Deactivate user (ADMIN only)
// ─────────────────────────────────────────────────────────────────

const express = require('express');
const router = express.Router();

const {
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
} = require('../controllers/userController');

const { protect } = require('../middleware/authMiddleware');
const { authorize, isSelfOrAdmin } = require('../middleware/roleMiddleware');

// All user routes require authentication
router.use(protect);

router.get('/', authorize('ADMIN', 'MANAGER'), getAllUsers);
router.get('/:id', getUserById);
router.patch('/:id', isSelfOrAdmin, updateUser);
router.delete('/:id', authorize('ADMIN'), deleteUser);

module.exports = router;