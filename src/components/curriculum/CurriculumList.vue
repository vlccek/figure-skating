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
  const byLevel = new Map<number, Trick[]>();
  for (const trick of props.tricks) {
    const bucket = byLevel.get(trick.level) ?? [];
    bucket.push(trick);
    byLevel.set(trick.level, bucket);
  }
  return [...byLevel.entries()]
    .sort(([a], [b]) => a - b)
    .map(([level, tricks]) => ({ level, title: LEVEL_TITLES[level] ?? `Úroveň ${level}`, tricks }));
});

function isUnlocked(trickId: string): boolean {
  return unlockedSet.value.has(trickId);
}
</script>

<template>
  <section aria-label="Seznam prvků kurikula">
    <div v-if="tricks.length === 0" class="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <p class="text-lg font-semibold text-slate-700">Žádné prvky neodpovídají zvoleným filtrům</p>
      <p class="mt-1 text-sm text-slate-500">Zkus změnit hledání nebo filtry výše.</p>
    </div>

    <div v-else class="flex flex-col gap-6">
      <div v-for="group in groups" :key="group.level">
        <h2 class="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">{{ group.title }}</h2>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
