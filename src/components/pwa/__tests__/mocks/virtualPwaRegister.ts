import { ref } from 'vue'

/**
 * Test double for `virtual:pwa-register/vue`. Vitest has no service worker;
 * the alias in `vitest.config.ts` points the virtual module here so that
 * `PwaUpdatePrompt.vue` can be mounted without a real Workbox runtime.
 */
export function useRegisterSW(): {
  needRefresh: ReturnType<typeof ref<boolean>>;
  offlineReady: ReturnType<typeof ref<boolean>>;
  updateServiceWorker: (reloadPage?: boolean) => Promise<void>;
} {
  return {
    needRefresh: ref(false),
    offlineReady: ref(false),
    updateServiceWorker: async () => undefined,
  };
}
