<script setup lang="ts">
import { computed } from 'vue'

import type { TrickLevel } from '@/types'

/**
 * Top overview bar: Midnight Arena hero progress card with overall progress bar,
 * counts of learning / landed / mastered tricks and an optional per-level breakdown.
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
const clampedPercent = computed(() => Math.min(Math.max(props.overallPercent, 0), 100))
</script>

<template>
  <section class="arena-surface p-5 sm:p-7" aria-label="Přehled progresu">
    <!-- Decorative ambient rink arcs & ice glow -->
    <div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div class="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-sky-400/15 blur-3xl" />
      <div class="absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-indigo-500/15 blur-3xl" />
      <svg
        viewBox="0 0 800 260"
        class="absolute inset-0 h-full w-full opacity-[0.07]"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <circle cx="680" cy="130" r="140" stroke="currentColor" stroke-width="1.5" />
        <circle cx="680" cy="130" r="90" stroke="currentColor" stroke-width="1" stroke-dasharray="6 6" />
        <path d="M-40 210 Q 240 40 520 190 T 860 90" stroke="currentColor" stroke-width="1.5" />
      </svg>
    </div>

    <div class="relative z-10">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-300">
            Tréninkový přehled
          </p>
          <h2 class="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Můj progres
          </h2>
        </div>

        <div class="flex items-baseline gap-3">
          <span class="rounded-full border border-white/10 bg-white/[0.08] px-3.5 py-1 text-sm font-medium text-slate-200 tabular-nums backdrop-blur-sm">
            {{ completedCount }} / {{ totalTricks }} prvků ({{ overallPercent }} %)
          </span>
        </div>
      </div>

      <div
        class="mt-4 h-3 w-full overflow-hidden rounded-full bg-white/10 p-0.5 ring-1 ring-white/10"
        role="progressbar"
        :aria-valuenow="overallPercent"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-label="Celkový progres"
      >
        <div
          class="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-400 shadow-[0_0_16px_rgba(56,189,248,0.5)] transition-all duration-500"
          :style="{ width: `${clampedPercent}%` }"
        ></div>
      </div>

      <div class="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div class="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2.5 backdrop-blur-sm">
          <span class="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.7)]" aria-hidden="true" />
          <span class="text-sm text-slate-200">
            <strong class="font-display text-base font-bold text-white tabular-nums">{{ learningCount }}</strong> učím se
          </span>
        </div>

        <div class="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2.5 backdrop-blur-sm">
          <span class="h-2.5 w-2.5 shrink-0 rounded-full bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.7)]" aria-hidden="true" />
          <span class="text-sm text-slate-200">
            <strong class="font-display text-base font-bold text-white tabular-nums">{{ landedCount }}</strong> skočeno / zvládnuto
          </span>
        </div>

        <div class="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2.5 backdrop-blur-sm">
          <span class="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.7)]" aria-hidden="true" />
          <span class="text-sm text-slate-200">
            <strong class="font-display text-base font-bold text-white tabular-nums">{{ masteredCount }}</strong> ovládám
          </span>
        </div>
      </div>

      <div v-if="levelBreakdown && levelBreakdown.length > 0" class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div
          v-for="entry in levelBreakdown"
          :key="entry.level"
          class="rounded-2xl border border-white/10 bg-white/[0.05] p-3 backdrop-blur-sm transition hover:bg-white/[0.08]"
        >
          <div class="flex items-center justify-between gap-1">
            <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Úroveň {{ entry.level }}
            </p>
            <span class="text-[11px] font-semibold text-sky-300 tabular-nums">{{ entry.percent }} %</span>
          </div>
          <p class="mt-1 font-display text-base font-bold text-white tabular-nums">
            {{ entry.completed }} / {{ entry.total }}
          </p>
          <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              class="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-300"
              :style="{ width: `${Math.min(Math.max(entry.percent, 0), 100)}%` }"
            ></div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
