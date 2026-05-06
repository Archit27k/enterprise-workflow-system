// src/pages/ProjectsPage.jsx
import { useState, useEffect, useCallback } from 'react'
import {
  FolderKanban, Plus, Search, Users,
  Calendar, CheckCircle, Clock, Archive,
  MoreHorizontal, Trash2, Edit3, UserPlus,
} from 'lucide-react'
import Modal        from '../components/common/Modal'
import LoadingSpinner from '../components/common/LoadingSpinner'
import { useAuth }  from '../context/AuthContext'
import { useKanban } from '../context/KanbanContext'
import api          from '../api/axios'
import toast        from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'

const STATUS_CONFIG = {
  ACTIVE:    { label: 'Active',     icon: Clock,        className: 'badge-blue'  },
  ON_HOLD:   { label: 'On Hold',    icon: Clock,        className: 'badge-yellow'},
  COMPLETED: { label: 'Completed',  icon: CheckCircle,  className: 'badge-green' },
  ARCHIVED:  { label: 'Archived',   icon: Archive,      className: 'badge-gray'  },
}

const ProjectsPage = () => {
  const { user, isAdmin, isManager } = useAuth()
  const { selectProject }            = useKanban()
  const navigate = useNavigate()

  const [projects, setProjects] = useState([])
  const [users, setUsers]       = useState([])
  const [loading, setLoading]   = useState(true)
  const [search, setSearch]     = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editProject, setEditProject] = useState(null)
  const [form, setForm] = useState({
    name: '', description: '', startDate: '', endDate: '', memberIds: [],
  })
  const [submitting, setSubmitting] = useState(false)

  const fetchProjects = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.get('/projects', { params: { search: search || undefined } })
      setProjects(res.data.data.projects || [])
    } catch { toast.error('Failed to load projects.') }
    finally   { setLoading(false) }
  }, [search])

  const fetchUsers = useCallback(async () => {
    if (!isAdmin && !isManager) return
    try {
      const res = await api.get('/users', { params: { isActive: true } })
      setUsers(res.data.data.users || [])
    } catch {}
  }, [isAdmin, isManager])

  useEffect(() => { fetchProjects() }, [fetchProjects])
  useEffect(() => { fetchUsers()    }, [fetchUsers])

  const openCreate = () => {
    setEditProject(null)
    setForm({ name: '', description: '', startDate: '', endDate: '', memberIds: [] })
    setShowModal(true)
  }

  const openEdit = (p) => {
    setEditProject(p)
    setForm({
      name:        p.name        || '',
      description: p.description || '',
      startDate:   p.startDate ? p.startDate.substring(0, 10) : '',
      endDate:     p.endDate   ? p.endDate.substring(0, 10)   : '',
      memberIds:   p.members?.map((m) => m.userId) || [],
    })
    setShowModal(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) { toast.error('Project name is required.'); return }
    setSubmitting(true)
    try {
      if (editProject) {
        await api.patch(`/projects/${editProject.id}`, form)
        toast.success('Project updated.')
      } else {
        await api.post('/projects', form)
        toast.success('Project created!')
      }
      setShowModal(false)
      fetchProjects()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this project and all its tasks?')) return
    try {
      await api.delete(`/projects/${id}`)
      toast.success('Project deleted.')
      fetchProjects()
    } catch { toast.error('Failed to delete project.') }
  }

  const handleOpenBoard = (project) => {
    selectProject(project)
    navigate('/kanban')
  }

  const toggleMember = (userId) => {
    setForm((prev) => ({
      ...prev,
      memberIds: prev.memberIds.includes(userId)
        ? prev.memberIds.filter((id) => id !== userId)
        : [...prev.memberIds, userId],
    }))
  }

  const filtered = projects.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.description?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <FolderKanban className="w-6 h-6 text-primary-600" />
          <div>
            <h1 className="page-title">Projects</h1>
            <p className="text-sm text-gray-500">{projects.length} total projects</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search projects..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-9 w-52 text-sm"
            />
          </div>
          {(isAdmin || isManager) && (
            <button onClick={openCreate} className="btn-primary gap-1.5">
              <Plus className="w-4 h-4" /> New Project
            </button>
          )}
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex justify-center py-16">
          <LoadingSpinner size="lg" text="Loading projects..." />
        </div>
      )}

      {/* Empty state */}
      {!loading && filtered.length === 0 && (
        <div className="card p-12 text-center">
          <FolderKanban className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <h3 className="font-semibold text-gray-600 mb-1">No projects found</h3>
          <p className="text-sm text-gray-400 mb-4">
            {search ? 'Try a different search term.' : 'Create your first project to get started.'}
          </p>
          {(isAdmin || isManager) && !search && (
            <button onClick={openCreate} className="btn-primary">Create Project</button>
          )}
        </div>
      )}

      {/* Project grid */}
      {!loading && filtered.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((project) => {
            const sc     = STATUS_CONFIG[project.status] || STATUS_CONFIG.ACTIVE
            const StatusIcon = sc.icon
            const done   = project.statusBreakdown?.DONE || 0
            const total  = project._count?.tasks || 0
            const pct    = total > 0 ? Math.round((done / total) * 100) : 0
            const canMod = isAdmin || project.managerId === user?.id

            return (
              <div key={project.id} className="card-hover p-5 flex flex-col gap-3 group">
                {/* Title + menu */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-900 truncate text-base">
                      {project.name}
                    </h3>
                    <p className="text-xs text-gray-400 truncate mt-0.5">
                      Manager: {project.manager?.name}
                    </p>
                  </div>
                  {canMod && (
                    <div className="relative group/menu">
                      <button className="btn-icon opacity-0 group-hover:opacity-100">
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                      <div className="absolute right-0 top-full mt-1 w-40 bg-white rounded-xl shadow-modal border border-gray-100 z-10 hidden group-hover/menu:block py-1">
                        <button onClick={() => openEdit(project)}
                          className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2">
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                        {isAdmin && (
                          <button onClick={() => handleDelete(project.id)}
                            className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2">
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Description */}
                {project.description && (
                  <p className="text-sm text-gray-500 truncate-2">{project.description}</p>
                )}

                {/* Progress bar */}
                <div>
                  <div className="flex justify-between text-xs text-gray-400 mb-1.5">
                    <span>{done}/{total} tasks done</span>
                    <span className="font-medium text-gray-600">{pct}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-primary-500 to-primary-400 rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Meta row */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`badge ${sc.className} flex items-center gap-1`}>
                      <StatusIcon className="w-3 h-3" />
                      {sc.label}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-gray-400">
                      <Users className="w-3.5 h-3.5" />
                      {project.members?.length || 0}
                    </span>
                  </div>
                  {project.endDate && (
                    <span className="flex items-center gap-1 text-xs text-gray-400">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(project.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </span>
                  )}
                </div>

                {/* Member avatars */}
                {project.members?.length > 0 && (
                  <div className="flex items-center gap-1 pt-1 border-t border-gray-50">
                    {project.members.slice(0, 5).map((m) => (
                      <div
                        key={m.userId}
                        title={m.user?.name}
                        className="w-7 h-7 rounded-full bg-primary-100 text-primary-700 text-xs font-bold flex items-center justify-center ring-2 ring-white -ml-1 first:ml-0"
                      >
                        {m.user?.name?.charAt(0).toUpperCase()}
                      </div>
                    ))}
                    {project.members.length > 5 && (
                      <div className="w-7 h-7 rounded-full bg-gray-100 text-gray-500 text-xs flex items-center justify-center ring-2 ring-white -ml-1">
                        +{project.members.length - 5}
                      </div>
                    )}
                    <button
                      onClick={() => handleOpenBoard(project)}
                      className="ml-auto text-xs text-primary-600 font-semibold hover:text-primary-800"
                    >
                      Open Board →
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Create/Edit modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editProject ? 'Edit Project' : 'Create New Project'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Project Name *</label>
            <input type="text" className="input"
              value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Q4 Product Launch" />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea rows={3} className="input resize-none"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Brief description of the project goals..." />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Start Date</label>
              <input type="date" className="input"
                value={form.startDate}
                onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))} />
            </div>
            <div>
              <label className="label">End Date</label>
              <input type="date" className="input"
                value={form.endDate}
                onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))} />
            </div>
          </div>

          {/* Member selection (only on create) */}
          {!editProject && users.length > 0 && (
            <div>
              <label className="label flex items-center gap-1">
                <UserPlus className="w-3.5 h-3.5" /> Add Members
              </label>
              <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
                {users.map((u) => (
                  <label key={u.id} className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-gray-50">
                    <input
                      type="checkbox"
                      checked={form.memberIds.includes(u.id)}
                      onChange={() => toggleMember(u.id)}
                      className="w-4 h-4 accent-primary-600"
                    />
                    <div className="w-7 h-7 rounded-full bg-primary-100 text-primary-700 text-xs font-bold flex items-center justify-center">
                      {u.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-700">{u.name}</p>
                      <p className="text-xs text-gray-400">{u.role}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary gap-2">
              {submitting ? <LoadingSpinner size="sm" /> : editProject ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default ProjectsPage