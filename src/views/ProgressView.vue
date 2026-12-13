<script setup lang="ts">
import { computed } from 'vue'

import { useProgressStore } from '@/stores'
import { tricks } from '@/data'
import { ProgressSummaryBar } from '@/components/curriculum'
import { ProgressBackupPanel } from '@/components/progress'

import type { ProgressStatus, TrickStyle } from '@/types'

/**
 * Progress overview: global stats, breakdown per level and style, the list
 * of tricks currently in progress and the JSON backup panel (T10).
 */
const progressStore = useProgressStore()

const STYLE_LABELS: Record<TrickStyle, string> = {
  basics: 'Základy',
  figure: 'Krasobruslení',
  freestyle: 'Freestyle',
}

const STATUS_LABELS: Record<ProgressStatus, string> = {
  not_started: 'Nezačato',
  learning: 'Učím se',
  landed: 'Skočeno / Zvládnuto',
  mastered: 'Ovládám',
}

const styleStats = computed(() => {
  const styles: TrickStyle[] = ['basics', 'figure', 'freestyle'];
  return styles.map((style) => {
    const styleTricks = tricks.filter((trick) => trick.style === style);
    const completed = styleTricks.filter((trick) => {
      const status = progressStore.getTrickProgress(trick.id).status;
      return status === 'landed' || status === 'mastered';
    }).length;
    return {
      style,
      label: STYLE_LABELS[style],
      total: styleTricks.length,
      completed,
      percent: styleTricks.length === 0 ? 0 : Math.round((completed / styleTricks.length) * 100),
    };
  });
})

const trackedTricks = computed(() =>
  tricks
    .map((trick) => ({ trick, progress: progressStore.getTrickProgress(trick.id) }))
    .filter(({ progress }) => progress.status !== 'not_started'),
)

const hasAnyProgress = computed(() => trackedTricks.value.length > 0)
</script>

<template>
  <div class="flex flex-col gap-6">
    <header>
      <h1 class="text-2xl font-bold text-slate-900">Můj progres</h1>
      <p class="mt-1 text-sm text-slate-600">Přehled zvládnutých prvků napříč úrovněmi a styly.</p>
    </header>

    <ProgressSummaryBar
      :total-tricks="progressStore.summaryStats.total"
      :mastered-count="progressStore.summaryStats.mastered"
      :landed-count="progressStore.summaryStats.landed"
      :learning-count="progressStore.summaryStats.learning"
      :overall-percent="progressStore.summaryStats.completedPercent"
    />

    <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" aria-label="Statistiky podle úrovní">
      <h2 class="text-lg font-semibold">Podle úrovní</h2>
      <ul class="mt-3 flex flex-col gap-3">
        <li v-for="entry in progressStore.levelStats" :key="entry.level">
          <div class="flex justify-between text-sm">
            <span class="font-medium">Úroveň {{ entry.level }}</span>
            <span class="tabular-nums text-slate-600">{{ entry.completed }} / {{ entry.total }} ({{ entry.percent }} %)</span>
          </div>
          <div class="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div class="h-full rounded-full bg-sky-500" :style="{ width: `${entry.percent}%` }"></div>
          </div>
        </li>
      </ul>
    </section>

    <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" aria-label="Statistiky podle stylů">
      <h2 class="text-lg font-semibold">Podle stylů</h2>
      <ul class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <li v-for="entry in styleStats" :key="entry.style" class="rounded-lg bg-slate-50 p-3">
          <p class="text-sm font-medium">{{ entry.label }}</p>
          <p class="text-lg font-semibold tabular-nums">{{ entry.completed }} / {{ entry.total }}</p>
          <div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div class="h-full rounded-full bg-emerald-500" :style="{ width: `${entry.percent}%` }"></div>
          </div>
        </li>
      </ul>
    </section>

    <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" aria-label="Prvky v tréninku">
      <h2 class="text-lg font-semibold">Prvky v tréninku</h2>
      <p v-if="!hasAnyProgress" class="mt-2 text-sm text-slate-500">
        Zatím nemáš žádný prvek v tréninku. Označ stav u libovolného prvku v kurikulu.
      </p>
      <ul v-else class="mt-3 flex flex-col gap-2">
        <li
          v-for="entry in trackedTricks"
          :key="entry.trick.id"
          class="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2"
        >
          <RouterLink :to="{ name: 'trick-detail', params: { id: entry.trick.id } }" class="text-sm font-medium text-sky-700 hover:underline">
            {{ entry.trick.name }}
          </RouterLink>
          <span class="text-xs font-medium text-slate-600">{{ STATUS_LABELS[entry.progress.status] }}</span>
        </li>
      </ul>
    </section>

    <ProgressBackupPanel
      :records="progressStore.records"
      @merge="progressStore.mergeRecords($event)"
      @replace="progressStore.replaceAll($event)"
      @reset="progressStore.resetProgress()"
    />
  </div>
</template>
