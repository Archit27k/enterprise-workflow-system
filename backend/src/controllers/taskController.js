const prisma = require('../config/db')

// ─────────────────────────────────────────────────────────────────
//  🤖 AUTO-ASSIGNMENT ALGORITHM — Least Loaded Member First
// ─────────────────────────────────────────────────────────────────
const findOptimalAssignee = async (projectId, excludeUserId = null) => {
  const members = await prisma.projectMember.findMany({
    where: {
      projectId,
      user: { isActive: true },
      ...(excludeUserId ? { userId: { not: excludeUserId } } : {}),
    },
    include: {
      user: {
        select: {
          id: true, name: true, role: true,
          assignedTasks: {
            where: { status: { notIn: ['DONE'] } },
            select: { storyPoints: true, priority: true },
          },
        },
      },
    },
  })

  if (members.length === 0) return null

  const scored = members.map((m) => {
    const workloadScore = m.user.assignedTasks.reduce((sum, task) => {
      const multiplier = task.priority === 'CRITICAL' ? 2 : 1
      return sum + task.storyPoints * multiplier
    }, 0)
    return {
      userId:          m.user.id,
      name:            m.user.name,
      workloadScore,
      activeTaskCount: m.user.assignedTasks.length,
    }
  })

  scored.sort((a, b) =>
    a.workloadScore !== b.workloadScore
      ? a.workloadScore - b.workloadScore
      : a.activeTaskCount - b.activeTaskCount
  )

  return scored[0]
}

// ─────────────────────────────────────────
//  Helper — check if user can manage tasks in a project
//  ADMIN: always yes
//  MANAGER: yes if they are a project member
//  EMPLOYEE: no
// ─────────────────────────────────────────
const canManageProject = (user, project) => {
  if (user.role === 'ADMIN')   return true
  if (user.role === 'MANAGER') {
    return project.members.some((m) => m.userId === user.id)
  }
  return false
}

// ─────────────────────────────────────────
//  @route  POST /api/tasks
//  @access ADMIN, MANAGER (project member)
// ─────────────────────────────────────────
const createTask = async (req, res) => {
  try {
    const {
      title, description, projectId, assigneeId,
      priority, storyPoints, dueDate, status,
      autoAssign, tagIds,
    } = req.body

    if (!title?.trim()) {
      return res.status(400).json({ success: false, message: 'Task title is required.' })
    }
    if (!projectId) {
      return res.status(400).json({ success: false, message: 'Project ID is required.' })
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { members: true },
    })
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' })
    }

    // ── FIXED RBAC: role-based, not project-creator-based
    if (!canManageProject(req.user, project)) {
      return res.status(403).json({
        success: false,
        message: 'Only Managers or Admins who are project members can create tasks.',
      })
    }

    // Determine final assignee
    let finalAssigneeId = assigneeId || null
    if (autoAssign) {
      const optimal = await findOptimalAssignee(projectId)
      if (optimal) finalAssigneeId = optimal.userId
    }

    if (finalAssigneeId && !autoAssign) {
      const isMember = project.members.some((m) => m.userId === finalAssigneeId)
      if (!isMember) {
        return res.status(400).json({
          success: false,
          message: 'Assignee must be a member of this project.',
        })
      }

      // NEW: Block Managers from assigning to Admins
      if (req.user.role === 'MANAGER') {
        const assigneeUser = await prisma.user.findUnique({ 
          where: { id: finalAssigneeId }, 
          select: { role: true } 
        });
        if (assigneeUser?.role === 'ADMIN') {
          return res.status(403).json({ 
            success: false, 
            message: 'Managers cannot assign tasks to Admins.' 
          });
        }
      }
    }

    const columnStatus = status || 'BACKLOG'
    const lastTask = await prisma.task.findFirst({
      where: { projectId, status: columnStatus },
      orderBy: { position: 'desc' },
      select: { position: true },
    })
    const position = lastTask ? lastTask.position + 1 : 0

    const task = await prisma.task.create({
      data: {
        title:       title.trim(),
        description: description?.trim() || null,
        status:      columnStatus,
        priority:    priority     || 'MEDIUM',
        storyPoints: storyPoints  ? parseInt(storyPoints) : 1,
        dueDate:     dueDate      ? new Date(dueDate) : null,
        position,
        projectId,
        assigneeId:  finalAssigneeId,
        creatorId:   req.user.id,
        ...(tagIds?.length > 0
          ? { tags: { create: tagIds.map((tagId) => ({ tagId })) } }
          : {}),
      },
      include: {
        assignee: { select: { id: true, name: true, email: true, avatar: true } },
        creator:  { select: { id: true, name: true } },
        project:  { select: { id: true, name: true } },
        tags:     { include: { tag: true } },
      },
    })

    await prisma.activityLog.create({
      data: {
        action:  'TASK_CREATED',
        details: { taskTitle: task.title, autoAssigned: !!autoAssign },
        userId:  req.user.id,
        projectId,
        taskId:  task.id,
      },
    })

    return res.status(201).json({
      success: true,
      message: `Task created${autoAssign && finalAssigneeId ? ' and auto-assigned' : ''} successfully.`,
      data: { task },
    })
  } catch (error) {
    console.error('createTask error:', error)
    return res.status(500).json({ success: false, message: 'Server error creating task.' })
  }
}

// ─────────────────────────────────────────
//  @route  GET /api/tasks
//  @access All authenticated
// ─────────────────────────────────────────
const getAllTasks = async (req, res) => {
  try {
    const { projectId, status, assigneeId, priority, search } = req.query
    const where = {}

    if (projectId) where.projectId = projectId
    if (status)    where.status    = status
    if (priority)  where.priority  = priority

    if (assigneeId) {
      where.assigneeId = assigneeId
    } else if (req.user.role === 'EMPLOYEE') {
      where.assigneeId = req.user.id
    }

    if (search) {
      where.OR = [
        { title:       { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ]
    }

    const tasks = await prisma.task.findMany({
      where,
      include: {
        assignee: { select: { id: true, name: true, email: true, avatar: true } },
        creator:  { select: { id: true, name: true } },
        project:  { select: { id: true, name: true } },
        tags:     { include: { tag: true } },
        _count:   { select: { comments: true } },
      },
      orderBy: [{ status: 'asc' }, { position: 'asc' }],
    })

    return res.status(200).json({ success: true, count: tasks.length, data: { tasks } })
  } catch (error) {
    console.error('getAllTasks error:', error)
    return res.status(500).json({ success: false, message: 'Server error fetching tasks.' })
  }
}

// ─────────────────────────────────────────
//  @route  GET /api/tasks/:id
//  @access All authenticated project members
// ─────────────────────────────────────────
const getTaskById = async (req, res) => {
  try {
    const task = await prisma.task.findUnique({
      where: { id: req.params.id },
      include: {
        assignee: { select: { id: true, name: true, email: true, avatar: true } },
        creator:  { select: { id: true, name: true, avatar: true } },
        project: {
          select: {
            id: true, name: true, managerId: true,
            members: { select: { userId: true } },
          },
        },
        tags:     { include: { tag: true } },
        comments: {
          include: { author: { select: { id: true, name: true, avatar: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    })

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' })
    }

    if (req.user.role === 'EMPLOYEE') {
      const isMember = task.project.members.some((m) => m.userId === req.user.id)
      if (!isMember) {
        return res.status(403).json({ success: false, message: 'Access denied.' })
      }
    }

    return res.status(200).json({ success: true, data: { task } })
  } catch (error) {
    console.error('getTaskById error:', error)
    return res.status(500).json({ success: false, message: 'Server error fetching task.' })
  }
}

// ─────────────────────────────────────────
//  @route  PATCH /api/tasks/:id
//  @access ADMIN, MANAGER (member), or assigned EMPLOYEE
// ─────────────────────────────────────────
const updateTask = async (req, res) => {
  try {
    const { id } = req.params
    const { title, description, priority, storyPoints, dueDate, assigneeId, status, tagIds } = req.body

    const task = await prisma.task.findUnique({
      where: { id },
      include: { project: { include: { members: true } } },
    })
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' })
    }

    // ── FIXED RBAC
    const isAdmin      = req.user.role === 'ADMIN'
    const isManagerRole = req.user.role === 'MANAGER'
    const isMember     = task.project.members.some((m) => m.userId === req.user.id)
    const isAssignee   = task.assigneeId === req.user.id

    const canFullEdit  = isAdmin || (isManagerRole && isMember)
    const canEditOwn   = isAssignee // employees can update status of their own tasks

    if (!canFullEdit && !canEditOwn) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to update this task.',
      })
    }

    const updateData = {}

    // Full edit — Admin or Manager-member
    if (canFullEdit) {
      if (title)                updateData.title       = title.trim()
      if (description !== undefined) updateData.description = description?.trim() || null
      if (priority)             updateData.priority    = priority
      if (storyPoints)          updateData.storyPoints = parseInt(storyPoints)
      if (dueDate !== undefined) updateData.dueDate    = dueDate ? new Date(dueDate) : null
      
      if (assigneeId !== undefined) {
        // NEW: Block Managers from assigning to Admins
        if (req.user.role === 'MANAGER' && assigneeId !== null) {
          const assigneeUser = await prisma.user.findUnique({ 
            where: { id: assigneeId }, 
            select: { role: true } 
          });
          if (assigneeUser?.role === 'ADMIN') {
            return res.status(403).json({ 
              success: false, 
              message: 'Managers cannot assign tasks to Admins.' 
            });
          }
        }
        updateData.assigneeId = assigneeId || null;
      }
    }

    // Status — any permitted user can update
    if (status) updateData.status = status

    // Tags — full replace (managers/admins only)
    if (tagIds !== undefined && canFullEdit) {
      await prisma.taskTag.deleteMany({ where: { taskId: id } })
      if (tagIds.length > 0) {
        await prisma.taskTag.createMany({
          data: tagIds.map((tagId) => ({ taskId: id, tagId })),
        })
      }
    }

    const oldStatus = task.status
    const updated   = await prisma.task.update({
      where: { id },
      data:  updateData,
      include: {
        assignee: { select: { id: true, name: true, email: true, avatar: true } },
        creator:  { select: { id: true, name: true } },
        project:  { select: { id: true, name: true } },
        tags:     { include: { tag: true } },
      },
    })

    await prisma.activityLog.create({
      data: {
        action:  status && status !== oldStatus ? 'TASK_STATUS_CHANGED' : 'TASK_UPDATED',
        details: {
          updatedFields: Object.keys(updateData),
          ...(status && status !== oldStatus ? { from: oldStatus, to: status } : {}),
        },
        userId:    req.user.id,
        projectId: task.projectId,
        taskId:    id,
      },
    })

    return res.status(200).json({ success: true, message: 'Task updated.', data: { task: updated } })
  } catch (error) {
    console.error('updateTask error:', error)
    return res.status(500).json({ success: false, message: 'Server error updating task.' })
  }
}

// ─────────────────────────────────────────
//  @route  PATCH /api/tasks/reorder
//  @access All project members
// ─────────────────────────────────────────
const reorderTasks = async (req, res) => {
  try {
    const { taskId, sourceStatus, destStatus, sourceIndex, destIndex, projectId } = req.body

    if (!taskId || !sourceStatus || !destStatus || !projectId) {
      return res.status(400).json({ success: false, message: 'Missing required fields.' })
    }

    const sourceTasks = await prisma.task.findMany({
      where: { projectId, status: sourceStatus },
      orderBy: { position: 'asc' },
      select: { id: true, position: true },
    })

    const isSameColumn = sourceStatus === destStatus
    const destTasks    = isSameColumn
      ? [...sourceTasks]
      : await prisma.task.findMany({
          where:   { projectId, status: destStatus },
          orderBy: { position: 'asc' },
          select:  { id: true, position: true },
        })

    const sourceOrdered = sourceTasks.filter((t) => t.id !== taskId)

    if (isSameColumn) {
      sourceOrdered.splice(destIndex, 0, { id: taskId })
      const updates = sourceOrdered.map((t, idx) =>
        prisma.task.update({ where: { id: t.id }, data: { position: idx, status: destStatus } })
      )
      await prisma.$transaction(updates)
    } else {
      const destOrdered = [...destTasks]
      destOrdered.splice(destIndex, 0, { id: taskId })
      const srcUpdates  = sourceOrdered.map((t, idx) =>
        prisma.task.update({ where: { id: t.id }, data: { position: idx } })
      )
      const destUpdates = destOrdered.map((t, idx) =>
        prisma.task.update({ where: { id: t.id }, data: { position: idx, status: destStatus } })
      )
      await prisma.$transaction([...srcUpdates, ...destUpdates])
    }

    await prisma.activityLog.create({
      data: {
        action:    'TASK_REORDERED',
        details:   { taskId, from: { status: sourceStatus }, to: { status: destStatus } },
        userId:    req.user.id,
        projectId,
        taskId,
      },
    })

    return res.status(200).json({ success: true, message: 'Task reordered.' })
  } catch (error) {
    console.error('reorderTasks error:', error)
    return res.status(500).json({ success: false, message: 'Server error reordering tasks.' })
  }
}

// ─────────────────────────────────────────
//  @route  POST /api/tasks/:id/auto-assign
//  @access ADMIN, MANAGER
// ─────────────────────────────────────────
const autoAssignTask = async (req, res) => {
  try {
    const task = await prisma.task.findUnique({
      where:   { id: req.params.id },
      include: { project: { include: { members: true } } },
    })
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' })
    }

    if (!canManageProject(req.user, task.project)) {
      return res.status(403).json({ success: false, message: 'Insufficient permissions.' })
    }

    const optimal = await findOptimalAssignee(task.projectId)
    if (!optimal) {
      return res.status(400).json({ success: false, message: 'No eligible members found.' })
    }

    const updated = await prisma.task.update({
      where: { id: req.params.id },
      data:  { assigneeId: optimal.userId },
      include: {
        assignee: { select: { id: true, name: true, email: true, avatar: true } },
        project:  { select: { id: true, name: true } },
      },
    })

    await prisma.activityLog.create({
      data: {
        action:    'TASK_AUTO_ASSIGNED',
        details:   { assignedTo: optimal.name, workloadScore: optimal.workloadScore },
        userId:    req.user.id,
        projectId: task.projectId,
        taskId:    req.params.id,
      },
    })

    return res.status(200).json({
      success: true,
      message: `Auto-assigned to ${optimal.name} (score: ${optimal.workloadScore}).`,
      data: { task: updated, assignmentReason: optimal },
    })
  } catch (error) {
    console.error('autoAssignTask error:', error)
    return res.status(500).json({ success: false, message: 'Server error.' })
  }
}

// ─────────────────────────────────────────
//  @route  DELETE /api/tasks/:id
//  @access ADMIN, MANAGER (project member)
// ─────────────────────────────────────────
const deleteTask = async (req, res) => {
  try {
    const task = await prisma.task.findUnique({
      where:   { id: req.params.id },
      include: { project: { include: { members: true } } },
    })
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' })
    }

    if (!canManageProject(req.user, task.project)) {
      return res.status(403).json({
        success: false,
        message: 'Only Managers or Admins can delete tasks.',
      })
    }

    await prisma.task.delete({ where: { id: req.params.id } })
    return res.status(200).json({ success: true, message: 'Task deleted.' })
  } catch (error) {
    console.error('deleteTask error:', error)
    return res.status(500).json({ success: false, message: 'Server error.' })
  }
}

// ─────────────────────────────────────────
//  @route  POST /api/tasks/:id/comments
//  @access All project members
// ─────────────────────────────────────────
const addComment = async (req, res) => {
  try {
    const { content } = req.body
    if (!content?.trim()) {
      return res.status(400).json({ success: false, message: 'Comment content is required.' })
    }

    const task = await prisma.task.findUnique({ where: { id: req.params.id } })
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' })
    }

    const comment = await prisma.taskComment.create({
      data: { content: content.trim(), taskId: req.params.id, authorId: req.user.id },
      include: { author: { select: { id: true, name: true, avatar: true } } },
    })

    return res.status(201).json({ success: true, message: 'Comment added.', data: { comment } })
  } catch (error) {
    console.error('addComment error:', error)
    return res.status(500).json({ success: false, message: 'Server error.' })
  }
}

// ─────────────────────────────────────────
//  @route  GET /api/tasks/dashboard/stats
//  @access ADMIN, MANAGER
// ─────────────────────────────────────────
const getDashboardStats = async (req, res) => {
  try {
    const where = req.user.role === 'MANAGER'
      ? { project: { members: { some: { userId: req.user.id } } } }
      : {}

    const [totalTasks, tasksByStatus, tasksByPriority, overdueTasks, recentActivity, topAssignees] =
      await Promise.all([
        prisma.task.count({ where }),
        prisma.task.groupBy({ by: ['status'],   where, _count: { id: true } }),
        prisma.task.groupBy({ by: ['priority'], where, _count: { id: true } }),
        prisma.task.count({
          where: { ...where, dueDate: { lt: new Date() }, status: { notIn: ['DONE'] } },
        }),
        prisma.activityLog.findMany({
          where: req.user.role === 'MANAGER'
            ? { project: { members: { some: { userId: req.user.id } } } }
            : {},
          include: {
            user:    { select: { id: true, name: true, avatar: true } },
            task:    { select: { id: true, title: true } },
            project: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
          take:    15,
        }),
        prisma.task.groupBy({
          by:      ['assigneeId'],
          where:   { ...where, assigneeId: { not: null } },
          _count:  { id: true },
          _sum:    { storyPoints: true },
          orderBy: { _count: { id: 'desc' } },
          take:    5,
        }),
      ])

    const assigneeIds   = topAssignees.map((a) => a.assigneeId).filter(Boolean)
    const assigneeUsers = await prisma.user.findMany({
      where:  { id: { in: assigneeIds } },
      select: { id: true, name: true, email: true, avatar: true },
    })
    const enrichedAssignees = topAssignees.map((a) => ({
      user:             assigneeUsers.find((u) => u.id === a.assigneeId),
      taskCount:        a._count.id,
      totalStoryPoints: a._sum.storyPoints || 0,
    }))

    const statusMap   = tasksByStatus.reduce((acc, i) => { acc[i.status]   = i._count.id; return acc }, {})
    const priorityMap = tasksByPriority.reduce((acc, i) => { acc[i.priority] = i._count.id; return acc }, {})

    // Build memberWorkload for charts
    const memberWorkload = enrichedAssignees.map((a) => ({
      user:           a.user,
      activeTasks:    a.taskCount,
      completedTasks: 0,
      workloadScore:  a.totalStoryPoints,
    }))

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalTasks,
          overdueTasks,
          completedTasks:  statusMap['DONE']        || 0,
          inProgressTasks: statusMap['IN_PROGRESS']  || 0,
          completionRate:  totalTasks > 0
            ? Math.round(((statusMap['DONE'] || 0) / totalTasks) * 100)
            : 0,
          statusBreakdown:   statusMap,
          priorityBreakdown: priorityMap,
          topAssignees:      memberWorkload,
          recentActivity,
        },
      },
    })
  } catch (error) {
    console.error('getDashboardStats error:', error)
    return res.status(500).json({ success: false, message: 'Server error.' })
  }
}

module.exports = {
  createTask, getAllTasks, getTaskById, updateTask,
  reorderTasks, autoAssignTask, deleteTask, addComment, getDashboardStats,
}