import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { templateCompilerOptions } from '@tresjs/core'

// https://vite.dev/config/
export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? '/',
  plugins: [
    vue({
      // Required by TresJS so custom <Tres*> elements are not treated as unknown components.
      ...templateCompilerOptions,
    }),
    VitePWA({
      // Never force an update in the middle of a training session; the user
      // decides via `PwaUpdatePrompt.vue`.
      registerType: 'prompt',
      manifest: {
        name: 'Kraso & Freestyle – Tréninkový průvodce',
        short_name: 'KrasoTrénink',
        description:
          'Offline kurikulum krasobruslení a freestylu: kroky, video kapitoly, 3D modely skoků a tréninkový progres.',
        lang: 'cs',
        display: 'standalone',
        orientation: 'any',
        theme_color: '#0f172a',
        background_color: '#f8fafc',
        icons: [
          {
            src: 'icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        // Application shell + public assets (icons, mocap/*.json); cache WebP previews on demand.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json,woff2}'],
        globIgnores: ['previews/**'],
        runtimeCaching: [
          {
            urlPattern: /\/previews\/.*\.webp$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'trick-previews',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
        // Deep links like /trick/salchow-jump must work offline.
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/sw\.js$/, /^\/workbox-/],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
