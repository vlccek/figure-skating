<script setup lang="ts">
import { useRegisterSW } from 'virtual:pwa-register/vue'

/**
 * Prompts the user when a new app version is available (service worker
 * `registerType: 'prompt'`). Never reloads without an explicit click.
 */
const { needRefresh, offlineReady, updateServiceWorker } = useRegisterSW()

async function refresh(): Promise<void> {
  await updateServiceWorker(true)
}

function close(): void {
  needRefresh.value = false
  offlineReady.value = false
}
</script>

<template>
  <div
    v-if="needRefresh || offlineReady"
    class="fixed inset-x-0 bottom-4 z-50 mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lg"
    role="alertdialog"
    aria-label="Aktualizace aplikace"
    data-testid="pwa-update-prompt"
  >
    <p class="flex-1 text-sm text-slate-800">
      <template v-if="needRefresh">Je k dispozici nová verze aplikace.</template>
      <template v-else>Aplikace je připravena k offline použití.</template>
    </p>
    <button
      v-if="needRefresh"
      type="button"
      class="rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500"
      @click="refresh"
    >
      Aktualizovat
    </button>
    <button
      type="button"
      class="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
      @click="close"
    >
      Zavřít
    </button>
  </div>
</template>
