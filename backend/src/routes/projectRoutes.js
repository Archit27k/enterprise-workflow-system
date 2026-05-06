// src/routes/projectRoutes.js
// ─────────────────────────────────────────────────────────────────
//  Project Routes
//
//  POST   /api/projects                          → Create project
//  GET    /api/projects                          → Get all projects
//  GET    /api/projects/:id                      → Get project by ID
//  PATCH  /api/projects/:id                      → Update project
//  DELETE /api/projects/:id                      → Delete project (ADMIN)
//  POST   /api/projects/:id/members              → Add members
//  DELETE /api/projects/:id/members/:userId      → Remove member
//  GET    /api/projects/:id/stats                → Project stats
// ─────────────────────────────────────────────────────────────────

const express = require('express');
const router = express.Router();

const {
  createProject,
  getAllProjects,
  getProjectById,
  updateProject,
  deleteProject,
  addProjectMembers,
  removeProjectMember,
  getProjectStats,
} = require('../controllers/projectController');

const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);

router.post('/', authorize('ADMIN', 'MANAGER'), createProject);
router.get('/', getAllProjects);
router.get('/:id', getProjectById);
router.patch('/:id', authorize('ADMIN', 'MANAGER'), updateProject);
router.delete('/:id', authorize('ADMIN'), deleteProject);
router.post('/:id/members', authorize('ADMIN', 'MANAGER'), addProjectMembers);
router.delete('/:id/members/:userId', authorize('ADMIN', 'MANAGER'), removeProjectMember);
router.get('/:id/stats', authorize('ADMIN', 'MANAGER'), getProjectStats);

module.exports = router;