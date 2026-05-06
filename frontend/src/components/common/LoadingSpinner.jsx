// src/components/common/LoadingSpinner.jsx

const sizeMap = {
  sm: 'w-4 h-4 border-2',
  md: 'w-8 h-8 border-2',
  lg: 'w-12 h-12 border-4',
  xl: 'w-16 h-16 border-4',
}

const LoadingSpinner = ({ size = 'md', text = '', className = '' }) => {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 ${className}`}>
      <div
        className={`
          ${sizeMap[size]}
          rounded-full border-gray-200 border-t-primary-600
          animate-spin
        `}
      />
      {text && (
        <p className="text-sm text-gray-500 animate-pulse">{text}</p>
      )}
    </div>
  )
}

export default LoadingSpinner