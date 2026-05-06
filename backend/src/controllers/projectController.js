// src/controllers/projectController.js
// ─────────────────────────────────────────────────────────────────
//  Project Controller
//  Handles: CRUD for projects, member management, project stats
// ─────────────────────────────────────────────────────────────────

const prisma = require('../config/db');

// ─────────────────────────────────────────
//  @route   POST /api/projects
//  @access  ADMIN, MANAGER
//  @desc    Create a new project
// ─────────────────────────────────────────
const createProject = async (req, res) => {
  try {
    const { name, description, startDate, endDate, memberIds } = req.body;

    if (!name || name.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Project name is required.',
      });
    }

    // ── Build member connections (always include the creator)
    const memberSet = new Set(memberIds || []);
    memberSet.add(req.user.id);

    const project = await prisma.project.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        managerId: req.user.id,
        members: {
          create: Array.from(memberSet).map((userId) => ({ userId })),
        },
      },
      include: {
        manager: {
          select: { id: true, name: true, email: true, avatar: true },
        },
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, avatar: true, role: true },
            },
          },
        },
        _count: { select: { tasks: true } },
      },
    });

    await prisma.activityLog.create({
      data: {
        action: 'PROJECT_CREATED',
        details: { projectName: project.name },
        userId: req.user.id,
        projectId: project.id,
      },
    });

    return res.status(201).json({
      success: true,
      message: 'Project created successfully.',
      data: { project },
    });
  } catch (error) {
    console.error('createProject error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error creating project.',
    });
  }
};

// ─────────────────────────────────────────
//  @route   GET /api/projects
//  @access  All authenticated users
//  @desc    Get all projects (ADMIN/MANAGER see all; EMPLOYEE sees only theirs)
// ─────────────────────────────────────────
const getAllProjects = async (req, res) => {
  try {
    const { status, search } = req.query;

    // Build where clause based on role
    const where = {};
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Employees only see projects they are members of
    if (req.user.role === 'EMPLOYEE') {
      where.members = { some: { userId: req.user.id } };
    }

    const projects = await prisma.project.findMany({
      where,
      include: {
        manager: {
          select: { id: true, name: true, email: true, avatar: true },
        },
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, avatar: true, role: true },
            },
          },
        },
        _count: { select: { tasks: true } },
        tasks: {
          select: { status: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // ── Enrich with task status breakdown
    const enriched = projects.map((p) => {
      const statusBreakdown = p.tasks.reduce((acc, task) => {
        acc[task.status] = (acc[task.status] || 0) + 1;
        return acc;
      }, {});
      return { ...p, tasks: undefined, statusBreakdown };
    });

    return res.status(200).json({
      success: true,
      count: enriched.length,
      data: { projects: enriched },
    });
  } catch (error) {
    console.error('getAllProjects error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching projects.',
    });
  }
};

// ─────────────────────────────────────────
//  @route   GET /api/projects/:id
//  @access  Project members, ADMIN, MANAGER
//  @desc    Get a single project with full details
// ─────────────────────────────────────────
const getProjectById = async (req, res) => {
  try {
    const { id } = req.params;

    const project = await prisma.project.findUnique({
      where: { id },
      include: {
        manager: {
          select: { id: true, name: true, email: true, avatar: true },
        },
        members: {
          include: {
            user: {
              select: {
                id: true, name: true, email: true,
                avatar: true, role: true,
              },
            },
          },
        },
        tasks: {
          include: {
            assignee: {
              select: { id: true, name: true, email: true, avatar: true },
            },
            creator: {
              select: { id: true, name: true },
            },
            tags: { include: { tag: true } },
            _count: { select: { comments: true } },
          },
          orderBy: [{ status: 'asc' }, { position: 'asc' }],
        },
        activityLogs: {
          include: {
            user: { select: { id: true, name: true, avatar: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found.',
      });
    }

    // ── Access control: EMPLOYEE must be a project member
    if (req.user.role === 'EMPLOYEE') {
      const isMember = project.members.some((m) => m.userId === req.user.id);
      if (!isMember) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You are not a member of this project.',
        });
      }
    }

    return res.status(200).json({
      success: true,
      data: { project },
    });
  } catch (error) {
    console.error('getProjectById error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching project.',
    });
  }
};

// ─────────────────────────────────────────
//  @route   PATCH /api/projects/:id
//  @access  ADMIN, or the project's MANAGER
//  @desc    Update project details or status
// ─────────────────────────────────────────
const updateProject = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, status, startDate, endDate } = req.body;

    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    const canEdit = req.user.role === 'ADMIN' ||
  req.user.role === 'MANAGER' &&
  project.members.some((m) => m.userId === req.user.id)

if (!canEdit) {
  return res.status(403).json({
    success: false,
    message: 'Only a Manager (project member) or Admin can update this project.',
  })
}
    const updateData = {};
    if (name) updateData.name = name.trim();
    if (description !== undefined) updateData.description = description?.trim() || null;
    if (status) updateData.status = status;
    if (startDate !== undefined) updateData.startDate = startDate ? new Date(startDate) : null;
    if (endDate !== undefined) updateData.endDate = endDate ? new Date(endDate) : null;

    const updated = await prisma.project.update({
      where: { id },
      data: updateData,
      include: {
        manager: { select: { id: true, name: true, email: true, avatar: true } },
        _count: { select: { tasks: true, members: true } },
      },
    });

    await prisma.activityLog.create({
      data: {
        action: 'PROJECT_UPDATED',
        details: { updatedFields: Object.keys(updateData) },
        userId: req.user.id,
        projectId: id,
      },
    });

    return res.status(200).json({
      success: true,
      message: 'Project updated successfully.',
      data: { project: updated },
    });
  } catch (error) {
    console.error('updateProject error:', error);
    return res.status(500).json({ success: false, message: 'Server error updating project.' });
  }
};

// ─────────────────────────────────────────
//  @route   DELETE /api/projects/:id
//  @access  ADMIN only
//  @desc    Delete a project (cascades to tasks via Prisma schema)
// ─────────────────────────────────────────
const deleteProject = async (req, res) => {
  try {
    const { id } = req.params;

    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    await prisma.project.delete({ where: { id } });

    return res.status(200).json({
      success: true,
      message: 'Project deleted successfully.',
    });
  } catch (error) {
    console.error('deleteProject error:', error);
    return res.status(500).json({ success: false, message: 'Server error deleting project.' });
  }
};

// ─────────────────────────────────────────
//  @route   POST /api/projects/:id/members
//  @access  ADMIN, or project MANAGER
//  @desc    Add members to a project
// ─────────────────────────────────────────
const addProjectMembers = async (req, res) => {
  try {
    const { id } = req.params;
    const { userIds } = req.body;

    if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ success: false, message: 'userIds array is required.' });
    }

    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    if (req.user.role !== 'ADMIN' && project.managerId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Only project manager or Admin can add members.' });
    }

    // Use createMany with skipDuplicates to safely add members
    await prisma.projectMember.createMany({
      data: userIds.map((userId) => ({ userId, projectId: id })),
      skipDuplicates: true,
    });

    await prisma.activityLog.create({
      data: {
        action: 'MEMBERS_ADDED',
        details: { addedUserIds: userIds },
        userId: req.user.id,
        projectId: id,
      },
    });

    const updated = await prisma.project.findUnique({
      where: { id },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, avatar: true, role: true } },
          },
        },
      },
    });

    return res.status(200).json({
      success: true,
      message: 'Members added successfully.',
      data: { members: updated.members },
    });
  } catch (error) {
    console.error('addProjectMembers error:', error);
    return res.status(500).json({ success: false, message: 'Server error adding members.' });
  }
};

// ─────────────────────────────────────────
//  @route   DELETE /api/projects/:id/members/:userId
//  @access  ADMIN, or project MANAGER
//  @desc    Remove a member from a project
// ─────────────────────────────────────────
const removeProjectMember = async (req, res) => {
  try {
    const { id, userId } = req.params;

    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    if (req.user.role !== 'ADMIN' && project.managerId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Only project manager or Admin can remove members.' });
    }

    // Cannot remove the project manager
    if (project.managerId === userId) {
      return res.status(400).json({ success: false, message: 'Cannot remove the project manager from the project.' });
    }

    await prisma.projectMember.deleteMany({
      where: { projectId: id, userId },
    });

    return res.status(200).json({
      success: true,
      message: 'Member removed successfully.',
    });
  } catch (error) {
    console.error('removeProjectMember error:', error);
    return res.status(500).json({ success: false, message: 'Server error removing member.' });
  }
};

// ─────────────────────────────────────────
//  @route   GET /api/projects/:id/stats
//  @access  ADMIN, MANAGER
//  @desc    Get detailed project statistics for the dashboard
// ─────────────────────────────────────────
const getProjectStats = async (req, res) => {
  try {
    const { id } = req.params;

    const project = await prisma.project.findUnique({
      where: { id },
      include: {
        tasks: {
          include: {
            assignee: { select: { id: true, name: true, avatar: true } },
          },
        },
        members: {
          include: {
            user: { select: { id: true, name: true, avatar: true } },
          },
        },
      },
    });

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    const tasks = project.tasks;

    // ── Task status distribution
    const statusBreakdown = tasks.reduce((acc, t) => {
      acc[t.status] = (acc[t.status] || 0) + 1;
      return acc;
    }, {});

    // ── Priority distribution
    const priorityBreakdown = tasks.reduce((acc, t) => {
      acc[t.priority] = (acc[t.priority] || 0) + 1;
      return acc;
    }, {});

    // ── Per-member workload
    const memberWorkload = project.members.map((m) => {
      const memberTasks = tasks.filter((t) => t.assigneeId === m.userId);
      const activeTasks = memberTasks.filter((t) => t.status !== 'DONE');
      const completedTasks = memberTasks.filter((t) => t.status === 'DONE');
      const workloadScore = activeTasks.reduce((s, t) => s + t.storyPoints, 0);
      return {
        user: m.user,
        totalTasks: memberTasks.length,
        activeTasks: activeTasks.length,
        completedTasks: completedTasks.length,
        workloadScore,
      };
    });

    // ── Overdue tasks
    const now = new Date();
    const overdueTasks = tasks.filter(
      (t) => t.dueDate && new Date(t.dueDate) < now && t.status !== 'DONE'
    ).length;

    // ── Completion rate
    const completionRate =
      tasks.length > 0
        ? Math.round((statusBreakdown['DONE'] || 0) / tasks.length * 100)
        : 0;

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalTasks: tasks.length,
          completionRate,
          overdueTasks,
          statusBreakdown,
          priorityBreakdown,
          memberWorkload,
        },
      },
    });
  } catch (error) {
    console.error('getProjectStats error:', error);
    return res.status(500).json({ success: false, message: 'Server error fetching stats.' });
  }
};

module.exports = {
  createProject,
  getAllProjects,
  getProjectById,
  updateProject,
  deleteProject,
  addProjectMembers,
  removeProjectMember,
  getProjectStats,
};