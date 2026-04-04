import pg from 'pg'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'

const pool = new pg.Pool({
  connectionString:
    process.env.DATABASE_URL ?? 'postgresql://guitar:guitar@localhost:5432/guitar_world',
})

const adapter = new PrismaPg(pool)

export const prisma = new PrismaClient({ adapter })
