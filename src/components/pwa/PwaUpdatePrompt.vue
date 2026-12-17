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
    class="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-2xl border border-white/15 bg-slate-950/95 p-4 text-white shadow-2xl shadow-slate-950/40 backdrop-blur-xl"
    role="alertdialog"
    aria-label="Aktualizace aplikace"
    data-testid="pwa-update-prompt"
  >
    <span class="h-2.5 w-2.5 shrink-0 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]" aria-hidden="true" />
    <p class="flex-1 text-sm font-medium text-slate-100">
      <template v-if="needRefresh">Je k dispozici nová verze aplikace.</template>
      <template v-else>Aplikace je připravena k offline použití.</template>
    </p>
    <button
      v-if="needRefresh"
      type="button"
      class="rounded-xl bg-gradient-to-r from-sky-400 to-cyan-300 px-3.5 py-2 text-sm font-bold text-slate-950 shadow-sm transition hover:from-sky-300 hover:to-cyan-200"
      @click="refresh"
    >
      Aktualizovat
    </button>
    <button
      type="button"
      class="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/15"
      @click="close"
    >
      Zavřít
    </button>
  </div>
</template>
