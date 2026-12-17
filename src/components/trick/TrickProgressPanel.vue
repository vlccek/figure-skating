<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'

import type { ProgressStatus, TrickProgress } from '@/types'

/**
 * Status pills (aria-pressed) and a debounced training-notes textarea.
 * Notes are emitted on input after 300 ms or immediately on blur, and show
 * "Uloženo lokálně" once the parent reports a newer `updatedAt`.
 */
const props = defineProps<{
  progress: TrickProgress
}>()

const emit = defineEmits<{
  'update-status': [status: ProgressStatus]
  'update-notes': [notes: string]
}>()

const STATUSES: Array<{
  value: ProgressStatus
  label: string
  activeClass: string
  dotClass: string
}> = [
  {
    value: 'not_started',
    label: 'Nezačato',
    activeClass: 'border-slate-900 bg-slate-900 text-white shadow-sm',
    dotClass: 'bg-slate-400',
  },
  {
    value: 'learning',
    label: 'Učím se',
    activeClass: 'border-amber-500 bg-amber-500 text-white shadow-sm shadow-amber-500/25',
    dotClass: 'bg-amber-400',
  },
  {
    value: 'landed',
    label: 'Skočeno / Zvládnuto',
    activeClass: 'border-sky-600 bg-sky-600 text-white shadow-sm shadow-sky-600/25',
    dotClass: 'bg-sky-500',
  },
  {
    value: 'mastered',
    label: 'Ovládám',
    activeClass: 'border-emerald-600 bg-emerald-600 text-white shadow-sm shadow-emerald-600/25',
    dotClass: 'bg-emerald-500',
  },
]

const NOTES_DEBOUNCE_MS = 300

const notes = ref(props.progress.notes)
const savedVisible = ref(false)
let debounceTimer: ReturnType<typeof setTimeout> | null = null
let savedTimer: ReturnType<typeof setTimeout> | null = null

function clearDebounce(): void {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
}

function clearSavedTimer(): void {
  if (savedTimer !== null) {
    clearTimeout(savedTimer)
    savedTimer = null
  }
}

// Keep textarea & saved indicator in sync on trick switch vs same-trick save.
watch(
  [() => props.progress.trickId, () => props.progress.updatedAt],
  ([newTrickId, newUpdatedAt], [oldTrickId, oldUpdatedAt]) => {
    if (newTrickId !== oldTrickId) {
      clearDebounce()
      clearSavedTimer()
      notes.value = props.progress.notes
      savedVisible.value = false
      return
    }
    if (newUpdatedAt && newUpdatedAt !== oldUpdatedAt) {
      savedVisible.value = true
      clearSavedTimer()
      savedTimer = setTimeout(() => {
        savedVisible.value = false
        savedTimer = null
      }, 2500)
    }
  },
)

// Sync external note overwrites (e.g. reset or backup import) into the textarea.
watch(
  () => props.progress.notes,
  (newNotes) => {
    if (newNotes !== notes.value) {
      clearDebounce()
      notes.value = newNotes
    }
  },
)

function flushNotes(): void {
  clearDebounce()
  if (notes.value === props.progress.notes) return
  emit('update-notes', notes.value)
}

function onInput(): void {
  clearDebounce()
  debounceTimer = setTimeout(flushNotes, NOTES_DEBOUNCE_MS)
}

function onBlur(): void {
  flushNotes()
}

onUnmounted(() => {
  clearDebounce()
  clearSavedTimer()
})
</script>

<template>
  <section
    class="rounded-3xl border border-slate-200/80 bg-white/95 p-5 shadow-md shadow-slate-900/5 backdrop-blur-sm sm:p-6"
    aria-label="Můj progres u prvku"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="font-display text-lg font-bold text-slate-900">Můj progres</h2>
      <p class="h-5 text-xs font-semibold text-emerald-700" aria-live="polite">
        <span
          v-if="savedVisible"
          class="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 ring-1 ring-emerald-200"
        >
          <span class="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
          Uloženo lokálně
        </span>
      </p>
    </div>

    <div class="mt-3 flex flex-wrap gap-2" role="group" aria-label="Stav naučení">
      <button
        v-for="status in STATUSES"
        :key="status.value"
        type="button"
        class="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-all"
        :class="
          progress.status === status.value
            ? status.activeClass
            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
        "
        :aria-pressed="progress.status === status.value"
        @click="emit('update-status', status.value)"
      >
        <span
          class="h-2 w-2 rounded-full"
          :class="progress.status === status.value ? 'bg-white' : status.dotClass"
          aria-hidden="true"
        />{{ status.label }}
      </button>
    </div>

    <label for="trick-notes" class="mt-5 block text-sm font-semibold text-slate-700">
      Tréninkové poznámky
    </label>
    <textarea
      id="trick-notes"
      v-model="notes"
      rows="4"
      class="mt-1.5 w-full rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm leading-relaxed text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:ring-4 focus:ring-sky-500/15"
      placeholder="Co mi jde, na co si dát příště pozor…"
      @input="onInput"
      @blur="onBlur"
    ></textarea>
  </section>
</template>
