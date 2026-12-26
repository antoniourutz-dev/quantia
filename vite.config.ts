/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vitejs.dev/config/
export default defineConfig({
  optimizeDeps: { exclude: ['@ffmpeg/ffmpeg'] },
  worker: { format: 'es' },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/lib/**/*.{ts,tsx}'],
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
      manifest: {
        name: 'kuantia',
        short_name: 'kuantia',
        description: 'Preparación de oposiciones',
        lang: 'es',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#4f46e5',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/(?:demo|laboratorio)-c1\.html(?:[?#]|$)/],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        globPatterns: ['**/*.{js,css,html,svg,woff2,woff,png,jpg,jpeg,webp}'],
        // Keep initial PWA precache lean: heavy on-demand & admin chunks are cached on first use via runtimeCaching.
        globIgnores: [
          'demo-c1.html',
          'laboratorio-c1.html',
          'assets/labC1*.js',
          'assets/labC1*.css',
          'assets/demoC1*.js',
          'assets/demoC1*.css',
          'assets/Admin*.js',
          'assets/AptitudeStudio*.js',
          'assets/AptitudeStudio*.css',
          'assets/audioSanitizer*.js',
          'assets/ffmpeg-core*.js',
          'assets/TelemetryDebugPanel*.js',
          'assets/vendor-charts*.js',
          'assets/vendor-markdown*.js',
          'assets/vendor-sentry*.js',
          'assets/StudyTopicsLibrary*.js',
          'assets/StudyTopicsLibrary*.css',
          'assets/StudyTopicReader*.js',
          'assets/StudyTopicReader*.css',
          'assets/StatsDashboard*.js',
          'assets/officialPastQuestionsRepository*.js',
        ],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/assets/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'quantia-assets-v2',
              expiration: { maxEntries: 120, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  build: {
    rollupOptions: {
      ...(process.env.VERCEL_ENV === 'preview' ? {input:{main:'index.html',demoC1:'demo-c1.html',labC1:'laboratorio-c1.html'}} : {}),
      output: {
        manualChunks(id) {
          const normalizedId = id.replace(/\\/g, '/')

          if (normalizedId.includes('/node_modules/')) {
            if (normalizedId.includes('/recharts/')) return 'vendor-charts'
            if (normalizedId.includes('/@supabase/')) return 'vendor-supabase'
            if (normalizedId.includes('/@sentry/')) return 'vendor-sentry'
            if (
              normalizedId.includes('/react-markdown/') ||
              normalizedId.includes('/remark-') ||
              normalizedId.includes('/rehype-') ||
              normalizedId.includes('/unified/') ||
              normalizedId.includes('/micromark') ||
              normalizedId.includes('/mdast-') ||
              normalizedId.includes('/hast-') ||
              normalizedId.includes('/unist-') ||
              normalizedId.includes('/vfile')
            ) {
              return 'vendor-markdown'
            }
            if (
              normalizedId.includes('/react/') ||
              normalizedId.includes('/react-dom/') ||
              normalizedId.includes('/scheduler/')
            ) {
              return 'vendor-react'
            }
          }
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5174,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    strictPort: true,
  },
})
