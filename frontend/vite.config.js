import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// /api/v1  -> Go (Gin) platform backend, default http://127.0.0.1:8099 (VITE_GO_API_TARGET)
// /api/*   -> Node/Express API (MongoDB), default http://127.0.0.1:4000 (VITE_LEGACY_API_TARGET)
// Order matters: the more specific /api/v1 context is listed first.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const goTarget = env.VITE_GO_API_TARGET || 'http://127.0.0.1:8099'
  return {
    plugins: [react()],
    base: '/',
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom'],
            router: ['react-router-dom'],
            forms: ['react-hook-form', '@hookform/resolvers', 'yup'],
            ui: ['@headlessui/react', '@radix-ui/react-dialog', '@radix-ui/react-dropdown-menu']
          }
        }
      }
    },
    server: {
      proxy: {
        '/uploads': {
          target: goTarget,
          changeOrigin: true,
          secure: false
        },
        '/api/v1': {
          target: goTarget,
          changeOrigin: true,
          secure: false
        },
        '/api': {
          target: goTarget,
          changeOrigin: true,
          secure: false
        }
      }
    }
  }
})
