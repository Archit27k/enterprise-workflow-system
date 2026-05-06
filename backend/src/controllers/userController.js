// src/controllers/userController.js
// ─────────────────────────────────────────────────────────────────
//  User Controller
//  Admin-level CRUD operations on users.
//  Also includes the "get all users for assignment" endpoint
//  used by the automated task assignment feature.
// ─────────────────────────────────────────────────────────────────

const bcrypt = require('bcryptjs');
const prisma = require('../config/db');
const { buildUserPayload } = require('../utils/jwtUtils');

// ─────────────────────────────────────────
//  @route   GET /api/users
//  @access  ADMIN, MANAGER
//  @desc    Get all users with their current workload stats
// ─────────────────────────────────────────
const getAllUsers = async (req, res) => {
  try {
    const { role, isActive, search } = req.query;

    const where = {};
    if (role) where.role = role;
    if (isActive !== undefined) where.isActive = isActive === 'true';
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: { assignedTasks: true },
        },
        assignedTasks: {
          where: {
            status: { notIn: ['DONE'] },
          },
          select: { id: true, storyPoints: true, status: true, priority: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    // ── Calculate workload score for each user
    const usersWithWorkload = users.map((user) => {
      const activeTasks = user.assignedTasks;
      const workloadScore = activeTasks.reduce(
        (sum, task) => sum + task.storyPoints,
        0
      );
      return {
        ...user,
        workloadScore,
        activeTaskCount: activeTasks.length,
        assignedTasks: undefined, // remove raw task list from response
      };
    });

    return res.status(200).json({
      success: true,
      count: users.length,
      data: { users: usersWithWorkload },
    });
  } catch (error) {
    console.error('getAllUsers error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching users.',
    });
  }
};

// ─────────────────────────────────────────
//  @route   GET /api/users/:id
//  @access  ADMIN, MANAGER, or Self
//  @desc    Get a single user by ID
// ─────────────────────────────────────────
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        assignedTasks: {
          where: { status: { notIn: ['DONE'] } },
          select: {
            id: true,
            title: true,
            status: true,
            priority: true,
            storyPoints: true,
            dueDate: true,
            project: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        _count: {
          select: {
            assignedTasks: true,
            managedProjects: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    return res.status(200).json({
      success: true,
      data: { user },
    });
  } catch (error) {
    console.error('getUserById error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching user.',
    });
  }
};

// ─────────────────────────────────────────
//  @route   PATCH /api/users/:id
//  @access  ADMIN (role/isActive changes), or Self (name/avatar)
//  @desc    Update user profile or admin fields
// ─────────────────────────────────────────
const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, avatar, role, isActive, password } = req.body;

    const userToUpdate = await prisma.user.findUnique({ where: { id } });
    if (!userToUpdate) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    // Build update data object dynamically
    const updateData = {};
    if (name) updateData.name = name.trim();
    if (avatar !== undefined) updateData.avatar = avatar;

    // Only ADMIN can change role or isActive status
    if (req.user.role === 'ADMIN') {
      if (role && ['ADMIN', 'MANAGER', 'EMPLOYEE'].includes(role)) {
        updateData.role = role;
      }
      if (isActive !== undefined) updateData.isActive = Boolean(isActive);
    }

    // Password update (self or admin)
    if (password) {
      if (password.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'New password must be at least 6 characters.',
        });
      }
      const salt = await bcrypt.genSalt(12);
      updateData.password = await bcrypt.hash(password, salt);
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data: updateData,
    });

    await prisma.activityLog.create({
      data: {
        action: 'USER_UPDATED',
        details: { updatedFields: Object.keys(updateData) },
        userId: req.user.id,
      },
    });

    return res.status(200).json({
      success: true,
      message: 'User updated successfully.',
      data: { user: buildUserPayload(updatedUser) },
    });
  } catch (error) {
    console.error('updateUser error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error updating user.',
    });
  }
};

// ─────────────────────────────────────────
//  @route   DELETE /api/users/:id
//  @access  ADMIN only
//  @desc    Soft-delete (deactivate) a user
// ─────────────────────────────────────────
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    // Prevent self-deletion
    if (req.user.id === id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot deactivate your own account.',
      });
    }

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    // Soft delete — mark inactive, don't hard delete
    await prisma.user.update({
      where: { id },
      data: { isActive: false },
    });

    await prisma.activityLog.create({
      data: {
        action: 'USER_DEACTIVATED',
        details: { targetUserId: id, targetEmail: user.email },
        userId: req.user.id,
      },
    });

    return res.status(200).json({
      success: true,
      message: 'User deactivated successfully.',
    });
  } catch (error) {
    console.error('deleteUser error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error deactivating user.',
    });
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
};