<script setup lang="ts">
import type { VideoSegment } from '@/types'

/**
 * A-B loop and playback-rate controls plus a "restart segment" button.
 * Fully presentational; state lives in the parent `SmartVideoPlayer`.
 */
const props = defineProps<{
  segment: VideoSegment
  loopEnabled: boolean
  playbackRate: number
  disabled?: boolean
}>()

const emit = defineEmits<{
  'set-loop': [enabled: boolean]
  'set-rate': [rate: number]
  'restart': []
}>()

const RATES = [0.5, 0.75, 1, 1.25] as const
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <button
      type="button"
      class="rounded-lg px-3 py-2 text-sm font-semibold transition disabled:opacity-40"
      :class="loopEnabled
        ? 'bg-violet-600 text-white hover:bg-violet-500'
        : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'"
      :aria-pressed="loopEnabled"
      :disabled="disabled"
      @click="emit('set-loop', !loopEnabled)"
    >
      🔁 A-B smyčka {{ loopEnabled ? 'zapnuta' : 'vypnuta' }}
    </button>
    <span
      v-if="loopEnabled"
      class="rounded-md bg-violet-100 px-2 py-1 text-xs font-medium text-violet-800"
      aria-live="polite"
    >
      Smyčka: {{ Math.floor(segment.startSec) }} – {{ Math.floor(segment.endSec) }} s
    </span>

    <div
      class="ml-2 flex overflow-hidden rounded-lg border border-slate-300"
      role="group"
      aria-label="Rychlost přehrávání"
    >
      <button
        v-for="rate in RATES"
        :key="rate"
        type="button"
        class="px-3 py-2 text-sm font-medium transition disabled:opacity-40"
        :class="playbackRate === rate ? 'bg-slate-800 text-white' : 'bg-white text-slate-700 hover:bg-slate-100'"
        :aria-pressed="playbackRate === rate"
        :disabled="disabled"
        @click="emit('set-rate', rate)"
      >
        {{ rate }}×
      </button>
    </div>

    <button
      type="button"
      class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
      :disabled="disabled"
      @click="emit('restart')"
    >
      ↺ Znovu od začátku úseku
    </button>
  </div>
</template>
