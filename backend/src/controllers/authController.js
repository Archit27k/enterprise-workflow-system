// src/controllers/authController.js
const bcrypt = require('bcryptjs')
const prisma  = require('../config/db')
const {
  generateAccessToken, generateRefreshToken,
  verifyRefreshToken, buildUserPayload,
} = require('../utils/jwtUtils')

const VALID_ROLES = ['ADMIN', 'MANAGER', 'EMPLOYEE']

// ─────────────────────────────────────────
//  POST /api/auth/register
// ─────────────────────────────────────────
const register = async (req, res) => {
  try {
    const { name, email, password, role } = req.body

    // ── 1. Validate
    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.',
      })
    }
    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters.',
      })
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      })
    }

    // ── 2. Duplicate check
    const existing = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    })
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      })
    }

    // ── 3. Determine role
    //       • First user ever → force ADMIN
    //       • Otherwise      → use the role from request body (default EMPLOYEE)
    const userCount    = await prisma.user.count()
    let   assignedRole = 'EMPLOYEE'

    if (userCount === 0) {
      // Very first account — always ADMIN regardless of what was sent
      assignedRole = 'ADMIN'
    } else if (role && VALID_ROLES.includes(role.toUpperCase())) {
      // Trust the role sent from the registration form
      assignedRole = role.toUpperCase()
    }

    // ── 4. Hash password
    const hashedPassword = await bcrypt.hash(password, 12)

    // ── 5. Create user — role is explicitly set
    const newUser = await prisma.user.create({
      data: {
        name:     name.trim(),
        email:    email.toLowerCase().trim(),
        password: hashedPassword,
        role:     assignedRole,   // ← always explicitly stored
      },
    })

    // ── 6. Log
    await prisma.activityLog.create({
      data: {
        action:  'USER_REGISTERED',
        details: { email: newUser.email, role: newUser.role },
        userId:  newUser.id,
      },
    })

    // ── 7. Issue tokens
    const accessToken  = generateAccessToken(newUser)
    const refreshToken = generateRefreshToken(newUser)

    console.log(`✅ Registered: ${newUser.email} as ${newUser.role}`)

    return res.status(201).json({
      success: true,
      message: `Account created. Role assigned: ${assignedRole}.`,
      data: {
        user:  buildUserPayload(newUser),
        accessToken,
        refreshToken,
      },
    })
  } catch (error) {
    console.error('Register error:', error)
    return res.status(500).json({ success: false, message: 'Server error during registration.' })
  }
}

// ─────────────────────────────────────────
//  POST /api/auth/login
// ─────────────────────────────────────────
const login = async (req, res) => {
  try {
    const { email, password } = req.body

    if (!email?.trim() || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' })
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    })

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' })
    }
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Account deactivated. Contact an administrator.',
      })
    }

    const valid = await bcrypt.compare(password, user.password)
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' })
    }

    const accessToken  = generateAccessToken(user)
    const refreshToken = generateRefreshToken(user)

    await prisma.activityLog.create({
      data: {
        action:  'USER_LOGGED_IN',
        details: { ip: req.ip },
        userId:  user.id,
      },
    })

    console.log(`✅ Login: ${user.email} | role: ${user.role}`)

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: {
        user:  buildUserPayload(user),
        accessToken,
        refreshToken,
      },
    })
  } catch (error) {
    console.error('Login error:', error)
    return res.status(500).json({ success: false, message: 'Server error during login.' })
  }
}

// ─────────────────────────────────────────
//  GET /api/auth/me
// ─────────────────────────────────────────
const getMe = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where:  { id: req.user.id },
      select: {
        id: true, name: true, email: true,
        role: true, avatar: true, isActive: true,
        createdAt: true, updatedAt: true,
        _count: {
          select: { assignedTasks: true, managedProjects: true },
        },
      },
    })
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' })
    }
    return res.status(200).json({ success: true, data: { user } })
  } catch (error) {
    console.error('GetMe error:', error)
    return res.status(500).json({ success: false, message: 'Server error.' })
  }
}

// ─────────────────────────────────────────
//  POST /api/auth/refresh
// ─────────────────────────────────────────
const refreshToken = async (req, res) => {
  try {
    const { refreshToken: token } = req.body
    if (!token) {
      return res.status(400).json({ success: false, message: 'Refresh token required.' })
    }

    let decoded
    try {
      decoded = verifyRefreshToken(token)
    } catch {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired refresh token.',
        code:    'REFRESH_TOKEN_INVALID',
      })
    }

    const user = await prisma.user.findUnique({ where: { id: decoded.id } })
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'User not found or deactivated.' })
    }

    return res.status(200).json({
      success: true,
      data: { accessToken: generateAccessToken(user) },
    })
  } catch (error) {
    console.error('Refresh error:', error)
    return res.status(500).json({ success: false, message: 'Server error.' })
  }
}

// ─────────────────────────────────────────
//  POST /api/auth/logout
// ─────────────────────────────────────────
const logout = async (req, res) => {
  try {
    await prisma.activityLog.create({
      data: { action: 'USER_LOGGED_OUT', details: {}, userId: req.user.id },
    })
    return res.status(200).json({ success: true, message: 'Logged out successfully.' })
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error.' })
  }
}

// ─────────────────────────────────────────
//  GET /api/auth/debug-role   (DEV ONLY)
//  Hit this URL in browser to see your exact role in DB
// ─────────────────────────────────────────
const debugRole = async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ success: false, message: 'Not found.' })
  }
  try {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, isActive: true },
      orderBy: { createdAt: 'asc' },
    })
    return res.status(200).json({ success: true, data: { users } })
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error.' })
  }
}

module.exports = { register, login, getMe, refreshToken, logout, debugRole }