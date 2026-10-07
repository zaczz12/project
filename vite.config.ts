import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Forward API requests to the local Hono server (npm run dev:api)
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
