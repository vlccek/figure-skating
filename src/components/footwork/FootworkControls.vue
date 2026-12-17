<script setup lang="ts">
import { computed } from 'vue'

import type { FootworkPhase } from '@/types'

/**
 * Playback and phase controls for `FootworkViewer2D`: previous/next phase, play/pause,
 * slow-motion speeds, mirror and reset; a scrubber with a clickable phase timeline
 * beneath it; and the active coaching cue ("Fáze 2/4").
 */
const props = withDefaults(
  defineProps<{
    isPlaying: boolean
    progress: number
    speed: number
    mirrored: boolean
    phases: readonly FootworkPhase[]
    activePhase: FootworkPhase | null
    durationSec: number
    disabled?: boolean
  }>(),
  {
    disabled: false,
  },
)

const emit = defineEmits<{
  'toggle-play': []
  'set-speed': [speed: number]
  'seek': [t: number]
  'toggle-mirror': []
  'reset': []
  'prev-phase': []
  'next-phase': []
}>()

const SPEEDS = [0.25, 0.5, 1] as const

const clampedProgress = computed(() => Math.min(Math.max(props.progress, 0), 1))
const progressPercent = computed(() => Math.round(clampedProgress.value * 100))
const currentSeconds = computed(() =>
  (clampedProgress.value * Math.max(props.durationSec, 0)).toFixed(1),
)
const totalSeconds = computed(() => Math.max(props.durationSec, 0).toFixed(1))

const activeIndex = computed(() =>
  props.activePhase ? props.phases.findIndex((p) => isPhaseActive(p)) : -1,
)

function handleScrub(event: Event): void {
  const target = event.target as HTMLInputElement
  const numeric = Number(target.value)
  if (!Number.isFinite(numeric)) return
  emit('seek', Math.min(Math.max(numeric / 1000, 0), 1))
}

function isPhaseActive(phase: FootworkPhase): boolean {
  return (
    props.activePhase !== null &&
    props.activePhase.label === phase.label &&
    props.activePhase.startT === phase.startT &&
    props.activePhase.endT === phase.endT
  )
}

function phaseWidth(phase: FootworkPhase): string {
  return `${Math.max(0, (phase.endT - phase.startT) * 100)}%`
}
</script>

<template>
  <div class="space-y-3">
    <!-- Transport -->
    <div class="flex flex-wrap items-center gap-2">
      <div class="flex items-center gap-1">
        <button
          type="button"
          data-control="prev-phase"
          class="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
          :disabled="disabled || phases.length === 0"
          title="Předchozí fáze (←)"
          aria-label="Předchozí fáze"
          @click="emit('prev-phase')"
        >
          ⏮
        </button>
        <button
          type="button"
          data-control="play-toggle"
          class="min-w-[7.5rem] rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40"
          :disabled="disabled"
          :aria-pressed="isPlaying"
          title="Přehrát / pozastavit (mezerník)"
          @click="emit('toggle-play')"
        >
          {{ isPlaying ? '⏸ Pozastavit' : '▶ Přehrát' }}
        </button>
        <button
          type="button"
          data-control="next-phase"
          class="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
          :disabled="disabled || phases.length === 0"
          title="Další fáze (→)"
          aria-label="Další fáze"
          @click="emit('next-phase')"
        >
          ⏭
        </button>
      </div>

      <div
        class="flex overflow-hidden rounded-lg border border-slate-300"
        role="group"
        aria-label="Rychlost přehrávání"
      >
        <button
          v-for="option in SPEEDS"
          :key="option"
          type="button"
          :data-speed="option"
          class="px-3 py-2 text-sm font-medium transition"
          :class="
            speed === option
              ? 'bg-slate-800 text-white'
              : 'bg-white text-slate-700 hover:bg-slate-100'
          "
          :aria-pressed="speed === option"
          :disabled="disabled"
          :title="option === 1 ? 'Skutečná rychlost' : `Zpomaleně ${option}×`"
          @click="emit('set-speed', option)"
        >
          {{ option }}×
        </button>
      </div>

      <div class="ml-auto flex items-center gap-2">
        <button
          type="button"
          data-control="mirror-toggle"
          class="rounded-lg border px-3 py-2 text-sm font-medium transition disabled:opacity-40"
          :class="
            mirrored
              ? 'border-sky-600 bg-sky-50 text-sky-800'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
          "
          :aria-pressed="mirrored"
          :disabled="disabled"
          title="Prohodí levou a pravou nohu — pro bruslaře, kteří se točí po směru hodinových ručiček"
          @click="emit('toggle-mirror')"
        >
          ⇄ Zrcadlit L/P
        </button>
        <button
          type="button"
          data-control="reset"
          class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
          :disabled="disabled"
          title="Na začátek"
          @click="emit('reset')"
        >
          ↺
        </button>
      </div>
    </div>

    <!-- Scrubber + phase timeline -->
    <div class="space-y-1">
      <input
        type="range"
        min="0"
        max="1000"
        step="1"
        :value="clampedProgress * 1000"
        :disabled="disabled"
        aria-label="Průběh animace"
        :aria-valuetext="`${progressPercent} %`"
        class="h-2 w-full cursor-pointer accent-sky-600 disabled:cursor-not-allowed"
        @input="handleScrub"
      />
      <div
        v-if="phases.length > 0"
        class="flex w-full overflow-hidden rounded-md border border-slate-200"
        role="group"
        aria-label="Fáze prvku"
      >
        <button
          v-for="(phase, idx) in phases"
          :key="`${phase.startT}-${phase.label}`"
          type="button"
          data-phase-pill
          class="min-w-0 truncate border-r border-white px-1.5 py-1 text-[11px] font-medium transition last:border-r-0"
          :class="
            isPhaseActive(phase)
              ? 'bg-sky-600 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-sky-100 hover:text-sky-900'
          "
          :style="{ width: phaseWidth(phase) }"
          :title="`${idx + 1}. ${phase.label}`"
          :disabled="disabled"
          @click="emit('seek', phase.startT)"
        >
          {{ phase.label }}
        </button>
      </div>
      <div class="flex items-center justify-between text-[11px] text-slate-500">
        <span>Průběh: {{ progressPercent }} %</span>
        <span class="tabular-nums">{{ currentSeconds }} s / {{ totalSeconds }} s</span>
      </div>
    </div>

    <!-- Active coaching cue -->
    <div
      v-if="activePhase"
      data-active-cue
      class="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3"
      aria-live="polite"
    >
      <p class="text-[11px] font-semibold uppercase tracking-wide text-sky-700">
        Fáze {{ activeIndex + 1 }} / {{ phases.length }}
      </p>
      <p class="mt-0.5 text-base font-semibold text-sky-950">{{ activePhase.label }}</p>
      <p class="mt-1 text-sm leading-relaxed text-slate-700">{{ activePhase.cue }}</p>
    </div>
    <div
      v-else-if="phases.length > 0"
      class="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-500"
    >
      Vyber fázi nebo spusť přehrávání pro zobrazení trenérské poznámky.
    </div>
  </div>
</template>
