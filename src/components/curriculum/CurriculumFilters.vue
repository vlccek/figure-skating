<script setup lang="ts">
import { computed } from 'vue'

import type { FilterState, ProgressStatus, SkateType, TrickLevel, TrickStyle } from '@/types'

/**
 * Filter panel for the curriculum: text search, styles, levels, skate types,
 * progress statuses, "only with 3D" and "only unlocked" toggles plus a reset
 * button. Never mutates `modelValue` — always emits a new copy.
 */
const props = defineProps<{
  modelValue: FilterState
  totalCount: number
  filteredCount: number
}>()

const emit = defineEmits<{
  'update:modelValue': [value: FilterState]
  'reset': []
}>()

const STYLE_OPTIONS: Array<{ value: TrickStyle; label: string }> = [
  { value: 'basics', label: 'Základy' },
  { value: 'figure', label: 'Krasobruslení' },
  { value: 'freestyle', label: 'Freestyle' },
]

const LEVEL_OPTIONS: Array<{ value: TrickLevel; label: string }> = [
  { value: 0, label: 'Úroveň 0 – začátečníci' },
  { value: 1, label: 'Úroveň 1 – hrany a obraty' },
  { value: 2, label: 'Úroveň 2 – první skoky' },
  { value: 3, label: 'Úroveň 3 – pokročilí' },
]

const SKATE_OPTIONS: Array<{ value: SkateType; label: string }> = [
  { value: 'both', label: 'Kraso i hokej' },
  { value: 'figure', label: 'Krasobrusle' },
  { value: 'hockey', label: 'Hokejové brusle' },
]

const STATUS_OPTIONS: Array<{ value: ProgressStatus; label: string }> = [
  { value: 'not_started', label: 'Nezačato' },
  { value: 'learning', label: 'Učím se' },
  { value: 'landed', label: 'Skočeno / Zvládnuto' },
  { value: 'mastered', label: 'Ovládám' },
]

function update(patch: Partial<FilterState>): void {
  emit('update:modelValue', { ...props.modelValue, ...patch })
}

function toggleInArray<T>(values: readonly T[], value: T): T[] {
  return values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
}

const searchModel = computed({
  get: () => props.modelValue.searchQuery,
  set: (value: string) => update({ searchQuery: value }),
})

function isChecked(values: readonly unknown[], value: unknown): boolean {
  return values.includes(value);
}
</script>

<template>
  <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" aria-label="Filtry kurikula">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="min-w-0 flex-1">
        <label for="curriculum-search" class="sr-only">Hledat prvek</label>
        <input
          id="curriculum-search"
          v-model="searchModel"
          type="search"
          placeholder="Hledat prvek (např. „pirueta“)…"
          class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-200"
        />
      </div>
      <button
        type="button"
        class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
        @click="emit('reset')"
      >
        Resetovat filtry
      </button>
    </div>

    <div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <fieldset class="min-w-0">
        <legend class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Styl</legend>
        <div class="flex flex-col gap-1">
          <label v-for="option in STYLE_OPTIONS" :key="option.value" class="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              class="accent-sky-600"
              :checked="isChecked(modelValue.styles, option.value)"
              @change="update({ styles: toggleInArray(modelValue.styles, option.value) })"
            />
            {{ option.label }}
          </label>
        </div>
      </fieldset>

      <fieldset class="min-w-0">
        <legend class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Úroveň</legend>
        <div class="flex flex-col gap-1">
          <label v-for="option in LEVEL_OPTIONS" :key="option.value" class="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              class="accent-sky-600"
              :checked="isChecked(modelValue.levels, option.value)"
              @change="update({ levels: toggleInArray(modelValue.levels, option.value) })"
            />
            {{ option.label }}
          </label>
        </div>
      </fieldset>

      <fieldset class="min-w-0">
        <legend class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Brusle</legend>
        <div class="flex flex-col gap-1">
          <label v-for="option in SKATE_OPTIONS" :key="option.value" class="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              class="accent-sky-600"
              :checked="isChecked(modelValue.skateTypes, option.value)"
              @change="update({ skateTypes: toggleInArray(modelValue.skateTypes, option.value) })"
            />
            {{ option.label }}
          </label>
        </div>
      </fieldset>

      <fieldset class="min-w-0">
        <legend class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Progres</legend>
        <div class="flex flex-col gap-1">
          <label v-for="option in STATUS_OPTIONS" :key="option.value" class="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              class="accent-sky-600"
              :checked="isChecked(modelValue.statuses, option.value)"
              @change="update({ statuses: toggleInArray(modelValue.statuses, option.value) })"
            />
            {{ option.label }}
          </label>
          <label class="mt-1 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              class="accent-sky-600"
              :checked="modelValue.onlyWith3D"
              @change="update({ onlyWith3D: !modelValue.onlyWith3D })"
            />
            Pouze s 3D modelem
          </label>
          <label class="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              class="accent-sky-600"
              :checked="modelValue.onlyUnlocked"
              @change="update({ onlyUnlocked: !modelValue.onlyUnlocked })"
            />
            Pouze odemčené
          </label>
        </div>
      </fieldset>
    </div>

    <p class="mt-3 text-xs text-slate-500" aria-live="polite">
      Zobrazuji {{ filteredCount }} z {{ totalCount }} prvků
    </p>
  </section>
</template>
