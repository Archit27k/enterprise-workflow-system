// src/components/dashboard/WorkloadChart.jsx
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell, LabelList,
} from 'recharts'

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl shadow-card p-3 text-sm min-w-[150px]">
        <p className="font-semibold text-gray-800 mb-2">{label}</p>
        <p className="text-gray-500">Active Tasks: <span className="font-bold text-primary-600">{payload[0]?.value}</span></p>
        <p className="text-gray-500">Workload Score: <span className="font-bold text-amber-600">{payload[1]?.value}</span></p>
      </div>
    )
  }
  return null
}

const WorkloadChart = ({ data = [] }) => {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-56 text-gray-400 text-sm">
        No member data available.
      </div>
    )
  }

  const chartData = data.map((d) => ({
    name:          d.user?.name?.split(' ')[0] || 'User',
    fullName:      d.user?.name || 'User',
    activeTasks:   d.activeTasks   || 0,
    workloadScore: d.workloadScore || 0,
    completed:     d.completedTasks || 0,
  }))

  // Color code by workload: low=green, medium=yellow, high=red
  const getBarColor = (score) => {
    if (score <= 8)  return '#10b981'
    if (score <= 20) return '#f59e0b'
    return '#ef4444'
  }

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }} barGap={4}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 11, fill: '#64748b' }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 11, fill: '#64748b' }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f8fafc' }} />
        <Bar dataKey="activeTasks" name="Active Tasks" radius={[4, 4, 0, 0]} maxBarSize={32}>
          {chartData.map((entry, idx) => (
            <Cell key={idx} fill={getBarColor(entry.workloadScore)} />
          ))}
        </Bar>
        <Bar dataKey="workloadScore" name="Score" radius={[4, 4, 0, 0]} fill="#e0e7ff" maxBarSize={32}>
          <LabelList dataKey="workloadScore" position="top" style={{ fontSize: 10, fill: '#6366f1' }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export default WorkloadChart