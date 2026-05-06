// src/components/kanban/KanbanBoard.jsx
// ─────────────────────────────────────────────────────────────────
//  KanbanBoard — DragDropContext wrapper + all columns + empty states
//  This is the self-contained board component used by KanbanPage.
// ─────────────────────────────────────────────────────────────────

import { useEffect }              from 'react'
import { DragDropContext }         from '@hello-pangea/dnd'
import { Plus, RefreshCw, Bot, AlertTriangle } from 'lucide-react'
import KanbanColumn               from './KanbanColumn'
import TaskModal                  from './TaskModal'
import LoadingSpinner             from '../common/LoadingSpinner'
import { useKanban, KANBAN_COLUMNS } from '../../context/KanbanContext'
import { useAuth }                from '../../context/AuthContext'

// ─────────────────────────────────────────
//  BoardHeader — project name, stats, actions
// ─────────────────────────────────────────
const BoardHeader = ({ project, onRefresh, isLoading }) => {
  const { openCreateModal, columns } = useKanban()
  const { isAdmin, isManager }       = useAuth()

  const totalTasks = Object.values(columns).reduce((s, col) => s + col.length, 0)
  const doneTasks  = columns['DONE']?.length || 0
  const pct        = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0

  const overdueCount = Object.values(columns)
    .flat()
    .filter(
      (t) => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'DONE'
    ).length

  const unassignedCount = Object.values(columns)
    .flat()
    .filter((t) => !t.assigneeId && t.status !== 'DONE')
    .length

  return (
    <div className="flex flex-col gap-3 mb-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-base font-bold text-gray-900">
            {project.name}
          </h2>
          <p className="text-xs text-gray-400 mt-0.5">
            {project.description || 'No description provided.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="btn-ghost btn-sm gap-1.5"
            title="Reload board"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {(isAdmin || isManager) && (
            <button
              onClick={() => openCreateModal('BACKLOG')}
              className="btn-primary btn-sm gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> New Task
            </button>
          )}
        </div>
      </div>

      {/* Stats bar */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-primary-500 to-emerald-500 rounded-full transition-all duration-700"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-xs font-semibold text-gray-600 whitespace-nowrap">
            {pct}% done
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs text-gray-500">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            {doneTasks}/{totalTasks} tasks
          </span>
          {overdueCount > 0 && (
            <span className="flex items-center gap-1 text-red-500 font-medium">
              <AlertTriangle className="w-3 h-3" />
              {overdueCount} overdue
            </span>
          )}
          {unassignedCount > 0 && (isAdmin || isManager) && (
            <span className="flex items-center gap-1 text-amber-500 font-medium">
              <Bot className="w-3 h-3" />
              {unassignedCount} unassigned
            </span>
          )}
          <span className="text-gray-400">
            {project.members?.length || 0} members
          </span>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────
//  KanbanBoard — main export
// ─────────────────────────────────────────
const KanbanBoard = ({ onRefresh }) => {
  const {
    columns, activeProject, isLoading, error,
    onDragEnd, onDragStart, taskModal,
  } = useKanban()

  // ── Loading state
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 py-24 gap-4">
        <LoadingSpinner size="xl" />
        <div className="text-center">
          <p className="text-sm font-semibold text-gray-700">Loading board...</p>
          <p className="text-xs text-gray-400 mt-1">Fetching tasks and members</p>
        </div>
      </div>
    )
  }

  // ── Error state
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 py-24 gap-4">
        <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center">
          <AlertTriangle className="w-8 h-8 text-red-400" />
        </div>
        <div className="text-center">
          <p className="text-sm font-semibold text-gray-700">Failed to load board</p>
          <p className="text-xs text-gray-400 mt-1">{error}</p>
        </div>
        <button onClick={onRefresh} className="btn-primary btn-sm">
          Try again
        </button>
      </div>
    )
  }

  // ── No project selected
  if (!activeProject) {
    return null // Parent handles empty state
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Board header */}
      <BoardHeader
        project={activeProject}
        onRefresh={onRefresh}
        isLoading={isLoading}
      />

      {/* ── Drag & Drop Context */}
      <DragDropContext onDragEnd={onDragEnd} onDragStart={onDragStart}>
        <div className="flex gap-4 overflow-x-auto pb-6 flex-1">
          {KANBAN_COLUMNS.map((col) => (
            <KanbanColumn
              key={col.id}
              column={col}
              tasks={columns[col.id] || []}
            />
          ))}
        </div>
      </DragDropContext>

      {/* ── Task modal (create / edit / view) */}
      {taskModal.isOpen && <TaskModal />}
    </div>
  )
}

export default KanbanBoard