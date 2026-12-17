<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { downloadBackup, parseBackupJson, readBackupFile } from '@/utils/progressBackup'

import type { ProgressBackupV1, TrickProgress } from '@/types'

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
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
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
  <section class="ice-card p-5 sm:p-6" aria-label="Záloha dat">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h2 class="font-display text-lg font-bold text-slate-900">Záloha dat</h2>
      <span class="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-semibold text-slate-600 tabular-nums">
        ({{ recordCount }} záznamů)
      </span>
    </div>
    <p class="mt-1 text-sm text-slate-600">
      Progres můžeš uložit do JSON souboru a přenést ho na jiné zařízení.
    </p>

    <div class="mt-4 grid gap-4 md:grid-cols-2">
      <!-- Export card -->
      <div class="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
        <div>
          <p class="font-display text-sm font-bold text-slate-900">Exportovat do JSON</p>
          <p class="mt-1 text-xs leading-relaxed text-slate-500">
            Vytvoří kompletní zálohu všech stavů a tréninkových poznámek.
          </p>
        </div>
        <div class="mt-4">
          <button
            type="button"
            class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-sky-600/20 transition hover:from-sky-500 hover:to-cyan-500"
            @click="handleExport"
          >
            <svg viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M10 3v10m0 0-3.5-3.5M10 13l3.5-3.5" />
              <path d="M4 15.5h12" />
            </svg>
            <span>Stáhnout zálohu JSON</span>
          </button>
        </div>
      </div>

      <!-- Import card -->
      <fieldset class="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
        <legend class="px-1 font-display text-sm font-bold text-slate-900">Import zálohy</legend>
        <div class="mt-1.5 flex flex-wrap gap-2 text-xs">
          <label
            class="inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 font-medium transition"
            :class="importMode === 'merge' ? 'border-sky-500 bg-sky-50 text-sky-900' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'"
          >
            <input v-model="importMode" type="radio" value="merge" class="accent-sky-600" />
            Sloučit (doporučeno)
          </label>
          <label
            class="inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 font-medium transition"
            :class="importMode === 'replace' ? 'border-amber-500 bg-amber-50 text-amber-900' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'"
          >
            <input v-model="importMode" type="radio" value="replace" class="accent-sky-600" />
            Nahradit vše
          </label>
        </div>

        <label class="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-900">
          <svg viewBox="0 0 20 20" class="h-4 w-4 text-slate-500" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M10 13V3m0 0-3.5 3.5M10 3l3.5 3.5" />
            <path d="M4 15.5h12" />
          </svg>
          <span>Nahrát soubor .json</span>
          <input
            type="file"
            accept="application/json,.json"
            class="sr-only"
            aria-label="Nahrát zálohu JSON"
            @change="handleFile"
          />
        </label>
      </fieldset>
    </div>

    <div
      v-if="pendingReplace"
      class="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
      role="alertdialog"
      aria-label="Potvrzení nahrazení"
    >
      <p class="font-medium">Nahradit všechny současné záznamy ({{ recordCount }}) daty ze zálohy?</p>
      <div class="mt-3 flex gap-2">
        <button
          type="button"
          class="rounded-xl bg-amber-600 px-3.5 py-1.5 text-sm font-semibold text-white transition hover:bg-amber-500"
          @click="confirmReplace"
        >
          Ano, nahradit
        </button>
        <button
          type="button"
          class="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
          @click="cancelReplace"
        >
          Zrušit
        </button>
      </div>
    </div>

    <p
      v-if="feedback"
      class="mt-4 rounded-2xl px-4 py-2.5 text-sm font-medium"
      :class="feedback.tone === 'success' ? 'border border-emerald-200 bg-emerald-50 text-emerald-900' : 'border border-rose-200 bg-rose-50 text-rose-900'"
      role="status"
      aria-live="polite"
    >
      {{ feedback.text }}
    </p>

    <div class="mt-5 rounded-2xl border border-rose-200/70 bg-rose-50/40 p-4">
      <p class="text-xs font-bold uppercase tracking-wider text-rose-700">Nebezpečná zóna</p>
      <div v-if="!confirmReset" class="mt-2">
        <button
          type="button"
          class="rounded-xl border border-rose-300 bg-white px-3.5 py-1.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
          @click="requestReset"
        >
          Smazat veškerý lokální progres
        </button>
      </div>
      <div
        v-else
        class="mt-2 flex flex-wrap items-center gap-2.5 rounded-xl bg-rose-100/80 p-3 text-sm font-medium text-rose-900"
        role="alertdialog"
        aria-label="Potvrzení smazání"
      >
        <span>Opravdu smazat všech {{ recordCount }} záznamů?</span>
        <button
          type="button"
          class="rounded-xl bg-rose-600 px-3.5 py-1.5 text-sm font-semibold text-white transition hover:bg-rose-500"
          @click="confirmResetAll"
        >
          Ano, smazat
        </button>
        <button
          type="button"
          class="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
          @click="cancelReset"
        >
          Zrušit
        </button>
      </div>
    </div>
  </section>
</template>
