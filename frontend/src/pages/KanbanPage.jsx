// src/pages/KanbanPage.jsx
import { useEffect, useState }       from 'react'
import { KanbanSquare, ChevronDown } from 'lucide-react'
import KanbanBoard                   from '../components/kanban/KanbanBoard'
import { useKanban }                 from '../context/KanbanContext'

const KanbanPage = () => {
  const {
    projects, activeProject, isLoading,
    loadProjects, selectProject,
  } = useKanban()

  const [dropdownOpen, setDropdownOpen] = useState(false)

  // Load projects on mount; auto-select first one
  useEffect(() => {
    loadProjects().then((list) => {
      if (list.length > 0 && !activeProject) {
        selectProject(list[0])
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleRefresh = () => {
    if (activeProject) selectProject(activeProject)
  }

  return (
    <div className="flex flex-col h-full gap-0">

      {/* ── Page header */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <KanbanSquare className="w-5 h-5 text-primary-600 flex-shrink-0" />
          <h1 className="page-title">Kanban Board</h1>
        </div>

        {/* Project selector */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="btn-secondary btn-sm gap-2 max-w-[220px]"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" />
            <span className="truncate text-sm font-medium">
              {activeProject?.name || 'Select Project'}
            </span>
            <ChevronDown className={`w-3.5 h-3.5 flex-shrink-0 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-64 bg-white rounded-xl shadow-modal border border-gray-100 z-30 py-1 animate-fade-in">
              {projects.length === 0 && (
                <p className="px-4 py-3 text-sm text-gray-400 text-center">
                  No projects available.
                </p>
              )}
              {projects.map((p) => (
                <button
                  key={p.id}
                  onClick={() => { selectProject(p); setDropdownOpen(false) }}
                  className={`
                    w-full text-left px-4 py-3 text-sm transition-colors
                    ${activeProject?.id === p.id
                      ? 'bg-primary-50 text-primary-700'
                      : 'text-gray-700 hover:bg-gray-50'}
                  `}
                >
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
                      p.status === 'ACTIVE' ? 'bg-emerald-400' :
                      p.status === 'ON_HOLD' ? 'bg-amber-400' : 'bg-gray-300'
                    }`} />
                    <div className="min-w-0">
                      <p className={`font-medium truncate ${activeProject?.id === p.id ? 'text-primary-700' : ''}`}>
                        {p.name}
                      </p>
                      <p className="text-xs text-gray-400 truncate">
                        {p._count?.tasks || 0} tasks · {p.members?.length || 0} members
                      </p>
                    </div>
                    {activeProject?.id === p.id && (
                      <span className="ml-auto text-primary-500 text-xs font-bold">✓</span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── No project selected empty state */}
      {!isLoading && !activeProject && (
        <div className="flex-1 flex flex-col items-center justify-center py-20 text-center">
          <div className="w-20 h-20 rounded-2xl bg-gray-100 flex items-center justify-center mb-4">
            <KanbanSquare className="w-10 h-10 text-gray-300" />
          </div>
          <h3 className="text-lg font-semibold text-gray-700 mb-1">No Project Selected</h3>
          <p className="text-sm text-gray-400 max-w-xs">
            {projects.length === 0
              ? 'No projects exist yet. Ask your manager to create one.'
              : 'Use the dropdown above to select a project and view its board.'}
          </p>
        </div>
      )}

      {/* ── Kanban Board */}
      {(activeProject || isLoading) && (
        <KanbanBoard onRefresh={handleRefresh} />
      )}
    </div>
  )
}

export default KanbanPage