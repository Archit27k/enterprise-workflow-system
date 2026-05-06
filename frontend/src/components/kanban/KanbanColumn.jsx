// src/components/kanban/KanbanColumn.jsx
import { Droppable } from '@hello-pangea/dnd'
import { Plus } from 'lucide-react'
import TaskCard      from './TaskCard'
import { useAuth }   from '../../context/AuthContext'
import { useKanban } from '../../context/KanbanContext'

const KanbanColumn = ({ column, tasks }) => {
  const { isAdmin, isManager } = useAuth()
  const { openCreateModal }    = useKanban()
  const canCreate = isAdmin || isManager

  return (
    <div className="kanban-column flex-shrink-0">
      {/* Column header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
            style={{ backgroundColor: column.color }}
          />
          <h3 className="text-sm font-semibold text-gray-700">{column.label}</h3>
          <span className="text-xs font-semibold text-gray-400 bg-gray-200 px-1.5 py-0.5 rounded-full min-w-[1.25rem] text-center">
            {tasks.length}
          </span>
        </div>
        {canCreate && (
          <button
            onClick={() => openCreateModal(column.id)}
            className="p-1 rounded-lg hover:bg-gray-200 text-gray-400 hover:text-gray-600 transition-colors"
            title={`Add task to ${column.label}`}
          >
            <Plus className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Droppable area */}
      <Droppable droppableId={column.id}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`
              flex flex-col gap-2 min-h-[120px] rounded-lg transition-colors duration-200 p-1
              ${snapshot.isDraggingOver
                ? 'bg-primary-50 outline outline-2 outline-dashed outline-primary-300'
                : ''}
            `}
          >
            {tasks.length === 0 && !snapshot.isDraggingOver && (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center mb-2">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: column.color }}
                  />
                </div>
                <p className="text-xs text-gray-400">No tasks here</p>
                {canCreate && (
                  <button
                    onClick={() => openCreateModal(column.id)}
                    className="mt-2 text-xs text-primary-500 hover:text-primary-700 font-medium"
                  >
                    + Add task
                  </button>
                )}
              </div>
            )}

            {tasks.map((task, index) => (
              <TaskCard key={task.id} task={task} index={index} />
            ))}

            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </div>
  )
}

export default KanbanColumn