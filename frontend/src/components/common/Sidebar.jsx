// src/components/common/Sidebar.jsx
// ─────────────────────────────────────────────────────────────────
//  Application sidebar — logo, navigation links, user mini-card
// ─────────────────────────────────────────────────────────────────

import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, KanbanSquare, FolderKanban,
  Users, Briefcase, ChevronRight,
  LogOut, Shield, UserCircle,
} from 'lucide-react'
import { useAuth }       from '../../context/AuthContext'
import LoadingSpinner    from './LoadingSpinner'

// ─────────────────────────────────────────
//  Navigation item definitions
//  Each item declares which roles can see it.
// ─────────────────────────────────────────
const NAV_ITEMS = [
  {
    to:    '/dashboard',
    label: 'Dashboard',
    icon:  LayoutDashboard,
    roles: ['ADMIN', 'MANAGER', 'EMPLOYEE'],
    description: 'Overview & metrics',
  },
  {
    to:    '/kanban',
    label: 'Kanban Board',
    icon:  KanbanSquare,
    roles: ['ADMIN', 'MANAGER', 'EMPLOYEE'],
    description: 'Drag & drop tasks',
  },
  {
    to:    '/projects',
    label: 'Projects',
    icon:  FolderKanban,
    roles: ['ADMIN', 'MANAGER', 'EMPLOYEE'],
    description: 'All projects',
  },
  {
    to:    '/users',
    label: 'User Management',
    icon:  Users,
    roles: ['ADMIN'],             // Admin only
    description: 'Manage team members',
  },
]

const ROLE_BADGE = {
  ADMIN:    { label: 'Admin',    icon: Shield,      className: 'bg-violet-100 text-violet-700' },
  MANAGER:  { label: 'Manager',  icon: Briefcase,   className: 'bg-blue-100 text-blue-700'    },
  EMPLOYEE: { label: 'Employee', icon: UserCircle,  className: 'bg-green-100 text-green-700'  },
}

// ─────────────────────────────────────────
//  Sidebar Component
//  onClose — called when a nav link is clicked (for mobile drawer)
// ─────────────────────────────────────────
const Sidebar = ({ onClose }) => {
  const { user, logout, isLoading } = useAuth()
  const navigate = useNavigate()

  const roleConfig = ROLE_BADGE[user?.role] || ROLE_BADGE.EMPLOYEE
  const RoleIcon   = roleConfig.icon

  // Filter nav items to only those the current user's role can see
  const visibleNav = NAV_ITEMS.filter((item) =>
    item.roles.includes(user?.role)
  )

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const initials = user?.name
    ?.split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || '?'

  return (
    <div className="flex flex-col h-full bg-white select-none">

      {/* ── Logo / Brand */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-gray-100">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center shadow-sm flex-shrink-0">
          <Briefcase className="w-4 h-4 text-white" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-extrabold text-gray-900 leading-tight tracking-tight">
            WorkFlow
          </p>
          <p className="text-xs text-gray-400 leading-tight">Enterprise Suite</p>
        </div>
      </div>

      {/* ── Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        <p className="px-3 mb-3 text-xs font-bold text-gray-400 uppercase tracking-widest">
          Navigation
        </p>

        {visibleNav.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              title={item.description}
              className={({ isActive }) => `
                group flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm
                font-medium transition-all duration-150 relative
                ${isActive
                  ? 'bg-primary-50 text-primary-700 shadow-sm'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }
              `}
            >
              {({ isActive }) => (
                <>
                  {/* Active indicator bar */}
                  {isActive && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary-600 rounded-r" />
                  )}
                  <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-primary-600' : 'text-gray-400 group-hover:text-gray-600'}`} />
                  <span className="flex-1 truncate">{item.label}</span>
                  <ChevronRight className={`w-3.5 h-3.5 transition-transform flex-shrink-0
                    ${isActive
                      ? 'text-primary-400 opacity-100'
                      : 'text-gray-300 opacity-0 group-hover:opacity-100'
                    }`}
                  />
                </>
              )}
            </NavLink>
          )
        })}

        {/* ── Section divider — only shown if user is Admin/Manager */}
        {(user?.role === 'ADMIN' || user?.role === 'MANAGER') && (
          <div className="pt-4 pb-2">
            <p className="px-3 text-xs font-bold text-gray-400 uppercase tracking-widest">
              System
            </p>
          </div>
        )}
      </nav>

      {/* ── User card at bottom */}
      <div className="border-t border-gray-100 p-3 space-y-2">
        {/* Role badge */}
        <div className="flex items-center justify-center">
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full w-full justify-center ${roleConfig.className}`}>
            <RoleIcon className="w-3.5 h-3.5" />
            {roleConfig.label} Access
          </span>
        </div>

        {/* User info */}
        <div className="flex items-center gap-2.5 px-2 py-2 rounded-xl hover:bg-gray-50 transition-colors group">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 text-white text-xs font-bold flex items-center justify-center flex-shrink-0 shadow-sm">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-gray-900 truncate leading-tight">
              {user?.name}
            </p>
            <p className="text-xs text-gray-400 truncate leading-tight">
              {user?.email}
            </p>
          </div>

          {/* Logout button */}
          <button
            onClick={handleLogout}
            disabled={isLoading}
            title="Sign out"
            className="flex-shrink-0 p-1.5 rounded-lg text-gray-400
                       hover:text-red-500 hover:bg-red-50
                       disabled:opacity-50 transition-colors"
          >
            {isLoading
              ? <LoadingSpinner size="sm" />
              : <LogOut className="w-3.5 h-3.5" />
            }
          </button>
        </div>
      </div>
    </div>
  )
}

export default Sidebar