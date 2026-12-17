<script setup lang="ts">
import { computed } from 'vue'

import { useProgressStore } from '@/stores'
import { tricks } from '@/data'
import { ProgressSummaryBar } from '@/components/curriculum'
import { ProgressBackupPanel } from '@/components/progress'

import type { ProgressStatus, TrickStyle } from '@/types'

/**
 * Progress overview: global Midnight Arena stats, bento breakdown per level
 * and style, list of tricks currently in progress and the JSON backup panel.
 */
const progressStore = useProgressStore()

const STYLE_LABELS: Record<TrickStyle, string> = {
  basics: 'Základy',
  figure: 'Krasobruslení',
  freestyle: 'Freestyle',
}

const STYLE_BAR: Record<TrickStyle, string> = {
  basics: 'from-emerald-400 to-teal-500',
  figure: 'from-sky-500 to-indigo-500',
  freestyle: 'from-fuchsia-500 to-orange-400',
}

const STYLE_BADGE: Record<TrickStyle, string> = {
  basics: 'bg-emerald-50 text-emerald-800 ring-emerald-200/80',
  figure: 'bg-sky-50 text-sky-800 ring-sky-200/80',
  freestyle: 'bg-fuchsia-50 text-fuchsia-800 ring-fuchsia-200/80',
}

const STATUS_LABELS: Record<ProgressStatus, string> = {
  not_started: 'Nezačato',
  learning: 'Učím se',
  landed: 'Skočeno / Zvládnuto',
  mastered: 'Ovládám',
}

const STATUS_PILL: Record<ProgressStatus, string> = {
  not_started: 'bg-slate-100 text-slate-600 ring-slate-200',
  learning: 'bg-amber-50 text-amber-800 ring-amber-200',
  landed: 'bg-sky-50 text-sky-800 ring-sky-200',
  mastered: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
}

const styleStats = computed(() => {
  const styles: TrickStyle[] = ['basics', 'figure', 'freestyle']
  return styles.map((style) => {
    const styleTricks = tricks.filter((trick) => trick.style === style)
    const completed = styleTricks.filter((trick) => {
      const status = progressStore.getTrickProgress(trick.id).status
      return status === 'landed' || status === 'mastered'
    }).length
    return {
      style,
      label: STYLE_LABELS[style],
      total: styleTricks.length,
      completed,
      percent: styleTricks.length === 0 ? 0 : Math.round((completed / styleTricks.length) * 100),
    }
  })
})

const trackedTricks = computed(() =>
  tricks
    .map((trick) => ({ trick, progress: progressStore.getTrickProgress(trick.id) }))
    .filter(({ progress }) => progress.status !== 'not_started'),
)

const hasAnyProgress = computed(() => trackedTricks.value.length > 0)
</script>

<template>
  <div class="flex flex-col gap-7">
    <header>
      <p class="text-[11px] font-bold uppercase tracking-[0.18em] text-sky-600">
        Osobní statistiky
      </p>
      <h1 class="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
        Můj progres
      </h1>
      <p class="mt-1 text-sm text-slate-600">
        Přehled zvládnutých prvků napříč úrovněmi a styly.
      </p>
    </header>

    <ProgressSummaryBar
      :total-tricks="progressStore.summaryStats.total"
      :mastered-count="progressStore.summaryStats.mastered"
      :landed-count="progressStore.summaryStats.landed"
      :learning-count="progressStore.summaryStats.learning"
      :overall-percent="progressStore.summaryStats.completedPercent"
    />

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section class="ice-card p-5 sm:p-6" aria-label="Statistiky podle úrovní">
        <h2 class="font-display text-lg font-bold text-slate-900">Podle úrovní</h2>
        <ul class="mt-4 flex flex-col gap-4">
          <li v-for="entry in progressStore.levelStats" :key="entry.level">
            <div class="flex items-center justify-between text-sm">
              <span class="font-semibold text-slate-800">Úroveň {{ entry.level }}</span>
              <span class="font-medium tabular-nums text-slate-600">
                {{ entry.completed }} / {{ entry.total }} ({{ entry.percent }} %)
              </span>
            </div>
            <div class="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 ring-1 ring-slate-200/70">
              <div
                class="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400 transition-all duration-300"
                :style="{ width: `${entry.percent}%` }"
              ></div>
            </div>
          </li>
        </ul>
      </section>

      <section class="ice-card p-5 sm:p-6" aria-label="Statistiky podle stylů">
        <h2 class="font-display text-lg font-bold text-slate-900">Podle stylů</h2>
        <ul class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <li
            v-for="entry in styleStats"
            :key="entry.style"
            class="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4"
          >
            <div>
              <span
                class="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1"
                :class="STYLE_BADGE[entry.style]"
              >
                {{ entry.label }}
              </span>
              <p class="mt-2.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {{ entry.completed }}
                <span class="text-sm font-medium text-slate-400">/ {{ entry.total }}</span>
              </p>
            </div>
            <div class="mt-3">
              <div class="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                <div
                  class="h-full rounded-full bg-gradient-to-r transition-all duration-300"
                  :class="STYLE_BAR[entry.style]"
                  :style="{ width: `${entry.percent}%` }"
                ></div>
              </div>
              <p class="mt-1 text-right text-[11px] font-semibold text-slate-500 tabular-nums">
                {{ entry.percent }} %
              </p>
            </div>
          </li>
        </ul>
      </section>
    </div>

    <section class="ice-card p-5 sm:p-6" aria-label="Prvky v tréninku">
      <div class="flex items-center justify-between gap-2">
        <h2 class="font-display text-lg font-bold text-slate-900">Prvky v tréninku</h2>
        <span
          v-if="hasAnyProgress"
          class="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700 ring-1 ring-sky-200/70 tabular-nums"
        >
          {{ trackedTricks.length }}
        </span>
      </div>

      <p v-if="!hasAnyProgress" class="mt-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-500">
        Zatím nemáš žádný prvek v tréninku. Označ stav u libovolného prvku v kurikulu.
      </p>

      <ul v-else class="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <li
          v-for="entry in trackedTricks"
          :key="entry.trick.id"
        >
          <RouterLink
            :to="{ name: 'trick-detail', params: { id: entry.trick.id } }"
            class="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md"
          >
            <div class="min-w-0">
              <p class="truncate font-display text-sm font-bold text-slate-900 transition-colors group-hover:text-sky-700">
                {{ entry.trick.name }}
              </p>
              <p class="mt-0.5 text-xs text-slate-500">
                Úroveň {{ entry.trick.level }} · {{ STYLE_LABELS[entry.trick.style] }}
              </p>
            </div>
            <div class="flex shrink-0 items-center gap-2">
              <span
                class="rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1"
                :class="STATUS_PILL[entry.progress.status]"
              >
                {{ STATUS_LABELS[entry.progress.status] }}
              </span>
              <svg
                viewBox="0 0 16 16"
                class="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-sky-600"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M6 3l5 5-5 5" />
              </svg>
            </div>
          </RouterLink>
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
