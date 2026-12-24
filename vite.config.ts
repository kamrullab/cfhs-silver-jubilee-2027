import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const { VITE_PAGES_API_ORIGIN: apiOrigin } = loadEnv(mode, '.', 'VITE_')
  return {
    plugins: [react(), tailwindcss()],
    server: apiOrigin ? { proxy: { '/api': { target: apiOrigin, changeOrigin: true } } } : undefined,
  }
})
