// src/pages/RegisterPage.jsx
import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Briefcase, Mail, Lock, User, ArrowRight, Shield } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const RegisterPage = () => {
  const { register, isAuthenticated, isLoading } = useAuth()
  const navigate = useNavigate()

  const [formData, setFormData] = useState({
    name: '', email: '', password: '', confirmPassword: '', role: 'EMPLOYEE',
  })
  const [showPass, setShowPass]     = useState(false)
  const [showConf, setShowConf]     = useState(false)
  const [errors, setErrors]         = useState({})

  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
  }, [isAuthenticated, navigate])

  const validate = () => {
    const errs = {}
    if (!formData.name.trim())             errs.name     = 'Full name is required.'
    if (!formData.email.trim())            errs.email    = 'Email is required.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email))
                                           errs.email    = 'Enter a valid email.'
    if (!formData.password)                errs.password = 'Password is required.'
    else if (formData.password.length < 6) errs.password = 'Password must be at least 6 characters.'
    if (formData.password !== formData.confirmPassword)
                                           errs.confirmPassword = 'Passwords do not match.'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return
    const result = await register(formData.name, formData.email, formData.password, formData.role)
    if (result.success) navigate('/dashboard', { replace: true })
  }

  const ROLES = [
    { value: 'EMPLOYEE', label: 'Employee',  desc: 'View & update assigned tasks' },
    { value: 'MANAGER',  label: 'Manager',   desc: 'Manage projects & assign tasks' },
    { value: 'ADMIN',    label: 'Admin',      desc: 'Full system access' },
  ]

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-primary-50 p-4">
      <div className="w-full max-w-lg">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-primary-600 rounded-2xl shadow-lg mb-4">
            <Briefcase className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Create Account</h1>
          <p className="text-gray-500 mt-1">Join your team's workspace</p>
        </div>

        <div className="card p-8 shadow-card-hover">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {/* Name */}
            <div>
              <label className="label">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                <input
                  type="text" name="name"
                  placeholder="John Doe"
                  autoComplete="name"
                  value={formData.name}
                  onChange={handleChange}
                  className={`input pl-10 ${errors.name ? 'input-error' : ''}`}
                />
              </div>
              {errors.name && <p className="error-msg">{errors.name}</p>}
            </div>

            {/* Email */}
            <div>
              <label className="label">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                <input
                  type="email" name="email"
                  placeholder="you@company.com"
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleChange}
                  className={`input pl-10 ${errors.email ? 'input-error' : ''}`}
                />
              </div>
              {errors.email && <p className="error-msg">{errors.email}</p>}
            </div>

            {/* Role */}
            <div>
              <label className="label flex items-center gap-1">
                <Shield className="w-3.5 h-3.5" /> Role
              </label>
              <div className="grid grid-cols-3 gap-2">
                {ROLES.map((r) => (
                  <label
                    key={r.value}
                    className={`
                      flex flex-col p-3 rounded-xl border-2 cursor-pointer transition-all
                      ${formData.role === r.value
                        ? 'border-primary-500 bg-primary-50'
                        : 'border-gray-200 hover:border-gray-300'}
                    `}
                  >
                    <input
                      type="radio" name="role" value={r.value}
                      checked={formData.role === r.value}
                      onChange={handleChange}
                      className="sr-only"
                    />
                    <span className={`text-sm font-semibold ${formData.role === r.value ? 'text-primary-700' : 'text-gray-700'}`}>
                      {r.label}
                    </span>
                    <span className="text-xs text-gray-400 mt-0.5 leading-tight">{r.desc}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Password */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                  <input
                    type={showPass ? 'text' : 'password'} name="password"
                    placeholder="Min. 6 chars"
                    autoComplete="new-password"
                    value={formData.password}
                    onChange={handleChange}
                    className={`input pl-10 pr-8 ${errors.password ? 'input-error' : ''}`}
                  />
                  <button type="button" onClick={() => setShowPass(!showPass)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400">
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && <p className="error-msg">{errors.password}</p>}
              </div>

              <div>
                <label className="label">Confirm</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                  <input
                    type={showConf ? 'text' : 'password'} name="confirmPassword"
                    placeholder="Repeat password"
                    autoComplete="new-password"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    className={`input pl-10 pr-8 ${errors.confirmPassword ? 'input-error' : ''}`}
                  />
                  <button type="button" onClick={() => setShowConf(!showConf)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400">
                    {showConf ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.confirmPassword && <p className="error-msg">{errors.confirmPassword}</p>}
              </div>
            </div>

            {/* Submit */}
            <button type="submit" disabled={isLoading} className="btn-primary w-full btn-lg group mt-2">
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Creating account...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  Create Account
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </span>
              )}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-sm text-gray-500">
          Already have an account?{' '}
          <Link to="/login" className="text-primary-600 font-semibold hover:text-primary-700">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}

export default RegisterPage