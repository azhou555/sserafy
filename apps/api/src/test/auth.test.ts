import request from 'supertest'
import express from 'express'
import 'dotenv/config'
import authRoutes from '../routes/auth.js'
// import prisma from '../lib/db.js'

const app = express()
app.use(express.json())
app.use('/auth', authRoutes)

describe('Auth Endpoints', () => {
  const validUser = {
    email: 'test@example.com',
    password: 'Test123!@#',
    firstName: 'Test',
    lastName: 'User'
  }

  const validUserMinimal = {
    email: 'minimal@example.com',
    password: 'Test123!@#'
  }

  describe('POST /auth/register', () => {
    it('should register a new user with all fields', async () => {
      const response = await request(app)
        .post('/auth/register')
        .send(validUser)

      expect(response.status).toBe(201)
      expect(response.body.message).toBe('User registered successfully')
      expect(response.body.data.user).toHaveProperty('id')
      expect(response.body.data.user.email).toBe(validUser.email)
      expect(response.body.data.user.firstName).toBe(validUser.firstName)
      expect(response.body.data.user.lastName).toBe(validUser.lastName)
      expect(response.body.data.user).not.toHaveProperty('password')
      expect(response.body.data).toHaveProperty('accessToken')
      expect(response.body.data).toHaveProperty('refreshToken')
    })

    it('should register a new user with minimal fields', async () => {
      const response = await request(app)
        .post('/auth/register')
        .send(validUserMinimal)

      expect(response.status).toBe(201)
      expect(response.body.data.user.email).toBe(validUserMinimal.email)
      expect(response.body.data.user.firstName).toBeNull()
      expect(response.body.data.user.lastName).toBeNull()
    })

    it('should return 409 when user already exists', async () => {
      await request(app).post('/auth/register').send(validUser)
      
      const response = await request(app)
        .post('/auth/register')
        .send(validUser)

      expect(response.status).toBe(409)
      expect(response.body.error).toBe('User already exists with this email')
    })

    it('should return 400 for invalid email', async () => {
      const response = await request(app)
        .post('/auth/register')
        .send({ ...validUser, email: 'invalid-email' })

      expect(response.status).toBe(400)
      expect(response.body.error).toBe('Validation failed')
    })

    it('should return 400 for weak password', async () => {
      const response = await request(app)
        .post('/auth/register')
        .send({ ...validUser, password: 'weak' })

      expect(response.status).toBe(400)
      expect(response.body.error).toBe('Validation failed')
    })

    it('should return 400 for missing required fields', async () => {
      const response = await request(app)
        .post('/auth/register')
        .send({ email: validUser.email })

      expect(response.status).toBe(400)
      expect(response.body.error).toBe('Validation failed')
    })
  })

  describe('POST /auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/auth/register').send(validUser)
    })

    it('should login with valid credentials', async () => {
      const response = await request(app)
        .post('/auth/login')
        .send({
          email: validUser.email,
          password: validUser.password
        })

      expect(response.status).toBe(200)
      expect(response.body.message).toBe('Login successful')
      expect(response.body.data.user.email).toBe(validUser.email)
      expect(response.body.data.user).not.toHaveProperty('password')
      expect(response.body.data).toHaveProperty('accessToken')
      expect(response.body.data).toHaveProperty('refreshToken')
    })

    it('should return 401 for invalid email', async () => {
      const response = await request(app)
        .post('/auth/login')
        .send({
          email: 'wrong@example.com',
          password: validUser.password
        })

      expect(response.status).toBe(401)
      expect(response.body.error).toBe('Invalid credentials')
    })

    it('should return 401 for invalid password', async () => {
      const response = await request(app)
        .post('/auth/login')
        .send({
          email: validUser.email,
          password: 'wrongpassword'
        })

      expect(response.status).toBe(401)
      expect(response.body.error).toBe('Invalid credentials')
    })

    it('should return 400 for invalid request format', async () => {
      const response = await request(app)
        .post('/auth/login')
        .send({
          email: validUser.email
        })

      expect(response.status).toBe(400)
      expect(response.body.error).toBe('Validation failed')
    })
  })

  describe('POST /auth/refresh', () => {
    let refreshToken: string

    beforeEach(async () => {
      const registerResponse = await request(app)
        .post('/auth/register')
        .send(validUser)
      
      refreshToken = registerResponse.body.data.refreshToken
    })

    it('should refresh tokens with valid refresh token', async () => {
      const response = await request(app)
        .post('/auth/refresh')
        .send({ refreshToken })

      expect(response.status).toBe(200)
      expect(response.body.message).toBe('Tokens refreshed successfully')
      expect(response.body.data).toHaveProperty('accessToken')
      expect(response.body.data).toHaveProperty('refreshToken')
      expect(response.body.data.refreshToken).not.toBe(refreshToken) // New token
    })

    it('should return 401 for invalid refresh token', async () => {
      const response = await request(app)
        .post('/auth/refresh')
        .send({ refreshToken: 'invalid-token' })

      expect(response.status).toBe(401)
      expect(response.body.error).toBe('Invalid refresh token')
    })

    it('should return 400 for missing refresh token', async () => {
      const response = await request(app)
        .post('/auth/refresh')
        .send({})

      expect(response.status).toBe(400)
      expect(response.body.error).toBe('Validation failed')
    })
  })

  describe('POST /auth/logout', () => {
    let refreshToken: string

    beforeEach(async () => {
      const registerResponse = await request(app)
        .post('/auth/register')
        .send(validUser)
      
      refreshToken = registerResponse.body.data.refreshToken
    })

    it('should logout successfully with valid refresh token', async () => {
      const response = await request(app)
        .post('/auth/logout')
        .send({ refreshToken })

      expect(response.status).toBe(200)
      expect(response.body.message).toBe('Logout successful')
    })

    it('should return 200 even for invalid refresh token', async () => {
      const response = await request(app)
        .post('/auth/logout')
        .send({ refreshToken: 'invalid-token' })

      expect(response.status).toBe(200)
      expect(response.body.message).toBe('Logout successful')
    })

    it('should invalidate refresh token after logout', async () => {
      await request(app)
        .post('/auth/logout')
        .send({ refreshToken })

      const refreshResponse = await request(app)
        .post('/auth/refresh')
        .send({ refreshToken })

      expect(refreshResponse.status).toBe(401)
      expect(refreshResponse.body.error).toBe('Invalid refresh token')
    })

    it('should return 400 for missing refresh token', async () => {
      const response = await request(app)
        .post('/auth/logout')
        .send({})

      expect(response.status).toBe(400)
      expect(response.body.error).toBe('Validation failed')
    })
  })

  describe('Complete Auth Flow', () => {
    it('should complete register → login → refresh → logout flow', async () => {
      // Register
      const registerResponse = await request(app)
        .post('/auth/register')
        .send(validUser)
      
      expect(registerResponse.status).toBe(201)
      // const { accessToken: registerAccessToken, refreshToken: registerRefreshToken } = registerResponse.body.data

      // Login
      const loginResponse = await request(app)
        .post('/auth/login')
        .send({
          email: validUser.email,
          password: validUser.password
        })
      
      expect(loginResponse.status).toBe(200)
      const { accessToken: loginAccessToken, refreshToken: loginRefreshToken } = loginResponse.body.data

      // Refresh (using login refresh token)
      const refreshResponse = await request(app)
        .post('/auth/refresh')
        .send({ refreshToken: loginRefreshToken })
      
      expect(refreshResponse.status).toBe(200)
      const { accessToken: newAccessToken, refreshToken: newRefreshToken } = refreshResponse.body.data

      // Verify tokens are different
      expect(newAccessToken).not.toBe(loginAccessToken)
      expect(newRefreshToken).not.toBe(loginRefreshToken)

      // Logout
      const logoutResponse = await request(app)
        .post('/auth/logout')
        .send({ refreshToken: newRefreshToken })
      
      expect(logoutResponse.status).toBe(200)

      // Verify refresh token is invalidated
      const invalidRefreshResponse = await request(app)
        .post('/auth/refresh')
        .send({ refreshToken: newRefreshToken })
      
      expect(invalidRefreshResponse.status).toBe(401)
    })
  })
})