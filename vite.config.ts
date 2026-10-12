import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(), 
    tailwindcss()
  ],
  test: {
    environment: "jsdom",
  },
  server: {
    // Forward API requests to the local Hono server (npm run dev:api)
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
