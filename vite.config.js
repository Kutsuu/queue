import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [react()],
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const path = id.replaceAll('\\', '/')
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(path)) return 'react-vendor'
          if (path.includes('/node_modules/lucide-react/')) return 'icons'
          const firebaseService = path.match(/\/node_modules\/@firebase\/([^/]+)/)?.[1]
          if (firebaseService && ['auth', 'firestore', 'database', 'app-check'].includes(firebaseService)) return `firebase-${firebaseService}`
          if (path.includes('/node_modules/firebase/')) return 'firebase-entrypoints'
          if (path.includes('/node_modules/@firebase/')) return 'firebase-core'
        },
      },
    },
  },
})
