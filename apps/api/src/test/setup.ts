import { execSync } from 'child_process'
import prisma from '../lib/db.js'

// Set test environment
process.env.NODE_ENV = 'test'
process.env.DATABASE_URL = 'postgresql://postgres:password@localhost:5432/sserafy_test?schema=public'

beforeAll(async () => {
  // Create test database and run migrations
  try {
    execSync('npx prisma migrate deploy', { stdio: 'inherit' })
  } catch (error) {
    console.error('Failed to run migrations:', error)
  }
})

beforeEach(async () => {
  // Clean the database before each test
  await prisma.favoriteTab.deleteMany()
  await prisma.file.deleteMany()
  await prisma.user.deleteMany()
})

afterAll(async () => {
  // Clean up and disconnect
  await prisma.favoriteTab.deleteMany()
  await prisma.file.deleteMany()
  await prisma.user.deleteMany()
  await prisma.$disconnect()
})