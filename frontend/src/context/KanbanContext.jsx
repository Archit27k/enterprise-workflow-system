// src/context/KanbanContext.jsx  — COMPLETE FILE
import {
  createContext, useContext, useReducer,
  useCallback, useEffect, useRef,
} from 'react'
import api      from '../api/axios'
import toast    from 'react-hot-toast'

export const KANBAN_COLUMNS = [
  { id: 'BACKLOG',     label: 'Backlog',     color: '#64748b', bgColor: 'bg-slate-500'   },
  { id: 'TODO',        label: 'To Do',       color: '#3b82f6', bgColor: 'bg-blue-500'    },
  { id: 'IN_PROGRESS', label: 'In Progress', color: '#f59e0b', bgColor: 'bg-amber-500'   },
  { id: 'IN_REVIEW',   label: 'In Review',   color: '#8b5cf6', bgColor: 'bg-violet-500'  },
  { id: 'DONE',        label: 'Done',        color: '#10b981', bgColor: 'bg-emerald-500' },
]

const KANBAN_ACTIONS = {
  SET_LOADING:          'SET_LOADING',
  SET_PROJECT:          'SET_PROJECT',
  SET_TASKS:            'SET_TASKS',
  SET_PROJECTS:         'SET_PROJECTS',
  ADD_TASK:             'ADD_TASK',
  UPDATE_TASK:          'UPDATE_TASK',
  DELETE_TASK:          'DELETE_TASK',
  MOVE_TASK_OPTIMISTIC: 'MOVE_TASK_OPTIMISTIC',
  REVERT_MOVE:          'REVERT_MOVE',
  SET_DRAGGING:         'SET_DRAGGING',
  OPEN_TASK_MODAL:      'OPEN_TASK_MODAL',
  CLOSE_TASK_MODAL:     'CLOSE_TASK_MODAL',
  SET_MEMBERS:          'SET_MEMBERS',
  SET_ERROR:            'SET_ERROR',
}

const initialState = {
  projects:       [],
  activeProject:  null,
  columns: {
    BACKLOG: [], TODO: [], IN_PROGRESS: [], IN_REVIEW: [], DONE: [],
  },
  members:        [],
  isLoading:      false,
  error:          null,
  draggingTaskId: null,
  taskModal: {
    isOpen: false, mode: 'create', task: null, columnStatus: 'BACKLOG',
  },
  preMoveSnapshot: null,
}

// ── Organise flat task array into column buckets
const taskArrayToColumns = (tasks) => {
  const cols = { BACKLOG: [], TODO: [], IN_PROGRESS: [], IN_REVIEW: [], DONE: [] }
  tasks.forEach((task) => {
    if (cols[task.status] !== undefined) cols[task.status].push(task)
  })
  Object.keys(cols).forEach((key) => {
    cols[key].sort((a, b) => a.position - b.position)
  })
  return cols
}

const kanbanReducer = (state, action) => {
  switch (action.type) {
    case KANBAN_ACTIONS.SET_LOADING:
      return { ...state, isLoading: action.payload }

    case KANBAN_ACTIONS.SET_ERROR:
      return { ...state, error: action.payload, isLoading: false }

    case KANBAN_ACTIONS.SET_PROJECTS:
      return { ...state, projects: action.payload, isLoading: false }

    case KANBAN_ACTIONS.SET_PROJECT:
      return { ...state, activeProject: action.payload }

    case KANBAN_ACTIONS.SET_TASKS:
      return { ...state, columns: taskArrayToColumns(action.payload), isLoading: false, error: null }

    case KANBAN_ACTIONS.SET_MEMBERS:
      return { ...state, members: action.payload }

    case KANBAN_ACTIONS.ADD_TASK: {
      const task   = action.payload
      const newCols = { ...state.columns, [task.status]: [...state.columns[task.status], task] }
      return { ...state, columns: newCols }
    }

    case KANBAN_ACTIONS.UPDATE_TASK: {
      const updated = action.payload
      const newCols = { ...state.columns }
      Object.keys(newCols).forEach((k) => { newCols[k] = newCols[k].filter((t) => t.id !== updated.id) })
      if (newCols[updated.status]) {
        newCols[updated.status] = [...newCols[updated.status], updated]
          .sort((a, b) => a.position - b.position)
      }
      return { ...state, columns: newCols }
    }

    case KANBAN_ACTIONS.DELETE_TASK: {
      const newCols = { ...state.columns }
      Object.keys(newCols).forEach((k) => { newCols[k] = newCols[k].filter((t) => t.id !== action.payload) })
      return { ...state, columns: newCols }
    }

    case KANBAN_ACTIONS.MOVE_TASK_OPTIMISTIC:
      return { ...state, columns: action.payload.newColumns, preMoveSnapshot: state.columns }

    case KANBAN_ACTIONS.REVERT_MOVE:
      return { ...state, columns: state.preMoveSnapshot || state.columns, preMoveSnapshot: null }

    case KANBAN_ACTIONS.SET_DRAGGING:
      return { ...state, draggingTaskId: action.payload }

    case KANBAN_ACTIONS.OPEN_TASK_MODAL:
      return {
        ...state,
        taskModal: {
          isOpen:       true,
          mode:         action.payload.mode         || 'create',
          task:         action.payload.task         || null,
          columnStatus: action.payload.columnStatus || 'BACKLOG',
        },
      }

    case KANBAN_ACTIONS.CLOSE_TASK_MODAL:
      return { ...state, taskModal: { isOpen: false, mode: 'create', task: null, columnStatus: 'BACKLOG' } }

    default:
      return state
  }
}

const KanbanContext = createContext(null)

export const KanbanProvider = ({ children }) => {
  const [state, dispatch]      = useReducer(kanbanReducer, initialState)
  const activeProjectIdRef     = useRef(null)

  useEffect(() => {
    activeProjectIdRef.current = state.activeProject?.id || null
  }, [state.activeProject])

  // ─────────────────────────────────────────
  //  loadProjects — no RBAC-sensitive calls
  // ─────────────────────────────────────────
  const loadProjects = useCallback(async () => {
    dispatch({ type: KANBAN_ACTIONS.SET_LOADING, payload: true })
    try {
      const res = await api.get('/projects')
      const projects = res.data.data.projects || []
      dispatch({ type: KANBAN_ACTIONS.SET_PROJECTS, payload: projects })
      return projects
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to load projects.'
      dispatch({ type: KANBAN_ACTIONS.SET_ERROR, payload: msg })
      toast.error(msg)
      return []
    }
  }, [])

  // ─────────────────────────────────────────
  //  selectProject
  //  ✅ FIXED: gets members directly from project
  //  detail response — no separate /users call
  //  that could fail due to role checks.
  // ─────────────────────────────────────────
  const selectProject = useCallback(async (project) => {
    dispatch({ type: KANBAN_ACTIONS.SET_LOADING, payload: true })
    dispatch({ type: KANBAN_ACTIONS.SET_PROJECT, payload: project })

    try {
      // Single API call — project detail includes members + tasks
      const res         = await api.get(`/projects/${project.id}`)
      const fullProject = res.data.data.project

      dispatch({ type: KANBAN_ACTIONS.SET_PROJECT, payload: fullProject })
      dispatch({ type: KANBAN_ACTIONS.SET_TASKS,   payload: fullProject.tasks || [] })

      // ✅ Build member list from project.members (already in the response)
      // No separate GET /users needed — works for ALL roles
      const projectMembers = (fullProject.members || []).map((m) => ({
        id:             m.user.id,
        name:           m.user.name,
        email:          m.user.email,
        role:           m.user.role,
        avatar:         m.user.avatar || null,
        workloadScore:  0,
        activeTaskCount: 0,
      }))

      // Try to enrich with workload data — only available to ADMIN/MANAGER
      // but failure here is graceful (board still works)
      try {
        const usersRes = await api.get('/users', { params: { isActive: true } })
        const allUsers = usersRes.data.data.users || []
        const enriched = projectMembers.map((pm) => {
          const found = allUsers.find((u) => u.id === pm.id)
          return found
            ? { ...pm, workloadScore: found.workloadScore || 0, activeTaskCount: found.activeTaskCount || 0 }
            : pm
        })
        dispatch({ type: KANBAN_ACTIONS.SET_MEMBERS, payload: enriched })
      } catch {
        // Employee or manager without /users access — use basic member list
        dispatch({ type: KANBAN_ACTIONS.SET_MEMBERS, payload: projectMembers })
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to load project board.'
      dispatch({ type: KANBAN_ACTIONS.SET_ERROR, payload: msg })
      toast.error(msg)
    }
  }, [])

  // ─────────────────────────────────────────
  //  createTask
  // ─────────────────────────────────────────
  const createTask = useCallback(async (taskData) => {
    try {
      const res     = await api.post('/tasks', taskData)
      const newTask = res.data.data.task
      dispatch({ type: KANBAN_ACTIONS.ADD_TASK, payload: newTask })
      toast.success('Task created!')
      return { success: true, task: newTask }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to create task.'
      toast.error(msg)
      return { success: false, message: msg }
    }
  }, [])

  // ─────────────────────────────────────────
  //  updateTask
  // ─────────────────────────────────────────
  const updateTask = useCallback(async (taskId, updateData) => {
    try {
      const res     = await api.patch(`/tasks/${taskId}`, updateData)
      const updated = res.data.data.task
      dispatch({ type: KANBAN_ACTIONS.UPDATE_TASK, payload: updated })
      toast.success('Task updated.')
      return { success: true, task: updated }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update task.'
      toast.error(msg)
      return { success: false, message: msg }
    }
  }, [])

  // ─────────────────────────────────────────
  //  deleteTask
  // ─────────────────────────────────────────
  const deleteTask = useCallback(async (taskId) => {
    try {
      await api.delete(`/tasks/${taskId}`)
      dispatch({ type: KANBAN_ACTIONS.DELETE_TASK, payload: taskId })
      toast.success('Task deleted.')
      return { success: true }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to delete task.'
      toast.error(msg)
      return { success: false, message: msg }
    }
  }, [])

  // ─────────────────────────────────────────
  //  onDragEnd — optimistic UI
  // ─────────────────────────────────────────
  const onDragEnd = useCallback(async (result) => {
    dispatch({ type: KANBAN_ACTIONS.SET_DRAGGING, payload: null })
    const { source, destination, draggableId } = result
    if (!destination) return
    if (source.droppableId === destination.droppableId && source.index === destination.index) return

    const srcCol  = source.droppableId
    const destCol = destination.droppableId
    const newColumns = JSON.parse(JSON.stringify(state.columns))

    const [movedTask] = newColumns[srcCol].splice(source.index, 1)
    movedTask.status  = destCol
    newColumns[destCol].splice(destination.index, 0, movedTask)
    newColumns[srcCol].forEach((t, i)  => { t.position = i })
    newColumns[destCol].forEach((t, i) => { t.position = i })

    dispatch({ type: KANBAN_ACTIONS.MOVE_TASK_OPTIMISTIC, payload: { newColumns } })

    try {
      await api.patch('/tasks/reorder', {
        taskId:       draggableId,
        sourceStatus: srcCol,
        destStatus:   destCol,
        sourceIndex:  source.index,
        destIndex:    destination.index,
        projectId:    activeProjectIdRef.current,
      })
    } catch {
      dispatch({ type: KANBAN_ACTIONS.REVERT_MOVE })
      toast.error('Failed to save position. Reverted.')
    }
  }, [state.columns])

  const onDragStart = useCallback((start) => {
    dispatch({ type: KANBAN_ACTIONS.SET_DRAGGING, payload: start.draggableId })
  }, [])

  // ─────────────────────────────────────────
  //  autoAssignTask
  // ─────────────────────────────────────────
  const autoAssignTask = useCallback(async (taskId) => {
    try {
      const res     = await api.post(`/tasks/${taskId}/auto-assign`)
      const updated = res.data.data.task
      dispatch({ type: KANBAN_ACTIONS.UPDATE_TASK, payload: updated })
      toast.success(res.data.message)
      return { success: true, task: updated }
    } catch (err) {
      const msg = err.response?.data?.message || 'Auto-assign failed.'
      toast.error(msg)
      return { success: false, message: msg }
    }
  }, [])

  // ─────────────────────────────────────────
  //  Modal helpers
  // ─────────────────────────────────────────
  const openCreateModal = useCallback((columnStatus = 'BACKLOG') => {
    dispatch({ type: KANBAN_ACTIONS.OPEN_TASK_MODAL, payload: { mode: 'create', columnStatus } })
  }, [])

  const openEditModal = useCallback((task) => {
    dispatch({ type: KANBAN_ACTIONS.OPEN_TASK_MODAL, payload: { mode: 'edit', task } })
  }, [])

  const openViewModal = useCallback((task) => {
    dispatch({ type: KANBAN_ACTIONS.OPEN_TASK_MODAL, payload: { mode: 'view', task } })
  }, [])

  const closeTaskModal = useCallback(() => {
    dispatch({ type: KANBAN_ACTIONS.CLOSE_TASK_MODAL })
  }, [])

  const getAllTasks        = ()  => Object.values(state.columns).flat()
  const getTaskById       = (id) => getAllTasks().find((t) => t.id === id)
  const getColumnTaskCount = (id) => state.columns[id]?.length || 0

  const value = {
    ...state,
    KANBAN_COLUMNS,
    loadProjects,
    selectProject,
    createTask,
    updateTask,
    deleteTask,
    onDragEnd,
    onDragStart,
    autoAssignTask,
    openCreateModal,
    openEditModal,
    openViewModal,
    closeTaskModal,
    getAllTasks,
    getTaskById,
    getColumnTaskCount,
  }

  return <KanbanContext.Provider value={value}>{children}</KanbanContext.Provider>
}

export const useKanban = () => {
  const ctx = useContext(KanbanContext)
  if (!ctx) throw new Error('useKanban must be used within a KanbanProvider')
  return ctx
}

export default KanbanContext