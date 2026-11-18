import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Keeps the app itself on the device so it still opens with no signal (W18DAPPLE-20)
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script',
      manifest: {
        name: 'Ranger Field Data',
        short_name: 'Ranger Data',
        start_url: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#304e34',
        icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api/],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
  test: {
    environment: "jsdom",
    // bcrypt hashing and full-page renders are slow under CI load, and the 5s default fails at random
    testTimeout: 20000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}', 'server/**/*.ts'],
      exclude: ['**/*.test.*', 'server/db/migrations/**', 'server/scripts/**', 'server/db/seed.ts', 'server/dev*.ts', 'server/serve.ts'],
      // Floors set just under the current numbers so coverage cannot quietly drop
      thresholds: { statements: 70, branches: 60, functions: 64, lines: 74 },
    },
  },
  server: {
    // Forward API requests to the local Hono server (npm run dev:api)
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
