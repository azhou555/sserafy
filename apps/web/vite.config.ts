/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'

const httpsConfig = () => {
  try {
    const keyPath = path.resolve(__dirname, 'localhost+2-key.pem')
    const certPath = path.resolve(__dirname, 'localhost+2.pem')
    
    if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
      return {
        key: fs.readFileSync(keyPath),
        cert: fs.readFileSync(certPath),
      }
    }
  } catch (error) {
    console.warn('HTTPS certificates not found, falling back to HTTP')
  }
  return false
}

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: 'localhost',
    https: httpsConfig(),
  },
  resolve: {
    alias: {
      '~': path.resolve(__dirname, './src'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})