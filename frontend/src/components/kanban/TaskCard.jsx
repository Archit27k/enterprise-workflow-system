// src/components/kanban/TaskCard.jsx
import { Draggable } from '@hello-pangea/dnd'
import { Calendar, MessageSquare, Zap, AlertTriangle, MoreHorizontal, User } from 'lucide-react'
import { useKanban } from '../../context/KanbanContext'
import { useAuth }   from '../../context/AuthContext'

const PRIORITY_CONFIG = {
  LOW:      { label: 'Low',      className: 'badge-green',  dot: 'bg-green-400'  },
  MEDIUM:   { label: 'Medium',   className: 'badge-yellow', dot: 'bg-yellow-400' },
  HIGH:     { label: 'High',     className: 'badge-red',    dot: 'bg-red-400'    },
  CRITICAL: { label: 'Critical', className: 'badge-purple', dot: 'bg-purple-500' },
}

const TaskCard = ({ task, index }) => {
  const { openEditModal, openViewModal, deleteTask, autoAssignTask } = useKanban()
  const { isAdmin, isManager, user } = useAuth()
  const canEdit = isAdmin || isManager || task.assigneeId === user?.id
  const priority = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.MEDIUM

  const isOverdue =
    task.dueDate &&
    new Date(task.dueDate) < new Date() &&
    task.status !== 'DONE'

  const formatDate = (dateStr) => {
    if (!dateStr) return null
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  return (
    <Draggable draggableId={task.id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={() => openViewModal(task)}
          className={`task-card group ${snapshot.isDragging ? 'task-card-dragging' : ''}`}
        >
          {/* Priority indicator bar */}
          <div
            className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r"
            style={{ backgroundColor: {
              LOW: '#10b981', MEDIUM: '#f59e0b',
              HIGH: '#ef4444', CRITICAL: '#7c3aed',
            }[task.priority] }}
          />

          {/* Header */}
          <div className="flex items-start justify-between gap-2 mb-2 pl-2">
            <p className="text-sm font-semibold text-gray-800 leading-snug truncate-2 flex-1">
              {task.title}
            </p>
            {/* Action menu */}
            {canEdit && (
              <div
                className="opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="relative group/menu">
                  <button className="p-1 rounded hover:bg-gray-100 text-gray-400">
                    <MoreHorizontal className="w-3.5 h-3.5" />
                  </button>
                  <div className="absolute right-0 top-full mt-1 w-36 bg-white rounded-lg shadow-modal border border-gray-100 z-10 hidden group-hover/menu:block">
                    <button
                      onClick={() => openEditModal(task)}
                      className="w-full text-left px-3 py-2 text-xs text-gray-700 hover:bg-gray-50 rounded-t-lg"
                    >
                      Edit Task
                    </button>
                    {!task.assigneeId && (isAdmin || isManager) && (
                      <button
                        onClick={() => autoAssignTask(task.id)}
                        className="w-full text-left px-3 py-2 text-xs text-blue-600 hover:bg-blue-50"
                      >
                        Auto-assign
                      </button>
                    )}
                    {(isAdmin || isManager) && (
                      <button
                        onClick={() => {
                          if (window.confirm('Delete this task?')) deleteTask(task.id)
                        }}
                        className="w-full text-left px-3 py-2 text-xs text-red-600 hover:bg-red-50 rounded-b-lg"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Description snippet */}
          {task.description && (
            <p className="text-xs text-gray-400 mb-2 pl-2 truncate-2">
              {task.description}
            </p>
          )}

          {/* Tags */}
          {task.tags && task.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-2 pl-2">
              {task.tags.slice(0, 3).map((tt) => (
                <span
                  key={tt.tagId || tt.tag?.id}
                  className="text-xs px-1.5 py-0.5 rounded-full font-medium"
                  style={{
                    backgroundColor: `${tt.tag?.color || '#6366f1'}22`,
                    color: tt.tag?.color || '#6366f1',
                  }}
                >
                  {tt.tag?.name}
                </span>
              ))}
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-50 pl-2">
            <div className="flex items-center gap-2">
              {/* Priority badge */}
              <span className={`badge text-xs ${priority.className}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${priority.dot}`} />
                {priority.label}
              </span>

              {/* Story points */}
              <span className="flex items-center gap-0.5 text-xs text-gray-400">
                <Zap className="w-3 h-3" />
                {task.storyPoints}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* Comments count */}
              {task._count?.comments > 0 && (
                <span className="flex items-center gap-0.5 text-xs text-gray-400">
                  <MessageSquare className="w-3 h-3" />
                  {task._count.comments}
                </span>
              )}

              {/* Due date */}
              {task.dueDate && (
                <span className={`flex items-center gap-0.5 text-xs font-medium ${isOverdue ? 'text-red-500' : 'text-gray-400'}`}>
                  {isOverdue && <AlertTriangle className="w-3 h-3" />}
                  {!isOverdue && <Calendar className="w-3 h-3" />}
                  {formatDate(task.dueDate)}
                </span>
              )}

              {/* Assignee avatar */}
              {task.assignee ? (
                <div
                  className="w-6 h-6 rounded-full bg-primary-100 text-primary-700 text-xs font-semibold flex items-center justify-center flex-shrink-0"
                  title={task.assignee.name}
                >
                  {task.assignee.name.charAt(0).toUpperCase()}
                </div>
              ) : (
                <div className="w-6 h-6 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center flex-shrink-0">
                  <User className="w-3 h-3" />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Draggable>
  )
}

export default TaskCard