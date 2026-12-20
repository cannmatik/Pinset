import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

export default defineConfig({
  base: './',
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production')
  },
  build: {
    outDir: resolve(import.meta.dirname, '..'),
    emptyOutDir: false,
    cssCodeSplit: false,
    assetsInlineLimit: 100000,
    lib: {
      entry: resolve(import.meta.dirname, 'src/main.jsx'),
      name: 'PinsetSocialStudio',
      formats: ['iife'],
      fileName: () => 'studio-app.js'
    },
    rolldownOptions: {
      output: {
        entryFileNames: 'studio-app.js',
        assetFileNames: (assetInfo) => {
          const name = assetInfo.names?.[0] || assetInfo.name || ''
          if (name.endsWith('.css')) return 'studio-app.css'
          return 'studio-asset-[name][extname]'
        }
      }
    }
  }
})
