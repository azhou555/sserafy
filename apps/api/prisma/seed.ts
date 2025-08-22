import 'dotenv/config'
import prisma from '../src/lib/db.js'
import { PasswordUtils } from '../src/utils/password.js'

async function main() {
  console.log('🌱 Starting database seeding...')

  // Create/update dev user with premium subscription
  const devUser = await prisma.user.upsert({
    where: { email: 'dev@example.com' },
    update: {
      subscriptionStatus: 'active',
      plan: 'premium',
      stripeCustomerId: 'dev-customer-id'
    },
    create: {
      email: 'dev@example.com',
      firstName: 'Dev',
      lastName: 'User',
      subscriptionStatus: 'active',
      plan: 'premium',
      stripeCustomerId: 'dev-customer-id'
    }
  })
  
  console.log(`✅ Dev user ready: ${devUser.email} (${devUser.plan})`)

  // Create test users
  const testUsers = [
    {
      email: 'admin@sserafy.com',
      password: 'Admin123!@#',
      firstName: 'Admin',
      lastName: 'User',
      plan: 'premium',
      subscriptionStatus: 'active'
    },
    {
      email: 'john@example.com',
      password: 'Password123!',
      firstName: 'John',
      lastName: 'Doe',
      plan: 'free',
      subscriptionStatus: null
    },
    {
      email: 'jane@example.com',
      password: 'Password123!',
      firstName: 'Jane',
      lastName: 'Smith',
      plan: 'free',
      subscriptionStatus: null
    }
  ]

  for (const userData of testUsers) {
    const hashedPassword = await PasswordUtils.hash(userData.password)
    
    const user = await prisma.user.upsert({
      where: { email: userData.email },
      update: {
        subscriptionStatus: userData.subscriptionStatus,
        plan: userData.plan
      },
      create: {
        email: userData.email,
        passwordHash: hashedPassword,
        firstName: userData.firstName,
        lastName: userData.lastName,
        subscriptionStatus: userData.subscriptionStatus,
        plan: userData.plan
      }
    })

    console.log(`Created/updated user: ${user.email} (${user.plan})`)
  }

  console.log('🌱 Database seeding completed!')
}

main()
  .catch((e) => {
    console.error('🔥 Seeding failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })