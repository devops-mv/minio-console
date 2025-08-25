import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}']
      },
      manifest: {
        name: 'MinIO Console',
        short_name: 'MinIOConsole',
        description: 'Web-based MinIO Administration Console',
        theme_color: '#C13584',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    })
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    port: Number(process.env.FRONTEND_PORT || '5173'),
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: {
      '/api': `http://localhost:${process.env.BACKEND_PORT || '3000'}`,
      '/health': `http://localhost:${process.env.BACKEND_PORT || '3000'}`
    }
  },
  test: {
    environment: 'jsdom',
    globals: true
  }
})
