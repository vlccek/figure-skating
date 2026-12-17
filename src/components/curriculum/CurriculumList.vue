<script setup lang="ts">
import { computed } from 'vue'

import type { Trick, TrickProgress } from '@/types'

import TrickCard from './TrickCard.vue'

/**
 * Curriculum list grouped by level. Accepts `unlockedIds` both as a `Set`
 * and as an array of ids.
 */
const props = defineProps<{
  tricks: Trick[]
  progressMap: Record<string, TrickProgress>
  unlockedIds: Set<string> | string[]
}>()

const emit = defineEmits<{
  'select-trick': [trickId: string]
}>()

const LEVEL_TITLES: Record<number, string> = {
  0: 'Úroveň 0 – První krůčky a bezpečný skluz',
  1: 'Úroveň 1 – Hrany, překládání a první obraty',
  2: 'Úroveň 2 – První skoky, piruety a freestyle flow',
  3: 'Úroveň 3 – Pokročilé skoky, piruety a freestyle triky',
}

const unlockedSet = computed<Set<string>>(() =>
  props.unlockedIds instanceof Set ? props.unlockedIds : new Set(props.unlockedIds),
)

const groups = computed(() => {
  const byLevel = new Map<number, Trick[]>()
  for (const trick of props.tricks) {
    const bucket = byLevel.get(trick.level) ?? []
    bucket.push(trick)
    byLevel.set(trick.level, bucket)
  }
  return [...byLevel.entries()]
    .sort(([a], [b]) => a - b)
    .map(([level, tricks]) => ({ level, title: LEVEL_TITLES[level] ?? `Úroveň ${level}`, tricks }))
})

function isUnlocked(trickId: string): boolean {
  return unlockedSet.value.has(trickId)
}
</script>

<template>
  <section aria-label="Seznam prvků kurikula">
    <div
      v-if="tricks.length === 0"
      class="rounded-3xl border border-dashed border-slate-300 bg-white/85 px-6 py-12 text-center shadow-sm backdrop-blur-sm"
    >
      <div
        class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 ring-1 ring-sky-200/70"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      </div>
      <p class="mt-4 font-display text-lg font-bold text-slate-800">
        Žádné prvky neodpovídají zvoleným filtrům
      </p>
      <p class="mt-1 text-sm text-slate-500">
        Zkus změnit hledání nebo zrušit některé z filtrů výše.
      </p>
    </div>

    <div v-else class="flex flex-col gap-8">
      <div v-for="group in groups" :key="group.level">
        <div class="mb-3.5 flex items-center gap-3">
          <span
            class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 font-display text-xs font-bold text-white shadow-sm"
            aria-hidden="true"
          >
            {{ group.level }}
          </span>
          <h2 class="font-display text-base font-bold tracking-tight text-slate-900 sm:text-lg">
            {{ group.title }}
          </h2>
          <span class="h-px flex-1 bg-gradient-to-r from-slate-300/80 to-transparent" aria-hidden="true" />
          <span class="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-slate-500 ring-1 ring-slate-200/80 tabular-nums">
            {{ group.tricks.length }}
          </span>
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <TrickCard
            v-for="trick in group.tricks"
            :key="trick.id"
            :trick="trick"
            :progress="progressMap[trick.id]"
            :is-unlocked="isUnlocked(trick.id)"
            @select="emit('select-trick', $event)"
          />
        </div>
      </div>
    </div>
  </section>
</template>
