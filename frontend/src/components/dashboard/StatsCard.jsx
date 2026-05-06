// src/components/dashboard/StatsCard.jsx
const StatsCard = ({ title, value, subtitle, icon: Icon, color = 'primary', trend }) => {
  const colorMap = {
    primary: { bg: 'bg-primary-50', text: 'text-primary-600', ring: 'ring-primary-100' },
    green:   { bg: 'bg-green-50',   text: 'text-green-600',   ring: 'ring-green-100'   },
    yellow:  { bg: 'bg-yellow-50',  text: 'text-yellow-600',  ring: 'ring-yellow-100'  },
    red:     { bg: 'bg-red-50',     text: 'text-red-600',     ring: 'ring-red-100'     },
    blue:    { bg: 'bg-blue-50',    text: 'text-blue-600',    ring: 'ring-blue-100'    },
    purple:  { bg: 'bg-purple-50',  text: 'text-purple-600',  ring: 'ring-purple-100'  },
  }
  const c = colorMap[color] || colorMap.primary

  return (
    <div className="card p-5 flex items-center gap-4 hover:shadow-card-hover transition-shadow">
      {Icon && (
        <div className={`w-12 h-12 rounded-xl ${c.bg} ring-4 ${c.ring} flex items-center justify-center flex-shrink-0`}>
          <Icon className={`w-6 h-6 ${c.text}`} />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide truncate">{title}</p>
        <p className="text-2xl font-bold text-gray-900 mt-0.5">{value}</p>
        {subtitle && <p className="text-xs text-gray-400 mt-0.5 truncate">{subtitle}</p>}
      </div>
      {trend !== undefined && (
        <div className={`text-xs font-semibold px-2 py-1 rounded-full ${trend >= 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
          {trend >= 0 ? '▲' : '▼'} {Math.abs(trend)}%
        </div>
      )}
    </div>
  )
}

export default StatsCard