<script setup lang="ts">
import { computed } from 'vue'

import type { FilterState, ProgressStatus, SkateType, TrickLevel, TrickStyle } from '@/types'

/**
 * Filter command bar for the curriculum: text search, tactile pill-chip filters
 * for styles, levels, skate types, progress statuses, "only with 3D" and
 * "only unlocked" toggles plus a reset button. Never mutates `modelValue`.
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
  return values.includes(value) ? values.filter((v) => v !== value) : [...values, value]
}

const searchModel = computed({
  get: () => props.modelValue.searchQuery,
  set: (value: string) => update({ searchQuery: value }),
})

const activeFilterCount = computed(() => {
  let count =
    props.modelValue.styles.length +
    props.modelValue.levels.length +
    props.modelValue.skateTypes.length +
    props.modelValue.statuses.length
  if (props.modelValue.onlyWith3D) count += 1
  if (props.modelValue.onlyUnlocked) count += 1
  if (props.modelValue.searchQuery.trim().length > 0) count += 1
  return count
})

function isChecked(values: readonly unknown[], value: unknown): boolean {
  return values.includes(value)
}
</script>

<template>
  <section
    class="rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-md shadow-slate-900/5 backdrop-blur-sm sm:p-5"
    aria-label="Filtry kurikula"
  >
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="relative min-w-0 flex-1">
        <label for="curriculum-search" class="sr-only">Hledat prvek</label>
        <svg
          viewBox="0 0 20 20"
          class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <circle cx="9" cy="9" r="6" />
          <path d="m14 14 4 4" stroke-linecap="round" />
        </svg>
        <input
          id="curriculum-search"
          v-model="searchModel"
          type="search"
          placeholder="Hledat prvek (např. „pirueta“, „salchow“)…"
          class="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:ring-4 focus:ring-sky-500/15"
        />
      </div>

      <button
        type="button"
        class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
        @click="emit('reset')"
      >
        <svg
          viewBox="0 0 20 20"
          class="h-4 w-4 text-slate-500"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M3 10a7 7 0 1 0 2-4.9L3 7" />
          <path d="M3 3v4h4" />
        </svg>
        <span>Resetovat filtry</span>
        <span
          v-if="activeFilterCount > 0"
          class="inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-sky-600 px-1.5 text-[11px] font-bold text-white tabular-nums"
        >
          {{ activeFilterCount }}
        </span>
      </button>
    </div>

    <div class="mt-4 grid gap-4 md:grid-cols-2">
      <fieldset class="min-w-0">
        <legend class="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Styl</legend>
        <div class="flex flex-wrap gap-1.5">
          <label
            v-for="option in STYLE_OPTIONS"
            :key="option.value"
            class="inline-flex cursor-pointer select-none items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all focus-within:ring-2 focus-within:ring-sky-500"
            :class="
              isChecked(modelValue.styles, option.value)
                ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:border-slate-300 hover:bg-white'
            "
          >
            <input
              type="checkbox"
              class="sr-only"
              :checked="isChecked(modelValue.styles, option.value)"
              @change="update({ styles: toggleInArray(modelValue.styles, option.value) })"
            />
            <span>{{ option.label }}</span>
          </label>
        </div>
      </fieldset>

      <fieldset class="min-w-0">
        <legend class="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Brusle</legend>
        <div class="flex flex-wrap gap-1.5">
          <label
            v-for="option in SKATE_OPTIONS"
            :key="option.value"
            class="inline-flex cursor-pointer select-none items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all focus-within:ring-2 focus-within:ring-sky-500"
            :class="
              isChecked(modelValue.skateTypes, option.value)
                ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:border-slate-300 hover:bg-white'
            "
          >
            <input
              type="checkbox"
              class="sr-only"
              :checked="isChecked(modelValue.skateTypes, option.value)"
              @change="update({ skateTypes: toggleInArray(modelValue.skateTypes, option.value) })"
            />
            <span>{{ option.label }}</span>
          </label>
        </div>
      </fieldset>

      <fieldset class="min-w-0">
        <legend class="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Úroveň</legend>
        <div class="flex flex-wrap gap-1.5">
          <label
            v-for="option in LEVEL_OPTIONS"
            :key="option.value"
            class="inline-flex cursor-pointer select-none items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all focus-within:ring-2 focus-within:ring-sky-500"
            :class="
              isChecked(modelValue.levels, option.value)
                ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:border-slate-300 hover:bg-white'
            "
          >
            <input
              type="checkbox"
              class="sr-only"
              :checked="isChecked(modelValue.levels, option.value)"
              @change="update({ levels: toggleInArray(modelValue.levels, option.value) })"
            />
            <span>{{ option.label }}</span>
          </label>
        </div>
      </fieldset>

      <fieldset class="min-w-0">
        <legend class="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Progres a možnosti</legend>
        <div class="flex flex-wrap gap-1.5">
          <label
            v-for="option in STATUS_OPTIONS"
            :key="option.value"
            class="inline-flex cursor-pointer select-none items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all focus-within:ring-2 focus-within:ring-sky-500"
            :class="
              isChecked(modelValue.statuses, option.value)
                ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:border-slate-300 hover:bg-white'
            "
          >
            <input
              type="checkbox"
              class="sr-only"
              :checked="isChecked(modelValue.statuses, option.value)"
              @change="update({ statuses: toggleInArray(modelValue.statuses, option.value) })"
            />
            <span>{{ option.label }}</span>
          </label>

          <label
            class="inline-flex cursor-pointer select-none items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all focus-within:ring-2 focus-within:ring-sky-500"
            :class="
              modelValue.onlyWith3D
                ? 'border-sky-600 bg-sky-600 text-white shadow-sm shadow-sky-600/20'
                : 'border-sky-200 bg-sky-50/70 text-sky-800 hover:border-sky-300 hover:bg-sky-100/70'
            "
          >
            <input
              type="checkbox"
              class="sr-only"
              :checked="modelValue.onlyWith3D"
              @change="update({ onlyWith3D: !modelValue.onlyWith3D })"
            />
            <span>Pouze se skutečným 3D záznamem</span>
          </label>

          <label
            class="inline-flex cursor-pointer select-none items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all focus-within:ring-2 focus-within:ring-sky-500"
            :class="
              modelValue.onlyUnlocked
                ? 'border-sky-600 bg-sky-600 text-white shadow-sm shadow-sky-600/20'
                : 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:border-emerald-300 hover:bg-emerald-100/70'
            "
          >
            <input
              type="checkbox"
              class="sr-only"
              :checked="modelValue.onlyUnlocked"
              @change="update({ onlyUnlocked: !modelValue.onlyUnlocked })"
            />
            <span>Pouze odemčené</span>
          </label>
        </div>
      </fieldset>
    </div>

    <div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
      <p class="text-xs font-medium text-slate-500" aria-live="polite">
        Zobrazuji <strong class="font-semibold text-slate-800 tabular-nums">{{ filteredCount }}</strong> z
        <strong class="font-semibold text-slate-800 tabular-nums">{{ totalCount }}</strong> prvků
      </p>
    </div>
  </section>
</template>
