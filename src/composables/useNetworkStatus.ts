import { onMounted, onUnmounted, readonly, ref } from 'vue'
import type { Ref } from 'vue'

/**
 * Reactively tracks the browser network status via the `online` / `offline`
 * window events. Listeners are removed automatically in `onUnmounted`.
 */
export function useNetworkStatus(): { isOnline: Readonly<Ref<boolean>> } {
  const isOnline = ref(typeof navigator === 'undefined' ? true : navigator.onLine)

  function handleOnline(): void {
    isOnline.value = true
  }

  function handleOffline(): void {
    isOnline.value = false
  }

  onMounted(() => {
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
  })

  onUnmounted(() => {
    window.removeEventListener('online', handleOnline)
    window.removeEventListener('offline', handleOffline)
  })

  return { isOnline: readonly(isOnline) }
}
