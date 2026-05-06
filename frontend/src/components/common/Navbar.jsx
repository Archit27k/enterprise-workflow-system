// src/components/common/Navbar.jsx
// ─────────────────────────────────────────────────────────────────
//  Top navigation bar — breadcrumb, search hint, user menu, alerts
// ─────────────────────────────────────────────────────────────────

import { useState, useRef, useEffect } from 'react'
import { useNavigate, useLocation }    from 'react-router-dom'
import {
  Bell, Menu, LogOut, User,
  Settings, ChevronDown, Search,
  Shield, Briefcase, UserCircle,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

// ── Map routes to breadcrumb labels
const ROUTE_LABELS = {
  '/dashboard': 'Dashboard',
  '/kanban':    'Kanban Board',
  '/projects':  'Projects',
  '/users':     'User Management',
}

const ROLE_CONFIG = {
  ADMIN:    { label: 'Admin',    icon: Shield,   className: 'bg-violet-100 text-violet-700' },
  MANAGER:  { label: 'Manager',  icon: Briefcase, className: 'bg-blue-100 text-blue-700'   },
  EMPLOYEE: { label: 'Employee', icon: UserCircle,className: 'bg-green-100 text-green-700' },
}

const Navbar = ({ onMenuClick }) => {
  const { user, logout, isLoading } = useAuth()
  const navigate  = useNavigate()
  const location  = useLocation()
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef(null)

  const pageName   = ROUTE_LABELS[location.pathname] || 'Workspace'
  const roleConfig = ROLE_CONFIG[user?.role] || ROLE_CONFIG.EMPLOYEE
  const RoleIcon   = roleConfig.icon

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleLogout = async () => {
    setDropdownOpen(false)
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
    <header className="bg-white border-b border-gray-200 px-4 md:px-6 py-3 flex items-center gap-4 flex-shrink-0 z-20">

      {/* ── Mobile hamburger */}
      <button
        onClick={onMenuClick}
        className="md:hidden btn-icon flex-shrink-0"
        aria-label="Open sidebar"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* ── Page title (desktop) */}
      <div className="hidden md:flex items-center gap-2 min-w-0">
        <span className="text-xs text-gray-400 font-medium">Workspace</span>
        <span className="text-gray-300">/</span>
        <span className="text-sm font-semibold text-gray-800 truncate">{pageName}</span>
      </div>

      {/* ── Mobile page title */}
      <span className="md:hidden text-sm font-bold text-gray-800 truncate">{pageName}</span>

      {/* ── Right section */}
      <div className="flex items-center gap-2 ml-auto">

        {/* Role badge */}
        <span className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${roleConfig.className}`}>
          <RoleIcon className="w-3 h-3" />
          {roleConfig.label}
        </span>

        {/* Notifications (UI placeholder) */}
        <button className="btn-icon relative" title="Notifications">
          <Bell className="w-4 h-4" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white" />
        </button>

        {/* ── User dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 pl-2 py-1 pr-1 rounded-xl hover:bg-gray-50 transition-colors group"
          >
            {/* Avatar */}
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 text-white text-xs font-bold flex items-center justify-center flex-shrink-0 shadow-sm">
              {initials}
            </div>
            {/* Name (desktop) */}
            <div className="hidden md:block text-left min-w-0 max-w-[120px]">
              <p className="text-xs font-semibold text-gray-900 truncate leading-tight">
                {user?.name}
              </p>
              <p className="text-xs text-gray-400 truncate leading-tight">
                {user?.email}
              </p>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform hidden md:block ${dropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Dropdown menu */}
          {dropdownOpen && (
            <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-xl shadow-modal border border-gray-100 z-50 py-1 animate-fade-in">
              {/* User info header */}
              <div className="px-4 py-3 border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 text-white font-bold flex items-center justify-center text-sm flex-shrink-0">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{user?.name}</p>
                    <p className="text-xs text-gray-400 truncate">{user?.email}</p>
                  </div>
                </div>
                <div className="mt-2">
                  <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${roleConfig.className}`}>
                    <RoleIcon className="w-3 h-3" />
                    {roleConfig.label}
                  </span>
                </div>
              </div>

              {/* Menu items */}
              <div className="py-1">
                <button
                  onClick={() => { setDropdownOpen(false); navigate('/dashboard') }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  <User className="w-4 h-4 text-gray-400" />
                  My Profile
                </button>
                <button
                  onClick={() => setDropdownOpen(false)}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  <Settings className="w-4 h-4 text-gray-400" />
                  Settings
                </button>
              </div>

              {/* Logout */}
              <div className="border-t border-gray-100 py-1">
                <button
                  onClick={handleLogout}
                  disabled={isLoading}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                >
                  {isLoading ? (
                    <span className="w-4 h-4 border-2 border-red-200 border-t-red-500 rounded-full animate-spin" />
                  ) : (
                    <LogOut className="w-4 h-4" />
                  )}
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

export default Navbar