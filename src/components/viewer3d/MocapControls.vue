<script setup lang="ts">
import { computed } from 'vue'

import type { MocapKeyEvents } from '@/types'

/**
 * Playback controls for the 3D mocap viewer: play/pause, slow-motion speeds
 * 0.25x/0.5x/1x, single-frame stepping, scrubbing with key-event markers and
 * quick jumps to takeoff/apex/landing. Fully presentational — all state lives
 * in the parent (`JumpViewer3D`).
 */
const props = defineProps<{
  isPlaying: boolean
  /** Fractional frame position (e.g. `12.37` during slow motion). */
  currentFrame: number
  totalFrames: number
  speed: number
  fps: number
  keyEvents?: MocapKeyEvents
  /** Disables all controls (e.g. while no clip is loaded). */
  disabled?: boolean
}>()

const emit = defineEmits<{
  'toggle-play': []
  'set-speed': [speed: number]
  'step': [delta: number]
  'seek': [frame: number]
  'reset': []
  'jump': [frame: number]
}>()

const SPEEDS = [0.25, 0.5, 1] as const

const displayFrame = computed(() => Math.min(Math.round(props.currentFrame), Math.max(props.totalFrames - 1, 0)))
const displayTime = computed(() =>
  props.fps > 0 && Number.isFinite(props.fps) ? (displayFrame.value / props.fps).toFixed(2) : '0.00',
)
const scrubValue = computed(() => (props.totalFrames > 0 ? Math.min(props.currentFrame, props.totalFrames - 1) : 0))

const keyEventChips = computed(() => {
  const events = props.keyEvents
  if (!events) return []
  const chips: Array<{ label: string; frame: number; tone: string }> = []
  if (events.takeoffFrame !== undefined) {
    chips.push({ label: 'Odraz', frame: events.takeoffFrame, tone: 'bg-amber-500/90 hover:bg-amber-400' })
  }
  if (events.apexFrame !== undefined) {
    chips.push({ label: 'Vrchol', frame: events.apexFrame, tone: 'bg-sky-500/90 hover:bg-sky-400' })
  }
  if (events.landingFrame !== undefined) {
    chips.push({ label: 'Dopad', frame: events.landingFrame, tone: 'bg-emerald-500/90 hover:bg-emerald-400' })
  }
  return chips
})

function scrubberPercent(frame: number | undefined): string | null {
  if (frame === undefined || !Number.isFinite(frame) || props.totalFrames <= 1) return null
  const percent = Math.min(Math.max((frame / (props.totalFrames - 1)) * 100, 0), 100)
  return `${percent}%`
}

const takeoffPercent = computed(() => scrubberPercent(props.keyEvents?.takeoffFrame))
const apexPercent = computed(() => scrubberPercent(props.keyEvents?.apexFrame))
const landingPercent = computed(() => scrubberPercent(props.keyEvents?.landingFrame))
</script>

<template>
  <div class="mt-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <div class="flex flex-wrap items-center gap-2">
      <button
        type="button"
        class="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40"
        :disabled="disabled"
        :aria-pressed="isPlaying"
        @click="emit('toggle-play')"
      >
        {{ isPlaying ? '⏸ Pozastavit' : '▶ Přehrát' }}
      </button>

      <div class="flex overflow-hidden rounded-lg border border-slate-300" role="group" aria-label="Rychlost přehrávání">
        <button
          v-for="option in SPEEDS"
          :key="option"
          type="button"
          class="px-3 py-2 text-sm font-medium transition"
          :class="speed === option ? 'bg-slate-800 text-white' : 'bg-white text-slate-700 hover:bg-slate-100'"
          :aria-pressed="speed === option"
          :disabled="disabled"
          @click="emit('set-speed', option)"
        >
          {{ option }}×
        </button>
      </div>

      <button
        type="button"
        class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
        :disabled="disabled"
        aria-label="Předchozí snímek (-1)"
        @click="emit('step', -1)"
      >
        −1 snímek
      </button>
      <button
        type="button"
        class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
        :disabled="disabled"
        aria-label="Další snímek (+1)"
        @click="emit('step', 1)"
      >
        +1 snímek
      </button>
      <button
        type="button"
        class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
        :disabled="disabled"
        @click="emit('reset')"
      >
        ↺ Reset
      </button>

      <button
        v-for="chip in keyEventChips"
        :key="chip.label"
        type="button"
        class="rounded-lg px-3 py-2 text-sm font-semibold text-white transition disabled:opacity-40"
        :class="chip.tone"
        :disabled="disabled"
        :aria-label="`Přehrát od snímku: ${chip.label}`"
        @click="emit('jump', chip.frame)"
      >
        {{ chip.label }}
      </button>

      <span class="ml-auto text-sm tabular-nums text-slate-600" aria-live="polite">
        Snímek {{ displayFrame }} / {{ Math.max(totalFrames - 1, 0) }} · {{ displayTime }} s
      </span>
    </div>

    <div class="relative mt-4">
      <div v-if="takeoffPercent" class="absolute top-[-6px] h-3 w-0.5 -translate-x-1/2 bg-amber-500" :style="{ left: takeoffPercent }" />
      <div v-if="apexPercent" class="absolute top-[-6px] h-3 w-0.5 -translate-x-1/2 bg-sky-500" :style="{ left: apexPercent }" />
      <div v-if="landingPercent" class="absolute top-[-6px] h-3 w-0.5 -translate-x-1/2 bg-emerald-500" :style="{ left: landingPercent }" />
      <input
        type="range"
        class="w-full accent-sky-600"
        aria-label="Posuvník přehrávání snímků"
        :min="0"
        :max="Math.max(totalFrames - 1, 0)"
        :step="0.01"
        :value="scrubValue"
        :disabled="disabled || totalFrames <= 1"
        @input="emit('seek', Number(($event.target as HTMLInputElement).value))"
      />
    </div>
  </div>
</template>
