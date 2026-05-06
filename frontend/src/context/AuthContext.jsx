// src/context/AuthContext.jsx  — COMPLETE FILE
import { createContext, useContext, useReducer, useEffect, useCallback } from 'react'
import api   from '../api/axios'
import toast from 'react-hot-toast'

const AUTH_ACTIONS = {
  SET_LOADING:     'SET_LOADING',
  LOGIN_SUCCESS:   'LOGIN_SUCCESS',
  LOGOUT:          'LOGOUT',
  UPDATE_USER:     'UPDATE_USER',
  SET_INITIALIZED: 'SET_INITIALIZED',
}

const initialState = {
  user:            null,
  accessToken:     null,
  isAuthenticated: false,
  isLoading:       false,
  isInitialized:   false,
}

const authReducer = (state, action) => {
  switch (action.type) {
    case AUTH_ACTIONS.SET_LOADING:
      return { ...state, isLoading: action.payload }
    case AUTH_ACTIONS.SET_INITIALIZED:
      return { ...state, isInitialized: true, isLoading: false }
    case AUTH_ACTIONS.LOGIN_SUCCESS:
      return {
        ...state,
        user:            action.payload.user,
        accessToken:     action.payload.accessToken,
        isAuthenticated: true,
        isLoading:       false,
        isInitialized:   true,
      }
    case AUTH_ACTIONS.LOGOUT:
      return { ...initialState, isInitialized: true }
    case AUTH_ACTIONS.UPDATE_USER:
      return { ...state, user: { ...state.user, ...action.payload } }
    default:
      return state
  }
}

const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState)

  // ── On mount: restore + verify session
  useEffect(() => {
    const init = async () => {
      dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: true })
      const storedToken = localStorage.getItem('accessToken')

      if (!storedToken) {
        dispatch({ type: AUTH_ACTIONS.SET_INITIALIZED })
        return
      }

      try {
        // Always fetch FRESH user data from DB — never trust localStorage role
        const res       = await api.get('/auth/me')
        const freshUser = res.data.data.user

        localStorage.setItem('user', JSON.stringify(freshUser))

        dispatch({
          type:    AUTH_ACTIONS.LOGIN_SUCCESS,
          payload: { user: freshUser, accessToken: storedToken },
        })

        console.log(`✅ Session restored: ${freshUser.email} | role: ${freshUser.role}`)
      } catch {
        localStorage.removeItem('accessToken')
        localStorage.removeItem('refreshToken')
        localStorage.removeItem('user')
        dispatch({ type: AUTH_ACTIONS.SET_INITIALIZED })
      }
    }
    init()
  }, [])

  // ─────────────────────────────────────────
  //  register
  // ─────────────────────────────────────────
  const register = useCallback(async (name, email, password, role) => {
    dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: true })
    try {
      const res = await api.post('/auth/register', { name, email, password, role })
      const { user, accessToken, refreshToken } = res.data.data

      localStorage.setItem('accessToken',  accessToken)
      localStorage.setItem('refreshToken', refreshToken)
      localStorage.setItem('user',         JSON.stringify(user))

      dispatch({ type: AUTH_ACTIONS.LOGIN_SUCCESS, payload: { user, accessToken } })
      toast.success(`Welcome, ${user.name}! Role: ${user.role}`)
      return { success: true, user }
    } catch (err) {
      const msg = err.response?.data?.message || 'Registration failed.'
      dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false })
      toast.error(msg)
      return { success: false, message: msg }
    }
  }, [])

  // ─────────────────────────────────────────
  //  login
  // ─────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: true })
    try {
      const res = await api.post('/auth/login', { email, password })
      const { user, accessToken, refreshToken } = res.data.data

      localStorage.setItem('accessToken',  accessToken)
      localStorage.setItem('refreshToken', refreshToken)
      localStorage.setItem('user',         JSON.stringify(user))

      dispatch({ type: AUTH_ACTIONS.LOGIN_SUCCESS, payload: { user, accessToken } })
      toast.success(`Welcome back, ${user.name}! (${user.role})`)
      return { success: true, user }
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed.'
      dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false })
      toast.error(msg)
      return { success: false, message: msg }
    }
  }, [])

  // ─────────────────────────────────────────
  //  logout
  // ─────────────────────────────────────────
  const logout = useCallback(async () => {
    try { await api.post('/auth/logout') } catch { /* ignore */ }
    localStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
    localStorage.removeItem('user')
    dispatch({ type: AUTH_ACTIONS.LOGOUT })
    toast.success('Logged out.')
  }, [])

  // ─────────────────────────────────────────
  //  refreshUser — force re-fetch from DB
  //  Call this after an admin changes a user's role
  // ─────────────────────────────────────────
  const refreshUser = useCallback(async () => {
    try {
      const res       = await api.get('/auth/me')
      const freshUser = res.data.data.user
      localStorage.setItem('user', JSON.stringify(freshUser))
      dispatch({ type: AUTH_ACTIONS.UPDATE_USER, payload: freshUser })
      console.log(`🔄 User refreshed: ${freshUser.email} | role: ${freshUser.role}`)
      return freshUser
    } catch (err) {
      console.error('refreshUser failed:', err)
      return null
    }
  }, [])

  // ─────────────────────────────────────────
  //  updateUser — optimistic local update
  // ─────────────────────────────────────────
  const updateUser = useCallback((fields) => {
    dispatch({ type: AUTH_ACTIONS.UPDATE_USER, payload: fields })
    const stored = localStorage.getItem('user')
    if (stored) {
      localStorage.setItem('user', JSON.stringify({ ...JSON.parse(stored), ...fields }))
    }
  }, [])

  // ── Role helpers
  const isAdmin    = state.user?.role === 'ADMIN'
  const isManager  = state.user?.role === 'MANAGER' || state.user?.role === 'ADMIN'
  const isEmployee = state.user?.role === 'EMPLOYEE'

  const hasRole = useCallback((...roles) => {
    return state.user ? roles.includes(state.user.role) : false
  }, [state.user])

  const value = {
    user:            state.user,
    accessToken:     state.accessToken,
    isAuthenticated: state.isAuthenticated,
    isLoading:       state.isLoading,
    isInitialized:   state.isInitialized,
    isAdmin,
    isManager,
    isEmployee,
    hasRole,
    register,
    login,
    logout,
    refreshUser,
    updateUser,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}

export default AuthContext