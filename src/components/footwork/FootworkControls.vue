<script setup lang="ts">
import { computed } from 'vue'

import type { FootworkPhase } from '@/types'

/**
 * Presentational playback and phase controls for `FootworkViewer2D`:
 * play/pause, slow-motion speed selector (`0.25x`, `0.5x`, `1x`), `0-100 %`
 * progress scrubber, L/R mirror toggle, clickable phase pills, and active
 * coaching cue display.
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
}>()

const SPEEDS = [0.25, 0.5, 1] as const

const progressPercent = computed(() => Math.round(Math.min(Math.max(props.progress, 0), 1) * 100))
const currentSeconds = computed(() =>
  (Math.min(Math.max(props.progress, 0), 1) * Math.max(props.durationSec, 0)).toFixed(2),
)
const totalSeconds = computed(() => Math.max(props.durationSec, 0).toFixed(2))

function handleScrub(event: Event): void {
  const target = event.target as HTMLInputElement
  const numeric = Number(target.value)
  if (!Number.isFinite(numeric)) return
  emit('seek', Math.min(Math.max(numeric / 100, 0), 1))
}

function isPhaseActive(phase: FootworkPhase): boolean {
  return (
    props.activePhase !== null &&
    props.activePhase.label === phase.label &&
    props.activePhase.startT === phase.startT &&
    props.activePhase.endT === phase.endT
  )
}
</script>

<template>
  <div class="mt-3 space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <div class="flex flex-wrap items-center gap-2">
      <button
        type="button"
        data-control="play-toggle"
        class="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40"
        :disabled="disabled"
        :aria-pressed="isPlaying"
        @click="emit('toggle-play')"
      >
        {{ isPlaying ? '⏸ Pozastavit' : '▶ Přehrát' }}
      </button>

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
          @click="emit('set-speed', option)"
        >
          {{ option }}×
        </button>
      </div>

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
        @click="emit('toggle-mirror')"
      >
        Zrcadlit L/P
      </button>

      <button
        type="button"
        data-control="reset"
        class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
        :disabled="disabled"
        @click="emit('reset')"
      >
        ↺ Reset
      </button>
    </div>

    <!-- Scrubber 0 % - 100 % -->
    <div class="space-y-1">
      <div class="flex items-center justify-between text-xs font-medium text-slate-600">
        <span>Průběh: {{ progressPercent }} %</span>
        <span class="tabular-nums">{{ currentSeconds }} s / {{ totalSeconds }} s</span>
      </div>
      <input
        type="range"
        min="0"
        max="100"
        step="0.5"
        :value="progress * 100"
        :disabled="disabled"
        aria-label="Průběh animace"
        class="h-2 w-full cursor-pointer accent-sky-600 disabled:cursor-not-allowed"
        @input="handleScrub"
      />
    </div>

    <!-- Clickable phases & active coaching cue -->
    <div v-if="phases.length > 0" class="space-y-2 border-t border-slate-100 pt-3">
      <div class="flex flex-wrap gap-1.5" role="group" aria-label="Fáze prvku">
        <button
          v-for="phase in phases"
          :key="`${phase.startT}-${phase.label}`"
          type="button"
          data-phase-pill
          class="rounded-full border px-3 py-1 text-xs font-medium transition"
          :class="
            isPhaseActive(phase)
              ? 'border-sky-600 bg-sky-600 text-white shadow-sm'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-300 hover:bg-sky-50'
          "
          :disabled="disabled"
          @click="emit('seek', phase.startT)"
        >
          {{ phase.label }}
        </button>
      </div>

      <div
        v-if="activePhase"
        data-active-cue
        class="rounded-lg border border-sky-100 bg-sky-50/70 px-3 py-2 text-sm text-slate-700"
      >
        <span class="font-semibold text-sky-900">{{ activePhase.label }}:</span>
        {{ activePhase.cue }}
      </div>
      <div
        v-else
        class="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-500"
      >
        Vyber fázi nebo spusť přehrávání pro zobrazení trenérské poznámky.
      </div>
    </div>
  </div>
</template>
