import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/v1': {
        target: 'https://llm.codegnan.ai',
        changeOrigin: true,
        secure: false,
      },
      '/health': {
        target: 'https://llm.codegnan.ai',
        changeOrigin: true,
        secure: false,
      }
    }
  }
})
