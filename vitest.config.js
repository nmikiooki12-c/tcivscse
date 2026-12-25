import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// 規則測試要在 Firestore Emulator 裡跑：npm run test:rules
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
    testTimeout: 20000,
    hookTimeout: 30000,
    fileParallelism: false
  }
})
