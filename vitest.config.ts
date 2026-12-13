import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { templateCompilerOptions } from '@tresjs/core'

export default defineConfig({
  plugins: [
    vue({
      ...templateCompilerOptions,
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // The Workbox virtual module does not exist in unit tests; use the T11 test double.
      'virtual:pwa-register/vue': fileURLToPath(
        new URL('./src/components/pwa/__tests__/mocks/virtualPwaRegister.ts', import.meta.url),
      ),
    },
  },
  test: {
    environment: 'happy-dom',
    environmentOptions: {
      happyDOM: {
        settings: {
          // Unit tests must not download the real YouTube IFrame API script;
          // the composable under test inserts it manually.
          disableJavaScriptFileLoading: true,
          // Dispatch a synthetic "load" instead of logging a DOMException.
          handleDisabledFileLoadingAsSuccess: true,
        },
      },
    },
    include: ['src/**/*.{test,spec}.ts'],
    // TODO: remove `passWithNoTests` once Wave 0 tasks (T02+) add the first real tests.
    passWithNoTests: true,
  },
})
