import { fileURLToPath, URL } from 'node:url'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const DEV_SERVER_PORT = 5173
const PREVIEW_PORT = 4173

export default defineConfig({
  plugins: [react()],

  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },

  server: {
    port: DEV_SERVER_PORT,
    strictPort: true,
  },

  preview: {
    port: PREVIEW_PORT,
    strictPort: true,
  },

  build: {
    outDir: 'dist',
    sourcemap: true,
    // Prints a warning above this size — it does NOT fail the build. There is
    // no enforced bundle budget yet; that is a product/NFR decision (ADR-0009,
    // item 17). Treat the warning as a prompt to investigate, not as a gate.
    chunkSizeWarningLimit: 600,
  },

  test: {
    environment: 'jsdom',
    // Explicit imports from 'vitest' instead of injected globals: keeps test
    // files honest about their dependencies and needs no extra ambient types.
    globals: false,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{ts,tsx}'],
      // Deliberately does NOT exclude `index.ts`: every core/* contract lives in
      // one, so excluding that pattern hid the entire core layer and made the
      // headline percentage meaningless. Pure re-export barrels need no
      // exclusion either — they execute when imported, so they report as
      // covered without distorting anything.
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/vite-env.d.ts'],
    },
  },
})
