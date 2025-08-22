import { PrismaClient } from '@prisma/client'

export {}

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

export const db =
  globalThis.__prisma ||
  new PrismaClient({
    log: ['query', 'error', 'warn'],
  })

if (process.env.NODE_ENV !== 'production') {
  globalThis.__prisma = db
}

// Keep legacy export for backward compatibility
export const prisma = db
export default db