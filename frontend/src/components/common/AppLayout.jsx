// src/components/common/AppLayout.jsx
import { useState } from 'react'
import { Outlet }   from 'react-router-dom'
import { X }        from 'lucide-react'
import Sidebar      from './Sidebar'
import Navbar       from './Navbar'

const AppLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">

      {/* ── Desktop Sidebar (always visible) */}
      <aside className="hidden md:flex w-60 flex-shrink-0 border-r border-gray-200 flex-col">
        <Sidebar onClose={() => {}} />
      </aside>

      {/* ── Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          {/* Drawer panel */}
          <aside className="relative w-64 flex flex-col shadow-xl animate-slide-in z-10">
            {/* Close button */}
            <button
              onClick={() => setSidebarOpen(false)}
              className="absolute top-3 right-3 z-10 p-1.5 rounded-lg bg-white/80 hover:bg-white text-gray-500 hover:text-gray-700 shadow-sm"
            >
              <X className="w-4 h-4" />
            </button>
            <Sidebar onClose={() => setSidebarOpen(false)} />
          </aside>
        </div>
      )}

      {/* ── Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Top navigation bar */}
        <Navbar onMenuClick={() => setSidebarOpen(true)} />

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <div className="p-4 md:p-6 animate-fade-in h-full flex flex-col">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

export default AppLayout