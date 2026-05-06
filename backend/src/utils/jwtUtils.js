// src/utils/jwtUtils.js
// ─────────────────────────────────────────────────────────────────
//  JWT Utility Functions
//  Handles generation and verification of access & refresh tokens.
// ─────────────────────────────────────────────────────────────────

const jwt = require('jsonwebtoken');

/**
 * Generates a short-lived ACCESS token.
 * Payload contains the user's id, email, and role for RBAC checks.
 */
const generateAccessToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

/**
 * Generates a long-lived REFRESH token.
 * Payload only contains the user id to minimize exposure.
 */
const generateRefreshToken = (user) => {
  return jwt.sign(
    { id: user.id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d' }
  );
};

/**
 * Verifies an access token and returns the decoded payload.
 * Throws a JsonWebTokenError if invalid or expired.
 */
const verifyAccessToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET);
};

/**
 * Verifies a refresh token and returns the decoded payload.
 */
const verifyRefreshToken = (token) => {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
};

/**
 * Builds the standardised user response object.
 * Strips sensitive fields (password) before sending to client.
 */
const buildUserPayload = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  avatar: user.avatar || null,
  isActive: user.isActive,
  createdAt: user.createdAt,
});

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  buildUserPayload,
};