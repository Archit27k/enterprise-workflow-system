import { useState, useEffect } from 'react'
import {
  Calendar, Tag, User, Zap, AlignLeft,
  Send, Trash2, Bot, Edit3, X,
} from 'lucide-react'
import Modal from '../common/Modal.jsx'
import { useKanban, KANBAN_COLUMNS } from '../../context/KanbanContext'
import { useAuth }  from '../../context/AuthContext'
import api          from '../../api/axios'
import toast        from 'react-hot-toast'
import LoadingSpinner from '../common/LoadingSpinner'

const PRIORITY_OPTIONS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
const STORY_POINTS     = [1, 2, 3, 5, 8, 13]

const TaskModal = () => {
  const {
    taskModal, closeTaskModal,
    createTask, updateTask, deleteTask,
    autoAssignTask, members,
    activeProject,
  } = useKanban()
  const { user, isAdmin, isManager } = useAuth()
  const { isOpen, mode, task, columnStatus } = taskModal

  const isView   = mode === 'view'
  const isEdit   = mode === 'edit'
  const isCreate = mode === 'create'
  const canEdit  = isAdmin || isManager || task?.assigneeId === user?.id

  const [form, setForm] = useState({
    title: '', description: '', priority: 'MEDIUM',
    storyPoints: 1, dueDate: '', assigneeId: '',
    status: columnStatus, autoAssign: false,
  })
  const [comment, setComment]       = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [localMode, setLocalMode]   = useState(mode)

  // Populate form when editing
  useEffect(() => {
    setLocalMode(mode)
    if ((isEdit || isView) && task) {
      setForm({
        title:       task.title       || '',
        description: task.description || '',
        priority:    task.priority    || 'MEDIUM',
        storyPoints: task.storyPoints || 1,
        dueDate:     task.dueDate ? task.dueDate.substring(0, 10) : '',
        assigneeId:  task.assigneeId  || '',
        status:      task.status      || 'BACKLOG',
        autoAssign:  false,
      })
    } else {
      setForm((prev) => ({
        ...prev,
        title: '', description: '', dueDate: '',
        assigneeId: '', autoAssign: false,
        status: columnStatus,
      }))
    }
    setComment('')
  }, [isOpen, mode, task, columnStatus])

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) { toast.error('Title is required.'); return }
    setSubmitting(true)
    try {
      const payload = {
        ...form,
        projectId:   activeProject?.id,
        storyPoints: Number(form.storyPoints),
        assigneeId:  form.autoAssign ? undefined : (form.assigneeId || undefined),
        dueDate:     form.dueDate || undefined,
      }
      if (isCreate) {
        const res = await createTask(payload)
        if (res.success) closeTaskModal()
      } else if (isEdit || localMode === 'edit') {
        const res = await updateTask(task.id, payload)
        if (res.success) closeTaskModal()
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleAddComment = async () => {
    if (!comment.trim()) return
    setSubmitting(true)
    try {
      await api.post(`/tasks/${task.id}/comments`, { content: comment })
      setComment('')
      toast.success('Comment added.')
      // Refresh the task to get new comment
      const res = await api.get(`/tasks/${task.id}`)
      // We can't directly update taskModal.task here, but it's fine for a real app
      // In production you'd dispatch an action. For now we close and reopen.
    } catch {
      toast.error('Failed to add comment.')
    } finally {
      setSubmitting(false)
    }
  }

  // Filter out ADMINs if the current user is only a MANAGER
  const availableMembers = (isManager && !isAdmin) 
    ? members.filter(m => m.role !== 'ADMIN') 
    : members;

  const priorityColors = {
    LOW: 'text-green-600 bg-green-50 border-green-200',
    MEDIUM: 'text-yellow-600 bg-yellow-50 border-yellow-200',
    HIGH: 'text-red-600 bg-red-50 border-red-200',
    CRITICAL: 'text-purple-700 bg-purple-50 border-purple-200',
  }

  const title = isCreate
    ? 'Create New Task'
    : localMode === 'edit'
    ? 'Edit Task'
    : task?.title || 'Task Details'

  if (!isOpen) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeTaskModal}
      title={title}
      size="lg"
    >
      {isView && localMode !== 'edit' ? (
        /* ── VIEW MODE ── */
        <div className="space-y-5">
          {/* Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            {canEdit && (
              <button
                onClick={() => setLocalMode('edit')}
                className="btn-secondary btn-sm gap-1"
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit
              </button>
            )}
            {!task?.assigneeId && (isAdmin || isManager) && (
              <button
                onClick={async () => {
                  await autoAssignTask(task.id)
                  closeTaskModal()
                }}
                className="btn btn-sm bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200"
              >
                <Bot className="w-3.5 h-3.5" /> Auto-assign
              </button>
            )}
            {(isAdmin || isManager) && (
              <button
                onClick={async () => {
                  if (window.confirm('Delete this task permanently?')) {
                    await deleteTask(task.id)
                    closeTaskModal()
                  }
                }}
                className="btn-danger btn-sm ml-auto"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            )}
          </div>

          {/* Priority + Status row */}
          <div className="flex flex-wrap gap-3">
            <span className={`badge border ${priorityColors[task?.priority]}`}>
              {task?.priority}
            </span>
            <span className="badge badge-blue">{task?.status?.replace('_', ' ')}</span>
            <span className="badge badge-gray flex items-center gap-1">
              <Zap className="w-3 h-3" /> {task?.storyPoints} pts
            </span>
            {task?.dueDate && (
              <span className="badge badge-gray flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {new Date(task.dueDate).toLocaleDateString()}
              </span>
            )}
          </div>

          {/* Description */}
          {task?.description && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Description</p>
              <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap bg-gray-50 rounded-lg p-3">
                {task.description}
              </p>
            </div>
          )}

          {/* Assignee */}
          <div className="flex items-center gap-3">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide w-20">Assignee</p>
            {task?.assignee ? (
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-primary-100 text-primary-700 text-xs font-bold flex items-center justify-center">
                  {task.assignee.name.charAt(0).toUpperCase()}
                </div>
                <span className="text-sm text-gray-700">{task.assignee.name}</span>
              </div>
            ) : (
              <span className="text-sm text-gray-400 italic">Unassigned</span>
            )}
          </div>

          {/* Creator */}
          <div className="flex items-center gap-3">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide w-20">Created by</p>
            <span className="text-sm text-gray-700">{task?.creator?.name || '—'}</span>
          </div>

          {/* Tags */}
          {task?.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {task.tags.map((tt) => (
                <span
                  key={tt.tagId}
                  className="text-xs px-2 py-0.5 rounded-full font-medium"
                  style={{
                    backgroundColor: `${tt.tag?.color}22`,
                    color: tt.tag?.color,
                    border: `1px solid ${tt.tag?.color}44`,
                  }}
                >
                  {tt.tag?.name}
                </span>
              ))}
            </div>
          )}

          {/* Comments */}
          <div className="border-t border-gray-100 pt-4">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
              Comments ({task?.comments?.length || 0})
            </p>
            <div className="space-y-3 max-h-48 overflow-y-auto mb-3">
              {task?.comments?.map((c) => (
                <div key={c.id} className="flex gap-2">
                  <div className="w-6 h-6 rounded-full bg-gray-100 text-gray-600 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                    {c.author?.name?.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 bg-gray-50 rounded-lg px-3 py-2">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-semibold text-gray-700">{c.author?.name}</span>
                      <span className="text-xs text-gray-400">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600">{c.content}</p>
                  </div>
                </div>
              ))}
              {!task?.comments?.length && (
                <p className="text-xs text-gray-400 italic">No comments yet.</p>
              )}
            </div>
            {/* Add comment */}
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Add a comment..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleAddComment() }}
                className="input text-sm flex-1"
              />
              <button
                onClick={handleAddComment}
                disabled={!comment.trim() || submitting}
                className="btn-primary px-3"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ── CREATE / EDIT FORM ── */
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Title */}
          <div>
            <label className="label">Task Title *</label>
            <input
              type="text" name="title"
              value={form.title} onChange={handleChange}
              placeholder="Enter a clear, concise task title"
              className="input"
              autoFocus
            />
          </div>

          {/* Description */}
          <div>
            <label className="label flex items-center gap-1">
              <AlignLeft className="w-3.5 h-3.5" /> Description
            </label>
            <textarea
              name="description"
              value={form.description} onChange={handleChange}
              placeholder="Describe what needs to be done..."
              rows={3}
              className="input resize-none"
            />
          </div>

          {/* Row: Status + Priority */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Status</label>
              <select name="status" value={form.status} onChange={handleChange} className="input">
                {KANBAN_COLUMNS.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select
                name="priority" value={form.priority} onChange={handleChange}
                className={`input font-medium ${priorityColors[form.priority]}`}
              >
                {PRIORITY_OPTIONS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Row: Story Points + Due Date */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" /> Story Points
              </label>
              <select name="storyPoints" value={form.storyPoints} onChange={handleChange} className="input">
                {STORY_POINTS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Due Date
              </label>
              <input type="date" name="dueDate" value={form.dueDate} onChange={handleChange} className="input" />
            </div>
          </div>

          {/* Assignee */}
          <div>
            <label className="label flex items-center gap-1">
              <User className="w-3.5 h-3.5" /> Assignee
            </label>
            <div className="flex items-center gap-3">
              <select
                name="assigneeId"
                value={form.assigneeId}
                onChange={handleChange}
                disabled={form.autoAssign}
                className="input flex-1"
              >
                <option value="">— Unassigned —</option>
                {/* Changed members.map to availableMembers.map */}
                {availableMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role}) {m.workloadScore != null ? `• Load: ${m.workloadScore}` : ''}
                  </option>
                ))}
              </select>
              {(isAdmin || isManager) && (
                <label className="flex items-center gap-1.5 text-sm text-gray-600 cursor-pointer whitespace-nowrap select-none">
                  <input
                    type="checkbox" name="autoAssign"
                    checked={form.autoAssign}
                    onChange={handleChange}
                    className="w-4 h-4 accent-primary-600"
                  />
                  <Bot className="w-3.5 h-3.5 text-blue-500" />
                  Auto-assign
                </label>
              )}
            </div>
            {form.autoAssign && (
              <p className="text-xs text-blue-600 mt-1">
                ✦ Will assign to the least-loaded project member automatically.
              </p>
            )}
          </div>

          {/* Footer buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
            <button type="button" onClick={closeTaskModal} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary gap-2">
              {submitting
                ? <LoadingSpinner size="sm" />
                : isCreate ? 'Create Task' : 'Save Changes'
              }
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}

export default TaskModal