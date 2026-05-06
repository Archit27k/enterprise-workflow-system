// src/hooks/useKanban.js
// ─────────────────────────────────────────────────────────────────
//  useKanban — convenience re-export + derived helpers
// ─────────────────────────────────────────────────────────────────

export { useKanban, default as KanbanContext } from '../context/KanbanContext'

import { useKanban as _useKanban } from '../context/KanbanContext'

/**
 * useBoard()
 * Returns board-specific derived state useful in the Kanban page.
 */
export const useBoard = () => {
  const kanban = _useKanban()

  const totalTaskCount = Object.values(kanban.columns)
    .reduce((sum, col) => sum + col.length, 0)

  const doneCount = kanban.columns['DONE']?.length || 0

  const completionRate = totalTaskCount > 0
    ? Math.round((doneCount / totalTaskCount) * 100)
    : 0

  const overdueCount = Object.values(kanban.columns)
    .flat()
    .filter(
      (t) =>
        t.dueDate &&
        new Date(t.dueDate) < new Date() &&
        t.status !== 'DONE'
    ).length

  const unassignedCount = Object.values(kanban.columns)
    .flat()
    .filter((t) => !t.assigneeId && t.status !== 'DONE')
    .length

  return {
    ...kanban,
    totalTaskCount,
    doneCount,
    completionRate,
    overdueCount,
    unassignedCount,
  }
}

/**
 * useTaskActions()
 * Returns only the action functions — useful in deep child components.
 */
export const useTaskActions = () => {
  const {
    createTask, updateTask, deleteTask,
    autoAssignTask, openCreateModal,
    openEditModal, openViewModal, closeTaskModal,
  } = _useKanban()

  return {
    createTask, updateTask, deleteTask,
    autoAssignTask, openCreateModal,
    openEditModal, openViewModal, closeTaskModal,
  }
}

export default _useKanban