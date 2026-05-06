// src/config/db.js
// ─────────────────────────────────────────────────────────────────
//  Prisma Client Singleton
//  Prevents multiple instances during hot-reload in development.
//  In production, a single global instance is used.
// ─────────────────────────────────────────────────────────────────

const { PrismaClient } = require('@prisma/client');

const globalForPrisma = globalThis;

const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log:
      process.env.NODE_ENV === 'development'
        ? ['query', 'info', 'warn', 'error']
        : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

module.exports = prisma;