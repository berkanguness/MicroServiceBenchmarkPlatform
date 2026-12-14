import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Yerelde (npm run dev) de /api istekleri Docker'daki nginx ile aynı yere gider
    proxy: {
      '/api/bff': 'http://localhost:8085',
      '/api': 'http://localhost:8080',
    },
  },
})