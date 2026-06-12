import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { version } from './package.json'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const appName = (env.VITE_APP_NAME ?? '').trim() || 'BillSplit'
  const appSlug = appName.toLowerCase().replace(/[^a-z0-9]+/g, '-')

  // Vite only replaces %VITE_*% tokens if the variable is actually in env.
  // We inject it explicitly so it's always available even when not set in .env.
  process.env.VITE_APP_NAME = appName

  return {
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],
        manifest: {
          name: `${appName} — Split bills effortlessly`,
          short_name: appName,
          description: 'Scan receipts and split bills with friends — works offline',
          theme_color: '#6366f1',
          background_color: '#0f0f14',
          display: 'standalone',
          orientation: 'portrait',
          icons: [
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          globIgnores: ['**/tesseract/**'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/unpkg\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: `${appSlug}-unpkg-cache`,
                expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
              },
            },
          ],
        },
      }),
    ],
    // Expose VITE_APP_NAME to client code via import.meta.env
    define: {
      'import.meta.env.VITE_APP_NAME': JSON.stringify(appName),
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(version),
    },
    optimizeDeps: {
      include: ['tesseract.js'],
    },
    server: {
      host: '0.0.0.0',
      allowedHosts: true,
    },
  }
})
