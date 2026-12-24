import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative paths, so the build works under any GitHub Pages address.
  base: './',
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.ts'],
    hookTimeout: 60_000,
  },
})
