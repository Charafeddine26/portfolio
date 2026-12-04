import { defineConfig } from 'vitest/config'
import { pressDesk } from './press-desk.ts'

export default defineConfig({
  plugins: [pressDesk()],
  test: {
    passWithNoTests: true,
  },
})
