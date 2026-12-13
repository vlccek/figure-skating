<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { downloadBackup, parseBackupJson, readBackupFile } from '@/utils/progressBackup'

import type { ProgressBackupV1, TrickProgress } from '@/types';

/**
 * Export/import of progress as JSON plus the "delete all progress" action.
 * Presentational: the parent (`ProgressView`) owns the store and reacts to
 * the `merge` / `replace` / `reset` events.
 */
const props = defineProps<{
  records: Record<string, TrickProgress>
}>()

const emit = defineEmits<{
  'merge': [records: Record<string, TrickProgress>]
  'replace': [records: Record<string, TrickProgress>]
  'reset': []
}>()

type ImportMode = 'merge' | 'replace'

const importMode = ref<ImportMode>('merge')
const feedback = ref<{ tone: 'success' | 'error'; text: string } | null>(null)
const pendingReplace = ref<ProgressBackupV1 | null>(null)
const confirmReset = ref(false)

const recordCount = computed(() => Object.keys(props.records).length)

watch(importMode, (mode) => {
  if (mode === 'merge') {
    pendingReplace.value = null
  }
})

function notify(tone: 'success' | 'error', text: string): void {
  feedback.value = { tone, text }
}

function handleExport(): void {
  downloadBackup(props.records)
  notify('success', `Záloha s ${recordCount.value} záznamy byla stažena.`)
}

async function handleFile(event: Event): Promise<void> {
  pendingReplace.value = null
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return
  try {
    const backup = parseBackupJson(await readBackupFile(file))
    if (importMode.value === 'merge') {
      emit('merge', backup.records)
      notify('success', `Sloučeno ${Object.keys(backup.records).length} záznamů ze zálohy.`)
    } else {
      pendingReplace.value = backup
    }
  } catch (error) {
    notify('error', error instanceof Error ? error.message : 'Zálohu se nepodařilo načíst.')
  } finally {
    input.value = ''
  }
}

function confirmReplace(): void {
  const backup = pendingReplace.value
  if (!backup) return
  emit('replace', backup.records)
  notify('success', `Nahrazeno ${Object.keys(backup.records).length} záznamy ze zálohy.`)
  pendingReplace.value = null
}

function cancelReplace(): void {
  pendingReplace.value = null
}

function requestReset(): void {
  confirmReset.value = true
}

function confirmResetAll(): void {
  emit('reset')
  confirmReset.value = false
  notify('success', 'Veškerý lokální progres byl smazán.')
}

function cancelReset(): void {
  confirmReset.value = false
}
</script>

<template>
  <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" aria-label="Záloha dat">
    <h2 class="text-lg font-semibold">Záloha dat</h2>
    <p class="mt-1 text-sm text-slate-600">
      Progres můžeš uložit do JSON souboru a přenést ho na jiné zařízení ({{ recordCount }} záznamů).
    </p>

    <div class="mt-3 flex flex-wrap items-center gap-2">
      <button
        type="button"
        class="rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-sky-500"
        @click="handleExport"
      >
        ⬇ Stáhnout zálohu JSON
      </button>
    </div>

    <fieldset class="mt-4">
      <legend class="text-sm font-medium text-slate-700">Import zálohy</legend>
      <div class="mt-1 flex flex-wrap gap-3 text-sm">
        <label class="flex items-center gap-1.5">
          <input v-model="importMode" type="radio" value="merge" class="accent-sky-600" />
          Sloučit (doporučeno)
        </label>
        <label class="flex items-center gap-1.5">
          <input v-model="importMode" type="radio" value="replace" class="accent-sky-600" />
          Nahradit vše
        </label>
      </div>

      <label class="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100">
        ⬆ Nahrát soubor .json
        <input
          type="file"
          accept="application/json,.json"
          class="sr-only"
          aria-label="Nahrát zálohu JSON"
          @change="handleFile"
        />
      </label>
    </fieldset>

    <div
      v-if="pendingReplace"
      class="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
      role="alertdialog"
      aria-label="Potvrzení nahrazení"
    >
      <p>Nahradit všechny současné záznamy ({{ recordCount }}) daty ze zálohy?</p>
      <div class="mt-2 flex gap-2">
        <button
          type="button"
          class="rounded-lg bg-amber-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-amber-500"
          @click="confirmReplace"
        >
          Ano, nahradit
        </button>
        <button
          type="button"
          class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
          @click="cancelReplace"
        >
          Zrušit
        </button>
      </div>
    </div>

    <p
      v-if="feedback"
      class="mt-3 rounded-lg px-3 py-2 text-sm"
      :class="feedback.tone === 'success' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'"
      role="status"
      aria-live="polite"
    >
      {{ feedback.text }}
    </p>

    <div class="mt-4 border-t border-slate-200 pt-3">
      <p class="text-sm font-medium text-slate-700">Nebezpečná zóna</p>
      <div v-if="!confirmReset" class="mt-1">
        <button
          type="button"
          class="rounded-lg border border-rose-300 px-3 py-1.5 text-sm font-medium text-rose-700 transition hover:bg-rose-50"
          @click="requestReset"
        >
          Smazat veškerý lokální progres
        </button>
      </div>
      <div v-else class="mt-1 flex flex-wrap items-center gap-2 rounded-lg bg-rose-50 p-2 text-sm text-rose-800" role="alertdialog" aria-label="Potvrzení smazání">
        <span>Opravdu smazat všech {{ recordCount }} záznamů?</span>
        <button
          type="button"
          class="rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-rose-500"
          @click="confirmResetAll"
        >
          Ano, smazat
        </button>
        <button
          type="button"
          class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
          @click="cancelReset"
        >
          Zrušit
        </button>
      </div>
    </div>
  </section>
</template>
