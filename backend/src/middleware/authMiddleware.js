// src/middleware/authMiddleware.js
// ─────────────────────────────────────────────────────────────────
//  Authentication Middleware
//  Extracts the JWT from the Authorization header, verifies it,
//  and attaches the decoded user payload to req.user.
//  Any subsequent middleware or controller can trust req.user.
// ─────────────────────────────────────────────────────────────────

const { verifyAccessToken } = require('../utils/jwtUtils');
const prisma = require('../config/db');

const protect = async (req, res, next) => {
  try {
    let token;

    // ── 1. Extract token from "Authorization: Bearer <token>" header
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer ')
    ) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No token provided.',
      });
    }

    // ── 2. Verify token signature and expiry
    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          message: 'Token expired. Please log in again.',
          code: 'TOKEN_EXPIRED',
        });
      }
      return res.status(401).json({
        success: false,
        message: 'Invalid token. Authentication failed.',
        code: 'TOKEN_INVALID',
      });
    }

    // ── 3. Verify the user still exists and is active in the DB
    //       This catches cases where a user is deleted/deactivated
    //       after a token was issued.
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        isActive: true,
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User belonging to this token no longer exists.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Contact an administrator.',
      });
    }

    // ── 4. Attach the verified user to the request object
    req.user = user;
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during authentication.',
    });
  }
};

module.exports = { protect };