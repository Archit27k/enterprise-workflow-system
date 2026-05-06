// src/routes/taskRoutes.js
// ─────────────────────────────────────────────────────────────────
//  Task Routes
//
//  GET    /api/tasks/dashboard/stats   → Aggregate dashboard stats
//  POST   /api/tasks                   → Create task
//  GET    /api/tasks                   → Get all tasks (filtered)
//  PATCH  /api/tasks/reorder           → Kanban drag-and-drop reorder
//  GET    /api/tasks/:id               → Get task by ID
//  PATCH  /api/tasks/:id               → Update task
//  DELETE /api/tasks/:id               → Delete task
//  POST   /api/tasks/:id/auto-assign   → Trigger auto-assignment
//  POST   /api/tasks/:id/comments      → Add comment
// ─────────────────────────────────────────────────────────────────

const express = require('express');
const router = express.Router();

const {
  createTask,
  getAllTasks,
  getTaskById,
  updateTask,
  reorderTasks,
  autoAssignTask,
  deleteTask,
  addComment,
  getDashboardStats,
} = require('../controllers/taskController');

const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);

// ── Dashboard stats (MUST be before /:id to avoid route conflict)
router.get('/dashboard/stats', authorize('ADMIN', 'MANAGER'), getDashboardStats);

// ── Core task CRUD
router.post('/', authorize('ADMIN', 'MANAGER'), createTask);
router.get('/', getAllTasks);
router.patch('/reorder', reorderTasks);
router.get('/:id', getTaskById);
router.patch('/:id', updateTask);
router.delete('/:id', authorize('ADMIN', 'MANAGER'), deleteTask);

// ── Task-specific actions
router.post('/:id/auto-assign', authorize('ADMIN', 'MANAGER'), autoAssignTask);
router.post('/:id/comments', addComment);

module.exports = router;