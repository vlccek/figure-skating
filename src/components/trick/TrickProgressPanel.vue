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

const STATUSES: Array<{ value: ProgressStatus; label: string }> = [
  { value: 'not_started', label: 'Nezačato' },
  { value: 'learning', label: 'Učím se' },
  { value: 'landed', label: 'Skočeno / Zvládnuto' },
  { value: 'mastered', label: 'Ovládám' },
]

const NOTES_DEBOUNCE_MS = 300

const notes = ref(props.progress.notes)
const savedVisible = ref(false)
let debounceTimer: ReturnType<typeof setTimeout> | null = null
let savedTimer: ReturnType<typeof setTimeout> | null = null

function clearDebounce(): void {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
}

function clearSavedTimer(): void {
  if (savedTimer !== null) {
    clearTimeout(savedTimer);
    savedTimer = null;
  }
}

// Keep textarea & saved indicator in sync on trick switch vs same-trick save.
watch(
  [() => props.progress.trickId, () => props.progress.updatedAt],
  ([newTrickId, newUpdatedAt], [oldTrickId, oldUpdatedAt]) => {
    if (newTrickId !== oldTrickId) {
      clearDebounce();
      clearSavedTimer();
      notes.value = props.progress.notes;
      savedVisible.value = false;
      return;
    }
    if (newUpdatedAt && newUpdatedAt !== oldUpdatedAt) {
      savedVisible.value = true;
      clearSavedTimer();
      savedTimer = setTimeout(() => {
        savedVisible.value = false;
        savedTimer = null;
      }, 2500);
    }
  },
);

// Sync external note overwrites (e.g. reset or backup import) into the textarea.
watch(
  () => props.progress.notes,
  (newNotes) => {
    if (newNotes !== notes.value) {
      clearDebounce();
      notes.value = newNotes;
    }
  },
);

function flushNotes(): void {
  clearDebounce();
  if (notes.value === props.progress.notes) return;
  emit('update-notes', notes.value);
}

function onInput(): void {
  clearDebounce();
  debounceTimer = setTimeout(flushNotes, NOTES_DEBOUNCE_MS);
}

function onBlur(): void {
  flushNotes();
}

onUnmounted(() => {
  clearDebounce();
  clearSavedTimer();
});
</script>

<template>
  <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" aria-label="Můj progres u prvku">
    <h2 class="text-lg font-semibold">Můj progres</h2>

    <div class="mt-2 flex flex-wrap gap-2" role="group" aria-label="Stav naučení">
      <button
        v-for="status in STATUSES"
        :key="status.value"
        type="button"
        class="rounded-full px-3 py-1.5 text-sm font-medium transition"
        :class="progress.status === status.value
          ? 'bg-sky-600 text-white'
          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'"
        :aria-pressed="progress.status === status.value"
        @click="emit('update-status', status.value)"
      >
        {{ status.label }}
      </button>
    </div>

    <label for="trick-notes" class="mt-4 block text-sm font-medium text-slate-700">Tréninkové poznámky</label>
    <textarea
      id="trick-notes"
      v-model="notes"
      rows="4"
      class="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-200"
      placeholder="Co mi jde, na co si dát příště pozor…"
      @input="onInput"
      @blur="onBlur"
    ></textarea>
    <p class="mt-1 h-4 text-xs text-emerald-700" aria-live="polite">
      <span v-if="savedVisible">Uloženo lokálně</span>
    </p>
  </section>
</template>
