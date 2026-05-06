// src/pages/UsersPage.jsx  (Admin only)
import { useAuth } from '../context/AuthContext'
import { useState, useEffect, useCallback } from 'react'
import {
  Users, Search, UserPlus, ShieldCheck,
  ToggleLeft, ToggleRight, Edit3, MoreHorizontal,
  Mail, Briefcase, CheckCircle, XCircle,
} from 'lucide-react'
import Modal          from '../components/common/Modal'
import LoadingSpinner from '../components/common/LoadingSpinner'
import api            from '../api/axios'
import toast          from 'react-hot-toast'
import { useAuth }    from '../context/AuthContext'

const ROLE_BADGE = {
  ADMIN:    'badge-purple',
  MANAGER:  'badge-blue',
  EMPLOYEE: 'badge-green',
}

const UsersPage = () => {
  const { user: currentUser, refreshUser } = useAuth()
  const { user: currentUser } = useAuth()
  const [users, setUsers]     = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch]   = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [showModal, setShowModal]   = useState(false)
  const [editUser, setEditUser]     = useState(null)
  const [form, setForm] = useState({
    name: '', email: '', password: '', role: 'EMPLOYEE',
  })
  const [submitting, setSubmitting] = useState(false)

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (roleFilter) params.role   = roleFilter
      if (search)     params.search = search
      const res = await api.get('/users', { params })
      setUsers(res.data.data.users || [])
    } catch { toast.error('Failed to fetch users.') }
    finally   { setLoading(false) }
  }, [search, roleFilter])

  useEffect(() => { fetchUsers() }, [fetchUsers])

  const openEdit = (u) => {
    setEditUser(u)
    setForm({ name: u.name, email: u.email, password: '', role: u.role })
    setShowModal(true)
  }

  const openCreate = () => {
    setEditUser(null)
    setForm({ name: '', email: '', password: '', role: 'EMPLOYEE' })
    setShowModal(true)
  }

  const handleSubmit = async (e) => {
  e.preventDefault()
  if (!form.name || !form.email) { toast.error('Name and email are required.'); return }
  setSubmitting(true)
  try {
    if (editUser) {
      const payload = { name: form.name, role: form.role }
      if (form.password) payload.password = form.password
      await api.patch(`/users/${editUser.id}`, payload)
      toast.success('User updated successfully.')
      // If we just changed OUR OWN role, refresh the auth context
      if (editUser.id === currentUser?.id) {
        await refreshUser()
      }
    } else {
      if (!form.password) { toast.error('Password is required.'); setSubmitting(false); return }
      await api.post('/auth/register', form)
      toast.success(`User created with role: ${form.role}`)
    }
    setShowModal(false)
    fetchUsers()
  } catch (err) {
    toast.error(err.response?.data?.message || 'Operation failed.')
  } finally {
    setSubmitting(false)
  }
}

  const toggleActive = async (u) => {
    if (u.id === currentUser?.id) { toast.error('You cannot deactivate your own account.'); return }
    try {
      await api.patch(`/users/${u.id}`, { isActive: !u.isActive })
      toast.success(`User ${u.isActive ? 'deactivated' : 'activated'}.`)
      fetchUsers()
    } catch { toast.error('Failed to update user.') }
  }

  const stats = {
    total:     users.length,
    active:    users.filter((u) => u.isActive).length,
    admins:    users.filter((u) => u.role === 'ADMIN').length,
    managers:  users.filter((u) => u.role === 'MANAGER').length,
    employees: users.filter((u) => u.role === 'EMPLOYEE').length,
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-6 h-6 text-primary-600" />
          <div>
            <h1 className="page-title">User Management</h1>
            <p className="text-sm text-gray-500">Admin panel — manage system users</p>
          </div>
        </div>
        <button onClick={openCreate} className="btn-primary gap-1.5">
          <UserPlus className="w-4 h-4" /> Add User
        </button>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Users',  value: stats.total,     color: 'text-gray-700'    },
          { label: 'Active',       value: stats.active,    color: 'text-green-600'   },
          { label: 'Managers',     value: stats.managers,  color: 'text-blue-600'    },
          { label: 'Employees',    value: stats.employees, color: 'text-primary-600' },
        ].map((s) => (
          <div key={s.label} className="card p-4 text-center">
            <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          <input
            type="text" placeholder="Search by name or email..."
            value={search} onChange={(e) => setSearch(e.target.value)}
            className="input pl-9 text-sm"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="input w-40 text-sm"
        >
          <option value="">All Roles</option>
          <option value="ADMIN">Admin</option>
          <option value="MANAGER">Manager</option>
          <option value="EMPLOYEE">Employee</option>
        </select>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex justify-center py-16">
          <LoadingSpinner size="lg" text="Loading users..." />
        </div>
      )}

      {/* Users table */}
      {!loading && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Workload</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 text-gray-400">
                      No users found.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className={!u.isActive ? 'opacity-50' : ''}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-primary-100 text-primary-700 font-bold text-sm flex items-center justify-center flex-shrink-0">
                            {u.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-gray-900 text-sm flex items-center gap-1">
                              {u.name}
                              {u.id === currentUser?.id && (
                                <span className="text-xs text-primary-500 font-normal">(you)</span>
                              )}
                            </p>
                            <p className="text-xs text-gray-400 flex items-center gap-1">
                              <Mail className="w-3 h-3" /> {u.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${ROLE_BADGE[u.role] || 'badge-gray'}`}>
                          {u.role}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <div className="w-20 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                (u.workloadScore || 0) > 20
                                  ? 'bg-red-400'
                                  : (u.workloadScore || 0) > 8
                                  ? 'bg-yellow-400'
                                  : 'bg-green-400'
                              }`}
                              style={{ width: `${Math.min(100, ((u.workloadScore || 0) / 30) * 100)}%` }}
                            />
                          </div>
                          <span className="text-xs text-gray-500 whitespace-nowrap">
                            {u.activeTaskCount || 0} tasks ({u.workloadScore || 0} pts)
                          </span>
                        </div>
                      </td>
                      <td>
                        {u.isActive ? (
                          <span className="flex items-center gap-1 text-xs font-medium text-green-600">
                            <CheckCircle className="w-3.5 h-3.5" /> Active
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-xs font-medium text-gray-400">
                            <XCircle className="w-3.5 h-3.5" /> Inactive
                          </span>
                        )}
                      </td>
                      <td>
                        <span className="text-xs text-gray-400">
                          {new Date(u.createdAt).toLocaleDateString('en-US', {
                            month: 'short', day: 'numeric', year: '2-digit',
                          })}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEdit(u)}
                            className="btn-icon"
                            title="Edit user"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => toggleActive(u)}
                            className={`btn-icon ${u.isActive ? 'text-red-400 hover:text-red-600 hover:bg-red-50' : 'text-green-500 hover:text-green-700 hover:bg-green-50'}`}
                            title={u.isActive ? 'Deactivate user' : 'Activate user'}
                            disabled={u.id === currentUser?.id}
                          >
                            {u.isActive
                              ? <ToggleRight className="w-4 h-4" />
                              : <ToggleLeft  className="w-4 h-4" />
                            }
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editUser ? `Edit — ${editUser.name}` : 'Add New User'}
        size="sm"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Full Name *</label>
            <input type="text" className="input"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Jane Smith" />
          </div>
          <div>
            <label className="label">Email *</label>
            <input type="email" className="input"
              value={form.email}
              disabled={!!editUser}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="jane@company.com" />
          </div>
          <div>
            <label className="label flex items-center gap-1">
              <Briefcase className="w-3.5 h-3.5" /> Role
            </label>
            <select className="input"
              value={form.role}
              onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}>
              <option value="EMPLOYEE">Employee</option>
              <option value="MANAGER">Manager</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          <div>
            <label className="label">
              {editUser ? 'New Password (leave blank to keep)' : 'Password *'}
            </label>
            <input
              type="password" className="input"
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              placeholder={editUser ? '••••••' : 'Min. 6 characters'} />
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary gap-2">
              {submitting ? <LoadingSpinner size="sm" /> : editUser ? 'Save Changes' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default UsersPage