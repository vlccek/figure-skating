<script setup lang="ts">
import { computed } from 'vue'

import type { TrickLevel } from '@/types'

/**
 * Top overview bar: overall progress bar plus counts of learning / landed /
 * mastered tricks and an optional per-level breakdown.
 */
const props = defineProps<{
  totalTricks: number
  masteredCount: number
  landedCount: number
  learningCount: number
  overallPercent: number
  levelBreakdown?: Array<{ level: TrickLevel; total: number; completed: number; percent: number }>
}>()

const completedCount = computed(() => props.masteredCount + props.landedCount)
</script>

<template>
  <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" aria-label="Přehled progresu">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h2 class="text-lg font-semibold">Můj progres</h2>
      <span class="text-sm text-slate-500 tabular-nums">
        {{ completedCount }} / {{ totalTricks }} prvků ({{ overallPercent }} %)
      </span>
    </div>

    <div
      class="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-200"
      role="progressbar"
      :aria-valuenow="overallPercent"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-label="Celkový progres"
    >
      <div
        class="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all"
        :style="{ width: `${Math.min(Math.max(overallPercent, 0), 100)}%` }"
      ></div>
    </div>

    <div class="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
      <span class="text-slate-600">
        <strong class="text-slate-900">{{ learningCount }}</strong> učím se
      </span>
      <span class="text-slate-600">
        <strong class="text-slate-900">{{ landedCount }}</strong> skočeno / zvládnuto
      </span>
      <span class="text-slate-600">
        <strong class="text-slate-900">{{ masteredCount }}</strong> ovládám
      </span>
    </div>

    <div v-if="levelBreakdown && levelBreakdown.length > 0" class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div
        v-for="entry in levelBreakdown"
        :key="entry.level"
        class="rounded-lg border border-slate-200 bg-slate-50 p-2 text-center"
      >
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Úroveň {{ entry.level }}</p>
        <p class="text-sm font-semibold text-slate-900 tabular-nums">{{ entry.completed }} / {{ entry.total }}</p>
        <div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            class="h-full rounded-full bg-sky-500"
            :style="{ width: `${Math.min(Math.max(entry.percent, 0), 100)}%` }"
          ></div>
        </div>
      </div>
    </div>
  </section>
</template>
