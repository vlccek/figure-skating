<script setup lang="ts">
import { useNetworkStatus } from '@/composables/useNetworkStatus'

/**
 * Non-intrusive banner shown while offline. Reassures the user that the
 * curriculum, notes and 3D models keep working offline — only YouTube
 * videos need a connection.
 */
const { isOnline } = useNetworkStatus()
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="-translate-y-2 opacity-0"
    enter-to-class="translate-y-0 opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="!isOnline"
      class="flex items-center justify-center gap-2 border-b border-amber-300/80 bg-amber-50/95 px-4 py-2 text-center text-xs font-medium text-amber-950 backdrop-blur sm:text-sm"
      role="status"
      aria-live="polite"
      data-testid="offline-banner"
    >
      <span class="h-2 w-2 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
      <span>
        Jsi offline. Kurikulum, poznámky i 3D modely fungují dál — YouTube videa vyžadují připojení k internetu.
      </span>
    </div>
  </Transition>
</template>
