// src/pages/DashboardPage.jsx
import { useState, useEffect, useCallback } from 'react'
import {
  LayoutDashboard, CheckCircle2, Clock, AlertTriangle,
  ListTodo, RefreshCw, Activity,
} from 'lucide-react'
import StatsCard         from '../components/dashboard/StatsCard'
import TaskStatusChart   from '../components/dashboard/TaskStatusChart'
import WorkloadChart     from '../components/dashboard/WorkloadChart'
import ProductivityChart from '../components/dashboard/ProductivityChart'
import LoadingSpinner    from '../components/common/LoadingSpinner'
import { useAuth }       from '../context/AuthContext'
import api               from '../api/axios'

const DashboardPage = () => {
  const { user, isAdmin, isManager } = useAuth()
  const [stats, setStats]     = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)

  const fetchStats = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      if (isAdmin || isManager) {
        const res = await api.get('/tasks/dashboard/stats')
        setStats(res.data.data.stats)
      } else {
        // Employees see their own task summary
        const res = await api.get('/tasks', { params: { assigneeId: user?.id } })
        const tasks = res.data.data.tasks || []
        const statusBreakdown = tasks.reduce((acc, t) => {
          acc[t.status] = (acc[t.status] || 0) + 1
          return acc
        }, {})
        setStats({
          totalTasks:      tasks.length,
          completedTasks:  statusBreakdown.DONE || 0,
          inProgressTasks: statusBreakdown.IN_PROGRESS || 0,
          overdueTasks:    tasks.filter(
            (t) => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'DONE'
          ).length,
          completionRate: tasks.length > 0
            ? Math.round(((statusBreakdown.DONE || 0) / tasks.length) * 100)
            : 0,
          statusBreakdown,
          topAssignees:  [],
          recentActivity: [],
        })
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard data.')
    } finally {
      setLoading(false)
    }
  }, [user, isAdmin, isManager])

  useEffect(() => { fetchStats() }, [fetchStats])

  const timeGreeting = () => {
    const h = new Date().getHours()
    if (h < 12) return 'Good morning'
    if (h < 17) return 'Good afternoon'
    return 'Good evening'
  }

  // ── Activity action labels
  const ACTION_LABELS = {
    TASK_CREATED:       { label: 'Created task',       color: 'bg-green-400'  },
    TASK_UPDATED:       { label: 'Updated task',       color: 'bg-blue-400'   },
    TASK_STATUS_CHANGED:{ label: 'Moved task',         color: 'bg-amber-400'  },
    TASK_AUTO_ASSIGNED: { label: 'Auto-assigned',      color: 'bg-purple-400' },
    TASK_REORDERED:     { label: 'Reordered',          color: 'bg-gray-400'   },
    PROJECT_CREATED:    { label: 'Created project',    color: 'bg-indigo-400' },
    USER_LOGGED_IN:     { label: 'Logged in',          color: 'bg-teal-400'   },
    MEMBERS_ADDED:      { label: 'Added members',      color: 'bg-cyan-400'   },
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* ── Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <LayoutDashboard className="w-6 h-6 text-primary-600" />
          <div>
            <h1 className="page-title">
              {timeGreeting()}, {user?.name?.split(' ')[0]}!
            </h1>
            <p className="text-sm text-gray-500">
              Here's your workspace overview for {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </p>
          </div>
        </div>
        <button
          onClick={fetchStats}
          disabled={loading}
          className="btn-secondary gap-1.5"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* ── Loading */}
      {loading && (
        <div className="flex justify-center py-20">
          <LoadingSpinner size="lg" text="Loading dashboard..." />
        </div>
      )}

      {/* ── Error */}
      {!loading && error && (
        <div className="card p-8 text-center">
          <AlertTriangle className="w-10 h-10 text-red-400 mx-auto mb-3" />
          <p className="text-gray-600 font-medium">{error}</p>
          <button onClick={fetchStats} className="btn-primary mt-4">Retry</button>
        </div>
      )}

      {/* ── Dashboard content */}
      {!loading && !error && stats && (
        <>
          {/* Stats row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatsCard
              title="Total Tasks"
              value={stats.totalTasks}
              subtitle="Across all projects"
              icon={ListTodo}
              color="primary"
            />
            <StatsCard
              title="Completed"
              value={stats.completedTasks}
              subtitle={`${stats.completionRate}% completion rate`}
              icon={CheckCircle2}
              color="green"
            />
            <StatsCard
              title="In Progress"
              value={stats.inProgressTasks}
              subtitle="Currently active"
              icon={Clock}
              color="yellow"
            />
            <StatsCard
              title="Overdue"
              value={stats.overdueTasks}
              subtitle="Need immediate attention"
              icon={AlertTriangle}
              color={stats.overdueTasks > 0 ? 'red' : 'green'}
            />
          </div>

          {/* Charts row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Task Status Breakdown */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-semibold text-gray-900">Task Distribution</h3>
                  <p className="text-xs text-gray-400">By status across all projects</p>
                </div>
                <div className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                  stats.completionRate >= 70
                    ? 'bg-green-100 text-green-700'
                    : stats.completionRate >= 40
                    ? 'bg-yellow-100 text-yellow-700'
                    : 'bg-red-100 text-red-700'
                }`}>
                  {stats.completionRate}% done
                </div>
              </div>
              <TaskStatusChart breakdown={stats.statusBreakdown || {}} />
            </div>

            {/* Priority Breakdown */}
            <div className="card p-5">
              <div className="mb-4">
                <h3 className="text-base font-semibold text-gray-900">Priority Breakdown</h3>
                <p className="text-xs text-gray-400">Task urgency overview</p>
              </div>
              <TaskStatusChart
                breakdown={Object.fromEntries(
                  Object.entries(stats.priorityBreakdown || {}).filter(([, v]) => v > 0)
                )}
              />
            </div>
          </div>

          {/* Team charts (Admin/Manager only) */}
          {(isAdmin || isManager) && stats.topAssignees?.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Workload chart */}
              <div className="card p-5">
                <div className="mb-4">
                  <h3 className="text-base font-semibold text-gray-900">Team Workload</h3>
                  <p className="text-xs text-gray-400">
                    Active tasks & weighted score per member
                  </p>
                </div>
                <WorkloadChart data={stats.topAssignees} />
                <p className="text-xs text-gray-400 mt-2 text-center">
                  🟢 Low (&lt;8) &nbsp;🟡 Medium (8–20) &nbsp;🔴 High (&gt;20)
                </p>
              </div>

              {/* Productivity chart */}
              <div className="card p-5">
                <div className="mb-4">
                  <h3 className="text-base font-semibold text-gray-900">Developer Productivity</h3>
                  <p className="text-xs text-gray-400">Completed vs active tasks by member</p>
                </div>
                <ProductivityChart data={stats.topAssignees} />
              </div>
            </div>
          )}

          {/* Bottleneck alert */}
          {(isAdmin || isManager) && stats.overdueTasks > 0 && (
            <div className="card border-l-4 border-red-500 p-4 flex items-center gap-3 bg-red-50">
              <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-red-800">
                  ⚡ {stats.overdueTasks} overdue task{stats.overdueTasks > 1 ? 's' : ''} detected
                </p>
                <p className="text-xs text-red-600 mt-0.5">
                  These tasks have passed their due date. Review the Kanban board and reassign as needed.
                </p>
              </div>
            </div>
          )}

          {/* Recent Activity Feed */}
          {(isAdmin || isManager) && stats.recentActivity?.length > 0 && (
            <div className="card p-5">
              <div className="flex items-center gap-2 mb-4">
                <Activity className="w-4 h-4 text-gray-500" />
                <h3 className="text-base font-semibold text-gray-900">Recent Activity</h3>
              </div>
              <div className="space-y-3">
                {stats.recentActivity.slice(0, 8).map((log) => {
                  const meta = ACTION_LABELS[log.action] || { label: log.action, color: 'bg-gray-400' }
                  return (
                    <div key={log.id} className="flex items-start gap-3">
                      <div className="flex flex-col items-center mt-1.5">
                        <div className={`w-2 h-2 rounded-full ${meta.color} flex-shrink-0`} />
                        <div className="w-px h-full bg-gray-100 mt-1" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-700">
                          <span className="font-semibold">{log.user?.name || 'System'}</span>
                          {' '}{meta.label.toLowerCase()}
                          {log.task && (
                            <span className="text-primary-600"> "{log.task.title}"</span>
                          )}
                          {log.project && !log.task && (
                            <span className="text-gray-500"> in {log.project.name}</span>
                          )}
                        </p>
                        <p className="text-xs text-gray-400">
                          {new Date(log.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default DashboardPage